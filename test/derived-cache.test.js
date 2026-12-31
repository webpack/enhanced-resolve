"use strict";

const assert = require("assert");
const { Volume } = require("memfs");
const { CachedInputFileSystem, ResolverFactory } = require("../lib");
const SyncAsyncFileSystemDecorator = require("../lib/SyncAsyncFileSystemDecorator");
const { getDerivedCache } = require("../lib/util/derivedCache");
const { describe, it } = require("./_runner");

// eslint-disable-next-line jsdoc/reject-any-type
/** @typedef {any} EXPECTED_ANY */

const FROM = "/app/src/a/b";

/**
 * @returns {import("memfs").Volume} volume with a project
 */
const createVolume = () =>
	Volume.fromJSON({
		"/app/package.json": '{"name":"app"}',
		"/app/src/a/b/one.js": "",
		"/app/src/a/b/two.js": "",
		"/app/src/a/b/c/four.js": "",
		"/app/src/a/three.js": "",
		"/other/a/b/one.js": "",
		"/other/a/b/two.js": "",
	});

/**
 * @param {import("memfs").Volume} volume volume
 * @param {number=} duration cache duration
 * @returns {{ fileSystem: EXPECTED_ANY, calls: string[] }} cached file system and the calls that got to the volume
 */
const createFileSystem = (volume, duration = 60000) => {
	/** @type {string[]} */
	const calls = [];
	/** @type {EXPECTED_ANY} */
	const raw = {};
	// No `lstat`: the one of memfs 3 (the legacy Node.js jobs) doesn't follow a
	// link in a parent directory
	for (const name of ["stat", "readlink", "readFile", "readdir"]) {
		for (const method of [name, `${name}Sync`]) {
			raw[method] = (/** @type {EXPECTED_ANY[]} */ ...args) => {
				calls.push(`${name} ${args[0]}`);
				return /** @type {EXPECTED_ANY} */ (volume)[method](...args);
			};
		}
	}
	return { fileSystem: new CachedInputFileSystem(raw, duration), calls };
};

for (const useSyncFileSystemCalls of [false, true]) {
	describe(`derived cache (${useSyncFileSystemCalls ? "sync" : "async"})`, () => {
		/**
		 * @param {EXPECTED_ANY} fileSystem file system
		 * @param {EXPECTED_ANY=} options resolve options
		 * @returns {(from: string, request: string) => Promise<{ path: string, root: string | undefined, files: string[], missing: string[] }>} resolve function
		 */
		const createResolve = (fileSystem, options) => {
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				useSyncFileSystemCalls,
				extensions: [".js"],
				...options,
			});
			return (from, request) =>
				new Promise((resolve, reject) => {
					const fileDependencies = new Set();
					const missingDependencies = new Set();
					resolver.resolve(
						{},
						from,
						request,
						{ fileDependencies, missingDependencies },
						(err, path, result) => {
							if (err) return reject(err);
							resolve({
								path: /** @type {string} */ (path),
								root: /** @type {EXPECTED_ANY} */ (result).descriptionFileRoot,
								files: [...fileDependencies].sort(),
								missing: [...missingDependencies].sort(),
							});
						},
					);
				});
		};

		it("should report the same dependencies when the walk is cached", async () => {
			const { fileSystem } = createFileSystem(createVolume());
			const resolve = createResolve(fileSystem);
			for (const [from, request] of [
				[FROM, "./one"],
				[FROM, "../three"],
				[`${FROM}/c`, "./four"],
				[`${FROM}/c`, "../two"],
			]) {
				const cold = await createResolve(
					createFileSystem(createVolume()).fileSystem,
				)(from, request);
				assert.deepStrictEqual(await resolve(from, request), cold);
				assert.deepStrictEqual(await resolve(from, request), cold);
			}
		});

		it("should read ancestors of a directory once", async () => {
			const { fileSystem, calls } = createFileSystem(createVolume());
			const resolve = createResolve(fileSystem);
			await resolve(FROM, "./one");
			const lookups = calls.length;
			await resolve(FROM, "./two");
			assert.deepStrictEqual(
				calls.slice(lookups).filter((call) => !call.includes("two")),
				[],
			);
		});

		for (const exact of [false, true]) {
			it(`should see a new description file after a purge (exact: ${exact})`, async () => {
				const volume = createVolume();
				const { fileSystem } = createFileSystem(volume);
				const resolve = createResolve(fileSystem);
				await resolve(FROM, "./one");
				assert.strictEqual((await resolve(FROM, "./one")).root, "/app");
				volume.writeFileSync("/app/src/package.json", "{}");
				fileSystem.purge("/app/src/package.json", { exact });
				assert.strictEqual((await resolve(FROM, "./one")).root, "/app/src");
				volume.unlinkSync("/app/src/package.json");
				fileSystem.purge("/app/src/package.json", { exact });
				assert.strictEqual((await resolve(FROM, "./one")).root, "/app");
			});

			it(`should see a new link after a purge (exact: ${exact})`, async () => {
				const volume = createVolume();
				const { fileSystem } = createFileSystem(volume);
				const resolve = createResolve(fileSystem);
				await resolve(FROM, "./one");
				await resolve(FROM, "./one");
				volume.renameSync("/app/src/a", "/app/src/old");
				volume.symlinkSync("/other/a", "/app/src/a");
				fileSystem.purge("/app/src/a", { exact });
				assert.strictEqual(
					(await resolve(FROM, "./one")).path,
					"/other/a/b/one.js",
				);
			});
		}

		it("should not outlive expired results", async () => {
			const volume = createVolume();
			const { fileSystem } = createFileSystem(volume, 100);
			const resolve = createResolve(fileSystem);
			await resolve(FROM, "./one");
			await resolve(FROM, "./one");
			volume.writeFileSync("/app/src/package.json", "{}");
			volume.renameSync("/app/src/a", "/app/src/old");
			volume.symlinkSync("/other/a", "/app/src/a");
			await new Promise((resolve) => {
				setTimeout(resolve, 300);
			});
			assert.strictEqual(
				(await resolve(FROM, "./one")).path,
				"/other/a/b/one.js",
			);
			assert.strictEqual(
				(await resolve("/app/src", "./old/three")).root,
				"/app/src",
			);
		});

		/**
		 * @param {EXPECTED_ANY} volume volume
		 * @param {string} name method name
		 * @param {string} path path
		 * @param {() => void} fn called once, before the path is read
		 */
		const beforeRead = (volume, name, path, fn) => {
			const method = useSyncFileSystemCalls ? `${name}Sync` : name;
			const original = volume[method];
			volume[method] = (/** @type {EXPECTED_ANY[]} */ ...args) => {
				if (args[0] === path) {
					volume[method] = original;
					fn();
				}
				return original.apply(volume, args);
			};
		};

		it("should not keep a walk that started before a purge", async () => {
			const volume = createVolume();
			const { fileSystem } = createFileSystem(volume);
			const resolve = createResolve(fileSystem);
			beforeRead(volume, "readFile", "/app/package.json", () => {
				volume.writeFileSync("/app/src/package.json", "{}");
				fileSystem.purge();
			});
			await resolve(FROM, "./one");
			assert.strictEqual((await resolve(FROM, "./two")).root, "/app/src");
		});

		// The async reads of one path are all pending at the time of the purge
		if (useSyncFileSystemCalls) {
			it("should not keep links that were read before a purge", async () => {
				const volume = createVolume();
				const { fileSystem } = createFileSystem(volume);
				const resolve = createResolve(fileSystem);
				beforeRead(volume, "readlink", "/app", () => {
					volume.renameSync("/app/src/a", "/app/src/old");
					volume.symlinkSync("/other/a", "/app/src/a");
					fileSystem.purge();
				});
				await resolve(FROM, "./one");
				assert.strictEqual(
					(await resolve(FROM, "./two")).path,
					"/other/a/b/two.js",
				);
			});
		}

		it("should call a readlink that replaced the cached one", async () => {
			const { fileSystem } = createFileSystem(createVolume());
			const resolve = createResolve(fileSystem);
			await resolve(FROM, "./one");
			const name = useSyncFileSystemCalls ? "readlinkSync" : "readlink";
			const original = fileSystem[name];
			/** @type {string[]} */
			const called = [];
			fileSystem[name] = (/** @type {EXPECTED_ANY[]} */ ...args) => {
				called.push(args[0]);
				return original(...args);
			};
			await resolve(FROM, "./one");
			await resolve(FROM, "./one");
			assert.ok(called.includes("/app/src"));
		});

		it("should not share walks with a description file name in a subdirectory", async () => {
			const volume = createVolume();
			volume.writeFileSync("/app/src/package.json", "{}");
			const nested = { descriptionFiles: ["src/package.json"] };
			for (const nestedFirst of [true, false]) {
				const { fileSystem } = createFileSystem(volume);
				const results = [
					["/app/other/z", nested, "/app"],
					[FROM, undefined, "/app/src"],
				];
				volume.mkdirSync("/app/other/z", { recursive: true });
				volume.writeFileSync("/app/other/z/one.js", "");
				if (!nestedFirst) results.reverse();
				for (const [from, options, root] of results) {
					const resolve = createResolve(fileSystem, options);
					assert.strictEqual(
						(await resolve(/** @type {string} */ (from), "./one")).root,
						root,
					);
				}
			}
		});

		it("should not share walks from a directory that is not normalized", async () => {
			const volume = createVolume();
			volume.writeFileSync("/app/.package.json", "{}");
			for (const [from, options] of [
				["/app/src/../src/a", undefined],
				["/app/src/a/b/../..", undefined],
				["/app//src/a", undefined],
				["/app/.\\x/a", undefined],
				["/app/src/.", { descriptionFiles: [".package.json"] }],
			]) {
				const { fileSystem } = createFileSystem(volume);
				const resolve = createResolve(fileSystem, options);
				await resolve(/** @type {string} */ (from), "/app/src/a/three");
				for (const file of ["/app/src/a/three", "/app/src/a/b/one"]) {
					const fresh = createResolve(
						createFileSystem(volume).fileSystem,
						options,
					);
					assert.deepStrictEqual(
						await resolve("/app/src", file),
						await fresh("/app/src", file),
					);
				}
			}
		});

		it("should read ancestors again when they are dropped while the file is read", async () => {
			const volume = createVolume();
			const { fileSystem } = createFileSystem(volume, 100);
			const resolve = createResolve(fileSystem);
			const { now } = Date;
			let time = now();
			Date.now = () => time;
			try {
				await resolve(FROM, "./one");
				await resolve(FROM, "./one");
				volume.renameSync("/app/src/a", "/app/src/old");
				volume.symlinkSync("/other/a", "/app/src/a");
				const name = useSyncFileSystemCalls ? "readlinkSync" : "readlink";
				const original = /** @type {EXPECTED_ANY} */ (volume)[name];
				/** @type {EXPECTED_ANY} */
				(volume)[name] = (/** @type {EXPECTED_ANY[]} */ ...args) => {
					if (args[0] === `${FROM}/two.js`) {
						// Only the sync mode checks the time on each call
						if (useSyncFileSystemCalls) time += 200;
						else fileSystem.purge();
					}
					return original.apply(volume, args);
				};
				assert.strictEqual(
					(await resolve(FROM, "./two")).path,
					"/other/a/b/two.js",
				);
			} finally {
				Date.now = now;
			}
		});

		it("should keep the description file a plugin set on the request", async () => {
			const volume = createVolume();
			volume.writeFileSync("/app/src/package.json", "{}");
			const { fileSystem } = createFileSystem(volume);
			const plain = createResolve(fileSystem);
			await plain("/app/src/a", "./b/one");
			for (const [descriptionFileRoot, expected] of [
				["/app/src/a", "/app/src/a"],
				["/app/src", "/app/src"],
				["/app", "/app/src"],
			]) {
				const data = { name: descriptionFileRoot };
				/** @type {EXPECTED_ANY} */
				let seen;
				const resolve = createResolve(fileSystem, {
					plugins: [
						(/** @type {EXPECTED_ANY} */ resolver) => {
							resolver
								.getHook("normal-resolve")
								.tap("Test", (/** @type {EXPECTED_ANY} */ request) => {
									request.descriptionFileRoot = descriptionFileRoot;
									request.descriptionFilePath = `${descriptionFileRoot}/package.json`;
									request.descriptionFileData = data;
								});
							resolver
								.getHook("described-relative")
								.tap("Test", (/** @type {EXPECTED_ANY} */ request) => {
									seen = request;
								});
						},
					],
				});
				await resolve(FROM, "./one");
				assert.strictEqual(seen.descriptionFileRoot, expected);
				assert.strictEqual(
					seen.descriptionFileData === data,
					descriptionFileRoot === expected,
				);
			}
		});
	});
}

describe("derived cache of a sync file system", () => {
	it("should belong to the readJsonSync the decorator calls", () => {
		const { fileSystem } = createFileSystem(createVolume());
		const { fileSystem: other } = createFileSystem(createVolume());
		const decorated = new SyncAsyncFileSystemDecorator(fileSystem);
		const derivedCache = getDerivedCache(decorated.readJson);
		assert.ok(derivedCache);
		fileSystem.readJsonSync = other.readJsonSync;
		assert.strictEqual(getDerivedCache(decorated.readJson), derivedCache);
	});
});
