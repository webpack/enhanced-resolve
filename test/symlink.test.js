"use strict";

const assert = require("assert");
const fs = require("fs");

const { platform } = require("os");
const path = require("path");
const { Volume } = require("memfs");
const resolve = require("../");
const { afterEach, beforeEach, describe, it } = require("./_runner");

const tempPath = path.join(__dirname, "temp");

/**
 * `fs.rmSync` needs Node.js 14.14, older runtimes run this suite too.
 * @param {string} target file or directory to remove
 */
const remove = (target) => {
	if (fs.lstatSync(target).isDirectory()) {
		for (const name of fs.readdirSync(target)) {
			remove(path.join(target, name));
		}
		fs.rmdirSync(target);
	} else {
		fs.unlinkSync(target);
	}
};

describe("symlink", () => {
	let isAdmin = true;
	try {
		fs.mkdirSync(tempPath);
		fs.symlinkSync(
			path.join(__dirname, "..", "lib", "index.js"),
			path.join(tempPath, "test"),
			"file",
		);
		fs.symlinkSync(
			path.join(__dirname, "..", "lib"),
			path.join(tempPath, "test2"),
			"dir",
		);
	} catch (_err) {
		isAdmin = false;
	}
	try {
		fs.unlinkSync(path.join(tempPath, "test"));
	} catch (_err) {
		isAdmin = false;
	}
	try {
		fs.unlinkSync(path.join(tempPath, "test2"));
	} catch (_err) {
		isAdmin = false;
	}
	try {
		fs.rmdirSync(tempPath);
	} catch (_err) {
		isAdmin = false;
	}

	if (isAdmin) {
		// PR #150: Detect Windows and preserve current working directory.
		const isWindows = platform() === "win32";
		const oldCWD = (isWindows && process.cwd()) || "";

		beforeEach(() => {
			// Create some cool symlinks
			try {
				fs.mkdirSync(tempPath);
				fs.symlinkSync(
					path.join(__dirname, "..", "lib", "index.js"),
					path.join(tempPath, "index.js"),
					"file",
				);
				fs.symlinkSync(
					path.join(__dirname, "..", "lib"),
					path.join(tempPath, "lib"),
					"dir",
				);
				fs.symlinkSync(
					path.join(__dirname, ".."),
					path.join(tempPath, "this"),
					"dir",
				);
				fs.symlinkSync(
					path.join(tempPath, "this"),
					path.join(tempPath, "that"),
					"dir",
				);
				fs.symlinkSync(
					path.join("..", "..", "lib", "index.js"),
					path.join(tempPath, "node.relative.js"),
					"file",
				);
				fs.symlinkSync(
					path.join(".", "node.relative.js"),
					path.join(tempPath, "node.relative.sym.js"),
					"file",
				);
				// PR #150: Set the current working directory so that tests will fail if changes get reverted.
				if (isWindows) {
					process.chdir(path.join(tempPath, "that"));
				}
			} catch (_err) {
				// ignore the failure
			}
		});

		afterEach(() => {
			// PR #150: Restore the original working directory.
			if (isWindows) {
				process.chdir(oldCWD);
			}
			fs.unlinkSync(path.join(tempPath, "index.js"));
			fs.unlinkSync(path.join(tempPath, "node.relative.js"));
			fs.unlinkSync(path.join(tempPath, "node.relative.sym.js"));
			fs.unlinkSync(path.join(tempPath, "lib"));
			fs.unlinkSync(path.join(tempPath, "this"));
			fs.unlinkSync(path.join(tempPath, "that"));
			fs.rmdirSync(tempPath);
		});

		const resolveWithoutSymlinks = resolve.create({
			symlinks: false,
		});
		const resolveSyncWithoutSymlinks = resolve.create.sync({
			symlinks: false,
		});

		for (const pathToIt of [
			[tempPath, "./index.js", "with a symlink to a file"],
			[tempPath, "./node.relative.js", "with a relative symlink to a file"],
			[
				tempPath,
				"./node.relative.sym.js",
				"with a relative symlink to a symlink to a file",
			],
			[tempPath, "./lib/index.js", "with a symlink to a directory 1"],
			[tempPath, "./this/lib/index.js", "with a symlink to a directory 2"],
			[
				tempPath,
				"./this/test/temp/index.js",
				"with multiple symlinks in the path 1",
			],
			[
				tempPath,
				"./this/test/temp/lib/index.js",
				"with multiple symlinks in the path 2",
			],
			[
				tempPath,
				"./this/test/temp/this/lib/index.js",
				"with multiple symlinks in the path 3",
			],
			[
				tempPath,
				"./that/lib/index.js",
				"with a symlink to a directory 2 (chained)",
			],
			[
				tempPath,
				"./that/test/temp/index.js",
				"with multiple symlinks in the path 1 (chained)",
			],
			[
				tempPath,
				"./that/test/temp/lib/index.js",
				"with multiple symlinks in the path 2 (chained)",
			],
			[
				tempPath,
				"./that/test/temp/that/lib/index.js",
				"with multiple symlinks in the path 3 (chained)",
			],
			[
				path.join(tempPath, "lib"),
				"./index.js",
				"with symlinked directory as context 1",
			],
			[
				path.join(tempPath, "this"),
				"./lib/index.js",
				"with symlinked directory as context 2",
			],
			[
				path.join(tempPath, "this"),
				"./test/temp/lib/index.js",
				"with symlinked directory as context and in path",
			],
			[
				path.join(tempPath, "this", "lib"),
				"./index.js",
				"with symlinked directory in context path",
			],
			[
				path.join(tempPath, "this", "test"),
				"./temp/index.js",
				"with symlinked directory in context path and symlinked file",
			],
			[
				path.join(tempPath, "this", "test"),
				"./temp/lib/index.js",
				"with symlinked directory in context path and symlinked directory",
			],
			[
				path.join(tempPath, "that"),
				"./lib/index.js",
				"with symlinked directory as context 2 (chained)",
			],
			[
				path.join(tempPath, "that"),
				"./test/temp/lib/index.js",
				"with symlinked directory as context and in path (chained)",
			],
			[
				path.join(tempPath, "that", "lib"),
				"./index.js",
				"with symlinked directory in context path (chained)",
			],
			[
				path.join(tempPath, "that", "test"),
				"./temp/index.js",
				"with symlinked directory in context path and symlinked file (chained)",
			],
			[
				path.join(tempPath, "that", "test"),
				"./temp/lib/index.js",
				"with symlinked directory in context path and symlinked directory (chained)",
			],
		]) {
			it(`should resolve symlink to itself ${pathToIt[2]}`, (t, done) => {
				resolve(pathToIt[0], pathToIt[1], (err, filename) => {
					if (err) return done(err);
					assert.notStrictEqual(filename, undefined);
					assert.strictEqual(typeof filename, "string");
					assert.deepStrictEqual(
						filename,
						path.join(__dirname, "..", "lib", "index.js"),
					);

					resolveWithoutSymlinks(pathToIt[0], pathToIt[1], (err, filename) => {
						if (err) return done(err);
						assert.strictEqual(typeof filename, "string");
						assert.deepStrictEqual(
							filename,
							path.resolve(pathToIt[0], pathToIt[1]),
						);
						done();
					});
				});
			});

			it(`should resolve symlink to itself sync ${pathToIt[2]}`, () => {
				let filename = resolve.sync(pathToIt[0], pathToIt[1]);
				assert.notStrictEqual(filename, undefined);
				assert.strictEqual(typeof filename, "string");
				assert.deepStrictEqual(
					filename,
					path.join(__dirname, "..", "lib", "index.js"),
				);

				filename = resolveSyncWithoutSymlinks(pathToIt[0], pathToIt[1]);

				assert.strictEqual(typeof filename, "string");
				assert.deepStrictEqual(
					filename,
					path.resolve(pathToIt[0], pathToIt[1]),
				);
			});
		}

		describe("with a relative symlink whose parent is reached through other symlinks", () => {
			// real/deep/dir/link.js -> ../../file.js, alias -> real/deep, entry -> alias/dir
			const nestedPath = path.join(__dirname, "temp-nested-symlinks");
			const expected = path.join(nestedPath, "real", "file.js");

			beforeEach(() => {
				fs.mkdirSync(path.join(nestedPath, "real", "deep", "dir"), {
					recursive: true,
				});
				fs.writeFileSync(expected, "");
				fs.symlinkSync(
					path.join("real", "deep"),
					path.join(nestedPath, "alias"),
					"dir",
				);
				fs.symlinkSync(
					path.join("alias", "dir"),
					path.join(nestedPath, "entry"),
					"dir",
				);
				fs.symlinkSync(
					path.join("..", "..", "file.js"),
					path.join(nestedPath, "real", "deep", "dir", "link.js"),
					"file",
				);
			});

			afterEach(() => {
				fs.unlinkSync(path.join(nestedPath, "real", "deep", "dir", "link.js"));
				fs.unlinkSync(path.join(nestedPath, "entry"));
				fs.unlinkSync(path.join(nestedPath, "alias"));
				fs.unlinkSync(expected);
				fs.rmdirSync(path.join(nestedPath, "real", "deep", "dir"));
				fs.rmdirSync(path.join(nestedPath, "real", "deep"));
				fs.rmdirSync(path.join(nestedPath, "real"));
				fs.rmdirSync(nestedPath);
			});

			it("should resolve to the real file", (t, done) => {
				resolve(nestedPath, "./entry/link.js", (err, filename) => {
					if (err) return done(err);
					assert.strictEqual(filename, expected);
					done();
				});
			});

			it("should resolve to the real file sync", () => {
				assert.strictEqual(
					resolve.sync(nestedPath, "./entry/link.js"),
					expected,
				);
			});
		});

		// Windows joins `..` in a link target lexically, POSIX follows the link
		describe("with a link target that goes up through another symlink", () => {
			// One directory per case: the default resolver caches the file system
			const root = path.join(__dirname, "temp-up-symlinks");
			/** @type {[string, string, string, string[], string[], [string, string][]][]} */
			const cases = [
				// name, request, expected, dirs, files, links (link -> target)
				[
					"a target that leaves a linked directory",
					"l/f.js",
					"a/f.js",
					["a/c"],
					["f.js", "a/f.js"],
					[
						["l0", "a/c"],
						["l", "l0/.."],
					],
				],
				[
					"a file target that leaves a linked directory",
					"l",
					"deep/f.js",
					["deep/er"],
					["f.js", "deep/f.js"],
					[
						["s", "deep/er"],
						["l", "s/../f.js"],
					],
				],
				[
					"a target in a linked directory",
					"e/l",
					"x/y/f.js",
					["a/b", "x/y/z"],
					["x/y/f.js", "a/f.js"],
					[
						["a/b/s", "../../x/y/z"],
						["a/b/l", "s/../f.js"],
						["e", "a/b"],
					],
				],
				[
					"an absolute target followed by a link that goes up",
					"l",
					"deep/f.js",
					["deep/er"],
					["f.js", "deep/f.js"],
					[
						["s", "<root>/deep/er"],
						["l", "s/../f.js"],
					],
				],
				[
					"a target that would re-enter itself if joined lexically",
					"a/f.js",
					"x/a/b/f.js",
					["x/y", "x/a/b"],
					["x/a/b/f.js"],
					[
						["s", "x/y"],
						["a", "s/../a/b"],
					],
				],
			];

			if (isWindows) return;

			for (const [
				i,
				[name, request, expected, dirs, files, links],
			] of cases.entries()) {
				const upPath = path.join(root, String(i));
				describe(name, () => {
					beforeEach(() => {
						fs.mkdirSync(upPath, { recursive: true });
						for (const dir of dirs) {
							fs.mkdirSync(path.join(upPath, dir), { recursive: true });
						}
						for (const file of files) {
							fs.writeFileSync(path.join(upPath, file), "");
						}
						for (const [link, target] of links) {
							fs.symlinkSync(
								target.replace("<root>", upPath),
								path.join(upPath, link),
							);
						}
					});

					afterEach(() => {
						remove(root);
					});

					it("should resolve like the file system", (t, done) => {
						resolve(upPath, `./${request}`, (err, filename) => {
							if (err) return done(err);
							assert.strictEqual(filename, path.join(upPath, expected));
							done();
						});
					});

					it("should resolve like the file system sync", () => {
						assert.strictEqual(
							resolve.sync(upPath, `./${request}`),
							path.join(upPath, expected),
						);
					});
				});
			}
		});

		describe("with a main field pointing at a link to its own package", () => {
			const selfPath = path.join(__dirname, "temp-self-symlink");
			const pkgPath = path.join(selfPath, "node_modules", "pkg");

			beforeEach(() => {
				fs.mkdirSync(pkgPath, { recursive: true });
				fs.writeFileSync(
					path.join(pkgPath, "package.json"),
					JSON.stringify({ module: "./self", main: "./self" }),
				);
				fs.symlinkSync(".", path.join(pkgPath, "self"));
			});

			afterEach(() => {
				remove(selfPath);
			});

			it("should fail without following the link again", (t, done) => {
				const resolver = resolve.create({
					mainFields: ["module", "main"],
				});
				resolver(selfPath, "pkg", (err) => {
					assert.ok(err);
					assert.ok(/Can't resolve 'pkg'/.test(err.message), err.message);
					done();
				});
			});
		});
	} else {
		it("cannot test symlinks because we have no permission to create them", () => {
			// Nothing
		});
	}
});

describe("symlink loop", () => {
	it("should fail a link that goes up through itself", () => {
		// memfs joins `l/../f.js` lexically, so `stat` finds the file; the OS
		// reports ELOOP for it
		const fileSystem = Volume.fromJSON({ "/p/f.js": "" });
		fileSystem.symlinkSync("l/../f.js", "/p/l");
		const resolver = resolve.ResolverFactory.createResolver({
			// @ts-expect-error for tests
			fileSystem,
			useSyncFileSystemCalls: true,
		});
		assert.throws(
			() => resolver.resolveSync({}, "/p", "./l"),
			/Can't resolve '\.\/l'/,
		);
	});
});

describe("symlink target with a parent segment", () => {
	it("should record the links it follows as file dependencies", (t, done) => {
		// memfs joins `s/../f.js` lexically, so `/p/f.js` must exist to find `l`
		const fileSystem = Volume.fromJSON({
			"/p/x/y/.keep": "",
			"/p/x/f.js": "",
			"/p/f.js": "",
		});
		fileSystem.symlinkSync("x/y", "/p/s");
		fileSystem.symlinkSync("s/../f.js", "/p/l");
		// memfs 3 (the legacy Node.js jobs) stores link targets as absolute paths
		if (fileSystem.readlinkSync("/p/l") !== "s/../f.js") return done();
		const resolver = resolve.ResolverFactory.createResolver({
			// @ts-expect-error for tests
			fileSystem,
		});
		const fileDependencies = new Set();
		resolver.resolve({}, "/p", "./l", { fileDependencies }, (err, result) => {
			if (err) return done(err);
			assert.strictEqual(result, "/p/x/f.js");
			assert.ok(fileDependencies.has("/p/s"));
			done();
		});
	});

	it("should keep a backslash in a POSIX link target", () => {
		if (process.platform === "win32") return;
		const fileSystem = Volume.fromJSON({ "/p/a\\b/.keep": "", "/p/f.js": "" });
		fileSystem.symlinkSync("a\\b/../f.js", "/p/l");
		if (fileSystem.readlinkSync("/p/l") !== "a\\b/../f.js") return;
		const resolver = resolve.ResolverFactory.createResolver({
			// @ts-expect-error for tests
			fileSystem,
			useSyncFileSystemCalls: true,
		});
		assert.strictEqual(resolver.resolveSync({}, "/p", "./l"), "/p/f.js");
	});

	it("should keep a POSIX name that looks like a drive", () => {
		if (process.platform === "win32") return;
		const fileSystem = Volume.fromJSON({ "/p/C:/.keep": "", "/p/f.js": "" });
		fileSystem.symlinkSync("./C:/../f.js", "/p/l");
		if (fileSystem.readlinkSync("/p/l") !== "./C:/../f.js") return;
		const resolver = resolve.ResolverFactory.createResolver({
			// @ts-expect-error for tests
			fileSystem,
			useSyncFileSystemCalls: true,
		});
		assert.strictEqual(resolver.resolveSync({}, "/p", "./l"), "/p/f.js");
	});
});

describe("SymlinkPlugin errors", () => {
	const SymlinkPlugin = require("../lib/SymlinkPlugin");

	it("should pass on an error of the request with the real path", (t, done) => {
		const fileSystem = Volume.fromJSON({ "/p/f.js": "" });
		fileSystem.symlinkSync("/p/f.js", "/p/l");
		const resolver = resolve.ResolverFactory.createResolver({
			// @ts-expect-error for tests
			fileSystem,
			useSyncFileSystemCalls: true,
		});
		const source = resolver.ensureHook("linkSource");
		resolver
			.ensureHook("linkTarget")
			.tapAsync("Fail", (request, resolveContext, callback) =>
				callback(new Error(`failed ${request.path}`)),
			);
		new SymlinkPlugin("linkSource", "linkTarget").apply(resolver);
		source.callAsync({ path: "/p/l" }, {}, (err) => {
			assert.ok(err);
			assert.strictEqual(err.message, "failed /p/f.js");
			done();
		});
	});
});

describe("SymlinkPlugin with lstat", () => {
	const names = ["stat", "lstat", "readlink", "readFile", "readdir"];

	/**
	 * @typedef {(file: string, ...args: unknown[]) => unknown} Method
	 */

	/**
	 * @param {InstanceType<typeof Volume>} volume file system to wrap
	 * @param {string[]} calls receives `<method> <path>` per call
	 * @param {string[]=} omit methods left out of the wrapper
	 * @returns {Record<string, Method>} wrapper
	 */
	const record = (volume, calls, omit = []) => {
		/** @type {Record<string, Method>} */
		const wrapper = {};
		const methods = /** @type {Record<string, Method>} */ (
			/** @type {unknown} */ (volume)
		);
		for (const name of names) {
			if (omit.includes(name)) continue;
			for (const method of [name, `${name}Sync`]) {
				wrapper[method] = (file, ...args) => {
					calls.push(`${name} ${file}`);
					return methods[method].call(volume, file, ...args);
				};
			}
		}
		return wrapper;
	};

	/**
	 * @param {string[]} calls recorded calls
	 * @param {string} file path
	 * @returns {string[]} calls on that path
	 */
	const callsOn = (calls, file) =>
		calls.filter((call) => call.endsWith(` ${file}`));

	it("should read a file that isn't a link with one cached lstat", (t, done) => {
		const calls = [];
		const fileSystem = new resolve.CachedInputFileSystem(
			// @ts-expect-error for tests
			record(Volume.fromJSON({ "/p/f.js": "" }), calls),
			4000,
		);
		const resolver = resolve.ResolverFactory.createResolver({
			fileSystem,
			extensions: [".js"],
		});
		const fileDependencies = new Set();
		resolver.resolve({}, "/p", "./f", { fileDependencies }, (err, result) => {
			if (err) return done(err);
			assert.strictEqual(result, "/p/f.js");
			assert.deepStrictEqual(callsOn(calls, "/p/f.js"), ["lstat /p/f.js"]);
			assert.deepStrictEqual(
				calls.filter((call) => call.startsWith("readlink ")),
				["readlink /p", "readlink /"],
			);
			assert.ok(fileDependencies.has("/p/f.js"));
			done();
		});
	});

	it("should follow a link to a file", (t, done) => {
		const calls = [];
		const volume = Volume.fromJSON({ "/p/f.js": "" });
		volume.symlinkSync("/p/f.js", "/p/l.js");
		const fileSystem = new resolve.CachedInputFileSystem(
			// @ts-expect-error for tests
			record(volume, calls),
			4000,
		);
		const resolver = resolve.ResolverFactory.createResolver({ fileSystem });
		resolver.resolve({}, "/p", "./l.js", {}, (err, result) => {
			if (err) return done(err);
			assert.strictEqual(result, "/p/f.js");
			assert.deepStrictEqual(callsOn(calls, "/p/l.js"), [
				"lstat /p/l.js",
				"stat /p/l.js",
				"readlink /p/l.js",
			]);
			done();
		});
	});

	it("should fail a link to a directory where a file is expected", () => {
		const volume = Volume.fromJSON({ "/p/d/.keep": "" });
		volume.symlinkSync("/p/d", "/p/l.js");
		const resolver = resolve.ResolverFactory.createResolver({
			// @ts-expect-error for tests
			fileSystem: record(volume, []),
			useSyncFileSystemCalls: true,
			mainFiles: [],
		});
		assert.throws(
			() => resolver.resolveSync({}, "/p", "./l.js"),
			/Can't resolve '\.\/l\.js'/,
		);
	});

	it("should follow a link with a file system without lstat", () => {
		const calls = [];
		const volume = Volume.fromJSON({ "/p/f.js": "" });
		volume.symlinkSync("/p/f.js", "/p/l.js");
		const resolver = resolve.ResolverFactory.createResolver({
			// @ts-expect-error for tests
			fileSystem: record(volume, calls, ["lstat"]),
			useSyncFileSystemCalls: true,
		});
		assert.strictEqual(resolver.resolveSync({}, "/p", "./l.js"), "/p/f.js");
		assert.deepStrictEqual(callsOn(calls, "/p/l.js"), [
			"stat /p/l.js",
			"readlink /p/l.js",
		]);
	});

	it("should follow a link when lstat doesn't tell links apart", () => {
		const calls = [];
		const volume = Volume.fromJSON({ "/p/f.js": "" });
		volume.symlinkSync("/p/f.js", "/p/l.js");
		const fileSystem = record(volume, calls);
		/**
		 * @param {string} file path
		 * @returns {{ isFile: () => boolean, isDirectory: () => boolean }} stats
		 */
		fileSystem.lstatSync = (file) => {
			calls.push(`lstat ${file}`);
			const stat = volume.statSync(file);
			return {
				isFile: () => stat.isFile(),
				isDirectory: () => stat.isDirectory(),
			};
		};
		const resolver = resolve.ResolverFactory.createResolver({
			// @ts-expect-error for tests
			fileSystem,
			useSyncFileSystemCalls: true,
		});
		assert.strictEqual(resolver.resolveSync({}, "/p", "./l.js"), "/p/f.js");
		assert.deepStrictEqual(callsOn(calls, "/p/l.js"), [
			"lstat /p/l.js",
			"stat /p/l.js",
			"lstat /p/l.js",
			"readlink /p/l.js",
		]);
	});
	it("should read a file with stat when lstat fails on it", () => {
		const calls = [];
		const volume = Volume.fromJSON({ "/p/f.js": "" });
		const fileSystem = record(volume, calls);
		/**
		 * @param {string} file path
		 * @returns {never} never
		 */
		fileSystem.lstatSync = (file) => {
			calls.push(`lstat ${file}`);
			const err = /** @type {NodeJS.ErrnoException} */ (
				new Error(`ENOSYS: function not implemented, lstat '${file}'`)
			);
			err.code = "ENOSYS";
			throw err;
		};
		const resolver = resolve.ResolverFactory.createResolver({
			// @ts-expect-error for tests
			fileSystem,
			useSyncFileSystemCalls: true,
		});
		assert.strictEqual(resolver.resolveSync({}, "/p", "./f.js"), "/p/f.js");
		assert.deepStrictEqual(callsOn(calls, "/p/f.js"), [
			"lstat /p/f.js",
			"stat /p/f.js",
			"lstat /p/f.js",
			"readlink /p/f.js",
		]);
	});

	it("should read a file with stat when lstat returns nothing", () => {
		const volume = Volume.fromJSON({ "/p/f.js": "" });
		const fileSystem = record(volume, []);
		fileSystem.lstatSync = () => undefined;
		const resolver = resolve.ResolverFactory.createResolver({
			// @ts-expect-error for tests
			fileSystem,
			useSyncFileSystemCalls: true,
		});
		assert.strictEqual(resolver.resolveSync({}, "/p", "./f.js"), "/p/f.js");
	});

	it("should miss a file that lstat doesn't find without calling stat", () => {
		const calls = [];
		const resolver = resolve.ResolverFactory.createResolver({
			// @ts-expect-error for tests
			fileSystem: record(Volume.fromJSON({ "/p/f.js": "" }), calls),
			useSyncFileSystemCalls: true,
			extensions: [".ts", ".js"],
		});
		assert.strictEqual(resolver.resolveSync({}, "/p", "./f"), "/p/f.js");
		assert.deepStrictEqual(callsOn(calls, "/p/f.ts"), ["lstat /p/f.ts"]);
	});
});
