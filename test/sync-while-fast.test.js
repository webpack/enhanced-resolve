"use strict";

const assert = require("assert");
const { AsyncLocalStorage } = require("async_hooks");
const { execFileSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const gracefulFs = require("graceful-fs");
const { CachedInputFileSystem } = require("../");
const { syncWhileFast } = require("../lib/util/syncWhileFast");
const { afterEach, beforeEach, describe, it } = require("./_runner");

// eslint-disable-next-line jsdoc/reject-any-type
/** @typedef {any} EXPECTED_ANY */
/** @typedef {"lstat" | "stat" | "readFile"} Name */
/** @typedef {{ err?: EXPECTED_ANY, result?: EXPECTED_ANY, thrown?: EXPECTED_ANY }} Answer */

// Bun and Deno have other methods, which stay async
const staysAsync =
	process.platform === "win32" ||
	process.versions.bun !== undefined ||
	/** @type {EXPECTED_ANY} */ (process.versions).deno !== undefined;
const isWindows = process.platform === "win32";
/** @type {Name[]} */
const NAMES = ["lstat", "stat", "readFile"];

/**
 * @param {(callback: (err: EXPECTED_ANY, result: EXPECTED_ANY) => void) => void} fn asks
 * @returns {Promise<Answer>} the answer
 */
const ask = (fn) =>
	new Promise((resolve) => {
		try {
			fn((err, result) => resolve({ err, result }));
		} catch (err) {
			resolve({ thrown: err });
		}
	});

/**
 * @param {Answer} answer an answer
 * @returns {EXPECTED_ANY} what must be the same however it was asked
 */
const describeAnswer = ({ err, result, thrown }) => {
	const error = thrown || err;
	if (error) {
		return {
			thrown: Boolean(thrown),
			message: error.message,
			code: error.code,
			errno: error.errno,
			syscall: error.syscall,
			path: error.path,
		};
	}
	if (Buffer.isBuffer(result)) return result.toString("latin1");
	return {
		ino: result.ino,
		size: result.size,
		mode: result.mode,
		mtimeMs: result.mtimeMs,
		link: result.isSymbolicLink(),
	};
};

describe("sync file system methods while they are fast", () => {
	/** @type {string} */
	let root;
	/** @type {string[]} */
	let files;
	const { hrtime } = process;

	beforeEach(() => {
		root = fs.mkdtempSync(path.join(os.tmpdir(), "sync-while-fast-"));
		files = [];
	});

	afterEach(() => {
		process.hrtime = hrtime;
		for (const file of files) fs.unlinkSync(file);
		fs.rmdirSync(root);
	});

	/**
	 * @param {string} name file name
	 * @param {string | Buffer} content content
	 * @returns {string} its path
	 */
	const write = (name, content) => {
		const file = path.join(root, name);
		fs.writeFileSync(file, content);
		files.push(file);
		return file;
	};

	/**
	 * @param {string} name link name
	 * @param {string} target target
	 * @returns {string} its path
	 */
	const link = (name, target) => {
		const file = path.join(root, name);
		fs.symlinkSync(target, file);
		files.push(file);
		return file;
	};

	/**
	 * Makes each measured call seem to take that long.
	 * @param {number} nanoseconds duration
	 */
	const setDuration = (nanoseconds) => {
		process.hrtime = /** @type {EXPECTED_ANY} */ (
			(/** @type {[number, number] | undefined} */ start) => [
				0,
				start ? nanoseconds : 0,
			]
		);
	};

	/**
	 * @param {Name} name method name
	 * @returns {{ method: EXPECTED_ANY, asked: string[] }} the method, and the paths its async version was asked for
	 */
	const create = (name) => {
		/** @type {string[]} */
		const asked = [];
		const method = syncWhileFast(
			fs,
			name,
			(/** @type {EXPECTED_ANY[]} */ ...args) => {
				asked.push(args[0]);
				const last = args[args.length - 1] === undefined ? -1 : undefined;
				/** @type {EXPECTED_ANY} */
				(fs)[name](...args.slice(0, last));
			},
		);
		return { method, asked };
	};

	/**
	 * @param {Name} name method name
	 */
	const testMethod = (name) => {
		it(`answers like the async ${name}`, async () => {
			const file = write("file", "content");
			write("empty", "");
			write("binary", Buffer.from([0, 255, 128, 10]));
			write("big", Buffer.alloc(1024 * 1024 + 1, 97));
			const paths = [
				...files,
				root,
				path.join(root, "missing"),
				path.join(root, "missing", "below"),
				path.join(file, "below"),
				path.join(root, "n".repeat(300)),
				path.join(root, "nul\0"),
				"",
			];
			if (!isWindows) {
				paths.push(
					link("good", file),
					link("directory", root),
					link("dangling", path.join(root, "missing")),
					link("loop", path.join(root, "loop")),
					path.join(root, "loop", "below"),
					path.join(root, "directory", "file"),
				);
			}
			const { method } = create(name);
			for (const item of paths) {
				assert.deepStrictEqual(
					describeAnswer(await ask((callback) => method(item, callback))),
					describeAnswer(
						await ask((callback) =>
							/** @type {EXPECTED_ANY} */ (fs)[name](item, callback),
						),
					),
					JSON.stringify(item.slice(0, 200)),
				);
			}
		});

		it(`passes options and other paths to the async ${name}`, async () => {
			const file = write("file", "content");
			const { method, asked } = create(name);
			await ask((callback) => method(file, {}, callback));
			await ask((callback) => method(Buffer.from(file), callback));
			assert.strictEqual(asked.length, 2);
		});

		if (staysAsync) return;

		it(`never answers ${name} before the call returned`, async () => {
			const file = write("file", "content");
			const { method, asked } = create(name);
			let returned = false;
			const answer = ask((callback) =>
				method(file, (/** @type {EXPECTED_ANY[]} */ ...args) => {
					assert.ok(returned);
					callback(args[0], args[1]);
				}),
			);
			returned = true;
			assert.ok((await answer).result);
			assert.deepStrictEqual(asked, []);
		});

		it(`uses the async ${name} for good once the disk is slow`, async () => {
			const file = write("file", "content");
			const { method, asked } = create(name);
			setDuration(6 * 1000 * 1000);
			// Two calls use up what may be blocked, the rest was already waiting
			await Promise.all(
				Array.from({ length: 5 }, () =>
					ask((callback) => method(file, callback)),
				),
			);
			assert.strictEqual(asked.length, 3);
			setDuration(0);
			await ask((callback) => method(file, callback));
			assert.strictEqual(asked.length, 4);
		});

		it(`forgives a slow ${name} between many fast ones`, async () => {
			const file = write("file", "content");
			const { method, asked } = create(name);
			for (let i = 0; i < 3; i++) {
				setDuration(6 * 1000 * 1000);
				await ask((callback) => method(file, callback));
				setDuration(0);
				for (let j = 0; j < 310; j++) {
					await ask((callback) => method(file, callback));
				}
			}
			assert.deepStrictEqual(asked, []);
		});
	};

	for (const name of NAMES) testMethod(name);

	it("answers the newest call first", async () => {
		if (staysAsync) return;
		const file = write("file", "content");
		const { method } = create("lstat");
		/** @type {number[]} */
		const order = [];
		await Promise.all(
			[1, 2, 3].map((item) =>
				ask((callback) => method(file, callback)).then(() => order.push(item)),
			),
		);
		assert.deepStrictEqual(order, [3, 2, 1]);
	});

	it("answers each call in the async context of its caller", async () => {
		// Node.js 10 has none
		if (AsyncLocalStorage === undefined) return;
		const storage = new AsyncLocalStorage();
		const file = write("file", "content");
		const missing = path.join(root, "missing");
		const directory = root;
		const fileSystem = new CachedInputFileSystem(fs, 4000);
		/** @type {EXPECTED_ANY[]} */
		const seen = [];
		// The sync `readFile` leaves the directory to the async one
		const calls = /** @type {[Name, string][]} */ ([
			["stat", file],
			["stat", missing],
			["lstat", file],
			["readFile", file],
			["readFile", directory],
			["readFile", missing],
		]);
		await Promise.all(
			calls.map(([name, item], i) =>
				storage.run(i, () =>
					ask((callback) =>
						/** @type {EXPECTED_ANY} */ (fileSystem)[name](
							item,
							(
								/** @type {EXPECTED_ANY} */ err,
								/** @type {EXPECTED_ANY} */ r,
							) => {
								seen[i] = storage.getStore();
								callback(err, r);
							},
						),
					),
				),
			),
		);
		assert.deepStrictEqual(seen, [0, 1, 2, 3, 4, 5]);
	});

	it("answers an old call while others keep coming", async () => {
		if (staysAsync) return;
		const file = write("file", "content");
		const { method } = create("lstat");
		let answers = 0;
		const old = ask((callback) => method(file, callback)).then(() => answers);
		await new Promise((/** @type {(value?: undefined) => void} */ resolve) => {
			const next = () => {
				if (++answers === 200) return resolve();
				method(file, next);
			};
			method(file, next);
		});
		assert.ok((await old) < 50);
	});

	it("does not wait for a pipe with the sync readFile", async () => {
		if (staysAsync) return;
		const pipe = path.join(root, "pipe");
		execFileSync("mkfifo", [pipe]);
		files.push(pipe);
		const { method, asked } = create("readFile");
		const answer = ask((callback) => method(pipe, callback));
		// Only possible while this thread isn't blocked
		fs.writeFile(pipe, "piped", () => {});
		// Not its content, which Node.js 10 may miss
		assert.ok((await answer).result);
		assert.deepStrictEqual(asked, [pipe]);
	});

	it("leaves a file system with other methods alone", () => {
		for (const name of NAMES) {
			for (const changed of [name, `${name}Sync`, "statSync", "lstatSync"]) {
				const fileSystem = { ...fs, [changed]: () => {} };
				assert.strictEqual(
					syncWhileFast(fileSystem, name),
					/** @type {EXPECTED_ANY} */ (fileSystem)[name],
				);
			}
		}
	});

	it("respects methods replaced before it was loaded", () => {
		const file = write("file", "disk");
		// A file, since Deno runs `-e` as an ES module
		const script = write(
			"script.cjs",
			`
			const fs = require("fs");
			const [, , nativePath, name, main, file] = process.argv;
			const native = require(nativePath);
			const original = native[name];
			native[name] = function (path, ...args) {
				const callback = args.pop();
				return original.call(this, path, (err) => callback(err, "patched"));
			};
			const { CachedInputFileSystem } = require(main);
			for (const used of [fs, require(${JSON.stringify(require.resolve("graceful-fs"))})]) {
				new CachedInputFileSystem(used, 4000)[name](file, (err, result) => {
					console.log(result === "patched");
				});
			}`,
		);
		for (const name of NAMES) {
			for (const native of ["fs", "graceful-fs"]) {
				const output = execFileSync(
					process.execPath,
					[
						script,
						native === "fs" ? native : require.resolve(native),
						name,
						path.resolve(__dirname, ".."),
						file,
					],
					{ cwd: path.resolve(__dirname, ".."), encoding: "utf8" },
				);
				assert.deepStrictEqual(
					output.trim().split("\n").sort(),
					// `fs` itself is still the original one in the second case
					[native === "fs" ? "true" : "false", "true"],
					`${native} ${name}`,
				);
			}
		}
	});

	it("is used by a cached file system of both native modules", async () => {
		if (staysAsync) return;
		const file = write("file", "content");
		for (const native of [fs, gracefulFs]) {
			const fileSystem = new CachedInputFileSystem(
				/** @type {EXPECTED_ANY} */ (native),
				4000,
			);
			const { result } = await ask((callback) =>
				fileSystem.readFile(file, callback),
			);
			assert.strictEqual(String(result), "content");
			assert.notStrictEqual(
				/** @type {EXPECTED_ANY} */ (fileSystem)._readFileBackend._provider,
				native.readFile,
			);
			const merging = new CachedInputFileSystem(
				/** @type {EXPECTED_ANY} */ (native),
				0,
			);
			assert.strictEqual(
				/** @type {EXPECTED_ANY} */ (merging)._readFileBackend._provider,
				native.readFile,
			);
		}
	});
});
