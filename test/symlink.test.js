"use strict";

const assert = require("assert");
const fs = require("fs");

const { platform } = require("os");
const path = require("path");
const resolve = require("../");
const { afterEach, beforeEach, describe, it } = require("./_runner");

const tempPath = path.join(__dirname, "temp");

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
	} else {
		it("cannot test symlinks because we have no permission to create them", () => {
			// Nothing
		});
	}
});
