"use strict";

const assert = require("assert");

const path = require("path");
const url = require("url");
const resolve = require("../");
const { describe, it } = require("./_runner");

/**
 * Load a module again, so code it runs on load sees the current globals.
 * @param {string} id module path
 * @returns {unknown} the fresh module
 */
const requireFresh = (id) => {
	// jest keeps its own module registry
	// eslint-disable-next-line jsdoc/reject-any-type
	const { jest } = /** @type {any} */ (global);
	let mod;
	if (jest) {
		jest.isolateModules(() => {
			mod = require(id);
		});
		return mod;
	}
	const file = require.resolve(id);
	const cached = require.cache[file];
	delete require.cache[file];
	try {
		mod = require(id);
	} finally {
		if (cached) require.cache[file] = cached;
	}
	return mod;
};

const fixtures = path.join(__dirname, "fixtures");

const asyncContextResolve = resolve.create({
	extensions: [".js", ".json", ".node"],
	resolveToContext: true,
});

const syncContextResolve = resolve.create.sync({
	extensions: [".js", ".json", ".node"],
	resolveToContext: true,
});

const promiseContextResolve = resolve.create.promise({
	extensions: [".js", ".json", ".node"],
	resolveToContext: true,
});

const issue238Resolve = resolve.create({
	extensions: [".js", ".jsx", ".ts", ".tsx"],
	modules: ["src/a", "src/b", "src/common", "node_modules"],
});

const preferRelativeResolve = resolve.create({
	preferRelative: true,
});

/**
 * @param {string} name name
 * @param {string} context context
 * @param {string} moduleName module name
 * @param {string} result result
 * @returns {void}
 */
function testResolve(name, context, moduleName, result) {
	describe(name, () => {
		it("should resolve sync correctly", () => {
			const filename = resolve.sync(context, moduleName);
			assert.notStrictEqual(filename, undefined);
			assert.deepStrictEqual(filename, result);
		});

		it("should resolve async correctly", (t, done) => {
			resolve(context, moduleName, (err, filename) => {
				if (err) return done(err);
				assert.notStrictEqual(filename, undefined);
				assert.deepStrictEqual(filename, result);
				done();
			});
		});

		it("should resolve promise correctly", async () => {
			const filename = await resolve.promise(context, moduleName);
			assert.notStrictEqual(filename, undefined);
			assert.deepStrictEqual(filename, result);
		});
	});
}

/**
 * @param {string} name name
 * @param {string} context context
 * @param {string} moduleName module name
 * @param {string} result result
 * @returns {void}
 */
function testResolveContext(name, context, moduleName, result) {
	describe(name, () => {
		it("should resolve async correctly", (t, done) => {
			asyncContextResolve(context, moduleName, (err, filename) => {
				if (err) done(err);
				assert.notStrictEqual(filename, undefined);
				assert.deepStrictEqual(filename, result);
				done();
			});
		});

		it("should resolve sync correctly", () => {
			const filename = syncContextResolve(context, moduleName);
			assert.notStrictEqual(filename, undefined);
			assert.deepStrictEqual(filename, result);
		});

		it("should resolve promise correctly", async () => {
			const filename = await promiseContextResolve(context, moduleName);
			assert.notStrictEqual(filename, undefined);
			assert.deepStrictEqual(filename, result);
		});
	});
}

describe("resolve", () => {
	testResolve(
		"absolute path",
		fixtures,
		path.join(fixtures, "main1.js"),
		path.join(fixtures, "main1.js"),
	);

	testResolve(
		"file with .js",
		fixtures,
		"./main1.js",
		path.join(fixtures, "main1.js"),
	);
	testResolve(
		"file without extension",
		fixtures,
		"./main1",
		path.join(fixtures, "main1.js"),
	);
	testResolve(
		"another file with .js",
		fixtures,
		"./a.js",
		path.join(fixtures, "a.js"),
	);
	testResolve(
		"another file without extension",
		fixtures,
		"./a",
		path.join(fixtures, "a.js"),
	);
	testResolve(
		"file in module with .js",
		fixtures,
		"m1/a.js",
		path.join(fixtures, "node_modules", "m1", "a.js"),
	);
	testResolve(
		"file in module without extension",
		fixtures,
		"m1/a",
		path.join(fixtures, "node_modules", "m1", "a.js"),
	);
	testResolve(
		"another file in module without extension",
		fixtures,
		"complexm/step1",
		path.join(fixtures, "node_modules", "complexm", "step1.js"),
	);
	testResolve(
		"from submodule to file in sibling module",
		path.join(fixtures, "node_modules", "complexm"),
		"m2/b.js",
		path.join(fixtures, "node_modules", "m2", "b.js"),
	);
	testResolve(
		"from submodule to file in sibling of parent module",
		path.join(fixtures, "node_modules", "complexm", "web_modules", "m1"),
		"m2/b.js",
		path.join(fixtures, "node_modules", "m2", "b.js"),
	);
	testResolve(
		"from nested directory to overwritten file in module",
		path.join(fixtures, "multiple_modules"),
		"m1/a.js",
		path.join(fixtures, "multiple_modules", "node_modules", "m1", "a.js"),
	);
	testResolve(
		"from nested directory to not overwritten file in module",
		path.join(fixtures, "multiple_modules"),
		"m1/b.js",
		path.join(fixtures, "node_modules", "m1", "b.js"),
	);

	testResolve(
		"file with query",
		fixtures,
		"./main1.js?query",
		`${path.join(fixtures, "main1.js")}?query`,
	);
	testResolve(
		"file with fragment",
		fixtures,
		"./main1.js#fragment",
		`${path.join(fixtures, "main1.js")}#fragment`,
	);
	testResolve(
		"file with fragment and query",
		fixtures,
		"./main1.js#fragment?query",
		`${path.join(fixtures, "main1.js")}#fragment?query`,
	);
	testResolve(
		"file with query and fragment",
		fixtures,
		"./main1.js?#fragment",
		`${path.join(fixtures, "main1.js")}?#fragment`,
	);

	testResolve(
		"file in module with query",
		fixtures,
		"m1/a?query",
		`${path.join(fixtures, "node_modules", "m1", "a.js")}?query`,
	);
	testResolve(
		"file in module with fragment",
		fixtures,
		"m1/a#fragment",
		`${path.join(fixtures, "node_modules", "m1", "a.js")}#fragment`,
	);
	testResolve(
		"file in module with fragment and query",
		fixtures,
		"m1/a#fragment?query",
		`${path.join(fixtures, "node_modules", "m1", "a.js")}#fragment?query`,
	);
	testResolve(
		"file in module with query and fragment",
		fixtures,
		"m1/a?#fragment",
		`${path.join(fixtures, "node_modules", "m1", "a.js")}?#fragment`,
	);

	testResolveContext("context for fixtures", fixtures, "./", fixtures);
	testResolveContext(
		"context for fixtures/lib",
		fixtures,
		"./lib",
		path.join(fixtures, "lib"),
	);
	testResolveContext(
		"context for fixtures with ..",
		fixtures,
		"./lib/../../fixtures/./lib/..",
		fixtures,
	);

	testResolveContext(
		"context for fixtures with query",
		fixtures,
		"./?query",
		`${fixtures}?query`,
	);

	testResolve(
		"differ between directory and file, resolve file",
		fixtures,
		"./dirOrFile",
		path.join(fixtures, "dirOrFile.js"),
	);
	testResolve(
		"differ between directory and file, resolve directory",
		fixtures,
		"./dirOrFile/",
		path.join(fixtures, "dirOrFile", "index.js"),
	);

	testResolve(
		"find node_modules outside of node_modules",
		path.join(fixtures, "browser-module", "node_modules"),
		"m1/a",
		path.join(fixtures, "node_modules", "m1", "a.js"),
	);

	testResolve(
		"don't crash on main field pointing to self",
		fixtures,
		"./main-field-self",
		path.join(fixtures, "main-field-self", "index.js"),
	);

	testResolve(
		"don't crash on main field pointing to self",
		fixtures,
		"./main-field-self2",
		path.join(fixtures, "main-field-self2", "index.js"),
	);

	testResolve(
		"handle fragment edge case (no fragment)",
		fixtures,
		"./no#fragment/#/#",
		path.join(fixtures, "no\0#fragment/\0#", "\0#.js"),
	);

	testResolve(
		"handle fragment edge case (fragment)",
		fixtures,
		"./no#fragment/#/",
		`${path.join(fixtures, "no.js")}#fragment/#/`,
	);

	testResolve(
		"handle fragment escaping",
		fixtures,
		"./no\0#fragment/\0#/\0##fragment",
		`${path.join(fixtures, "no\0#fragment/\0#", "\0#.js")}#fragment`,
	);

	testResolve(
		"handle file URL",
		fixtures,
		url.pathToFileURL(path.resolve(fixtures, "./main1.js")).toString(),
		path.join(fixtures, "main1.js"),
	);

	testResolve(
		"handle file URL with query",
		fixtures,
		`${url
			.pathToFileURL(path.resolve(fixtures, "./main1.js"))
			.toString()}?query`,
		path.join(fixtures, "main1.js"),
	);

	testResolve(
		"handle file URL with fragment",
		fixtures,
		`${url
			.pathToFileURL(path.resolve(fixtures, "./main1.js"))
			.toString()}#fragment`,
		path.join(fixtures, "main1.js"),
	);

	testResolve(
		"handle file URL with query and fragment",
		fixtures,
		`${url
			.pathToFileURL(path.resolve(fixtures, "./main1.js"))
			.toString()}?query#fragment`,
		path.join(fixtures, "main1.js"),
	);

	it("should correctly resolve", (t, done) => {
		const issue238 = path.resolve(fixtures, "issue-238");

		issue238Resolve(
			path.resolve(issue238, "./src/common"),
			"config/myObjectFile",
			(err, filename) => {
				if (err) done(err);
				assert.notStrictEqual(filename, undefined);
				assert.deepStrictEqual(
					filename,
					path.resolve(issue238, "./src/common/config/myObjectFile.js"),
				);
				done();
			},
		);
	});

	it("should correctly resolve with preferRelative", (t, done) => {
		preferRelativeResolve(fixtures, "main1.js", (err, filename) => {
			if (err) done(err);
			assert.notStrictEqual(filename, undefined);
			assert.deepStrictEqual(filename, path.join(fixtures, "main1.js"));
			done();
		});
	});

	it("should correctly resolve with preferRelative #2", (t, done) => {
		preferRelativeResolve(fixtures, "m1/a.js", (err, filename) => {
			if (err) done(err);
			assert.notStrictEqual(filename, undefined);
			assert.deepStrictEqual(
				filename,
				path.join(fixtures, "node_modules", "m1", "a.js"),
			);
			done();
		});
	});

	it("should not crash when passing undefined as path", (t, done) => {
		// @ts-expect-error testing invalid arguments
		resolve(fixtures, undefined, (err) => {
			assert.ok(err instanceof Error);
			done();
		});
	});

	it("should not crash when passing undefined as context", (t, done) => {
		// @ts-expect-error testing invalid arguments
		resolve({}, undefined, "./test/resolve.js", (err) => {
			assert.ok(err instanceof Error);
			done();
		});
	});

	it("should not crash when passing undefined everywhere", (t, done) => {
		// @ts-expect-error testing invalid arguments
		resolve(undefined, undefined, undefined, undefined, (err) => {
			assert.ok(err instanceof Error);
			done();
		});
	});
});

describe("Resolver internals", () => {
	const fs = require("fs");

	const createResolver = (options = {}) =>
		resolve.ResolverFactory.createResolver({
			fileSystem: new resolve.CachedInputFileSystem(fs, 4000),
			extensions: [".js"],
			...options,
		});

	it("should settle promises without Promise.withResolvers", async () => {
		const promise = /** @type {{ withResolvers?: unknown }} */ (
			/** @type {unknown} */ (Promise)
		);
		// eslint-disable-next-line n/no-unsupported-features/es-syntax
		const original = promise.withResolvers;
		let FreshResolver;
		try {
			// Picked when the module loads, so load it again without it
			// eslint-disable-next-line n/no-unsupported-features/es-syntax
			promise.withResolvers = undefined;
			FreshResolver = /** @type {typeof import("../lib/Resolver")} */ (
				requireFresh("../lib/Resolver")
			);
		} finally {
			// eslint-disable-next-line n/no-unsupported-features/es-syntax
			promise.withResolvers = original;
		}
		const r = new FreshResolver(
			fs,
			/** @type {import("../lib/ResolverFactory").ResolveOptions} */ ({}),
		);
		r.hooks.resolve.tapAsync("Test", (request, resolveContext, callback) => {
			if (request.request !== "ok") return callback();
			callback(null, { ...request, path: "/ok" });
		});
		assert.strictEqual(await r.resolvePromise({}, "/", "ok"), "/ok");
		await assert.rejects(r.resolvePromise({}, "/", "missing"), {
			message: "Can't resolve 'missing' in '/'",
		});
	});

	it("should return a hook passed to ensureHook", () => {
		const r = createResolver();
		assert.strictEqual(r.ensureHook(r.hooks.resolve), r.hooks.resolve);
	});

	it("should call back without a result for a hook with no taps", (t, done) => {
		const r = createResolver();
		const hook = r.ensureHook("unusedHook");
		r.doResolve(
			hook,
			{ path: fixtures, request: "./a" },
			null,
			{},
			(err, result) => {
				assert.ifError(err);
				assert.strictEqual(result, undefined);
				done();
			},
		);
	});

	it("should throw from resolveSync when a yield takes the result", () => {
		const r = createResolver({ useSyncFileSystemCalls: true });
		/** @type {string[]} */
		const yielded = [];
		assert.throws(
			() =>
				r.resolveSync({}, fixtures, "./a", {
					yield: (request) =>
						yielded.push(/** @type {string} */ (request.path)),
				}),
			{ message: "No result" },
		);
		assert.deepStrictEqual(yielded, [path.join(fixtures, "a.js")]);
	});

	it("should count and print stack entries", (t, done) => {
		const r = createResolver({
			modules: [path.join(fixtures, "node_modules")],
		});
		/** @type {{ size: number, entries: string[] } | undefined} */
		let seen;
		r.ensureHook("resolved").tapAsync(
			{ name: "Test", stage: -100 },
			(request, resolveContext, callback) => {
				// eslint-disable-next-line jsdoc/reject-any-type
				const { stack } = /** @type {any} */ (resolveContext);
				if (seen === undefined) {
					seen = { size: stack.size, entries: [...stack] };
				}
				callback();
			},
		);
		r.resolve(
			{},
			fixtures,
			"m1/a",
			{ stack: new Set(["seeded: (/x) y"]) },
			(err, result) => {
				assert.ifError(err);
				assert.strictEqual(result, path.join(fixtures, "node_modules/m1/a.js"));
				const { size, entries } =
					/** @type {{ size: number, entries: string[] }} */ (seen);
				// The pre-seeded string counts too
				assert.strictEqual(size, entries.length);
				assert.ok(entries.includes("seeded: (/x) y"));
				assert.ok(entries.some((entry) => entry.endsWith(" module")));
				done();
			},
		);
	});

	it("should count and print stack entries of a directory request", (t, done) => {
		const r = createResolver();
		/** @type {{ size: number, entries: string[] } | undefined} */
		let seen;
		r.ensureHook("resolved").tapAsync(
			{ name: "Test", stage: -100 },
			(request, resolveContext, callback) => {
				// eslint-disable-next-line jsdoc/reject-any-type
				const { stack } = /** @type {any} */ (resolveContext);
				if (seen === undefined) {
					seen = { size: stack.size, entries: [...stack] };
				}
				callback();
			},
		);
		r.resolve({}, fixtures, "./dirOrFile/", {}, (err, result) => {
			assert.ifError(err);
			assert.strictEqual(result, path.join(fixtures, "dirOrFile/index.js"));
			const { size, entries } =
				/** @type {{ size: number, entries: string[] }} */ (seen);
			assert.strictEqual(size, entries.length);
			assert.ok(entries.some((entry) => entry.endsWith(" directory")));
			done();
		});
	});

	describe("when the logging retry differs from the first pass", () => {
		/**
		 * @param {(request: import("../lib/Resolver").ResolveRequest, resolveContext: import("../lib/Resolver").ResolveContext, callback: (err?: Error | null, result?: import("../lib/Resolver").ResolveRequest | null) => void) => void} retry second pass
		 * @returns {import("../lib/Resolver")} resolver
		 */
		const createFlaky = (retry) => {
			const r = createResolver();
			let calls = 0;
			r.hooks.resolve.tapAsync(
				{ name: "Flaky", stage: -100 },
				(request, resolveContext, callback) => {
					// The first pass finds nothing, so the resolver retries with a log
					if (++calls === 1) return callback(null, null);
					retry(request, resolveContext, callback);
				},
			);
			return r;
		};

		it("should report an error of the retry", (t, done) => {
			const r = createFlaky((request, resolveContext, callback) =>
				callback(new Error("retry failed")),
			);
			r.resolve({}, fixtures, "./a", {}, (err) => {
				assert.strictEqual(/** @type {Error} */ (err).message, "retry failed");
				done();
			});
		});

		it("should yield a result the retry returns", (t, done) => {
			const r = createFlaky((request, resolveContext, callback) =>
				callback(null, { ...request, path: "/returned" }),
			);
			/** @type {string[]} */
			const yielded = [];
			r.resolve(
				{},
				fixtures,
				"./a",
				{
					yield: (request) =>
						yielded.push(/** @type {string} */ (request.path)),
				},
				(err, result) => {
					assert.ifError(err);
					assert.strictEqual(result, undefined);
					assert.deepStrictEqual(yielded, ["/returned"]);
					done();
				},
			);
		});

		it("should finish a yield of the retry", (t, done) => {
			const r = createFlaky((request, resolveContext, callback) => {
				/** @type {NonNullable<typeof resolveContext.yield>} */ (
					resolveContext.yield
				)({ ...request, path: "/yielded" });
				callback(null, null);
			});
			/** @type {string[]} */
			const yielded = [];
			r.resolve(
				{},
				fixtures,
				"./a",
				{
					yield: (request) =>
						yielded.push(/** @type {string} */ (request.path)),
				},
				(err, result) => {
					assert.ifError(err);
					assert.strictEqual(result, undefined);
					assert.deepStrictEqual(yielded, ["/yielded"]);
					done();
				},
			);
		});
	});
});
