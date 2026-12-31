"use strict";

const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { CachedInputFileSystem, ResolverFactory } = require("../");
const { afterEach, beforeEach, describe, it } = require("./_runner");

/** @import { Stats } from "fs" */
// eslint-disable-next-line jsdoc/reject-any-type
/** @typedef {any} EXPECTED_ANY */
/** @typedef {(err: NodeJS.ErrnoException | null, result?: EXPECTED_ANY) => void} Callback */
/** @typedef {{ [name: string]: EXPECTED_ANY }} Overrides */

const EXTENSIONS = [".ts", ".tsx", ".mjs", ".js"];
const COUNT = 20;

/**
 * `fs.rmSync` needs Node.js 14.14, older runtimes run this suite too.
 * @param {string} dir directory to remove with its content
 * @returns {void}
 */
const removeDirectory = (dir) => {
	for (const name of fs.readdirSync(dir)) {
		const file = path.join(dir, name);
		if (fs.lstatSync(file).isDirectory()) removeDirectory(file);
		else fs.unlinkSync(file);
	}
	fs.rmdirSync(dir);
};

describe("missing files answered from directory listings", () => {
	/** @type {string} */
	let root;
	/** @type {string[]} */
	let calls;
	/** @type {number} how long a `statSync` seems to take, in nanoseconds */
	let elapsed;
	const { hrtime } = process;
	/** @type {Set<Callback>} */
	const pending = new Set();

	/**
	 * @param {string} name file name
	 * @returns {void}
	 */
	const write = (name) => fs.writeFileSync(path.join(root, name), "");

	/**
	 * @returns {Promise<void>} once no call is in progress
	 */
	const settle = async () => {
		do {
			await new Promise((fulfill) => {
				setTimeout(fulfill, 5);
			});
		} while (pending.size > 0);
	};

	beforeEach(() => {
		root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "listing-"));
		calls = [];
		elapsed = 0;
		process.hrtime = /** @type {typeof hrtime} */ (
			Object.assign(() => [0, elapsed], { bigint: hrtime.bigint })
		);
		for (let i = 0; i < COUNT; i++) write(`f${i}.js`);
	});

	afterEach(async () => {
		process.hrtime = hrtime;
		// a late call must not reach the next test
		await settle();
		removeDirectory(root);
	});

	/**
	 * Directories were just created, but look `age` ms older.
	 * @param {Overrides=} overrides methods to replace
	 * @param {number=} duration cache duration
	 * @param {number=} age how much older directories look
	 * @returns {CachedInputFileSystem} cached file system that records its calls
	 */
	const createFileSystem = (
		overrides = {},
		duration = 4000,
		age = 1000 * 1000,
	) => {
		const fileSystem = Object.create(fs);
		const methods = /** @type {EXPECTED_ANY} */ (fs);
		const record = (/** @type {string} */ name) => {
			fileSystem[name] = (
				/** @type {string} */ file,
				/** @type {EXPECTED_ANY[]} */ ...args
			) => {
				calls.push(`${name} ${path.relative(root, file) || "."}`);
				if (overrides[name]) return overrides[name](file, args[0]);
				const callback = args.pop();
				pending.add(callback);
				try {
					methods[name](
						file,
						...args,
						(/** @type {Error | null} */ err, /** @type {Stats} */ result) => {
							if (!err && name === "stat") {
								result.mtimeMs -= age;
								result.ctimeMs -= age;
							}
							callback(err, result);
							pending.delete(callback);
						},
					);
				} catch (err) {
					// it refuses the name
					pending.delete(callback);
					throw err;
				}
			};
		};
		for (const name of ["lstat", "stat", "readdir"]) record(name);
		fileSystem.statSync = (/** @type {string} */ file) => {
			calls.push(`statSync ${path.relative(root, file) || "."}`);
			const stats = fs.statSync(file);
			stats.mtimeMs -= age;
			stats.ctimeMs -= age;
			return stats;
		};
		if ("statSync" in overrides) fileSystem.statSync = overrides.statSync;
		return new CachedInputFileSystem(fileSystem, duration);
	};

	/**
	 * @param {EXPECTED_ANY} fileSystem file system
	 * @param {string} request request
	 * @param {string[]=} extensions extensions
	 * @returns {Promise<string | false>} name of the file found
	 */
	const resolve = (fileSystem, request, extensions = EXTENSIONS) =>
		new Promise((fulfill) => {
			ResolverFactory.createResolver({ fileSystem, extensions }).resolve(
				{},
				root,
				request,
				{},
				(err, result) => fulfill(!err && path.basename(String(result))),
			);
		});

	/**
	 * @param {CachedInputFileSystem} fileSystem file system
	 * @param {string} file file
	 * @returns {Promise<EXPECTED_ANY>} the error or the stats
	 */
	const lstat = (fileSystem, file) =>
		new Promise((fulfill) => {
			/** @type {EXPECTED_ANY} */
			(fileSystem).lstat(
				file,
				(/** @type {Error | null} */ err, /** @type {Stats} */ stats) =>
					fulfill(err || stats),
			);
		});

	/**
	 * Looks up enough files to have the directory listed.
	 * @param {EXPECTED_ANY} fileSystem file system
	 * @returns {Promise<void>} once it is
	 */
	const warm = async (fileSystem) => {
		for (let i = 0; i < 120; i++) {
			await lstat(fileSystem, path.join(root, `warm${i}`));
		}
		// lookups don't wait for a listing in progress
		await settle();
	};

	/**
	 * @param {string} name method name
	 * @returns {string[]} files the method was called for
	 */
	const callsOf = (name) =>
		calls
			.filter((call) => call.startsWith(`${name} `))
			.map((call) => call.slice(name.length + 1));

	// On Windows every file is asked for
	const listedIt = process.platform === "win32" ? () => {} : it;

	listedIt("should ask only for the file found and its directory", async () => {
		const fileSystem = createFileSystem();
		await warm(fileSystem);
		assert.deepStrictEqual(callsOf("readdir"), ["."]);
		calls.length = 0;
		assert.strictEqual(await resolve(fileSystem, "./f9"), "f9.js");
		assert.deepStrictEqual(callsOf("lstat"), ["f9.js"]);
		assert.ok(callsOf("statSync").length > 0);
		assert.ok(!callsOf("stat").includes("."));
	});

	/** @type {{ [when: string]: EXPECTED_ANY }} */
	const unusable = {
		"there is none": undefined,
		"it throws": () => {
			throw new Error("not implemented");
		},
		"it answers differently": () => fs.statSync(__filename),
	};

	it("should ask for each file without a usable `statSync`", async () => {
		for (const when of Object.keys(unusable)) {
			const fileSystem = createFileSystem({ statSync: unusable[when] });
			await warm(fileSystem);
			calls.length = 0;
			assert.strictEqual(await resolve(fileSystem, "./f9"), "f9.js", when);
			assert.ok(callsOf("lstat").includes("f9.ts"), when);
		}
	});

	/**
	 * @param {CachedInputFileSystem} fileSystem file system with a listing
	 * @returns {Promise<void>} once it no longer uses `statSync`
	 */
	const slowDown = async (fileSystem) => {
		elapsed = 1e6;
		for (let i = 0; i < 5; i++) {
			await lstat(fileSystem, path.join(root, `slow${i}`));
		}
		calls.length = 0;
	};

	listedIt("should not block when `statSync` is slow", async () => {
		const fileSystem = createFileSystem();
		await warm(fileSystem);
		calls.length = 0;
		// a few slow calls between fast ones are fine
		for (let i = 0; i < 120; i++) {
			elapsed = i % 30 === 0 ? 1e6 : 0;
			await lstat(fileSystem, path.join(root, `fast${i}`));
		}
		assert.strictEqual(callsOf("statSync").length, 120);
		await slowDown(fileSystem);
		const answers = await Promise.all(
			["a", "b", "c"].map((name) => lstat(fileSystem, path.join(root, name))),
		);
		assert.deepStrictEqual(
			answers.map((answer) => answer.code),
			["ENOENT", "ENOENT", "ENOENT"],
		);
		assert.deepStrictEqual(calls, ["stat ."]);
	});

	listedIt("should find new files when `statSync` is slow", async () => {
		const fileSystem = createFileSystem();
		await warm(fileSystem);
		await slowDown(fileSystem);
		write("new1.js");
		// the second comparison starts before the first one ends
		const first = lstat(fileSystem, path.join(root, "new1.js"));
		await new Promise((fulfill) => {
			process.nextTick(fulfill);
		});
		const second = lstat(fileSystem, path.join(root, "none.js"));
		assert.ok((await first).isFile());
		assert.strictEqual((await second).code, "ENOENT");
		assert.deepStrictEqual(callsOf("lstat").sort(), ["new1.js", "none.js"]);
		write("new2.js");
		assert.ok((await lstat(fileSystem, path.join(root, "new2.js"))).isFile());
	});

	listedIt("should notice a removed directory when it is slow", async () => {
		const fileSystem = createFileSystem();
		await warm(fileSystem);
		await slowDown(fileSystem);
		removeDirectory(root);
		const missing = await lstat(fileSystem, path.join(root, "none.js"));
		assert.strictEqual(missing.code, "ENOENT");
		assert.deepStrictEqual(callsOf("lstat"), ["none.js"]);
		// for the cleanup
		fs.mkdirSync(root);
	});

	listedIt("should answer the others when a callback throws", async () => {
		const fileSystem = createFileSystem();
		await warm(fileSystem);
		calls.length = 0;
		const { nextTick } = process;
		/** @type {(() => void)[]} */
		const rethrown = [];
		/** @type {EXPECTED_ANY} */
		(fileSystem).lstat(path.join(root, "a.js"), () => {
			// what the error is thrown again with
			process.nextTick = /** @type {typeof nextTick} */ (
				(/** @type {() => void} */ fn) => {
					process.nextTick = nextTick;
					rethrown.push(fn);
				}
			);
			throw new Error("from the callback");
		});
		const other = await lstat(fileSystem, path.join(root, "b.js"));
		assert.strictEqual(other.code, "ENOENT");
		assert.deepStrictEqual(calls, ["statSync ."]);
		assert.strictEqual(rethrown.length, 1);
		assert.throws(rethrown[0], /from the callback/);
	});

	listedIt("should share comparisons between concurrent lookups", async () => {
		const fileSystem = createFileSystem();
		await warm(fileSystem);
		calls.length = 0;
		await Promise.all(
			Array.from({ length: 10 }, (_, i) => resolve(fileSystem, `./f${i + 10}`)),
		);
		assert.strictEqual(callsOf("lstat").length, 10);
		assert.ok(callsOf("statSync").length < 10);
	});

	it("should prefer a file created after the listing", async () => {
		const fileSystem = createFileSystem();
		await warm(fileSystem);
		write("f9.ts");
		assert.strictEqual(await resolve(fileSystem, "./f9"), "f9.ts");
	});

	it("should prefer a file created while the directory is compared", async () => {
		let armed = false;
		/** @type {(result: string | false) => void} */
		let done = () => {};
		const fileSystem = createFileSystem({
			statSync: undefined,
			stat: (file, callback) => {
				fs.stat(file, (err, stats) => {
					if (stats) {
						stats.mtimeMs -= 1e6;
						stats.ctimeMs -= 1e6;
					}
					if (armed && file === root) {
						armed = false;
						write("f9.ts");
						resolve(fileSystem, "./f9").then((result) => {
							done(result);
						});
					}
					callback(err, stats);
				});
			},
		});
		await warm(fileSystem);
		const result = new Promise((fulfill) => {
			done = fulfill;
		});
		armed = true;
		await resolve(fileSystem, "./f8");
		if (armed) return;
		assert.strictEqual(await result, "f9.ts");
	});

	it("should prefer a file created right after the lookup", async () => {
		const fileSystem = createFileSystem();
		await warm(fileSystem);
		const result = resolve(fileSystem, "./f9");
		write("f9.ts");
		assert.strictEqual(await result, "f9.ts");
	});

	it("should not list a directory that just changed", async () => {
		const fileSystem = createFileSystem({}, 4000, 0);
		await warm(fileSystem);
		assert.deepStrictEqual(callsOf("readdir"), []);
	});

	it("should not list a directory for a few files", async () => {
		const fileSystem = createFileSystem();
		await resolve(fileSystem, "./f0");
		for (let i = 0; i < 120; i++) {
			await lstat(fileSystem, path.join(root, `none${i}`, "f"));
		}
		assert.deepStrictEqual(callsOf("readdir"), []);
	});

	it("should not list a directory for files that exist", async () => {
		for (let i = 0; i < 150; i++) write(`exists${i}`);
		const fileSystem = createFileSystem();
		for (let i = 0; i < 150; i++) {
			await lstat(fileSystem, path.join(root, `exists${i}`));
		}
		await settle();
		assert.deepStrictEqual(callsOf("readdir"), []);
	});

	it("should not list a large directory for a few files", async () => {
		const fileSystem = createFileSystem({
			stat: (file, callback) => {
				fs.stat(file, (err, stats) => {
					if (stats) {
						stats.mtimeMs = 0;
						stats.ctimeMs = 0;
						stats.size = 1e6;
					}
					callback(err, stats);
				});
			},
		});
		await warm(fileSystem);
		assert.deepStrictEqual(callsOf("readdir"), []);
	});

	/** @type {{ [when: string]: Overrides[""] }} */
	const unreadable = {
		"it can't be listed": (
			/** @type {string} */ file,
			/** @type {Callback} */ callback,
		) => callback(new Error("EACCES")),
		"listing it throws": () => {
			throw new Error("not implemented");
		},
		"the listing has no names": (file, callback) =>
			callback(null, [Buffer.from("f0.js")]),
	};

	it("should ask for each file when a directory can't be listed", async () => {
		for (const when of Object.keys(unreadable)) {
			const fileSystem = createFileSystem({ readdir: unreadable[when] });
			await warm(fileSystem);
			calls.length = 0;
			assert.strictEqual(await resolve(fileSystem, "./f9"), "f9.js", when);
			assert.ok(callsOf("lstat").includes("f9.ts"), when);
		}
	});

	it("should ask for each file of an unknown file system", async () => {
		const fileSystem = createFileSystem({
			stat: (file, callback) =>
				fs.stat(file, (err, stats) => callback(err, stats && { ...stats })),
		});
		await warm(fileSystem);
		assert.deepStrictEqual(callsOf("readdir"), []);
	});

	it("should not list a missing directory", async () => {
		const fileSystem = createFileSystem();
		for (let i = 0; i < 120; i++) {
			const err = await lstat(fileSystem, path.join(root, "none", `f${i}`));
			assert.strictEqual(err.code, "ENOENT");
		}
		assert.deepStrictEqual(callsOf("readdir"), []);
	});

	listedIt("should ask for a name equal apart from case or form", async () => {
		write("\u03C2.js");
		write("\u03AA\u0301.js");
		write("e\u0301.js");
		const fileSystem = createFileSystem();
		await warm(fileSystem);
		calls.length = 0;
		const names = ["F1.JS", "\u03A3.js", "\u0390.js", "\u00E9.js"];
		for (const name of names) await lstat(fileSystem, path.join(root, name));
		assert.deepStrictEqual(callsOf("lstat"), names);
		assert.strictEqual(
			(await lstat(fileSystem, path.join(root, "\u00E8.js"))).code,
			"ENOENT",
		);
		assert.deepStrictEqual(callsOf("lstat"), names);
	});

	it("should report a missing file like the file system", async () => {
		const file = path.join(root, "none.js");
		const fileSystem = createFileSystem();
		await warm(fileSystem);
		for (const name of ["lstat", "stat"]) {
			const ask = (/** @type {EXPECTED_ANY} */ from) =>
				new Promise((fulfill) => {
					from[name](file, fulfill);
				});
			const actual = await ask(fileSystem);
			const expected = await ask(fs);
			assert.strictEqual(actual.message, expected.message);
			assert.deepStrictEqual({ ...actual }, { ...expected });
		}
	});

	/**
	 * @param {CachedInputFileSystem} fileSystem file system
	 * @param {string} file file
	 * @returns {Promise<EXPECTED_ANY>} the error or the stats
	 */
	const stat = (fileSystem, file) =>
		new Promise((fulfill) => {
			fileSystem.stat(file, (err, stats) => fulfill(err || stats));
		});

	listedIt("should answer `stat` of missing files too", async () => {
		const fileSystem = createFileSystem();
		await warm(fileSystem);
		calls.length = 0;
		assert.strictEqual(
			(await stat(fileSystem, path.join(root, "none.js"))).code,
			"ENOENT",
		);
		assert.deepStrictEqual(calls, ["statSync ."]);
		assert.ok((await stat(fileSystem, path.join(root, "f1.js"))).isFile());
		assert.deepStrictEqual(callsOf("stat"), ["f1.js"]);
		write("none2.js");
		assert.ok((await stat(fileSystem, path.join(root, "none2.js"))).isFile());
	});

	listedIt("should list a directory for `stat` alone", async () => {
		const fileSystem = createFileSystem();
		for (let i = 0; i < 120; i++) {
			await stat(fileSystem, path.join(root, `none${i}`));
		}
		await settle();
		assert.deepStrictEqual(callsOf("readdir"), ["."]);
		calls.length = 0;
		await stat(fileSystem, path.join(root, "other"));
		assert.deepStrictEqual(calls, ["statSync ."]);
	});

	it("should report invalid names like the file system", async () => {
		const fileSystem = createFileSystem();
		// Node.js writes it as U+FFFD
		write("x\uD800.js");
		await warm(fileSystem);
		/**
		 * @param {EXPECTED_ANY} from file system
		 * @param {string} method method name
		 * @param {string} file file
		 * @returns {Promise<string | null>} code of the error, thrown or not
		 */
		const ask = (from, method, file) =>
			new Promise((fulfill) => {
				const done = (/** @type {EXPECTED_ANY} */ err) =>
					fulfill(err && err.code);
				try {
					from[method](file, done);
				} catch (err) {
					done(err);
				}
			});
		for (const method of ["lstat", "stat"]) {
			for (const name of ["a\0b", "l".repeat(256), "x\uD800.js"]) {
				const file = path.join(root, name);
				assert.strictEqual(
					await ask(fileSystem, method, file),
					await ask(fs, method, file),
				);
			}
		}
	});

	listedIt("should answer when the file system throws", async () => {
		const sync =
			(/** @type {EXPECTED_ANY} */ method) =>
			(/** @type {string} */ file, /** @type {EXPECTED_ANY} */ callback) => {
				const stats = method(file);
				stats.mtimeMs -= 1e6;
				stats.ctimeMs -= 1e6;
				callback(null, stats);
			};
		const fileSystem = createFileSystem({ stat: sync(fs.statSync) });
		// a directory to list that isn't there
		const missing = path.join(root, "missing");
		for (let i = 0; i < 110; i++) {
			const err = await lstat(fileSystem, path.join(missing, `none${i}`));
			assert.strictEqual(err.code, "ENOENT");
		}
		await warm(fileSystem);
		await slowDown(fileSystem);
		removeDirectory(root);
		const ask = (/** @type {string} */ name) =>
			new Promise((fulfill) => {
				/** @type {EXPECTED_ANY} */
				(fileSystem)[name](
					path.join(root, `${name}.js`),
					(/** @type {EXPECTED_ANY} */ err) => fulfill(err.code),
				);
			});
		assert.deepStrictEqual(await Promise.all([ask("lstat"), ask("stat")]), [
			"ENOENT",
			"ENOENT",
		]);
		// for the cleanup
		fs.mkdirSync(root);
	});

	it("should ask for paths that don't name an entry", async () => {
		const fileSystem = createFileSystem();
		await warm(fileSystem);
		for (const file of [`${root}/`, `${root}/.`, `${root}/..`]) {
			assert.ok((await lstat(fileSystem, file)).isDirectory());
		}
		assert.strictEqual(
			(await lstat(fileSystem, "no-directory")).code,
			"ENOENT",
		);
	});

	it("should pass options on", async () => {
		const stats = await new Promise((fulfill, reject) => {
			/** @type {EXPECTED_ANY} */
			(createFileSystem()).lstat(
				path.join(root, "f0.js"),
				{ bigint: true },
				(
					/** @type {Error | null} */ err,
					/** @type {EXPECTED_ANY} */ result,
				) => (err ? reject(err) : fulfill(result)),
			);
		});
		assert.strictEqual(typeof stats.size, "bigint");
	});

	it("should not list directories without a cache", async () => {
		const fileSystem = createFileSystem({}, 0);
		await warm(fileSystem);
		assert.deepStrictEqual(callsOf("readdir"), []);
	});

	listedIt("should list again after a purge", async () => {
		const fileSystem = createFileSystem();
		await warm(fileSystem);
		fileSystem.purge();
		await warm(fileSystem);
		assert.deepStrictEqual(callsOf("readdir"), [".", "."]);
	});

	listedIt("should drop listings once everything expired", async () => {
		const fileSystem = createFileSystem({}, 50);
		await warm(fileSystem);
		await new Promise((fulfill) => {
			setTimeout(fulfill, 200);
		});
		await warm(fileSystem);
		assert.deepStrictEqual(callsOf("readdir"), [".", "."]);
	});

	it("should use a replaced `lstat`", async () => {
		const fileSystem = createFileSystem();
		await warm(fileSystem);
		const cached = /** @type {EXPECTED_ANY} */ (fileSystem).lstat;
		const wrapped = Object.create(fileSystem);
		wrapped.lstat = (
			/** @type {string} */ file,
			/** @type {Callback} */ callback,
		) =>
			cached(
				file.endsWith("f9.ts") ? path.join(root, "f9.js") : file,
				callback,
			);
		assert.strictEqual(await resolve(wrapped, "./f9"), "f9.ts");
	});

	it("should find a file created in the callback of a missing one", async () => {
		const fileSystem = createFileSystem();
		await warm(fileSystem);
		const stats = await new Promise((fulfill) => {
			/** @type {EXPECTED_ANY} */
			(fileSystem).lstat(path.join(root, "none.js"), () => {
				write("other.js");
				fulfill(lstat(fileSystem, path.join(root, "other.js")));
			});
		});
		assert.ok(stats.isFile());
	});

	it("should find a file with a longer name created in the callback", async () => {
		const fileSystem = createFileSystem();
		await warm(fileSystem);
		const stats = await new Promise((fulfill) => {
			/** @type {EXPECTED_ANY} */
			(fileSystem).lstat(path.join(root, "gen"), () => {
				write("gen.ts");
				fulfill(lstat(fileSystem, path.join(root, "gen.ts")));
			});
		});
		assert.ok(stats.isFile());
	});

	listedIt("should seldom list a directory that keeps changing", async () => {
		const fileSystem = createFileSystem();
		await warm(fileSystem);
		calls.length = 0;
		for (let i = 0; i < 40; i++) {
			write(`new${i}`);
			await lstat(fileSystem, path.join(root, `none${i}`));
			await settle();
		}
		assert.ok(callsOf("readdir").length <= 2);
	});

	it("should pass many missing files", async () => {
		const fileSystem = createFileSystem();
		await warm(fileSystem);
		const extensions = Array.from({ length: 300 }, (_, i) => `.x${i}`);
		assert.strictEqual(
			await resolve(fileSystem, "./f9", [...extensions, ".js"]),
			"f9.js",
		);
	});

	it("should not store what was read before a purge", async () => {
		/** @type {(() => void) | undefined} */
		let release;
		const file = path.join(root, "late.js");
		const fileSystem = createFileSystem({
			lstat: (file, callback) => {
				if (release) return fs.lstat(file, callback);
				release = () =>
					callback(Object.assign(new Error("missing"), { code: "ENOENT" }));
			},
		});
		const first = lstat(fileSystem, file);
		write("late.js");
		fileSystem.purge(file);
		const second = lstat(fileSystem, file);
		/** @type {() => void} */ (release)();
		assert.strictEqual((await first).code, "ENOENT");
		assert.ok((await second).isFile());
		assert.ok((await lstat(fileSystem, file)).isFile());
	});
});
