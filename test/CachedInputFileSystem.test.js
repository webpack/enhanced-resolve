"use strict";

const assert = require("assert");

const path = require("path");
const url = require("url");
const { CachedInputFileSystem, ResolverFactory } = require("../");
const { afterEach, beforeEach, describe, it } = require("./_runner");

/** @import { Stats } from "fs" */

describe("cachedInputFileSystem OperationMergerBackend ('stat' and 'statSync')", () => {
	let fs;

	beforeEach(() => {
		fs = new CachedInputFileSystem(
			{
				stat(path, options, callback) {
					if (!callback) {
						callback = options;
						options = undefined;
					}
					setTimeout(
						() =>
							callback(null, {
								path,
								options,
							}),
						100,
					);
				},
				// @ts-expect-error for tests
				statSync(path, options) {
					return {
						path,
						options,
					};
				},
			},
			0,
		);
	});

	afterEach(() => {
		fs.purge();
	});

	it("should join accesses", (t, done) => {
		fs.stat("a", (err, result) => {
			assert.notStrictEqual(result, undefined);
			result.a = true;
		});
		fs.stat("a", (err, result) => {
			assert.notStrictEqual(result, undefined);
			assert.notStrictEqual(result.a, undefined);
			done();
		});
	});

	it("should not join accesses with options", (t, done) => {
		fs.stat("a", (err, result) => {
			assert.notStrictEqual(result, undefined);
			result.a = true;
			assert.strictEqual(result.path, "a");
			assert.strictEqual(result.options, undefined);
		});
		fs.stat("a", { options: true }, (err, result) => {
			assert.notStrictEqual(result, undefined);
			assert.strictEqual(result.a, undefined);
			assert.strictEqual(result.path, "a");
			assert.strictEqual(result.options.options, true);
			done();
		});
	});

	it("should not cache accesses", (t, done) => {
		fs.stat("a", (err, result) => {
			result.a = true;
			fs.stat("a", (err, result) => {
				assert.strictEqual(result.a, undefined);
				done();
			});
		});
	});

	it("should not cache sync accesses", () => {
		const result = fs.statSync("a");
		result.a = true;
		const result2 = fs.statSync("a");

		assert.strictEqual(result2.a, undefined);
	});
});

describe("cachedInputFileSystem OperationMergerBackend ('lstat' and 'lstatSync')", () => {
	let fs;

	beforeEach(() => {
		fs = new CachedInputFileSystem(
			{
				lstat(path, options, callback) {
					if (!callback) {
						callback = options;
						options = undefined;
					}
					setTimeout(
						() =>
							callback(null, {
								path,
								options,
							}),
						100,
					);
				},
				// @ts-expect-error for tests
				lstatSync(path, options) {
					return {
						path,
						options,
					};
				},
			},
			0,
		);
	});

	afterEach(() => {
		fs.purge();
	});

	it("should join accesses", (t, done) => {
		fs.lstat("a", (err, result) => {
			assert.notStrictEqual(result, undefined);
			result.a = true;
		});
		fs.lstat("a", (err, result) => {
			assert.notStrictEqual(result, undefined);
			assert.notStrictEqual(result.a, undefined);
			done();
		});
	});

	it("should not join accesses with options", (t, done) => {
		fs.lstat("a", (err, result) => {
			assert.notStrictEqual(result, undefined);

			result.a = true;

			assert.notStrictEqual(result, undefined);
			assert.strictEqual(result.path, "a");
			assert.strictEqual(result.options, undefined);
		});
		fs.lstat("a", { options: true }, (err, result) => {
			assert.notStrictEqual(result, undefined);
			assert.strictEqual(result.a, undefined);
			assert.strictEqual(result.path, "a");
			assert.strictEqual(result.options.options, true);
			done();
		});
	});

	it("should not cache accesses", (t, done) => {
		fs.lstat("a", (err, result) => {
			result.a = true;
			fs.lstat("a", (err, result) => {
				assert.strictEqual(result.a, undefined);
				done();
			});
		});
	});

	it("should not cache sync accesses", () => {
		const result = fs.lstatSync("a");
		result.a = true;
		const result2 = fs.lstatSync("a");

		assert.strictEqual(result2.a, undefined);
	});
});

describe("cachedInputFileSystem OperationMergerBackend ('realpath' and 'realpathSync')", () => {
	let fs;

	beforeEach(() => {
		fs = new CachedInputFileSystem(
			{
				realpath(path, options, callback) {
					if (!callback) {
						callback = options;
						options = undefined;
					}
					setTimeout(
						() =>
							callback(null, {
								path,
								options,
							}),
						100,
					);
				},
				// @ts-expect-error for tests
				realpathSync(path, options) {
					return {
						path,
						options,
					};
				},
			},
			0,
		);
	});

	afterEach(() => {
		fs.purge();
	});

	it("should join accesses", (t, done) => {
		fs.realpath("a", (err, result) => {
			assert.notStrictEqual(result, undefined);
			result.a = true;
		});
		fs.realpath("a", (err, result) => {
			assert.notStrictEqual(result, undefined);
			assert.notStrictEqual(result.a, undefined);
			done();
		});
	});

	it("should not join accesses with options", (t, done) => {
		fs.realpath("a", (err, result) => {
			assert.notStrictEqual(result, undefined);

			result.a = true;

			assert.notStrictEqual(result, undefined);
			assert.strictEqual(result.path, "a");
			assert.strictEqual(result.options, undefined);
		});
		fs.realpath("a", { options: true }, (err, result) => {
			assert.notStrictEqual(result, undefined);
			assert.strictEqual(result.a, undefined);
			assert.strictEqual(result.path, "a");
			assert.strictEqual(result.options.options, true);
			done();
		});
	});

	it("should not cache accesses", (t, done) => {
		fs.realpath("a", (err, result) => {
			result.a = true;
			fs.realpath("a", (err, result) => {
				assert.strictEqual(result.a, undefined);
				done();
			});
		});
	});

	it("should not cache sync accesses", () => {
		const result = fs.realpathSync("a");
		result.a = true;
		const result2 = fs.realpathSync("a");

		assert.strictEqual(result2.a, undefined);
	});
});

describe("cachedInputFileSystem CacheBackend", () => {
	let fs;

	beforeEach(() => {
		let counter = 0;
		fs = new CachedInputFileSystem(
			{
				stat(path, options, callback) {
					if (!callback) {
						callback = options;
						options = undefined;
					}
					setTimeout(
						callback.bind(null, null, {
							path,
							options,
						}),
						100,
					);
				},
				// @ts-expect-error for tests
				statSync(path, options) {
					return {
						path,
						options,
					};
				},
				readdir(path, callback) {
					callback(null, [`${counter++}`]);
				},
			},
			1000,
		);
	});

	afterEach(() => {
		fs.purge();
	});

	it("should join accesses", (t, done) => {
		fs.stat("a", (err, result) => {
			result.a = true;
		});
		fs.stat("a", (err, result) => {
			assert.notStrictEqual(result.a, undefined);
			done();
		});
	});

	it("should not call callback twice when combining sync and async calls", (t, done) => {
		let called = false;
		fs.stat("a", (err, result) => {
			if (called) return done(new Error("callback was called twice"));
			called = true;
			assert.notStrictEqual(result, undefined);
			result.a = true;
			done();
		});
		const syncResult = fs.statSync("a");

		assert.notStrictEqual(syncResult, undefined);
		assert.notStrictEqual(syncResult.a, undefined);
	});

	it("should not join accesses with options", (t, done) => {
		fs.stat("a", (err, result) => {
			result.a = true;
			assert.strictEqual(result.path, "a");
			assert.strictEqual(result.options, undefined);
		});
		fs.stat("a", { options: true }, (err, result) => {
			assert.strictEqual(result.a, undefined);
			assert.strictEqual(result.path, "a");
			assert.strictEqual(result.options.options, true);
			done();
		});
	});

	it("should cache accesses", (t, done) => {
		fs.stat("a", (err, result) => {
			result.a = true;
			let sync = true;
			fs.stat("a", (err, result) => {
				assert.notStrictEqual(result.a, undefined);
				assert.strictEqual(sync, true);
				setTimeout(() => {
					fs.stat("a", (err, result) => {
						assert.strictEqual(result.a, undefined);
						result.b = true;
						let sync2 = true;
						fs.stat("a", (err, result) => {
							assert.notStrictEqual(result.b, undefined);
							assert.strictEqual(result.a, undefined);
							assert.strictEqual(sync2, true);
							done();
						});
						setTimeout(() => {
							sync2 = false;
						}, 50);
					});
				}, 1100);
			});
			setTimeout(() => {
				sync = false;
			}, 50);
		});
	});

	it("should cache sync accesses", () => {
		const result = fs.statSync("a");
		result.a = true;
		const result2 = fs.statSync("a");
		assert.notStrictEqual(result2.a, undefined);
		const result3 = fs.statSync("a", { options: true });
		assert.strictEqual(result3.a, undefined);
		assert.strictEqual(result3.options.options, true);
	});

	it("should recover after passive periods", (t, done) => {
		fs.stat("a", (err, result) => {
			result.a = true;
			setTimeout(() => {
				fs.stat("a", (err, result) => {
					assert.notStrictEqual(result.a, undefined);
					setTimeout(() => {
						fs.stat("a", (err, result) => {
							assert.strictEqual(result.a, undefined);
							result.b = true;
							setTimeout(() => {
								fs.stat("a", (err, result) => {
									assert.notStrictEqual(result.b, undefined);
									assert.strictEqual(result.a, undefined);
									done();
								});
							}, 500);
						});
					}, 600);
				});
			}, 500);
		});
	});

	it("should restart after timeout", (t, done) => {
		fs.stat("a", (err, result) => {
			result.a = true;
			setTimeout(() => {
				fs.stat("a", (err, result) => {
					assert.strictEqual(result.a, undefined);
					result.b = true;
					setTimeout(() => {
						fs.stat("a", (err, result) => {
							assert.notStrictEqual(result.b, undefined);
							assert.strictEqual(result.a, undefined);
							done();
						});
					}, 50);
				});
			}, 1100);
		});
	});

	it("should call cached callbacks asynchronously and in order", (t, done) => {
		fs.stat("a", () => {
			// cache for "a" is now populated; a burst of cached calls must
			// stay asynchronous and preserve issue order
			/** @type {number[]} */
			const order = [];
			let sync = true;
			fs.stat("a", () => order.push(1));
			fs.stat("a", () => order.push(2));
			fs.stat("a", () => {
				order.push(3);
				assert.strictEqual(sync, false);
				assert.deepStrictEqual(order, [1, 2, 3]);
				done();
			});
			assert.deepStrictEqual(order, []);
			sync = false;
		});
	});

	it("should deliver a giant burst of cached calls exactly once each", (t, done) => {
		fs.stat("a", () => {
			// 600 hits spill ~1800 queue elements, exercising the retained
			// capacity cap after the drain
			const total = 600;
			let called = 0;
			/** @type {boolean[]} */
			const delivered = Array.from({ length: total }, () => false);
			/**
			 * @param {number} index index
			 * @returns {(err: Error | null, result: unknown) => void} callback
			 */
			const makeCallback = (index) => (err, result) => {
				assert.strictEqual(err, null);
				assert.notStrictEqual(result, undefined);
				// a duplicate delivery for this request fails here
				assert.strictEqual(delivered[index], false);
				delivered[index] = true;
				called++;
				if (called === total) done();
			};
			for (let i = 0; i < total; i++) fs.stat("a", makeCallback(i));
		});
	});

	it("should stay asynchronous for cached calls made from a cached callback", (t, done) => {
		fs.stat("a", () => {
			fs.stat("a", () => {
				let sync = true;
				fs.stat("a", () => {
					assert.strictEqual(sync, false);
					done();
				});
				sync = false;
			});
		});
	});

	it("should cache undefined value", (t, done) => {
		fs.stat(undefined, (_err, result) => {
			assert.strictEqual(result, undefined);
			fs.purge("a");
			fs.purge();
			done();
		});
	});

	it("should purge readdir correctly", (t, done) => {
		fs.readdir("/test/path", (err, r) => {
			assert.strictEqual(r[0], "0");
			fs.purge(["/test/path/sub/path"]);
			fs.readdir("/test/path", (err, r) => {
				assert.strictEqual(r[0], "0");
				fs.purge(["/test/path/sub"]);
				fs.readdir("/test/path", (err, r) => {
					assert.strictEqual(r[0], "1");
					fs.purge(["/test/path"]);
					fs.readdir("/test/path", (err, r) => {
						assert.strictEqual(r[0], "2");
						fs.purge([url.pathToFileURL("/test/path")]);
						fs.readdir("/test/path", (err, r) => {
							assert.strictEqual(r[0], "2");
							fs.purge(Buffer.from("/test/path"));
							fs.readdir("/test/path", (err, r) => {
								assert.strictEqual(r[0], "3");
								fs.purge([Buffer.from("/test/path")]);
								fs.readdir("/test/path", (err, r) => {
									assert.strictEqual(r[0], "4");
									done();
								});
							});
						});
					});
				});
			});
		});
	});

	it("should not clear the entire cache when purging falsy keys 0 or ''", (t, done) => {
		// number 0 (a valid fd) and "" are valid cache keys per the signature;
		// passing them must not be confused with the no-arg "clear all" form.
		fs.stat("/test/path", (err, r1) => {
			r1.cached = true;
			fs.purge(0);
			fs.stat("/test/path", (err, r2) => {
				assert.strictEqual(r2.cached, true);
				fs.purge("");
				fs.stat("/test/path", (err, r3) => {
					// Empty string is a prefix of every key, so prefix-purge still clears
					// everything — but only because of the prefix semantics, not because
					// "" was misclassified as "no argument".
					assert.strictEqual(r3.cached, undefined);
					done();
				});
			});
		});
	});

	it("should not crash when options is null", (t, done) => {
		fs.stat("/test/path", (err, r1) => {
			r1.cached = true;
			assert.doesNotThrow(() => fs.purge("/test/path", null));
			fs.stat("/test/path", (err, r2) => {
				// null is treated as "no options" — falls back to prefix purge
				assert.strictEqual(r2.cached, undefined);
				done();
			});
		});
	});

	it("should purge by prefix only the keys that start with the path", async () => {
		/**
		 * @param {string} path path
		 * @returns {Promise<{ cached?: boolean }>} the cached stat result
		 */
		const stat = (path) =>
			new Promise((resolve, reject) => {
				fs.stat(path, (err, result) => (err ? reject(err) : resolve(result)));
			});
		// shorter, same last character with another start, another last character
		const kept = ["/test/pa", "/best/path", "/test/past"];
		const purged = ["/test/path", "/test/paths", "/test/path/sub"];
		// concurrently, so no entry expires before the purge
		const results = await Promise.all([...kept, ...purged].map(stat));
		for (const result of results) result.cached = true;
		fs.purge("/test/path");
		for (const path of kept) {
			assert.strictEqual((await stat(path)).cached, true);
		}
		for (const path of purged) {
			assert.strictEqual((await stat(path)).cached, undefined);
		}
	});

	it("should purge exact entries only when exact: true", (t, done) => {
		fs.stat("/test/path", (err, r1) => {
			assert.strictEqual(r1.path, "/test/path");
			r1.cached = true;
			fs.stat("/test/path/sub", (err, r2) => {
				assert.strictEqual(r2.path, "/test/path/sub");
				r2.cached = true;
				// Prefix purge with exact: true should NOT remove the child entry
				fs.purge("/test/path", { exact: true });
				fs.stat("/test/path", (err, r3) => {
					// /test/path was the exact match, should be re-fetched (cached flag gone)
					assert.strictEqual(r3.cached, undefined);
					fs.stat("/test/path/sub", (err, r4) => {
						// /test/path/sub should still be cached
						assert.strictEqual(r4.cached, true);
						done();
					});
				});
			});
		});
	});

	it("should purge an array exactly when exact: true", (t, done) => {
		fs.stat("/test/path", (err, r1) => {
			r1.cached = true;
			fs.stat("/test/path/sub", (err, r2) => {
				r2.cached = true;
				fs.stat("/other", (err, r3) => {
					r3.cached = true;
					fs.purge(["/test/path", "/other"], { exact: true });
					fs.stat("/test/path", (err, r4) => {
						assert.strictEqual(r4.cached, undefined);
						fs.stat("/test/path/sub", (err, r5) => {
							assert.strictEqual(r5.cached, true);
							fs.stat("/other", (err, r6) => {
								assert.strictEqual(r6.cached, undefined);
								done();
							});
						});
					});
				});
			});
		});
	});

	it("should still prefix-purge when exact is not set or false", (t, done) => {
		fs.stat("/test/path", (err, r1) => {
			r1.cached = true;
			fs.stat("/test/path/sub", (err, r2) => {
				r2.cached = true;
				fs.purge("/test/path");
				fs.stat("/test/path", (err, r3) => {
					assert.strictEqual(r3.cached, undefined);
					fs.stat("/test/path/sub", (err, r4) => {
						assert.strictEqual(r4.cached, undefined);
						done();
					});
				});
			});
		});
	});

	it("should purge readdir of the exact directory when exact: true", (t, done) => {
		fs.readdir("/test/path", (err, r1) => {
			assert.strictEqual(r1[0], "0");
			fs.readdir("/test/path/sub", (err, r2) => {
				assert.strictEqual(r2[0], "1");
				// Without exact, purging the dir path strips to dirname and prefix-purges
				// readdir for that parent — meaning readdir("/test/path") would NOT be evicted
				// by purge("/test/path/sub") in legacy mode (parent is "/test/path/", child of
				// which is "/test/path/sub", but readdir key is "/test/path"). With exact: true
				// the caller is naming the directory itself, so it should evict directly.
				fs.purge("/test/path", { exact: true });
				fs.readdir("/test/path", (err, r3) => {
					assert.strictEqual(r3[0], "2");
					// sibling readdir cache should still be intact
					fs.readdir("/test/path/sub", (err, r4) => {
						assert.strictEqual(r4[0], "1");
						done();
					});
				});
			});
		});
	});

	it("should prefix-purge readdir but keep stats with readdirPrefix: true", (t, done) => {
		fs.readdir("/test/path/sub", (err, r1) => {
			assert.strictEqual(r1[0], "0");
			fs.stat("/test/path/sub/file", (err, r2) => {
				r2.cached = true;
				fs.purge("/test/path", { exact: true, readdirPrefix: true });
				fs.readdir("/test/path/sub", (err, r3) => {
					// the listing below the purged directory is fetched again
					assert.strictEqual(r3[0], "1");
					fs.stat("/test/path/sub/file", (err, r4) => {
						assert.strictEqual(r4.cached, true);
						done();
					});
				});
			});
		});
	});

	it("should accept Buffer with exact: true", (t, done) => {
		fs.stat("/test/path", (err, r1) => {
			r1.cached = true;
			fs.stat("/test/path/sub", (err, r2) => {
				r2.cached = true;
				fs.purge(Buffer.from("/test/path"), { exact: true });
				fs.stat("/test/path", (err, r3) => {
					assert.strictEqual(r3.cached, undefined);
					fs.stat("/test/path/sub", (err, r4) => {
						assert.strictEqual(r4.cached, true);
						fs.purge([Buffer.from("/test/path/sub")], {
							exact: true,
						});
						fs.stat("/test/path/sub", (err, r5) => {
							assert.strictEqual(r5.cached, undefined);
							done();
						});
					});
				});
			});
		});
	});

	it("should not stack overflow when resolving in an async loop", (t, done) => {
		let i = 10000;
		const next = () => {
			fs.stat(__dirname, (_err, result) => {
				assert.notStrictEqual(result, undefined);
				if (i-- > 0) {
					next();
				} else {
					done();
				}
			});
		};
		next();
	});
});

describe("cachedInputFileSystem CacheBackend with Infinity duration", () => {
	let fs;

	beforeEach(() => {
		fs = new CachedInputFileSystem(
			{
				stat(path, options, callback) {
					if (!callback) {
						callback = options;
						options = undefined;
					}
					setTimeout(
						callback.bind(null, null, {
							path,
							options,
						}),
						100,
					);
				},
				// @ts-expect-error for tests
				statSync(path, options) {
					return {
						path,
						options,
					};
				},
			},
			Infinity,
		);
	});

	afterEach(() => {
		fs.purge();
	});

	it("should not crash the constructor with Infinity", () => {
		assert.notStrictEqual(fs, undefined);
	});

	it("should cache accesses forever", (t, done) => {
		fs.stat("a", (err, result) => {
			result.a = true;
			fs.stat("a", (err, result) => {
				assert.notStrictEqual(result.a, undefined);
				setTimeout(() => {
					fs.stat("a", (err, result) => {
						assert.notStrictEqual(result.a, undefined);
						done();
					});
				}, 100);
			});
		});
	});

	it("should cache sync accesses forever", () => {
		const result = fs.statSync("a");
		result.a = true;
		const result2 = fs.statSync("a");
		assert.notStrictEqual(result2.a, undefined);
	});
});

describe("cachedInputFileSystem CacheBackend and Node.JS filesystem", () => {
	let fs;

	beforeEach(() => {
		fs = new CachedInputFileSystem(require("fs"), 1);
	});

	const file = path.resolve(__dirname, "./fixtures/abc.txt");

	it("should work with string async", (t, done) => {
		fs.readFile(file, (err, r) => {
			if (err) {
				done(err);
				return;
			}
			assert.strictEqual(r.toString(), "abc");
			done();
		});
	});

	it("should work with string sync", () => {
		const r = fs.readFileSync(file);
		assert.strictEqual(r.toString(), "abc");
	});

	it("should work with Buffer async", (t, done) => {
		fs.readFile(Buffer.from(file), (err, r) => {
			if (err) {
				done(err);
				return;
			}
			assert.strictEqual(r.toString(), "abc");
			done();
		});
	});

	it("should work with Buffer sync", () => {
		const r = fs.readFileSync(Buffer.from(file));
		assert.strictEqual(r.toString(), "abc");
	});

	it("should work with URL async", (t, done) => {
		fs.readFile(url.pathToFileURL(file), (err, r) => {
			if (err) {
				done(err);
				return;
			}
			assert.strictEqual(r.toString(), "abc");
			done();
		});
	});

	it("should work with URL sync", () => {
		const r = fs.readFileSync(url.pathToFileURL(file));
		assert.strictEqual(r.toString(), "abc");
	});
});

describe("cachedInputFileSystem OperationMergerBackend and Node.JS filesystem", () => {
	let fs;

	beforeEach(() => {
		fs = new CachedInputFileSystem(require("fs"), 0);
	});

	const file = path.resolve(__dirname, "./fixtures/abc.txt");

	it("should work with string async", (t, done) => {
		fs.readFile(file, (err, r) => {
			if (err) {
				done(err);
				return;
			}
			assert.strictEqual(r.toString(), "abc");
			done();
		});
	});

	it("should work with string sync", () => {
		const r = fs.readFileSync(file);
		assert.strictEqual(r.toString(), "abc");
	});

	it("should work with Buffer async", (t, done) => {
		fs.readFile(Buffer.from(file), (err, r) => {
			if (err) {
				done(err);
				return;
			}
			assert.strictEqual(r.toString(), "abc");
			done();
		});
	});

	it("should work with Buffer sync", () => {
		const r = fs.readFileSync(Buffer.from(file));
		assert.strictEqual(r.toString(), "abc");
	});

	it("should work with URL async", (t, done) => {
		fs.readFile(url.pathToFileURL(file), (err, r) => {
			if (err) {
				done(err);
				return;
			}
			assert.strictEqual(r.toString(), "abc");
			done();
		});
	});

	it("should work with URL sync", () => {
		const r = fs.readFileSync(url.pathToFileURL(file));
		assert.strictEqual(r.toString(), "abc");
	});
});

/** @typedef {ConstructorParameters<typeof CachedInputFileSystem>[0]} BaseFileSystem */

/**
 * @param {object} methods a partial file system
 * @returns {BaseFileSystem} the same object, typed as a file system
 */
const asFileSystem = (methods) =>
	/** @type {BaseFileSystem} */ (/** @type {unknown} */ (methods));

/**
 * @param {CachedInputFileSystem} cachedFileSystem file system
 * @returns {{ _data: Map<string, unknown>, _levels: Set<string>[] }} the stat cache backend
 */
const statCache = (cachedFileSystem) =>
	/** @type {{ _data: Map<string, unknown>, _levels: Set<string>[] }} */ (
		/** @type {unknown} */ (cachedFileSystem._statBackend)
	);

describe("cachedInputFileSystem with methods that use this", () => {
	const nodeFs = require("fs");

	// Each method reaches the real file system through `this`.
	class ThisFileSystem {
		constructor() {
			this.inner = nodeFs;
		}

		/**
		 * @param {string} file path
		 * @param {(err: Error | null, result?: unknown) => void} callback callback
		 */
		stat(file, callback) {
			this.inner.stat(file, callback);
		}

		/**
		 * @param {string} file path
		 * @returns {unknown} stats
		 */
		statSync(file) {
			return this.inner.statSync(file);
		}
	}

	for (const duration of [0, 4000]) {
		it(`calls stat with the file system as this (duration ${duration})`, (t, done) => {
			const fs = new CachedInputFileSystem(
				asFileSystem(new ThisFileSystem()),
				duration,
			);
			fs.stat(__filename, (err) => {
				if (err) return done(err);
				done();
			});
		});
	}
});

describe("cachedInputFileSystem when the file system throws synchronously", () => {
	for (const duration of [0, 4000]) {
		it(`calls back a later call for the same path (duration ${duration})`, (t, done) => {
			let calls = 0;
			const fs = new CachedInputFileSystem(
				asFileSystem({
					/**
					 * @param {string} file path
					 * @param {(err: Error | null, result?: unknown) => void} callback callback
					 */
					stat(file, callback) {
						if (++calls === 1) throw new Error("sync failure");
						callback(null, { file });
					},
				}),
				duration,
			);
			assert.throws(() => fs.stat("/a", () => {}), /sync failure/);
			fs.stat("/a", (err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(result, { file: "/a" });
				done();
			});
		});
	}
});

describe("cachedInputFileSystem when a callback restarts the operation and throws", () => {
	for (const duration of [0, 4000]) {
		it(`keeps the new operation pending (duration ${duration})`, (t, done) => {
			let calls = 0;
			/** @type {(() => void) | undefined} */
			let complete;
			const fs = new CachedInputFileSystem(
				asFileSystem({
					/**
					 * @param {string} file path
					 * @param {(err: Error | null, result?: unknown) => void} callback callback
					 */
					stat(file, callback) {
						if (++calls === 1) callback(null, { file });
						else complete = () => callback(null, { file });
					},
				}),
				duration,
			);
			let results = 0;
			const onResult = () => {
				if (++results === 2) done();
			};
			assert.throws(
				() =>
					fs.stat("/a", () => {
						fs.purge("/a");
						fs.stat("/a", onResult);
						throw new Error("callback failed");
					}),
				/callback failed/,
			);
			fs.stat("/a", onResult);
			assert.strictEqual(calls, 2);
			/** @type {() => void} */ (complete)();
		});
	}
});

describe("cachedInputFileSystem with a throwing callback", () => {
	it("does not call it again when the async operation completes", (t, done) => {
		/** @type {(() => void) | undefined} */
		let complete;
		const fs = new CachedInputFileSystem(
			asFileSystem({
				/**
				 * @param {string} file path
				 * @param {(err: Error | null, result?: unknown) => void} callback callback
				 */
				stat(file, callback) {
					complete = () => callback(null, { file });
				},
				/**
				 * @param {string} file path
				 * @returns {unknown} stats
				 */
				statSync: (file) => ({ file }),
			}),
			4000,
		);
		let calls = 0;
		fs.stat("/a", () => {
			calls++;
			throw new Error("callback failed");
		});
		// The sync call completes the pending async one, so its callback runs.
		const { nextTick } = process;
		/** @type {(() => void)[]} */
		const ticks = [];
		process.nextTick = /** @type {typeof nextTick} */ (
			(/** @type {() => void} */ fn) => ticks.push(fn)
		);
		let result;
		try {
			result = fs.statSync("/a");
		} finally {
			process.nextTick = nextTick;
		}
		assert.deepStrictEqual(result, { file: "/a" });
		assert.strictEqual(ticks.length, 1);
		assert.throws(ticks[0], /callback failed/);
		/** @type {() => void} */ (complete)();
		assert.strictEqual(calls, 1);
		done();
	});

	it("keeps the sync call's own error when a pending callback throws", () => {
		const fs = new CachedInputFileSystem(
			asFileSystem({
				stat() {},
				statSync: () => {
					throw new Error("stat failed");
				},
			}),
			4000,
		);
		fs.stat("/a", () => {
			throw new Error("callback failed");
		});
		const { nextTick } = process;
		/** @type {(() => void)[]} */
		const ticks = [];
		process.nextTick = /** @type {typeof nextTick} */ (
			(/** @type {() => void} */ fn) => ticks.push(fn)
		);
		try {
			assert.throws(() => fs.statSync("/a"), /stat failed/);
		} finally {
			process.nextTick = nextTick;
		}
		assert.strictEqual(ticks.length, 1);
		assert.throws(ticks[0], /callback failed/);
	});
});

describe("cachedInputFileSystem with a missing method", () => {
	for (const duration of [0, 4000]) {
		it(`leaves it undefined, as typed (duration ${duration})`, () => {
			const fs = new CachedInputFileSystem(
				asFileSystem({ stat() {}, statSync() {} }),
				duration,
			);
			assert.strictEqual(fs.lstat, undefined);
			assert.strictEqual(fs.lstatSync, undefined);
			assert.strictEqual(fs.realpath, undefined);
			assert.strictEqual(fs.realpathSync, undefined);
		});
	}
});

describe("cachedInputFileSystem without a global Buffer", () => {
	it("purges a list of paths", () => {
		const fs = new CachedInputFileSystem(
			asFileSystem({ statSync: () => ({}) }),
			4000,
		);
		fs.statSync("/a/b");
		const { Buffer: savedBuffer } = global;
		/** @type {{ Buffer?: unknown }} */ (global).Buffer = undefined;
		try {
			fs.purge(["/a"]);
			fs.purge(new Set(["/a"]));
			fs.purge(["/a"], { exact: true });
		} finally {
			global.Buffer = savedBuffer;
		}
		assert.strictEqual(statCache(fs)._data.size, 0);
	});
});

describe("cachedInputFileSystem with a large finite duration", () => {
	it("keeps the number of cache levels bounded", () => {
		const fs = new CachedInputFileSystem(
			asFileSystem({ stat() {}, statSync() {} }),
			1e11,
		);
		assert.ok(statCache(fs)._levels.length <= 1010);
	});
});

describe("cachedInputFileSystem purge with a list of paths", () => {
	it("removes every entry that starts with one of them", () => {
		const fs = new CachedInputFileSystem(
			asFileSystem({ statSync: () => ({}) }),
			4000,
		);
		for (const file of ["/a/b", "/a/b/c", "/a/bc", "/a/c", "/x/y", "/z"]) {
			fs.statSync(file);
		}
		fs.purge(["/a/b/", "/a/b", "/x", "/zz"]);
		assert.deepStrictEqual([...statCache(fs)._data.keys()].sort(), [
			"/a/c",
			"/z",
		]);
	});

	it("removes every entry for an empty path in the list", () => {
		const fs = new CachedInputFileSystem(
			asFileSystem({ statSync: () => ({}) }),
			4000,
		);
		fs.statSync("/a");
		fs.purge(["/b", ""]);
		assert.strictEqual(statCache(fs)._data.size, 0);
	});
});

describe("cachedInputFileSystem with joined callbacks that throw", () => {
	it("calls every callback and rethrows the first error", () => {
		/** @type {(() => void) | undefined} */
		let complete;
		const fs = new CachedInputFileSystem(
			asFileSystem({
				/**
				 * @param {string} file path
				 * @param {(err: Error | null, result?: unknown) => void} callback callback
				 */
				stat(file, callback) {
					complete = () => callback(null, { file });
				},
			}),
			0,
		);
		/** @type {string[]} */
		const calls = [];
		fs.stat("/a", () => {
			calls.push("first");
			throw new Error("first failed");
		});
		fs.stat("/a", () => {
			calls.push("second");
			throw new Error("second failed");
		});
		/** @type {unknown[]} */
		let third = [];
		fs.stat("/a", (err, result) => {
			calls.push("third");
			third = [err, result];
		});
		assert.throws(() => /** @type {() => void} */ (complete)(), /first failed/);
		assert.deepStrictEqual(calls, ["first", "second", "third"]);
		// Checked here, since `runCallbacks` would swallow a failed assertion
		assert.deepStrictEqual(third, [null, { file: "/a" }]);
	});
});

describe("cachedInputFileSystem with an invalid path", () => {
	it("calls back with a TypeError without caching (duration 0)", (t, done) => {
		let calls = 0;
		const fs = new CachedInputFileSystem(
			asFileSystem({
				stat() {
					calls++;
				},
			}),
			0,
		);
		fs.stat(/** @type {string} */ (/** @type {unknown} */ ({})), (err) => {
			assert.ok(err instanceof TypeError);
			assert.strictEqual(calls, 0);
			done();
		});
	});

	it("throws a TypeError from a sync call (duration 4000)", () => {
		let calls = 0;
		const fs = new CachedInputFileSystem(
			asFileSystem({
				statSync() {
					calls++;
				},
			}),
			4000,
		);
		assert.throws(
			() => fs.statSync(/** @type {string} */ (/** @type {unknown} */ ({}))),
			(err) =>
				err instanceof TypeError && /path must be a string/.test(err.message),
		);
		assert.strictEqual(calls, 0);
	});
});

describe("cachedInputFileSystem readJson on top of readFile", () => {
	/**
	 * @param {unknown} content content readFile returns
	 * @returns {(file: string, callback: (err: Error | null, data?: unknown) => void) => void} readJson
	 */
	const readJsonOf = (content) => {
		const fs = new CachedInputFileSystem(
			asFileSystem({
				/**
				 * @param {string} file path
				 * @param {(err: Error | null, result?: unknown) => void} callback callback
				 */
				readFile(file, callback) {
					callback(null, content);
				},
			}),
			0,
		);
		return /** @type {(file: string, callback: (err: Error | null, data?: unknown) => void) => void} */ (
			/** @type {unknown} */ (fs.readJson)
		);
	};

	it("parses the file content", (t, done) => {
		readJsonOf(Buffer.from('{"a":1}'))("/a.json", (err, data) => {
			assert.ifError(err);
			assert.deepStrictEqual(data, { a: 1 });
			done();
		});
	});

	it("fails on empty content", (t, done) => {
		readJsonOf(Buffer.from(""))("/a.json", (err) => {
			assert.ok(err);
			assert.strictEqual(err.message, "No file content");
			done();
		});
	});

	it("fails on invalid JSON", (t, done) => {
		readJsonOf(Buffer.from("{"))("/a.json", (err, data) => {
			assert.ok(err instanceof SyntaxError);
			assert.strictEqual(data, undefined);
			done();
		});
	});
});

/**
 * @typedef {object} StatBackend the parts of the stat backend webpack-virtual-modules uses
 * @property {number} _currentLevel index of the current level
 * @property {Set<string>[]} _levels levels
 * @property {Map<string, { result: Stats, level: Set<string> }>} _data cached entries
 */

describe("virtual files in the stat cache", () => {
	/**
	 * Adds a file the way webpack-virtual-modules does.
	 * @param {import("../").CachedInputFileSystem} fs cached file system
	 * @param {string} file path of the virtual file
	 * @param {Stats} stats its stats
	 * @returns {void}
	 */
	const addVirtualFile = (fs, file, stats) => {
		const { _statBackend: backend } =
			/** @type {{ _statBackend: StatBackend }} */ (
				/** @type {unknown} */ (fs)
			);
		const level = backend._levels[backend._currentLevel];
		backend._data.set(file, { result: stats, level });
	};

	const { Volume } = require("memfs");

	/**
	 * @returns {{ fs: import("../").CachedInputFileSystem, stats: Stats, resolver: import("../").Resolver }} setup
	 */
	const setup = () => {
		const volume = Volume.fromJSON({ "/p/real.js": "" });
		const fs = new CachedInputFileSystem(
			// @ts-expect-error for tests
			volume,
			4000,
		);
		const stats = /** @type {Stats} */ (
			/** @type {unknown} */ (volume.statSync("/p/real.js"))
		);
		const resolver = ResolverFactory.createResolver({
			fileSystem: fs,
			extensions: [".js"],
		});
		return { fs, stats, resolver };
	};

	/**
	 * @param {import("../").CachedInputFileSystem} fs cached file system
	 * @returns {NonNullable<import("../").CachedInputFileSystem["lstatSync"]>} its `lstatSync`
	 */
	const getLstatSync = (fs) =>
		/** @type {NonNullable<typeof fs.lstatSync>} */ (fs.lstatSync);

	it("should resolve a file only the stat cache has", (t, done) => {
		const { fs, stats, resolver } = setup();
		addVirtualFile(fs, "/p/virtual.js", stats);
		resolver.resolve({}, "/p", "./virtual", {}, (err, result) => {
			if (err) return done(err);
			assert.strictEqual(result, "/p/virtual.js");
			done();
		});
	});

	it("should resolve one added after lstat cached it as missing", (t, done) => {
		const { fs, stats, resolver } = setup();
		resolver.resolve({}, "/p", "./virtual", {}, (err) => {
			assert.ok(err);
			addVirtualFile(fs, "/p/virtual.js", stats);
			resolver.resolve({}, "/p", "./virtual", {}, (err, result) => {
				if (err) return done(err);
				assert.strictEqual(result, "/p/virtual.js");
				done();
			});
		});
	});

	it("should answer lstatSync from the stat cache, cached or not", () => {
		const { fs, stats } = setup();
		const { lstatSync } =
			/** @type {{ lstatSync: NonNullable<typeof fs.lstatSync> }} */ (fs);
		addVirtualFile(fs, "/p/virtual.js", stats);
		assert.strictEqual(lstatSync("/p/virtual.js"), stats);
		assert.strictEqual(lstatSync("/p/virtual.js"), stats);
		assert.throws(() => lstatSync("/p/missing.js"), { code: "ENOENT" });
	});

	it("should not answer lstat from an ordinary live stat entry", (t, done) => {
		const volume = Volume.fromJSON({ "/p/a.js": "", "/p/b.js": "" });
		const fs = new CachedInputFileSystem(
			// @ts-expect-error for tests
			volume,
			4000,
		);
		const lstat = getLstatSync(fs);
		fs.statSync("/p/a.js");
		volume.unlinkSync("/p/a.js");
		assert.throws(() => lstat("/p/a.js"), { code: "ENOENT" });
		fs.stat("/p/b.js", (err) => {
			if (err) return done(err);
			volume.unlinkSync("/p/b.js");
			// @ts-expect-error lstat is implemented by the volume
			fs.lstat("/p/b.js", (err) => {
				assert.strictEqual(err && err.code, "ENOENT");
				done();
			});
		});
	});

	it("should not treat an undefined provider error as an injected stat", (t, done) => {
		const volume = Volume.fromJSON({ "/p/a.js": "" });
		const fs = new CachedInputFileSystem(
			// @ts-expect-error for tests
			{
				stat: (file, callback) =>
					volume.stat(file, (err, result) =>
						callback(err || undefined, result),
					),
				lstatSync: volume.lstatSync.bind(volume),
			},
			4000,
		);
		fs.stat("/p/a.js", (err) => {
			if (err) return done(err);
			volume.unlinkSync("/p/a.js");
			assert.throws(() => getLstatSync(fs)("/p/a.js"), { code: "ENOENT" });
			done();
		});
	});

	it("should not answer lstat with an expired stat", (t, done) => {
		const volume = Volume.fromJSON({ "/p/a.js": "" });
		const fs = new CachedInputFileSystem(
			// @ts-expect-error for tests
			volume,
			100,
		);
		const lstat = getLstatSync(fs);
		fs.statSync("/p/a.js");
		volume.unlinkSync("/p/a.js");
		setTimeout(() => {
			assert.throws(() => lstat("/p/a.js"), { code: "ENOENT" });
			done();
		}, 250);
	});

	it("should report an lstat error other than a missing path", () => {
		const volume = Volume.fromJSON({ "/p/a.js": "" });
		const fs = new CachedInputFileSystem(
			// @ts-expect-error for tests
			{
				statSync: volume.statSync.bind(volume),
				lstatSync: () => {
					throw Object.assign(new Error("denied"), { code: "EACCES" });
				},
			},
			4000,
		);
		const lstat = getLstatSync(fs);
		fs.statSync("/p/a.js");
		assert.throws(() => lstat("/p/a.js"), { code: "EACCES" });
	});
});
