"use strict";

const assert = require("assert");
const fs = require("fs");

const path = require("path");
const { Volume } = require("memfs");

const CachedInputFileSystem = require("../lib/CachedInputFileSystem");
const ResolverFactory = require("../lib/ResolverFactory");
const { describe, it } = require("./_runner");

describe("extension-alias", () => {
	const fixture = path.resolve(__dirname, "fixtures", "extension-alias");
	const nodeFileSystem = new CachedInputFileSystem(fs, 4000);

	const resolver = ResolverFactory.createResolver({
		extensions: [".js"],
		fileSystem: nodeFileSystem,
		mainFiles: ["index.js"],
		extensionAlias: {
			".js": [".ts", ".js"],
			".mjs": ".mts",
		},
	});

	it("should alias fully specified file", (t, done) => {
		resolver.resolve({}, fixture, "./index.js", {}, (err, result) => {
			if (err) return done(err);
			assert.deepStrictEqual(result, path.resolve(fixture, "index.ts"));
			done();
		});
	});

	it("should alias fully specified file when there are two alternatives", (t, done) => {
		resolver.resolve({}, fixture, "./dir/index.js", {}, (err, result) => {
			if (err) return done(err);
			assert.deepStrictEqual(result, path.resolve(fixture, "dir", "index.ts"));
			done();
		});
	});

	it("should also allow the second alternative", (t, done) => {
		resolver.resolve({}, fixture, "./dir2/index.js", {}, (err, result) => {
			if (err) return done(err);
			assert.deepStrictEqual(result, path.resolve(fixture, "dir2", "index.js"));
			done();
		});
	});

	it("should support alias option without an array", (t, done) => {
		resolver.resolve({}, fixture, "./dir2/index.mjs", {}, (err, result) => {
			if (err) return done(err);
			assert.deepStrictEqual(
				result,
				path.resolve(fixture, "dir2", "index.mts"),
			);
			done();
		});
	});

	it("should not allow to fallback to the original extension or add extensions", (t, done) => {
		resolver.resolve({}, fixture, "./index.mjs", {}, (err, _result) => {
			assert.ok(err instanceof Error);
			done();
		});
	});

	describe("fallback to the original request", () => {
		it("should resolve a directory whose name ends with the aliased extension", (t, done) => {
			resolver.resolve({}, fixture, "./dir3.js", {}, (err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(
					result,
					path.resolve(fixture, "dir3.js", "index.js"),
				);
				done();
			});
		});

		it("should resolve a package whose name ends with the aliased extension behind an alias", (t, done) => {
			const aliasResolver = ResolverFactory.createResolver({
				extensions: [".js"],
				fileSystem: nodeFileSystem,
				mainFields: ["main"],
				mainFiles: ["index"],
				modules: ["node_modules"],
				alias: { vendor: path.resolve(fixture, "node_modules") },
				extensionAlias: { ".js": [".ts", ".js"] },
			});
			aliasResolver.resolve({}, fixture, "vendor/pkg.js", {}, (err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(
					result,
					path.resolve(fixture, "node_modules", "pkg.js", "dist", "main.js"),
				);
				done();
			});
		});

		it("should not fall back when the original extension is not an alias", (t, done) => {
			const strictResolver = ResolverFactory.createResolver({
				extensions: [".js"],
				fileSystem: nodeFileSystem,
				mainFiles: ["index.js"],
				extensionAlias: { ".js": [".ts"] },
			});
			strictResolver.resolve({}, fixture, "./dir3.js", {}, (err, _result) => {
				assert.ok(err instanceof Error);
				done();
			});
		});
	});

	it("should try multiple extension aliases in order and logs each failure", (t, done) => {
		const resolver = ResolverFactory.createResolver({
			fileSystem: nodeFileSystem,
			extensionAlias: { ".js": [".missing1", ".missing2", ".js"] },
		});
		const log = [];
		resolver.resolve(
			{},
			path.join(__dirname, "fixtures"),
			"./a.js",
			{ log: (m) => log.push(m) },
			(err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(
					result,
					path.join(path.join(__dirname, "fixtures"), "a.js"),
				);
				assert.strictEqual(
					log.some((l) => l.includes("Failed to alias from extension alias")),
					true,
				);
				done();
			},
		);
	});

	describe("imports field", () => {
		const importsFixture = path.resolve(
			__dirname,
			"fixtures",
			"imports-field-extension-alias",
		);

		it("should apply extension alias to paths resolved via imports field", (t, done) => {
			resolver.resolve({}, importsFixture, "#foo", {}, (err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(result, path.resolve(importsFixture, "foo.ts"));
				done();
			});
		});

		it("should fall back to later alternatives when first alias does not exist", (t, done) => {
			resolver.resolve({}, importsFixture, "#bar", {}, (err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(result, path.resolve(importsFixture, "bar.js"));
				done();
			});
		});

		it("should support single-string alias (no array) via imports field", (t, done) => {
			resolver.resolve({}, importsFixture, "#only", {}, (err, _result) => {
				// ".mjs": ".mts" is a strict mapping with no fallback, so this
				// should error because only.mts does not exist
				assert.ok(err instanceof Error);
				done();
			});
		});

		it("should not fall back to the original extension via imports field (strict alias)", (t, done) => {
			const strictResolver = ResolverFactory.createResolver({
				extensions: [".js"],
				fileSystem: nodeFileSystem,
				extensionAlias: { ".js": [".ts"] },
			});
			strictResolver.resolve({}, importsFixture, "#bar", {}, (err, _result) => {
				// bar.ts does not exist and we explicitly disallow fallback
				assert.ok(err instanceof Error);
				done();
			});
		});
	});

	describe("exports field (extensionAliasForExports)", () => {
		const exportsFixture = path.resolve(
			__dirname,
			"fixtures",
			"exports-field-extension-alias-opt-in",
		);

		it("should not apply extension alias to exports-field targets by default (Node.js-aligned)", (t, done) => {
			const defaultResolver = ResolverFactory.createResolver({
				extensions: [".js"],
				extensionAlias: { ".js": [".ts", ".js"] },
				fileSystem: nodeFileSystem,
				fullySpecified: true,
				conditionNames: ["default"],
			});
			defaultResolver.resolve(
				{},
				exportsFixture,
				"pkg/string.js",
				{},
				(err, result) => {
					if (err) return done(err);
					assert.deepStrictEqual(
						result,
						path.resolve(exportsFixture, "./node_modules/pkg/dist/string.js"),
					);
					done();
				},
			);
		});

		it("should prefer the TS source over the exports-declared JS target when the option is enabled", (t, done) => {
			const tsResolver = ResolverFactory.createResolver({
				extensions: [".js"],
				extensionAlias: { ".js": [".ts", ".js"] },
				extensionAliasForExports: true,
				fileSystem: nodeFileSystem,
				fullySpecified: true,
				conditionNames: ["default"],
			});
			tsResolver.resolve(
				{},
				exportsFixture,
				"pkg/string.js",
				{},
				(err, result) => {
					if (err) return done(err);
					assert.deepStrictEqual(
						result,
						path.resolve(exportsFixture, "./node_modules/pkg/dist/string.ts"),
					);
					done();
				},
			);
		});
	});

	describe("should not apply extension alias to extensions or mainFiles field", () => {
		const resolver = ResolverFactory.createResolver({
			extensions: [".js"],
			fileSystem: nodeFileSystem,
			mainFiles: ["index.js"],
			extensionAlias: {
				".js": [],
			},
		});

		it("directory", (t, done) => {
			resolver.resolve({}, fixture, "./dir2", {}, (err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(
					result,
					path.resolve(fixture, "dir2", "index.js"),
				);
				done();
			});
		});

		it("file", (t, done) => {
			resolver.resolve({}, fixture, "./dir2/index", {}, (err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(
					result,
					path.resolve(fixture, "dir2", "index.js"),
				);
				done();
			});
		});
	});

	it("should try the next alias after a cycle in an earlier one", () => {
		const cycleResolver = ResolverFactory.createResolver({
			// @ts-expect-error for tests
			fileSystem: Volume.fromJSON({ "/p/package.json": "{}", "/p/foo.js": "" }),
			useSyncFileSystemCalls: true,
			alias: { "/p/foo.ts": "/p/loop.ts", "/p/loop.ts": "/p/foo.ts" },
			extensionAlias: { ".js": [".ts", ".js"] },
		});
		assert.strictEqual(
			cycleResolver.resolveSync({}, "/p", "./foo.js"),
			"/p/foo.js",
		);
	});

	describe("with alias chains behind every alternative", () => {
		/**
		 * @param {number} length number of hops
		 * @param {boolean} cycle whether the last hop leads back to the first
		 * @param {boolean} sync whether to use sync file system calls
		 * @returns {{ resolver: import("../lib/Resolver"), steps: () => number }} resolver
		 */
		const createChain = (length, cycle, sync) => {
			// Each hop forks into `.ts`, `.js` and the original request, and all
			// of them reach the next hop
			/** @type {Record<string, string>} */
			const alias = {};
			for (let i = 0; i < length; i++) {
				const next = cycle ? (i + 1) % length : i + 1;
				alias[`/p/x${i}.ts`] = `/p/./x${next}.js`;
				alias[`/p/x${i}.js`] = `/p/./x${next}.js`;
			}
			const chainResolver = ResolverFactory.createResolver({
				// @ts-expect-error for tests
				fileSystem: Volume.fromJSON({ "/p/package.json": "{}" }),
				useSyncFileSystemCalls: sync,
				alias,
				extensionAlias: { ".js": [".ts", ".js"] },
			});
			let steps = 0;
			chainResolver.hooks.resolveStep.tap("Count", () => steps++);
			return { resolver: chainResolver, steps: () => steps };
		};

		it("should fail a failing chain in linear time", (t, done) => {
			const { resolver, steps } = createChain(12, false, false);
			resolver.resolve({}, "/p", "./x0.js", {}, (err) => {
				assert.ok(err);
				assert.ok(/Can't resolve/.test(err.message), err.message);
				assert.ok(steps() < 3000, `took ${steps()} steps`);
				done();
			});
		});

		it("should fail a failing chain in linear time (sync)", () => {
			const { resolver, steps } = createChain(12, false, true);
			assert.throws(
				() => resolver.resolveSync({}, "/p", "./x0.js"),
				/Can't resolve/,
			);
			assert.ok(steps() < 3000, `took ${steps()} steps`);
		});

		it("should fail a chain past the depth limit in linear time", () => {
			const { resolver, steps } = createChain(40, false, true);
			assert.throws(
				() => resolver.resolveSync({}, "/p", "./x0.js"),
				/more than 256 steps/,
			);
			assert.ok(steps() < 3000, `took ${steps()} steps`);
		});

		it("should fail a cycle in linear time", () => {
			const { resolver, steps } = createChain(16, true, true);
			assert.throws(
				() => resolver.resolveSync({}, "/p", "./x0.js"),
				/Recursion in resolving/,
			);
			assert.ok(steps() < 3000, `took ${steps()} steps`);
		});
	});
});
