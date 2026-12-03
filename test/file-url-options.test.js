"use strict";

const assert = require("assert");

const fs = require("fs");
const path = require("path");
const { fileURLToPath, pathToFileURL } = require("url");
const enhancedResolve = require("../lib");
const CachedInputFileSystem = require("../lib/CachedInputFileSystem");
const ResolverFactory = require("../lib/ResolverFactory");
const { toPath } = require("../lib/util/path");
const { describe, it } = require("./_runner");

describe("file: URL path options", () => {
	const fixtures = path.resolve(__dirname, "fixtures");
	const modulesDir = path.resolve(fixtures, "node_modules");
	const fileSystem = new CachedInputFileSystem(fs, 4000);

	const makeResolver = (options) =>
		ResolverFactory.createResolver({
			extensions: [".js"],
			fileSystem,
			...options,
		});

	describe("roots", () => {
		it("should accept a URL instance", (t, done) => {
			const resolver = makeResolver({ roots: [pathToFileURL(fixtures)] });
			resolver.resolve({}, fixtures, "/b.js", {}, (err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(result, path.resolve(fixtures, "b.js"));
				done();
			});
		});

		it("should accept a file: URL string", (t, done) => {
			const resolver = makeResolver({
				roots: [String(pathToFileURL(fixtures))],
			});
			resolver.resolve({}, fixtures, "/b.js", {}, (err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(result, path.resolve(fixtures, "b.js"));
				done();
			});
		});
	});

	describe("modules", () => {
		it("should accept a URL instance", (t, done) => {
			const resolver = makeResolver({ modules: [pathToFileURL(modulesDir)] });
			resolver.resolve({}, fixtures, "m1/a", {}, (err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(result, path.resolve(modulesDir, "m1/a.js"));
				done();
			});
		});

		it("should accept a single URL instance", (t, done) => {
			const resolver = makeResolver({ modules: pathToFileURL(modulesDir) });
			resolver.resolve({}, fixtures, "m1/a", {}, (err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(result, path.resolve(modulesDir, "m1/a.js"));
				done();
			});
		});

		it("should accept a file: URL string", (t, done) => {
			const resolver = makeResolver({
				modules: [String(pathToFileURL(modulesDir))],
			});
			resolver.resolve({}, fixtures, "m1/a", {}, (err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(result, path.resolve(modulesDir, "m1/a.js"));
				done();
			});
		});

		it("should accept a single file: URL string", (t, done) => {
			const resolver = makeResolver({
				modules: String(pathToFileURL(modulesDir)),
			});
			resolver.resolve({}, fixtures, "m1/a", {}, (err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(result, path.resolve(modulesDir, "m1/a.js"));
				done();
			});
		});

		it("should keep folder-name entries untouched", (t, done) => {
			const resolver = makeResolver({ modules: ["node_modules"] });
			resolver.resolve({}, fixtures, "m1/a", {}, (err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(result, path.resolve(modulesDir, "m1/a.js"));
				done();
			});
		});
	});

	describe("alias", () => {
		it("should accept a URL instance as the target", (t, done) => {
			const resolver = makeResolver({
				alias: { "@": pathToFileURL(fixtures) },
			});
			resolver.resolve({}, fixtures, "@/b.js", {}, (err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(result, path.resolve(fixtures, "b.js"));
				done();
			});
		});

		it("should accept a URL instance in an array target", (t, done) => {
			const resolver = makeResolver({
				alias: { "@": [pathToFileURL(modulesDir), pathToFileURL(fixtures)] },
			});
			resolver.resolve({}, fixtures, "@/b.js", {}, (err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(result, path.resolve(fixtures, "b.js"));
				done();
			});
		});

		it("should accept array-form entries with a URL target", (t, done) => {
			const resolver = makeResolver({
				alias: [{ name: "@", alias: pathToFileURL(fixtures) }],
			});
			resolver.resolve({}, fixtures, "@/b.js", {}, (err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(result, path.resolve(fixtures, "b.js"));
				done();
			});
		});

		it("should accept a file: URL string as the target", (t, done) => {
			const resolver = makeResolver({
				alias: { "@": String(pathToFileURL(fixtures)) },
			});
			resolver.resolve({}, fixtures, "@/b.js", {}, (err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(result, path.resolve(fixtures, "b.js"));
				done();
			});
		});

		it("should accept a file: URL string in an array target", (t, done) => {
			const resolver = makeResolver({
				alias: {
					"@": [
						String(pathToFileURL(modulesDir)),
						String(pathToFileURL(fixtures)),
					],
				},
			});
			resolver.resolve({}, fixtures, "@/b.js", {}, (err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(result, path.resolve(fixtures, "b.js"));
				done();
			});
		});
	});

	describe("restrictions", () => {
		it("should accept a URL instance", (t, done) => {
			const resolver = makeResolver({
				restrictions: [pathToFileURL(fixtures)],
			});
			resolver.resolve({}, fixtures, "./b.js", {}, (err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(result, path.resolve(fixtures, "b.js"));
				done();
			});
		});

		it("should keep RegExp entries untouched", (t, done) => {
			const resolver = makeResolver({ restrictions: [/\.js$/] });
			resolver.resolve({}, fixtures, "./b.js", {}, (err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(result, path.resolve(fixtures, "b.js"));
				done();
			});
		});

		it("should accept a file: URL string", (t, done) => {
			const resolver = makeResolver({
				restrictions: [String(pathToFileURL(fixtures))],
			});
			resolver.resolve({}, fixtures, "./b.js", {}, (err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(result, path.resolve(fixtures, "b.js"));
				done();
			});
		});

		it("should still block a request outside a file: URL string", (t, done) => {
			const resolver = makeResolver({
				restrictions: [String(pathToFileURL(modulesDir))],
			});
			resolver.resolve({}, fixtures, "./b.js", {}, (err) => {
				assert.ok(err instanceof Error);
				done();
			});
		});
	});

	describe("tsconfig", () => {
		const tsconfigDir = path.resolve(fixtures, "tsconfig-paths", "base");
		const tsconfigFile = path.join(tsconfigDir, "tsconfig.json");

		it("should accept a URL instance as the config file", (t, done) => {
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx"],
				mainFields: ["browser", "main"],
				mainFiles: ["index"],
				tsconfig: pathToFileURL(tsconfigFile),
			});
			resolver.resolve(
				{},
				tsconfigDir,
				"@components/button",
				{},
				(err, result) => {
					if (err) return done(err);
					assert.deepStrictEqual(
						result,
						path.join(tsconfigDir, "src", "components", "button.ts"),
					);
					done();
				},
			);
		});

		it("should accept a file: URL string as the config file", (t, done) => {
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx"],
				mainFields: ["browser", "main"],
				mainFiles: ["index"],
				tsconfig: String(pathToFileURL(tsconfigFile)),
			});
			resolver.resolve(
				{},
				tsconfigDir,
				"@components/button",
				{},
				(err, result) => {
					if (err) return done(err);
					assert.deepStrictEqual(
						result,
						path.join(tsconfigDir, "src", "components", "button.ts"),
					);
					done();
				},
			);
		});

		it("should accept a URL instance as options.configFile", (t, done) => {
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx"],
				mainFields: ["browser", "main"],
				mainFiles: ["index"],
				tsconfig: { configFile: pathToFileURL(tsconfigFile) },
			});
			resolver.resolve(
				{},
				tsconfigDir,
				"@components/button",
				{},
				(err, result) => {
					if (err) return done(err);
					assert.deepStrictEqual(
						result,
						path.join(tsconfigDir, "src", "components", "button.ts"),
					);
					done();
				},
			);
		});
	});

	describe("packageMap", () => {
		const packageMapDir = path.resolve(fixtures, "package-map");
		const packageMapFile = path.join(packageMapDir, "package-map.json");
		const appDir = path.join(packageMapDir, "packages", "app");
		const expected = path.join(packageMapDir, "packages", "utils", "index.js");

		it("should accept a URL instance as the config file", (t, done) => {
			const resolver = makeResolver({
				packageMap: pathToFileURL(packageMapFile),
			});
			resolver.resolve({}, appDir, "@acme/utils", {}, (err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(result, expected);
				done();
			});
		});

		it("should accept a file: URL string as the config file", (t, done) => {
			const resolver = makeResolver({
				packageMap: String(pathToFileURL(packageMapFile)),
			});
			resolver.resolve({}, appDir, "@acme/utils", {}, (err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(result, expected);
				done();
			});
		});

		it("should accept a URL instance as options.configFile", (t, done) => {
			const resolver = makeResolver({
				packageMap: {
					configFile: pathToFileURL(packageMapFile),
					packages: {
						app: {
							url: "./packages/app",
							dependencies: { "@acme/utils": "utils" },
						},
						utils: { url: "./packages/utils" },
					},
				},
			});
			resolver.resolve({}, appDir, "@acme/utils", {}, (err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(result, expected);
				done();
			});
		});

		it("should accept a file: URL as a package entry url", (t, done) => {
			const resolver = makeResolver({
				packageMap: {
					configFile: packageMapFile,
					packages: {
						app: {
							url: String(pathToFileURL(appDir)),
							dependencies: { "@acme/utils": "utils" },
						},
						utils: {
							url: String(
								pathToFileURL(path.join(packageMapDir, "packages", "utils")),
							),
						},
					},
				},
			});
			resolver.resolve({}, appDir, "@acme/utils", {}, (err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(result, expected);
				done();
			});
		});
	});

	describe("toPath", () => {
		it("should convert a file: URL instance to a path", () => {
			assert.strictEqual(toPath(pathToFileURL(modulesDir)), modulesDir);
		});

		it("should convert a file: URL string to a path", () => {
			assert.strictEqual(toPath(String(pathToFileURL(modulesDir))), modulesDir);
		});

		it("should decode a percent-encoded file: URL string", () => {
			const encoded = path.resolve(fixtures, "a directory");
			assert.strictEqual(toPath(String(pathToFileURL(encoded))), encoded);
		});

		it("should accept an upper-case scheme", () => {
			const url = String(pathToFileURL(modulesDir));
			assert.strictEqual(
				toPath(`FILE://${url.slice("file://".length)}`),
				modulesDir,
			);
		});

		// Only the `file://` prefix names a URL, so a path spelled `file:`
		// stays a path — as it does for Node `fs` (nodejs/node#17658).
		it("should leave paths untouched, `file:`-prefixed ones included", () => {
			assert.strictEqual(toPath("file:foo"), "file:foo");
			assert.strictEqual(toPath("filesystem"), "filesystem");
			assert.strictEqual(toPath(""), "");
			assert.strictEqual(toPath(modulesDir), modulesDir);
		});
	});
});

describe("file: URL resolve context and request", () => {
	const fixtures = path.resolve(__dirname, "fixtures");
	const bFile = path.resolve(fixtures, "b.js");
	const fileSystem = new CachedInputFileSystem(fs, 4000);

	const resolver = ResolverFactory.createResolver({
		extensions: [".js"],
		fileSystem,
	});

	describe("context (path) argument", () => {
		it("should accept a URL instance as the context path", (t, done) => {
			resolver.resolve(
				{},
				pathToFileURL(fixtures),
				"./b.js",
				{},
				(err, result) => {
					if (err) return done(err);
					assert.deepStrictEqual(result, bFile);
					done();
				},
			);
		});

		it("should accept a URL context when the context object is omitted", (t, done) => {
			resolver.resolve(pathToFileURL(fixtures), "./b.js", {}, (err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(result, bFile);
				done();
			});
		});

		it("should accept a file: URL string as the context path", (t, done) => {
			resolver.resolve(
				{},
				String(pathToFileURL(fixtures)),
				"./b.js",
				{},
				(err, result) => {
					if (err) return done(err);
					assert.deepStrictEqual(result, bFile);
					done();
				},
			);
		});

		it("should accept a file: URL string when the context object is omitted", (t, done) => {
			resolver.resolve(
				String(pathToFileURL(fixtures)),
				"./b.js",
				{},
				(err, result) => {
					if (err) return done(err);
					assert.deepStrictEqual(result, bFile);
					done();
				},
			);
		});

		it("should still reject a non-string, non-URL context path", (t, done) => {
			// @ts-expect-error for tests
			resolver.resolve({}, 42, "./b.js", {}, (err) => {
				assert.ok(err instanceof Error);
				assert.match(
					/** @type {Error} */ (err).message,
					/path argument is not a string/,
				);
				done();
			});
		});
	});

	describe("request argument", () => {
		it("should accept a file: URL instance as the request", (t, done) => {
			resolver.resolve(
				{},
				fixtures,
				pathToFileURL(bFile),
				{},
				(err, result) => {
					if (err) return done(err);
					assert.deepStrictEqual(result, bFile);
					done();
				},
			);
		});

		it("should accept a file: URL string as the request", (t, done) => {
			resolver.resolve(
				{},
				fixtures,
				String(pathToFileURL(bFile)),
				{},
				(err, result) => {
					if (err) return done(err);
					assert.deepStrictEqual(result, bFile);
					done();
				},
			);
		});

		it("should still reject a non-string, non-URL request", (t, done) => {
			// @ts-expect-error for tests
			resolver.resolve({}, fixtures, 42, {}, (err) => {
				assert.ok(err instanceof Error);
				assert.match(
					/** @type {Error} */ (err).message,
					/request argument is not a string/,
				);
				done();
			});
		});
	});

	// With both arguments as URL instances the pair mirrors `new URL(request,
	// context)` — request is the first param, context the base — so an absolute
	// `file:` request wins over the context base, exactly like the URL constructor.
	describe("both context and request as URL", () => {
		it("should resolve a URL request against a URL context like new URL()", (t, done) => {
			const contextURL = pathToFileURL(fixtures);
			const requestURL = pathToFileURL(bFile);
			resolver.resolve({}, contextURL, requestURL, {}, (err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(result, bFile);
				assert.deepStrictEqual(
					result,
					fileURLToPath(new URL(requestURL, contextURL)),
				);
				done();
			});
		});
	});

	describe("high-level resolve API", () => {
		it("resolve should accept a URL context with the context object omitted", (t, done) => {
			enhancedResolve(pathToFileURL(fixtures), "./b.js", (err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(result, bFile);
				done();
			});
		});

		it("resolve should accept a file: URL string context with the context object omitted", (t, done) => {
			enhancedResolve(
				String(pathToFileURL(fixtures)),
				"./b.js",
				(err, result) => {
					if (err) return done(err);
					assert.deepStrictEqual(result, bFile);
					done();
				},
			);
		});

		it("resolveSync should accept a file: URL string context", () => {
			assert.deepStrictEqual(
				enhancedResolve.sync(String(pathToFileURL(fixtures)), "./b.js"),
				bFile,
			);
		});

		it("resolvePromise should accept a file: URL string context", async () => {
			assert.deepStrictEqual(
				await enhancedResolve.promise(
					String(pathToFileURL(fixtures)),
					"./b.js",
				),
				bFile,
			);
		});

		it("resolveSync should accept a URL context", () => {
			assert.deepStrictEqual(
				enhancedResolve.sync(pathToFileURL(fixtures), "./b.js"),
				bFile,
			);
		});

		it("resolvePromise should accept a URL context", async () => {
			assert.deepStrictEqual(
				await enhancedResolve.promise(pathToFileURL(fixtures), "./b.js"),
				bFile,
			);
		});
	});
});

describe("file: URL edge cases", () => {
	const fixtures = path.resolve(__dirname, "fixtures");
	const bFile = path.resolve(fixtures, "b.js");
	const resolver = ResolverFactory.createResolver({
		extensions: [".js"],
		fileSystem: new CachedInputFileSystem(fs, 4000),
	});
	const syncResolver = ResolverFactory.createResolver({
		extensions: [".js"],
		fileSystem: new CachedInputFileSystem(fs, 4000),
		useSyncFileSystemCalls: true,
	});

	it("resolveSync should accept a URL parent without a context", () => {
		assert.strictEqual(
			syncResolver.resolveSync(pathToFileURL(`${fixtures}/`), "./b.js"),
			bFile,
		);
	});

	it("resolvePromise should accept a URL parent without a context", async () => {
		assert.strictEqual(
			await resolver.resolvePromise(pathToFileURL(`${fixtures}/`), "./b.js"),
			bFile,
		);
	});

	it("should fail to resolve an invalid file: URL request", (t, done) => {
		// The context has an index.js, which an empty request would find.
		const context = path.resolve(fixtures, "extensions");
		resolver.resolve({}, context, "file:///a%2Fb.js", {}, (err, result) => {
			assert.ok(err instanceof Error, `resolved to ${result}`);
			done();
		});
	});

	it("should fail to resolve from an invalid file: URL parent", (t, done) => {
		resolver.resolve({}, "file:///a%2F", "./b.js", {}, (err) => {
			// Node's own error: Jest gives tests a separate `Error`, so no
			// `instanceof` check.
			assert.strictEqual(
				/** @type {NodeJS.ErrnoException} */ (err).code,
				"ERR_INVALID_FILE_URL_PATH",
			);
			done();
		});
	});

	it("resolvePromise should reject an invalid file: URL parent", async () => {
		await assert.rejects(
			resolver.resolvePromise({}, new URL("file:///a%2F"), "./b.js"),
		);
	});

	it("should call a throwing callback once for an invalid parent", () => {
		let calls = 0;
		assert.throws(
			() =>
				resolver.resolve(
					{},
					/** @type {string} */ (/** @type {unknown} */ (null)),
					"./b.js",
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
});
