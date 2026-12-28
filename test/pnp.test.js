"use strict";

const assert = require("assert");
const fs = require("fs");
const os = require("os");

const path = require("path");
const { CachedInputFileSystem, ResolverFactory } = require("../");
const { after, before, beforeEach, describe, it } = require("./_runner");

const nodeFileSystem = new CachedInputFileSystem(fs, 4000);
const fixture = path.resolve(__dirname, "fixtures", "pnp");

let isAdmin = false;

try {
	fs.symlinkSync("dir", path.resolve(fixture, "pkg/symlink"), "dir");
	isAdmin = true;
} catch (_err) {
	// ignore
}
try {
	fs.unlinkSync(path.resolve(fixture, "pkg/symlink"));
} catch (_err) {
	isAdmin = false;
	// ignore
}

const removeRecursively = (target) => {
	if (fs.lstatSync(target).isDirectory()) {
		for (const name of fs.readdirSync(target)) {
			removeRecursively(path.join(target, name));
		}
		fs.rmdirSync(target);
	} else {
		fs.unlinkSync(target);
	}
};

describe("pnp", () => {
	let pnpApi;
	let resolverFuzzy;
	let resolver;

	if (isAdmin) {
		before(() => {
			fs.symlinkSync("dir", path.resolve(fixture, "pkg/symlink"), "dir");
		});
	}

	beforeEach(() => {
		// eslint-disable-next-line jsdoc/reject-any-type
		pnpApi = /** @type {any} */ ({
			mocks: new Map(),
			ignoredIssuers: new Set(),
			resolveToUnqualified(request, issuer) {
				if (pnpApi.ignoredIssuers.has(issuer)) {
					return null;
				} else if (pnpApi.mocks.has(request)) {
					return pnpApi.mocks.get(request);
				}
				const err =
					/** @type {Error & { code: string, pnpCode: string }} */
					(new Error("No way"));
				err.code = "MODULE_NOT_FOUND";
				err.pnpCode = "UNDECLARED_DEPENDENCY";
				throw err;
			},
		});
		resolverFuzzy = ResolverFactory.createResolver({
			extensions: [".ts", ".js"],
			aliasFields: ["browser"],
			fileSystem: nodeFileSystem,
			alias: {
				alias: path.resolve(fixture, "pkg"),
			},
			pnpApi,
			modules: ["node_modules", path.resolve(fixture, "../pnp-a")],
		});
		resolver = ResolverFactory.createResolver({
			aliasFields: ["browser"],
			fileSystem: nodeFileSystem,
			fullySpecified: true,
			alias: {
				alias: path.resolve(fixture, "pkg"),
			},
			pnpApi,
			modules: [
				"alternative-modules",
				"node_modules",
				path.resolve(fixture, "../pnp-a"),
			],
		});
	});

	if (isAdmin) {
		after(() => {
			fs.unlinkSync(path.resolve(fixture, "pkg/symlink"));
		});
	}

	it("should resolve by going through the pnp api", (t, done) => {
		pnpApi.mocks.set("pkg", path.resolve(fixture, "pkg"));
		resolver.resolve({}, __dirname, "pkg/dir/index.js", {}, (err, result) => {
			if (err) return done(err);
			assert.deepStrictEqual(result, path.resolve(fixture, "pkg/dir/index.js"));
			done();
		});
	});

	it("should not resolve a not fully specified request when fullySpecified is set", (t, done) => {
		pnpApi.mocks.set("pkg", path.resolve(fixture, "pkg"));
		resolver.resolve({}, __dirname, "pkg/dir/index", {}, (err, _result) => {
			assert.ok(err instanceof Error);
			done();
		});
	});

	it("should track dependency to the pnp api", (t, done) => {
		pnpApi.mocks.set("pkg", path.resolve(fixture, "pkg"));
		pnpApi.mocks.set("pnpapi", path.resolve(fixture, ".pnp.js"));
		const fileDependencies = new Set();
		resolver.resolve(
			{},
			__dirname,
			"pkg/dir/index.js",
			{ fileDependencies },
			(err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(
					result,
					path.resolve(fixture, "pkg/dir/index.js"),
				);
				assert.ok(
					[...fileDependencies].includes(path.resolve(fixture, ".pnp.js")),
				);
				done();
			},
		);
	});

	it("should resolve module names with package.json", (t, done) => {
		pnpApi.mocks.set("pkg", path.resolve(fixture, "pkg"));
		resolver.resolve({}, __dirname, "pkg", {}, (err, result) => {
			if (err) return done(err);
			assert.deepStrictEqual(result, path.resolve(fixture, "pkg/main.js"));
			done();
		});
	});

	it("should resolve namespaced module names", (t, done) => {
		pnpApi.mocks.set("@user/pkg", path.resolve(fixture, "pkg"));
		resolver.resolve({}, __dirname, "@user/pkg", {}, (err, result) => {
			if (err) return done(err);
			assert.deepStrictEqual(result, path.resolve(fixture, "pkg/main.js"));
			done();
		});
	});

	it(
		"should not resolve symlinks",
		isAdmin
			? (t, done) => {
					pnpApi.mocks.set("pkg", path.resolve(fixture, "pkg"));
					resolverFuzzy.resolve(
						{},
						__dirname,
						"pkg/symlink",
						{},
						(err, result) => {
							if (err) return done(err);
							assert.deepStrictEqual(
								result,
								path.resolve(fixture, "pkg/symlink/index.js"),
							);
							done();
						},
					);
				}
			: undefined,
	);

	it("should properly deal with other extensions", (t, done) => {
		pnpApi.mocks.set("@user/pkg", path.resolve(fixture, "pkg"));
		resolverFuzzy.resolve(
			{},
			__dirname,
			"@user/pkg/typescript",
			{},
			(err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(
					result,
					path.resolve(fixture, "pkg/typescript/index.ts"),
				);
				done();
			},
		);
	});

	it("should properly deal package.json alias", (t, done) => {
		pnpApi.mocks.set("pkg", path.resolve(fixture, "pkg"));
		resolverFuzzy.resolve(
			{},
			__dirname,
			"pkg/package-alias",
			{},
			(err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(
					result,
					path.resolve(fixture, "pkg/package-alias/browser.js"),
				);
				done();
			},
		);
	});

	it("should prefer pnp resolves over normal modules", (t, done) => {
		pnpApi.mocks.set("m1", path.resolve(fixture, "../node_modules/m2"));
		resolver.resolve(
			{},
			path.resolve(__dirname, "fixtures"),
			"m1/b.js",
			{},
			(err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(
					result,
					path.resolve(fixture, "../node_modules/m2/b.js"),
				);
				done();
			},
		);
	});

	it("should prefer alternative module directories over pnp", (t, done) => {
		pnpApi.mocks.set("m1", path.resolve(fixture, "../node_modules/m2"));
		resolver.resolve(
			{},
			path.resolve(__dirname, "fixtures/prefer-pnp"),
			"m1/b.js",
			{},
			(err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(
					result,
					path.resolve(
						__dirname,
						"fixtures/prefer-pnp/alternative-modules/m1/b.js",
					),
				);
				done();
			},
		);
	});

	it("should prefer alias over pnp resolves", (t, done) => {
		pnpApi.mocks.set("alias", path.resolve(fixture, "pkg/dir"));
		resolver.resolve(
			{},
			path.resolve(__dirname, "fixtures"),
			"alias/index.js",
			{},
			(err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(result, path.resolve(fixture, "pkg/index.js"));
				done();
			},
		);
	});

	it("should prefer pnp over modules after node_modules", (t, done) => {
		pnpApi.mocks.set("m2", path.resolve(fixture, "pkg"));
		resolver.resolve(
			{},
			path.resolve(__dirname, "fixtures"),
			"m2/index.js",
			{},
			(err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(result, path.resolve(fixture, "pkg/index.js"));
				done();
			},
		);
	});

	/**
	 * Creates a project directory with a stray `node_modules` install next to
	 * the PnP managed sources, the layout from issue #273.
	 * @returns {string} the project directory
	 */
	const createStrayProject = () => {
		const project = fs.mkdtempSync(
			path.join(os.tmpdir(), "enhanced-resolve-pnp-"),
		);
		fs.mkdirSync(path.join(project, "node_modules", "m2"), { recursive: true });
		fs.writeFileSync(path.join(project, "index.js"), "");
		fs.writeFileSync(path.join(project, "node_modules", "m2", "index.js"), "");
		fs.writeFileSync(
			path.join(project, "node_modules", "m2", "missing.js"),
			"",
		);
		return project;
	};

	it("should not fall back to node_modules when the file pnp resolved to is missing", (t, done) => {
		pnpApi.mocks.set("m2", path.resolve(fixture, "pkg"));
		const project = createStrayProject();
		const resolver = ResolverFactory.createResolver({
			fileSystem: nodeFileSystem,
			pnpApi,
			modules: ["node_modules"],
		});
		resolver.resolve(
			{},
			path.join(project, "index.js"),
			"m2/missing.js",
			{},
			(err, result) => {
				removeRecursively(project);
				assert.ok(err instanceof Error);
				assert.match(err.message, /Can't resolve/);
				assert.strictEqual(result, undefined);
				done();
			},
		);
	});

	it("should still resolve the bare package through pnp when node_modules has a copy", (t, done) => {
		pnpApi.mocks.set("m2", path.resolve(fixture, "pkg"));
		const project = createStrayProject();
		const resolver = ResolverFactory.createResolver({
			fileSystem: nodeFileSystem,
			pnpApi,
			modules: ["node_modules"],
		});
		resolver.resolve(
			{},
			path.join(project, "index.js"),
			"m2",
			{},
			(err, result) => {
				removeRecursively(project);
				if (err) return done(err);
				assert.deepStrictEqual(result, path.resolve(fixture, "pkg/main.js"));
				done();
			},
		);
	});

	it("should fallback to alternatives when pnp resolving fails", (t, done) => {
		resolver.resolve(
			{},
			path.resolve(__dirname, "fixtures"),
			"m2/a.js",
			{},
			(err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(
					result,
					path.resolve(fixture, "../pnp-a/m2/a.js"),
				);
				done();
			},
		);
	});

	it("should fallback to alternatives when pnp doesn't manage the issuer", (t, done) => {
		pnpApi.ignoredIssuers.add(`${path.resolve(__dirname, "fixtures")}/`);
		// Add the wrong path on purpose to make sure the issuer is ignored
		pnpApi.mocks.set("m2", path.resolve(fixture, "pkg"));
		resolver.resolve(
			{},
			path.resolve(__dirname, "fixtures"),
			"m2/b.js",
			{},
			(err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(
					result,
					path.resolve(__dirname, "fixtures/node_modules/m2/b.js"),
				);
				done();
			},
		);
	});

	it("should call a throwing callback once when pnp doesn't manage the issuer", () => {
		pnpApi.ignoredIssuers.add(`${path.resolve(__dirname, "fixtures")}/`);
		const syncResolver = ResolverFactory.createResolver({
			fileSystem: nodeFileSystem,
			useSyncFileSystemCalls: true,
			pnpApi,
			modules: ["node_modules"],
		});
		let calls = 0;
		assert.throws(
			() =>
				syncResolver.resolve(
					{},
					path.resolve(__dirname, "fixtures"),
					"m2/b.js",
					{},
					() => {
						calls++;
						throw new Error("callback failed");
					},
				),
			/callback failed/,
		);
		assert.strictEqual(calls, 1);
	});

	it("should handle the exports field when using PnP", (t, done) => {
		pnpApi.mocks.set("m1", path.resolve(fixture, "pkg3"));
		resolver.resolve(
			{},
			path.resolve(__dirname, "fixtures"),
			"m1",
			{},
			(err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(result, path.resolve(fixture, "pkg3/a.js"));
				done();
			},
		);
	});

	it("should handle the exports field when using PnP (with sub path)", (t, done) => {
		pnpApi.mocks.set("@user/m1", path.resolve(fixture, "pkg3"));
		resolver.resolve(
			{},
			path.resolve(__dirname, "fixtures"),
			"@user/m1/x",
			{},
			(err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(result, path.resolve(fixture, "pkg3/a.js"));
				done();
			},
		);
	});

	it("falls through when pnpApi throws an UNDECLARED_DEPENDENCY error and logs each line", (t, done) => {
		const pnpApi = {
			resolveToUnqualified() {
				const err =
					/** @type {Error & { code: string, pnpCode: string }} */
					(new Error("line-1\nline-2"));
				err.code = "MODULE_NOT_FOUND";
				err.pnpCode = "UNDECLARED_DEPENDENCY";
				throw err;
			},
		};
		const resolver = ResolverFactory.createResolver({
			fileSystem: nodeFileSystem,
			pnpApi,
			modules: ["node_modules", path.resolve(fixture, "../pnp-a")],
		});
		const logs = [];
		resolver.resolve(
			{},
			path.resolve(__dirname, "fixtures"),
			"m2/a.js",
			{ log: (m) => logs.push(m) },
			(err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(
					result,
					path.resolve(fixture, "../pnp-a/m2/a.js"),
				);
				assert.strictEqual(
					logs.some((l) => l.includes("request is not managed by the pnpapi")),
					true,
				);
				done();
			},
		);
	});

	it("propagates unexpected errors from pnpApi", (t, done) => {
		const pnpApi = {
			resolveToUnqualified() {
				throw new Error("unexpected-pnp");
			},
		};
		const resolver = ResolverFactory.createResolver({
			fileSystem: nodeFileSystem,
			pnpApi,
			modules: ["node_modules", path.resolve(fixture, "../pnp-a")],
		});
		resolver.resolve(
			{},
			path.resolve(__dirname, "fixtures"),
			"m2/a.js",
			{},
			(err) => {
				assert.ok(err);
				assert.strictEqual(
					/** @type {Error} */ (err).message,
					"unexpected-pnp",
				);
				done();
			},
		);
	});

	it("returns an error when neither pnp nor the alternate find a result", (t, done) => {
		const pnpApi = {
			resolveToUnqualified() {
				return null;
			},
		};
		const resolver = ResolverFactory.createResolver({
			fileSystem: nodeFileSystem,
			pnpApi,
			modules: ["node_modules"],
		});
		resolver.resolve(
			{},
			path.resolve(__dirname, "fixtures"),
			"no-such-package",
			{},
			(err) => {
				assert.ok(err instanceof Error);
				done();
			},
		);
	});

	it("attempts the process.versions.pnp auto-detection path", () => {
		// eslint-disable-next-line jsdoc/reject-any-type
		const { pnp: originalPnp } = /** @type {any} */ (process.versions);
		try {
			Object.defineProperty(process.versions, "pnp", {
				value: "0.0.0",
				configurable: true,
			});
			assert.doesNotThrow(() =>
				ResolverFactory.createResolver({ fileSystem: nodeFileSystem }),
			);
		} finally {
			if (originalPnp === undefined) {
				// eslint-disable-next-line jsdoc/reject-any-type
				delete (/** @type {any} */ (process.versions).pnp);
			} else {
				Object.defineProperty(process.versions, "pnp", {
					value: originalPnp,
					configurable: true,
				});
			}
		}
	});

	it("wraps module.findPnpApi when process.versions.pnp is set", () => {
		// eslint-disable-next-line jsdoc/reject-any-type
		const nodeModule = /** @type {any} */ (require("module"));

		// eslint-disable-next-line jsdoc/reject-any-type
		const { versions } = /** @type {any} */ (process);
		const { pnp: originalPnp } = versions;
		const originalFindPnpApi = nodeModule.findPnpApi;
		/** @type {string[]} */
		const issuers = [];
		try {
			Object.defineProperty(versions, "pnp", {
				value: "3.0.0",
				configurable: true,
			});
			nodeModule.findPnpApi = (/** @type {string} */ issuer) => {
				issuers.push(issuer);
				if (!issuer.startsWith("/managed/")) return null;
				return {
					resolveToUnqualified: (
						/** @type {string} */ request,
						/** @type {string} */ from,
					) => `/unqualified/${request}?from=${from}`,
				};
			};
			const resolver = ResolverFactory.createResolver({
				fileSystem: nodeFileSystem,
			});
			const { pnpApi } =
				/** @type {{ pnpApi: import("../lib/PnpPlugin").PnpApiImpl }} */ (
					/** @type {unknown} */ (resolver.options)
				);
			assert.strictEqual(
				pnpApi.resolveToUnqualified("pkg", "/managed/index.js", {
					considerBuiltins: false,
				}),
				"/unqualified/pkg?from=/managed/index.js",
			);
			// An issuer outside PnP is left to the normal module lookup
			assert.strictEqual(
				pnpApi.resolveToUnqualified("pkg", "/other/index.js", {
					considerBuiltins: false,
				}),
				null,
			);
			assert.deepStrictEqual(issuers, ["/managed/index.js", "/other/index.js"]);
		} finally {
			nodeModule.findPnpApi = originalFindPnpApi;
			if (originalPnp === undefined) {
				delete versions.pnp;
			} else {
				Object.defineProperty(versions, "pnp", {
					value: originalPnp,
					configurable: true,
				});
			}
		}
	});
});

describe("pnp edge cases", () => {
	const { Volume } = require("memfs");
	const PnpPlugin = require("../lib/PnpPlugin");

	/**
	 * @param {Record<string, string | null>} map unqualified path per request, `null` for unmanaged
	 * @returns {import("../lib/PnpPlugin").PnpApiImpl} pnp API
	 */
	const createPnpApi = (map) => ({
		resolveToUnqualified: (request) =>
			Object.prototype.hasOwnProperty.call(map, request) ? map[request] : null,
	});

	/**
	 * @param {Record<string, string>} files files
	 * @param {import("../lib/PnpPlugin").PnpApiImpl} pnpApi pnp API
	 * @returns {import("../lib/Resolver")} resolver
	 */
	const createResolver = (files, pnpApi) =>
		ResolverFactory.createResolver({
			// @ts-expect-error for tests
			fileSystem: Volume.fromJSON(files),
			useSyncFileSystemCalls: true,
			pnpApi,
		});

	const notAnError = /Can't resolve/;

	it("should pass on an error from the package pnp resolved to", () => {
		const resolver = createResolver(
			{
				"/deps/dep/package.json": "{ not json",
				"/deps/dep/index.js": "",
				"/app/index.js": "",
			},
			createPnpApi({ dep: "/deps/dep" }),
		);
		assert.throws(
			() => resolver.resolveSync({}, "/app", "dep"),
			(err) => err instanceof Error && !notAnError.test(err.message),
		);
	});

	it("should pass on an error from the alternatives of an unmanaged issuer", () => {
		const resolver = createResolver(
			{
				"/app/node_modules/dep/package.json": "{ not json",
				"/app/node_modules/dep/index.js": "",
			},
			createPnpApi({}),
		);
		assert.throws(
			() => resolver.resolveSync({}, "/app", "dep"),
			(err) => err instanceof Error && !notAnError.test(err.message),
		);
	});

	it("should not record a pnp API file the API does not report", () => {
		const resolver = createResolver(
			{ "/deps/dep/index.js": "", "/app/index.js": "" },
			createPnpApi({ dep: "/deps/dep" }),
		);
		/** @type {Set<string>} */
		const fileDependencies = new Set();
		assert.strictEqual(
			resolver.resolveSync({}, "/app", "dep", { fileDependencies }),
			"/deps/dep/index.js",
		);
		assert.ok(fileDependencies.size > 0);
		// `pnpapi` resolves to nothing here, so only real lookups are recorded
		assert.ok(
			[...fileDependencies].every((file) => file.startsWith("/deps/")),
			[...fileDependencies].join("\n"),
		);
	});

	for (const [title, request] of [
		["without a request string", undefined],
		["that is not a package name", "/absolute"],
	]) {
		it(`should skip a request ${title}`, (t, done) => {
			const resolver = createResolver({}, createPnpApi({}));
			resolver.ensureHook("pnp-test");
			new PnpPlugin(
				"pnp-test",
				createPnpApi({}),
				"pnp-done",
				"pnp-alternate",
			).apply(resolver);
			resolver.doResolve(
				resolver.ensureHook("pnp-test"),
				{ path: "/app", request },
				null,
				{},
				(err, result) => {
					assert.ifError(err);
					assert.strictEqual(result, undefined);
					done();
				},
			);
		});
	}
});
