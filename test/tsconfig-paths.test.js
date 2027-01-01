"use strict";

const assert = require("assert");
const fs = require("fs");
const os = require("os");

const path = require("path");

const { ResolverFactory } = require("../");
const CachedInputFileSystem = require("../lib/CachedInputFileSystem");
const TsconfigPathsPlugin = require("../lib/TsconfigPathsPlugin");
const { after, before, describe, it } = require("./_runner");

const fileSystem = new CachedInputFileSystem(fs, 4000);

const baseExampleDir = path.resolve(
	__dirname,
	"fixtures",
	"tsconfig-paths",
	"base",
);
const extendsExampleDir = path.resolve(
	__dirname,
	"fixtures",
	"tsconfig-paths",
	"extends-base",
);
const extendsNpmDir = path.resolve(
	__dirname,
	"fixtures",
	"tsconfig-paths",
	"extends-npm",
);
const extendsCircularDir = path.resolve(
	__dirname,
	"fixtures",
	"tsconfig-paths",
	"extends-circular",
);
const referencesProjectDir = path.resolve(
	__dirname,
	"fixtures",
	"tsconfig-paths",
	"references-project",
);
const referencesCircularDir = path.resolve(
	__dirname,
	"fixtures",
	"tsconfig-paths",
	"references-circular",
);
const extendsUnscopedPkgDir = path.resolve(
	__dirname,
	"fixtures",
	"tsconfig-paths",
	"extends-unscoped-pkg",
);
const extendsNpmWorkspaceDir = path.resolve(
	__dirname,
	"fixtures",
	"tsconfig-paths",
	"extends-npm-workspace",
);

// eslint-disable-next-line jsdoc/reject-any-type
/** @typedef {any} EXPECTED_ANY */

describe("TsconfigPathsPlugin", () => {
	it("resolves exact mapped path '@components/*' via tsconfig option (example)", (t, done) => {
		const resolver = ResolverFactory.createResolver({
			fileSystem,
			extensions: [".ts", ".tsx"],
			mainFields: ["browser", "main"],
			mainFiles: ["index"],
			tsconfig: path.join(baseExampleDir, "tsconfig.json"),
			useSyncFileSystemCalls: true,
		});

		resolver.resolve(
			{},
			baseExampleDir,
			"@components/button",
			{},
			(err, result) => {
				if (err) return done(err);
				if (!result) return done(new Error("No result"));
				assert.deepStrictEqual(
					result,
					path.join(baseExampleDir, "src", "components", "button.ts"),
				);
				done();
			},
		);
	});

	it("when multiple patterns match a module specifier, the pattern with the longest matching prefix before any * token is used:", (t, done) => {
		const resolver = ResolverFactory.createResolver({
			fileSystem,
			extensions: [".ts", ".tsx"],
			mainFields: ["browser", "main"],
			mainFiles: ["index"],
			tsconfig: path.join(baseExampleDir, "tsconfig.json"),
		});

		resolver.resolve({}, baseExampleDir, "longest/bar", {}, (err, result) => {
			if (err) return done(err);
			if (!result) return done(new Error("No result"));
			assert.deepStrictEqual(
				result,
				path.join(baseExampleDir, "src", "mapped", "longest", "three.ts"),
			);
			resolver.resolve({}, baseExampleDir, "longest/bar", {}, (err, result) => {
				if (err) return done(err);
				if (!result) return done(new Error("No result"));
				assert.deepStrictEqual(
					result,
					path.join(baseExampleDir, "src", "mapped", "longest", "three.ts"),
				);
				done();
			});
		});
	});

	it("resolves exact mapped path 'foo' via tsconfig option (example)", (t, done) => {
		const resolver = ResolverFactory.createResolver({
			fileSystem,
			extensions: [".ts", ".tsx"],
			mainFields: ["browser", "main"],
			mainFiles: ["index"],
			tsconfig: path.join(baseExampleDir, "tsconfig.json"),
			useSyncFileSystemCalls: true,
		});

		resolver.resolve({}, baseExampleDir, "foo", {}, (err, result) => {
			if (err) return done(err);
			if (!result) return done(new Error("No result"));
			assert.deepStrictEqual(
				result,
				path.join(baseExampleDir, "src", "mapped", "foo", "index.ts"),
			);
			done();
		});
	});

	it("resolves wildcard mapped path 'bar/*' via tsconfig option (example)", (t, done) => {
		const resolver = ResolverFactory.createResolver({
			fileSystem,
			extensions: [".ts", ".tsx"],
			mainFields: ["browser", "main"],
			mainFiles: ["index"],
			tsconfig: path.join(baseExampleDir, "tsconfig.json"),
			useSyncFileSystemCalls: true,
		});

		resolver.resolve({}, baseExampleDir, "bar/file1", {}, (err, result) => {
			if (err) return done(err);
			if (!result) return done(new Error("No result"));
			assert.deepStrictEqual(
				result,
				path.join(baseExampleDir, "src", "mapped", "bar", "file1.ts"),
			);
			done();
		});
	});

	it("resolves wildcard mapped path '*/old-file' to specific file via tsconfig option (example)", (t, done) => {
		const resolver = ResolverFactory.createResolver({
			fileSystem,
			extensions: [".ts", ".tsx"],
			mainFields: ["browser", "main"],
			mainFiles: ["index"],
			tsconfig: path.join(baseExampleDir, "tsconfig.json"),
			useSyncFileSystemCalls: true,
		});

		resolver.resolve(
			{},
			baseExampleDir,
			"utils/old-file",
			{},
			(err, result) => {
				if (err) return done(err);
				if (!result) return done(new Error("No result"));
				assert.deepStrictEqual(
					result,
					path.join(baseExampleDir, "src", "components", "new-file.ts"),
				);
				done();
			},
		);
	});

	it("falls through when no mapping exists (example)", (t, done) => {
		const resolver = ResolverFactory.createResolver({
			fileSystem,
			extensions: [".ts", ".tsx"],
			mainFields: ["browser", "main"],
			mainFiles: ["index"],
			tsconfig: path.join(baseExampleDir, "tsconfig.json"),
			useSyncFileSystemCalls: true,
		});

		resolver.resolve(
			{},
			baseExampleDir,
			"does-not-exist",
			{},
			(err, result) => {
				assert.ok(err instanceof Error);
				assert.strictEqual(result, undefined);
				done();
			},
		);
	});

	it("resolves synchronously via resolveSync when useSyncFileSystemCalls is set", () => {
		const resolver = ResolverFactory.createResolver({
			fileSystem,
			extensions: [".ts", ".tsx"],
			mainFields: ["browser", "main"],
			mainFiles: ["index"],
			tsconfig: path.join(baseExampleDir, "tsconfig.json"),
			useSyncFileSystemCalls: true,
		});

		assert.strictEqual(
			resolver.resolveSync({}, baseExampleDir, "@components/button"),
			path.join(baseExampleDir, "src", "components", "button.ts"),
		);
		assert.strictEqual(
			resolver.resolveSync({}, baseExampleDir, "bar/file1"),
			path.join(baseExampleDir, "src", "mapped", "bar", "file1.ts"),
		);
		assert.throws(() => {
			resolver.resolveSync({}, baseExampleDir, "does-not-exist");
		}, /Can't resolve 'does-not-exist'/);
	});

	for (const tsconfig of [true, "tsconfig.json"]) {
		it(`reports a missing working directory for tsconfig ${JSON.stringify(tsconfig)} like a browser`, (t, done) => {
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				tsconfig,
			});
			const { cwd } = process;
			// A browser has no working directory to find the tsconfig from
			// eslint-disable-next-line jsdoc/reject-any-type
			/** @type {any} */ (process).cwd = undefined;
			try {
				resolver.resolve({}, "", "test", {}, (err) => {
					process.cwd = cwd;
					assert.ok(err instanceof Error);
					assert.match(err.message, /without a working directory/);
					done();
				});
			} finally {
				process.cwd = cwd;
			}
		});
	}

	it("resolveSync surfaces missing-tsconfig errors instead of fileSystem-not-sync", () => {
		const resolver = ResolverFactory.createResolver({
			fileSystem,
			tsconfig: true,
			useSyncFileSystemCalls: true,
		});

		assert.throws(() => {
			resolver.resolveSync(process.cwd(), "test");
		}, /Can't resolve 'test'/);
	});

	it("resolves '@components/*' using extends from extendsExampleDir project", (t, done) => {
		const resolver = ResolverFactory.createResolver({
			fileSystem,
			extensions: [".ts", ".tsx"],
			mainFields: ["browser", "main"],
			mainFiles: ["index"],
			tsconfig: path.join(extendsExampleDir, "tsconfig.json"),
		});
		resolver.resolve(
			{},
			extendsExampleDir,
			"@components/button",
			{},
			(err, result) => {
				if (err) return done(err);
				if (!result) return done(new Error("No result"));
				assert.deepStrictEqual(
					result,
					path.join(extendsExampleDir, "src", "components", "button.ts"),
				);
				done();
			},
		);
	});

	it("resolves '@utils/*' using extends from extendsExampleDir project", (t, done) => {
		const resolver = ResolverFactory.createResolver({
			fileSystem,
			extensions: [".ts", ".tsx"],
			mainFields: ["browser", "main"],
			mainFiles: ["index"],
			tsconfig: true,
		});

		resolver.resolve(
			{},
			extendsExampleDir,
			"@utils/date",
			{},
			(err, result) => {
				if (err) return done(err);
				if (!result) return done(new Error("No result"));
				assert.deepStrictEqual(
					result,
					path.join(extendsExampleDir, "src", "utils", "date.ts"),
				);
				done();
			},
		);
	});

	describe("Path wildcard patterns", () => {
		it("resolves 'foo/*' wildcard pattern", (t, done) => {
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx"],
				mainFields: ["browser", "main"],
				mainFiles: ["index"],
				tsconfig: path.join(baseExampleDir, "tsconfig.json"),
			});

			resolver.resolve({}, baseExampleDir, "foo/file1", {}, (err, result) => {
				if (err) return done(err);
				if (!result) return done(new Error("No result for foo"));
				assert.deepStrictEqual(
					result,
					path.join(baseExampleDir, "src", "mapped", "bar", "file1.ts"),
				);
				done();
			});
		});

		it("resolves '*' catch-all pattern to src/mapped/star/*", (t, done) => {
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx"],
				mainFields: ["browser", "main"],
				mainFiles: ["index"],
				tsconfig: path.join(baseExampleDir, "tsconfig.json"),
				useSyncFileSystemCalls: true,
			});

			resolver.resolve(
				{},
				baseExampleDir,
				"star-bar/index",
				{},
				(err, resultStar) => {
					if (err) return done(err);
					if (!resultStar) return done(new Error("No result for star/*"));
					assert.deepStrictEqual(
						resultStar,
						path.join(
							baseExampleDir,
							"src",
							"mapped",
							"star",
							"star-bar",
							"index.ts",
						),
					);
					done();
				},
			);
		});

		it("resolves package with mainFields", (t, done) => {
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx"],
				mainFields: ["browser", "main"],
				mainFiles: ["index"],
				tsconfig: path.join(baseExampleDir, "tsconfig.json"),
				useSyncFileSystemCalls: true,
			});

			resolver.resolve(
				{},
				baseExampleDir,
				"main-field-package",
				{},
				(err, result) => {
					if (err) return done(err);
					if (!result) {
						return done(new Error("No result for main-field-package"));
					}
					assert.deepStrictEqual(
						result,
						path.join(
							baseExampleDir,
							"src",
							"mapped",
							"star",
							"main-field-package",
							"node.ts",
						),
					);
					done();
				},
			);
		});

		it("resolves package with browser field", (t, done) => {
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx"],
				mainFields: ["browser", "main"],
				mainFiles: ["index"],
				tsconfig: path.join(baseExampleDir, "tsconfig.json"),
				useSyncFileSystemCalls: true,
			});

			resolver.resolve(
				{},
				baseExampleDir,
				"browser-field-package",
				{},
				(err, result) => {
					if (err) return done(err);
					if (!result) {
						return done(new Error("No result for browser-field-package"));
					}
					assert.deepStrictEqual(
						result,
						path.join(
							baseExampleDir,
							"src",
							"mapped",
							"star",
							"browser-field-package",
							"browser.ts",
						),
					);
					done();
				},
			);
		});

		it("resolves package with default index.ts", (t, done) => {
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx"],
				mainFields: ["browser", "main"],
				mainFiles: ["index"],
				tsconfig: path.join(baseExampleDir, "tsconfig.json"),
				useSyncFileSystemCalls: true,
			});

			resolver.resolve(
				{},
				baseExampleDir,
				"no-main-field-package",
				{},
				(err, result) => {
					if (err) return done(err);
					if (!result) {
						return done(new Error("No result for no-main-field-package"));
					}
					assert.deepStrictEqual(
						result,
						path.join(
							baseExampleDir,
							"src",
							"mapped",
							"star",
							"no-main-field-package",
							"index.ts",
						),
					);
					done();
				},
			);
		});
	});

	it("should resolve paths when extending from npm package (node_modules)", (t, done) => {
		const resolver = ResolverFactory.createResolver({
			fileSystem,
			extensions: [".ts", ".tsx"],
			mainFields: ["browser", "main"],
			mainFiles: ["index"],
			tsconfig: path.join(extendsNpmDir, "tsconfig.json"),
		});

		// Should resolve @components/* from the extended npm package config
		resolver.resolve(
			{},
			extendsNpmDir,
			"@components/button",
			{},
			(err, result) => {
				if (err) return done(err);
				if (!result) return done(new Error("No result"));
				// Should resolve to utils or components based on the paths in react/tsconfig.json
				assert.match(result, /src[\\/](utils|components)[\\/]button\.ts$/);
				done();
			},
		);
	});

	it("should handle malformed tsconfig.json gracefully", (t, done) => {
		const malformedExampleDir = path.resolve(
			__dirname,
			"fixtures",
			"tsconfig-paths",
			"malformed-json",
		);

		const resolver = ResolverFactory.createResolver({
			fileSystem,
			extensions: [".ts", ".tsx"],
			mainFields: ["browser", "main"],
			mainFiles: ["index"],
			tsconfig: path.join(malformedExampleDir, "tsconfig.json"),
		});

		// Should fail to resolve because the malformed tsconfig should be ignored
		resolver.resolve(
			{},
			malformedExampleDir,
			"@components/button",
			{},
			(err, result) => {
				assert.ok(err instanceof Error);
				assert.strictEqual(result, undefined);
				done();
			},
		);
	});

	// eslint-disable-next-line no-template-curly-in-string
	describe("${configDir} template variable support", () => {
		// eslint-disable-next-line no-template-curly-in-string
		it("should substitute ${configDir} in path mappings", (t, done) => {
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx"],
				mainFields: ["browser", "main"],
				mainFiles: ["index"],
				tsconfig: path.join(baseExampleDir, "tsconfig.json"),
			});

			// The base tsconfig.json now uses ${configDir}/src/components/*
			resolver.resolve(
				{},
				baseExampleDir,
				"@components/button",
				{},
				(err, result) => {
					if (err) return done(err);
					if (!result) return done(new Error("No result"));
					assert.deepStrictEqual(
						result,
						path.join(baseExampleDir, "src", "components", "button.ts"),
					);
					done();
				},
			);
		});

		// eslint-disable-next-line no-template-curly-in-string
		it("should substitute ${configDir} in multiple path patterns", (t, done) => {
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx"],
				mainFields: ["browser", "main"],
				mainFiles: ["index"],
				tsconfig: path.join(baseExampleDir, "tsconfig.json"),
			});

			// Test @utils/* pattern
			resolver.resolve({}, baseExampleDir, "@utils/date", {}, (err, result) => {
				if (err) return done(err);
				if (!result) return done(new Error("No result"));
				assert.deepStrictEqual(
					result,
					path.join(baseExampleDir, "src", "utils", "date.ts"),
				);

				// Test exact pattern 'foo'
				resolver.resolve({}, baseExampleDir, "foo", {}, (err2, result2) => {
					if (err2) return done(err2);
					if (!result2) return done(new Error("No result for foo"));
					assert.deepStrictEqual(
						result2,
						path.join(baseExampleDir, "src", "mapped", "foo", "index.ts"),
					);
					done();
				});
			});
		});

		// eslint-disable-next-line no-template-curly-in-string
		it("should substitute ${configDir} in referenced projects", (t, done) => {
			const appDir = path.join(referencesProjectDir, "packages", "app");
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx"],
				mainFields: ["browser", "main"],
				mainFiles: ["index"],
				tsconfig: {
					configFile: path.join(appDir, "tsconfig.json"),
					references: "auto",
				},
			});

			// app's tsconfig uses ${configDir}/src/*
			resolver.resolve({}, appDir, "@app/index", {}, (err, result) => {
				if (err) return done(err);
				if (!result) return done(new Error("No result"));
				assert.deepStrictEqual(result, path.join(appDir, "src", "index.ts"));
				done();
			});
		});

		// eslint-disable-next-line no-template-curly-in-string
		it("should substitute ${configDir} in extends field", (t, done) => {
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx"],
				mainFields: ["browser", "main"],
				mainFiles: ["index"],
				tsconfig: path.join(extendsExampleDir, "tsconfig.json"),
			});

			// extendsExampleDir uses ${configDir}/../base/tsconfig in extends
			resolver.resolve(
				{},
				extendsExampleDir,
				"@components/button",
				{},
				(err, result) => {
					if (err) return done(err);
					if (!result) return done(new Error("No result"));
					assert.deepStrictEqual(
						result,
						path.join(extendsExampleDir, "src", "components", "button.ts"),
					);
					done();
				},
			);
		});

		it("should handle circular extends without hanging", (t, done) => {
			const aDir = path.join(extendsCircularDir, "a");
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx"],
				mainFields: ["browser", "main"],
				mainFiles: ["index"],
				tsconfig: path.join(aDir, "tsconfig.json"),
			});

			// a extends b, b extends a - circular. Should break cycle and resolve.
			resolver.resolve({}, aDir, "@lib/foo", {}, (err, result) => {
				if (err) return done(err);
				if (!result) return done(new Error("No result"));
				assert.deepStrictEqual(result, path.join(aDir, "src", "lib", "foo.ts"));
				done();
			});
		});

		// eslint-disable-next-line no-template-curly-in-string
		it("should substitute ${configDir} in references field", (t, done) => {
			const sharedDir = path.join(referencesProjectDir, "packages", "shared");
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx"],
				mainFields: ["browser", "main"],
				mainFiles: ["index"],
				tsconfig: {
					configFile: path.join(referencesProjectDir, "tsconfig.json"),
					references: "auto",
				},
			});

			// root tsconfig uses ${configDir}/packages/shared in references
			resolver.resolve({}, sharedDir, "@shared/helper", {}, (err, result) => {
				if (err) return done(err);
				if (!result) return done(new Error("No result"));
				assert.deepStrictEqual(
					result,
					path.join(sharedDir, "src", "utils", "helper.ts"),
				);
				done();
			});
		});
	});

	it("should override baseUrl from tsconfig with option", (t, done) => {
		const resolver = ResolverFactory.createResolver({
			fileSystem,
			extensions: [".ts", ".tsx"],
			mainFields: ["browser", "main"],
			mainFiles: ["index"],
			tsconfig: {
				configFile: path.join(baseExampleDir, "tsconfig.json"),
				baseUrl: "./src", // Override baseUrl from tsconfig (which is ".")
			},
		});

		resolver.resolve(
			{},
			baseExampleDir,
			"utils/date", // This should resolve relative to baseExampleDir/src (the overridden baseUrl)
			{},
			(err, result) => {
				if (err) return done(err);
				if (!result) return done(new Error("No result"));
				assert.deepStrictEqual(
					result,
					path.join(baseExampleDir, "src", "utils", "date.ts"),
				);
				done();
			},
		);
	});

	it("should use baseUrl from tsconfig when not overridden", (t, done) => {
		const resolver = ResolverFactory.createResolver({
			fileSystem,
			extensions: [".ts", ".tsx"],
			mainFields: ["browser", "main"],
			mainFiles: ["index"],
			tsconfig: {
				configFile: path.join(baseExampleDir, "tsconfig.json"),
				// baseUrl not specified, should use from tsconfig (which is ".")
			},
		});

		// With baseUrl from tsconfig (.), modules should resolve relative to baseExampleDir
		resolver.resolve(
			{},
			baseExampleDir,
			"src/utils/date", // This should resolve relative to baseExampleDir (the tsconfig baseUrl)
			{},
			(err, result) => {
				if (err) return done(err);
				if (!result) return done(new Error("No result"));
				assert.deepStrictEqual(
					result,
					path.join(baseExampleDir, "src", "utils", "date.ts"),
				);
				done();
			},
		);
	});

	describe("TypeScript Project References", () => {
		it("should support tsconfig object format with configFile", (t, done) => {
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx"],
				mainFields: ["browser", "main"],
				mainFiles: ["index"],
				tsconfig: {
					configFile: path.join(baseExampleDir, "tsconfig.json"),
					references: "auto",
				},
			});

			resolver.resolve(
				{},
				baseExampleDir,
				"@components/button",
				{},
				(err, result) => {
					if (err) return done(err);
					if (!result) return done(new Error("No result"));
					assert.deepStrictEqual(
						result,
						path.join(baseExampleDir, "src", "components", "button.ts"),
					);
					done();
				},
			);
		});

		it("should resolve own paths (without cross-project references)", (t, done) => {
			const appDir = path.join(referencesProjectDir, "packages", "app");
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx"],
				mainFields: ["browser", "main"],
				mainFiles: ["index"],
				tsconfig: {
					configFile: path.join(appDir, "tsconfig.json"),
					references: "auto",
				},
			});

			// app's own @app/* paths should work
			resolver.resolve({}, appDir, "@app/index", {}, (err, result) => {
				if (err) return done(err);
				if (!result) return done(new Error("No result"));
				assert.deepStrictEqual(result, path.join(appDir, "src", "index.ts"));

				// @shared/* from app context should fail (not in app's paths)
				resolver.resolve({}, appDir, "@shared/utils/helper", {}, (err2) => {
					assert.ok(err2 instanceof Error);
					done();
				});
			});
		});

		it("should resolve self-references within a referenced project", (t, done) => {
			const appDir = path.join(referencesProjectDir, "packages", "app");
			const sharedDir = path.join(referencesProjectDir, "packages", "shared");

			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx"],
				mainFields: ["browser", "main"],
				mainFiles: ["index"],
				tsconfig: {
					configFile: path.join(appDir, "tsconfig.json"),
					references: "auto",
				},
			});

			// When resolving from sharedDir, @shared/* should work (self-reference)
			resolver.resolve({}, sharedDir, "@shared/helper", {}, (err, result) => {
				if (err) return done(err);
				if (!result) return done(new Error("No result"));
				assert.deepStrictEqual(
					result,
					path.join(sharedDir, "src", "utils", "helper.ts"),
				);
				done();
			});
		});

		it("should support explicit references array", (t, done) => {
			const appDir = path.join(referencesProjectDir, "packages", "app");
			const sharedSrcDir = path.join(
				referencesProjectDir,
				"packages",
				"shared",
				"src",
			);

			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx"],
				mainFields: ["browser", "main"],
				mainFiles: ["index"],
				tsconfig: {
					configFile: path.join(appDir, "tsconfig.json"),
					references: ["../shared"],
				},
			});

			// Self-reference should still work with explicit references
			resolver.resolve(
				{},
				sharedSrcDir,
				"@shared/helper",
				{},
				(err, result) => {
					if (err) return done(err);
					if (!result) return done(new Error("No result"));
					assert.deepStrictEqual(
						result,
						path.join(sharedSrcDir, "utils", "helper.ts"),
					);
					done();
				},
			);
		});

		it("should not load references when references option is omitted", (t, done) => {
			const appDir = path.join(referencesProjectDir, "packages", "app");
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx"],
				mainFields: ["browser", "main"],
				mainFiles: ["index"],
				tsconfig: {
					configFile: path.join(appDir, "tsconfig.json"),
					// references is not specified - should not load any references
				},
			});

			// @shared/* should fail because references are not loaded
			resolver.resolve({}, appDir, "@shared/utils/helper", {}, (err) => {
				assert.ok(err instanceof Error);
				done();
			});
		});

		it("should handle nested references (when a referenced project has its own references)", (t, done) => {
			const appDir = path.join(referencesProjectDir, "packages", "app");
			const utilsSrcDir = path.join(
				referencesProjectDir,
				"packages",
				"utils",
				"src",
			);

			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx"],
				mainFields: ["browser", "main"],
				mainFiles: ["index"],
				tsconfig: {
					configFile: path.join(appDir, "tsconfig.json"),
					references: "auto",
				},
			});

			// utils has @utils/* paths, and shared references utils
			// When resolving from utils context, @utils/* should work
			resolver.resolve({}, utilsSrcDir, "@utils/date", {}, (err, result) => {
				if (err) return done(err);
				if (!result) return done(new Error("No result"));
				assert.deepStrictEqual(
					result,
					path.join(utilsSrcDir, "core", "date.ts"),
				);
				done();
			});
		});

		describe("modules resolution with references", () => {
			it("should resolve modules from main project's baseUrl", (t, done) => {
				const appDir = path.join(referencesProjectDir, "packages", "app");
				const resolver = ResolverFactory.createResolver({
					fileSystem,
					extensions: [".ts", ".tsx"],
					mainFields: ["browser", "main"],
					mainFiles: ["index"],
					tsconfig: {
						configFile: path.join(appDir, "tsconfig.json"),
						references: "auto",
					},
				});

				// Should resolve relative to app's baseUrl (app root)
				resolver.resolve(
					{},
					appDir,
					"src/components/Button",
					{},
					(err, result) => {
						if (err) return done(err);
						if (!result) return done(new Error("No result"));
						assert.deepStrictEqual(
							result,
							path.join(appDir, "src", "components", "Button.ts"),
						);
						done();
					},
				);
			});

			it("should resolve modules from referenced project's baseUrl (self-reference)", (t, done) => {
				const appDir = path.join(referencesProjectDir, "packages", "app");
				const sharedSrcDir = path.join(
					referencesProjectDir,
					"packages",
					"shared",
					"src",
				);

				const resolver = ResolverFactory.createResolver({
					fileSystem,
					extensions: [".ts", ".tsx"],
					mainFields: ["browser", "main"],
					mainFiles: ["index"],
					tsconfig: {
						configFile: path.join(appDir, "tsconfig.json"),
						references: "auto",
					},
				});

				// When resolving from shared/src, should use shared's baseUrl (shared/src) // cspell:disable-line
				resolver.resolve(
					{},
					sharedSrcDir,
					"utils/helper",
					{},
					(err, result) => {
						if (err) return done(err);
						if (!result) return done(new Error("No result"));
						assert.deepStrictEqual(
							result,
							path.join(sharedSrcDir, "utils", "helper.ts"),
						);
						done();
					},
				);
			});

			it("should resolve components from referenced project's baseUrl", (t, done) => {
				const appDir = path.join(referencesProjectDir, "packages", "app");
				const sharedSrcDir = path.join(
					referencesProjectDir,
					"packages",
					"shared",
					"src",
				);

				const resolver = ResolverFactory.createResolver({
					fileSystem,
					extensions: [".ts", ".tsx"],
					mainFields: ["browser", "main"],
					mainFiles: ["index"],
					tsconfig: {
						configFile: path.join(appDir, "tsconfig.json"),
						references: "auto",
					},
				});

				// Resolve components from shared project's baseUrl
				resolver.resolve(
					{},
					sharedSrcDir,
					"components/Input",
					{},
					(err, result) => {
						if (err) return done(err);
						if (!result) return done(new Error("No result"));
						assert.deepStrictEqual(
							result,
							path.join(sharedSrcDir, "components", "Input.ts"),
						);
						done();
					},
				);
			});

			it("should use correct baseUrl based on request context", (t, done) => {
				const appDir = path.join(referencesProjectDir, "packages", "app");
				const sharedDir = path.join(referencesProjectDir, "packages", "shared");

				const resolver = ResolverFactory.createResolver({
					fileSystem,
					extensions: [".ts", ".tsx"],
					mainFields: ["browser", "main"],
					mainFiles: ["index"],
					tsconfig: {
						configFile: path.join(appDir, "tsconfig.json"),
						references: "auto",
					},
				});

				// From app context, 'src/index' should resolve to app/src/index
				resolver.resolve({}, appDir, "src/index", {}, (err, result) => {
					if (err) return done(err);
					if (!result) return done(new Error("No result from app"));
					assert.deepStrictEqual(result, path.join(appDir, "src", "index.ts"));

					// From shared context, 'utils/helper' should resolve to shared/src/utils/helper
					resolver.resolve(
						{},
						path.join(sharedDir, "src"),
						"utils/helper",
						{},
						(err2, result2) => {
							if (err2) return done(err2);
							if (!result2) return done(new Error("No result from shared"));
							assert.deepStrictEqual(
								result2,
								path.join(sharedDir, "src", "utils", "helper.ts"),
							);
							done();
						},
					);
				});
			});

			it("should support explicit references with modules resolution", (t, done) => {
				const appDir = path.join(referencesProjectDir, "packages", "app");
				const sharedSrcDir = path.join(
					referencesProjectDir,
					"packages",
					"shared",
					"src",
				);

				const resolver = ResolverFactory.createResolver({
					fileSystem,
					extensions: [".ts", ".tsx"],
					mainFields: ["browser", "main"],
					mainFiles: ["index"],
					tsconfig: {
						configFile: path.join(appDir, "tsconfig.json"),
						references: ["../shared"],
					},
				});

				// Explicit references should also support modules resolution
				resolver.resolve(
					{},
					sharedSrcDir,
					"utils/helper",
					{},
					(err, result) => {
						if (err) return done(err);
						if (!result) return done(new Error("No result"));
						assert.deepStrictEqual(
							result,
							path.join(sharedSrcDir, "utils", "helper.ts"),
						);
						done();
					},
				);
			});
		});

		describe("paths are scoped to the containing tsconfig (tsc-aligned)", () => {
			// Fixture layout:
			//   references-priority/tsconfig.json       -> "@lib/*": ["./main-lib/*"], references ./ref
			//   references-priority/main-lib/foo.ts     (source = "main")
			//   references-priority/ref/tsconfig.json   -> "@lib/*": ["./ref-lib/*"]
			//   references-priority/ref/ref-lib/foo.ts  (source = "ref")
			//
			// `tsc` resolves `paths` using the tsconfig that owns the importing
			// file, not by merging across a `references` edge, so each context
			// must see its own target even though the alias name collides.
			const referencesPriorityDir = path.resolve(
				__dirname,
				"fixtures",
				"tsconfig-paths",
				"references-priority",
			);
			const refDir = path.join(referencesPriorityDir, "ref");

			it("resolves @lib/foo from the main context to main's target", (t, done) => {
				const resolver = ResolverFactory.createResolver({
					fileSystem,
					extensions: [".ts", ".tsx"],
					mainFields: ["browser", "main"],
					mainFiles: ["index"],
					tsconfig: {
						configFile: path.join(referencesPriorityDir, "tsconfig.json"),
						references: "auto",
					},
				});

				resolver.resolve(
					{},
					referencesPriorityDir,
					"@lib/foo",
					{},
					(err, result) => {
						if (err) return done(err);
						if (!result) return done(new Error("No result"));
						assert.deepStrictEqual(
							result,
							path.join(referencesPriorityDir, "main-lib", "foo.ts"),
						);
						done();
					},
				);
			});

			it("resolves @lib/foo from the reference context to the reference's target", (t, done) => {
				const resolver = ResolverFactory.createResolver({
					fileSystem,
					extensions: [".ts", ".tsx"],
					mainFields: ["browser", "main"],
					mainFiles: ["index"],
					tsconfig: {
						configFile: path.join(referencesPriorityDir, "tsconfig.json"),
						references: "auto",
					},
				});

				resolver.resolve({}, refDir, "@lib/foo", {}, (err, result) => {
					if (err) return done(err);
					if (!result) return done(new Error("No result"));
					assert.deepStrictEqual(
						result,
						path.join(refDir, "ref-lib", "foo.ts"),
					);
					done();
				});
			});

			it("reference paths do not leak into a sibling/unrelated main lookup", (t, done) => {
				// When references are loaded but the request is made from the
				// main context, the reference's alias target must not win over
				// the main's target — even if the reference's target also exists.
				const resolver = ResolverFactory.createResolver({
					fileSystem,
					extensions: [".ts", ".tsx"],
					mainFields: ["browser", "main"],
					mainFiles: ["index"],
					tsconfig: {
						configFile: path.join(referencesPriorityDir, "tsconfig.json"),
						references: "auto",
					},
				});

				resolver.resolve(
					{},
					referencesPriorityDir,
					"@lib/foo",
					{},
					(err, result) => {
						if (err) return done(err);
						assert.notDeepStrictEqual(
							result,
							path.join(refDir, "ref-lib", "foo.ts"),
						);
						done();
					},
				);
			});
		});
	});

	describe("bug: baseUrl from deep extends chain (non-sibling directories)", () => {
		const deepBaseUrlDir = path.resolve(
			__dirname,
			"fixtures",
			"tsconfig-paths",
			"extends-deep-baseurl",
		);

		it("should resolve paths whose baseUrl comes from a grandparent extends in a non-sibling directory", (t, done) => {
			const appDir = path.join(deepBaseUrlDir, "packages", "app");
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx"],
				mainFields: ["browser", "main"],
				mainFiles: ["index"],
				tsconfig: path.join(appDir, "tsconfig.json"),
			});

			resolver.resolve({}, appDir, "@base/utils/format", {}, (err, result) => {
				if (err) return done(err);
				if (!result) return done(new Error("No result"));
				assert.deepStrictEqual(
					result,
					path.join(
						deepBaseUrlDir,
						"tsconfig-base",
						"src",
						"utils",
						"format.ts",
					),
				);
				done();
			});
		});
	});

	describe("bug: scoped npm package in extends field (@scope/name)", () => {
		const pkgEntryDir = path.resolve(
			__dirname,
			"fixtures",
			"tsconfig-paths",
			"extends-pkg-entry",
		);

		it("should resolve paths inherited from a scoped npm package tsconfig (extends '@my-tsconfig/base')", (t, done) => {
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx"],
				mainFields: ["browser", "main"],
				mainFiles: ["index"],
				tsconfig: path.join(pkgEntryDir, "tsconfig.json"),
			});

			resolver.resolve({}, pkgEntryDir, "@pkg/util", {}, (err, result) => {
				if (err) return done(err);
				if (!result) return done(new Error("No result"));
				assert.deepStrictEqual(
					result,
					path.join(
						pkgEntryDir,
						"node_modules",
						"@my-tsconfig",
						"base",
						"src",
						"util.ts",
					),
				);
				done();
			});
		});
	});

	it("should not error when tsconfig is true but tsconfig.json does not exist", (t, done) => {
		const noTsconfigDir = path.resolve(
			__dirname,
			"fixtures",
			"tsconfig-paths",
			"no-tsconfig",
		);

		const resolver = ResolverFactory.createResolver({
			fileSystem,
			extensions: [".ts", ".tsx"],
			mainFields: ["browser", "main"],
			mainFiles: ["index"],
			tsconfig: true,
		});

		// Should resolve normally via standard resolution (no tsconfig paths applied)
		resolver.resolve({}, noTsconfigDir, "./src/index", {}, (err, result) => {
			if (err) return done(err);
			if (!result) return done(new Error("No result"));
			assert.deepStrictEqual(
				result,
				path.join(noTsconfigDir, "src", "index.ts"),
			);
			done();
		});
	});

	it("should error when tsconfig is an explicit path but the file does not exist", (t, done) => {
		const noTsconfigDir = path.resolve(
			__dirname,
			"fixtures",
			"tsconfig-paths",
			"no-tsconfig",
		);

		const resolver = ResolverFactory.createResolver({
			fileSystem,
			extensions: [".ts", ".tsx"],
			mainFields: ["browser", "main"],
			mainFiles: ["index"],
			tsconfig: path.join(noTsconfigDir, "tsconfig.json"),
		});

		resolver.resolve({}, noTsconfigDir, "./src/index", {}, (err, result) => {
			try {
				assert.ok(err);
				assert.strictEqual(
					/** @type {NodeJS.ErrnoException} */ (err).code,
					"ENOENT",
				);
				assert.strictEqual(result, undefined);
				done();
			} catch (err_) {
				done(err_);
			}
		});
	});

	describe("tsconfig: true should walk up parent directories", () => {
		const upwardDir = path.resolve(
			__dirname,
			"fixtures",
			"tsconfig-paths",
			"upward-traversal",
		);

		it("should find tsconfig.json in parent directory when resolving from subdirectory", (t, done) => {
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx"],
				mainFields: ["browser", "main"],
				mainFiles: ["index"],
				tsconfig: true,
			});

			// resolve from src/app/ — tsconfig.json is in upward-traversal/ (parent's parent)
			resolver.resolve(
				{},
				path.join(upwardDir, "src", "app"),
				"@utils/helper",
				{},
				(err, result) => {
					if (err) return done(err);
					if (!result) return done(new Error("No result"));
					assert.deepStrictEqual(
						result,
						path.join(upwardDir, "src", "utils", "helper.ts"),
					);
					done();
				},
			);
		});

		it("should still fall through when no tsconfig.json exists anywhere up", (t, done) => {
			const noTsconfigDir = path.resolve(
				__dirname,
				"fixtures",
				"tsconfig-paths",
				"no-tsconfig",
			);

			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx"],
				mainFields: ["browser", "main"],
				mainFiles: ["index"],
				tsconfig: true,
			});

			resolver.resolve({}, noTsconfigDir, "./src/index", {}, (err, result) => {
				if (err) return done(err);
				if (!result) return done(new Error("No result"));
				assert.deepStrictEqual(
					result,
					path.join(noTsconfigDir, "src", "index.ts"),
				);
				done();
			});
		});
	});

	describe("tsconfig without baseUrl should not add configDir to module search paths", () => {
		const noBaseUrlDir = path.resolve(
			__dirname,
			"fixtures",
			"tsconfig-paths",
			"no-baseurl-upward",
		);

		it("should resolve node_modules package instead of matching a file at tsconfig root", (t, done) => {
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".js", ".json"],
				mainFields: ["main"],
				mainFiles: ["index"],
				tsconfig: true,
			});

			// Resolve "package" from subdir/ which has node_modules/package/.
			// The parent tsconfig.json (without baseUrl) should NOT cause the
			// tsconfig root to become a module search path — otherwise "package"
			// would incorrectly match <root>/package.json instead of the real
			// node_modules/package/index.js.
			resolver.resolve(
				{},
				path.join(noBaseUrlDir, "subdir"),
				"package",
				{},
				(err, result) => {
					if (err) return done(err);
					if (!result) return done(new Error("No result"));
					assert.deepStrictEqual(
						result,
						path.join(
							noBaseUrlDir,
							"subdir",
							"node_modules",
							"package",
							"index.js",
						),
					);
					done();
				},
			);
		});
	});

	describe("JSONC support (comments in tsconfig.json)", () => {
		const jsoncExampleDir = path.resolve(
			__dirname,
			"fixtures",
			"tsconfig-paths",
			"jsonc-comments",
		);

		it("should parse tsconfig.json with line comments (//)", (t, done) => {
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx"],
				mainFields: ["browser", "main"],
				mainFiles: ["index"],
				tsconfig: path.join(jsoncExampleDir, "tsconfig.json"),
				useSyncFileSystemCalls: true,
			});

			resolver.resolve(
				{},
				jsoncExampleDir,
				"@components/button",
				{},
				(err, result) => {
					if (err) return done(err);
					if (!result) return done(new Error("No result"));
					assert.deepStrictEqual(
						result,
						path.join(jsoncExampleDir, "src", "components", "button.ts"),
					);
					done();
				},
			);
		});

		it("should parse tsconfig.json with block comments (/* */)", (t, done) => {
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx"],
				mainFields: ["browser", "main"],
				mainFiles: ["index"],
				tsconfig: path.join(jsoncExampleDir, "tsconfig.json"),
				useSyncFileSystemCalls: true,
			});

			resolver.resolve({}, jsoncExampleDir, "bar/index", {}, (err, result) => {
				if (err) return done(err);
				if (!result) return done(new Error("No result"));
				assert.deepStrictEqual(
					result,
					path.join(jsoncExampleDir, "src", "mapped", "bar", "index.ts"),
				);
				done();
			});
		});

		it("should parse tsconfig.json with mixed comments", (t, done) => {
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx"],
				mainFields: ["browser", "main"],
				mainFiles: ["index"],
				tsconfig: path.join(jsoncExampleDir, "tsconfig.json"),
				useSyncFileSystemCalls: true,
			});

			resolver.resolve({}, jsoncExampleDir, "foo", {}, (err, result) => {
				if (err) return done(err);
				if (!result) return done(new Error("No result"));
				assert.deepStrictEqual(
					result,
					path.join(jsoncExampleDir, "src", "mapped", "foo", "index.ts"),
				);
				done();
			});
		});
	});

	describe("bug: circular project references should not cause infinite recursion", () => {
		it("should handle circular references without hanging or crashing", (t, done) => {
			const aDir = path.join(referencesCircularDir, "a");
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx"],
				mainFields: ["browser", "main"],
				mainFiles: ["index"],
				tsconfig: {
					configFile: path.join(aDir, "tsconfig.json"),
					references: "auto",
				},
			});

			// a references b, b references a — should not stack overflow
			resolver.resolve({}, aDir, "@a/index", {}, (err, result) => {
				if (err) return done(err);
				if (!result) return done(new Error("No result"));
				assert.deepStrictEqual(result, path.join(aDir, "src", "index.ts"));
				done();
			});
		});

		it("should resolve paths from a circular-referenced project", (t, done) => {
			const aDir = path.join(referencesCircularDir, "a");
			const bDir = path.join(referencesCircularDir, "b");
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx"],
				mainFields: ["browser", "main"],
				mainFiles: ["index"],
				tsconfig: {
					configFile: path.join(aDir, "tsconfig.json"),
					references: "auto",
				},
			});

			// From b's context, @b/* should resolve via b's own paths
			resolver.resolve({}, bDir, "@b/index", {}, (err, result) => {
				if (err) return done(err);
				if (!result) return done(new Error("No result"));
				assert.deepStrictEqual(result, path.join(bDir, "src", "index.ts"));
				done();
			});
		});
	});

	describe("bug: '@*' pattern should fall through for scoped npm packages (#20944)", () => {
		const scopedPkgDir = path.resolve(
			__dirname,
			"fixtures",
			"tsconfig-paths",
			"scoped-pkg-fallthrough",
		);

		it("should resolve '@helper' via the '@*' mapping when the mapped path exists", (t, done) => {
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx", ".js"],
				mainFields: ["main"],
				mainFiles: ["index"],
				tsconfig: path.join(scopedPkgDir, "tsconfig.json"),
			});

			resolver.resolve({}, scopedPkgDir, "@helper", {}, (err, result) => {
				if (err) return done(err);
				if (!result) return done(new Error("No result"));
				assert.deepStrictEqual(
					result,
					path.join(scopedPkgDir, "src", "helper", "index.ts"),
				);
				done();
			});
		});

		it("should fall through to node_modules for '@sentry/react' when '@*' mapping does not resolve", (t, done) => {
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx", ".js"],
				mainFields: ["main"],
				mainFiles: ["index"],
				tsconfig: path.join(scopedPkgDir, "tsconfig.json"),
			});

			resolver.resolve({}, scopedPkgDir, "@sentry/react", {}, (err, result) => {
				if (err) return done(err);
				if (!result) return done(new Error("No result"));
				assert.deepStrictEqual(
					result,
					path.join(
						scopedPkgDir,
						"node_modules",
						"@sentry",
						"react",
						"index.js",
					),
				);
				done();
			});
		});
	});

	describe("bug: unscoped npm package in extends field", () => {
		it("should resolve paths inherited from an unscoped npm package tsconfig (extends 'my-base-config')", (t, done) => {
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx"],
				mainFields: ["browser", "main"],
				mainFiles: ["index"],
				tsconfig: path.join(extendsUnscopedPkgDir, "tsconfig.json"),
			});

			resolver.resolve(
				{},
				extendsUnscopedPkgDir,
				"@pkg/util",
				{},
				(err, result) => {
					if (err) return done(err);
					if (!result) return done(new Error("No result"));
					assert.deepStrictEqual(
						result,
						path.join(
							extendsUnscopedPkgDir,
							"node_modules",
							"my-base-config",
							"src",
							"util.ts",
						),
					);
					done();
				},
			);
		});
	});

	describe("extends a non-existent dot-prefixed value (not a package specifier)", () => {
		const missingRelativeDir = path.resolve(
			__dirname,
			"fixtures",
			"tsconfig-paths",
			"extends-missing-relative",
		);

		it("surfaces the load error instead of searching node_modules", () => {
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx"],
				mainFields: ["browser", "main"],
				mainFiles: ["index"],
				tsconfig: path.join(missingRelativeDir, "tsconfig.json"),
				useSyncFileSystemCalls: true,
			});

			assert.throws(() => {
				resolver.resolveSync({}, missingRelativeDir, "@x/y");
			});
		});
	});

	describe("bug: npm package in extends field hoisted to a parent node_modules (#21457)", () => {
		it("should resolve a scoped package extends from a parent workspace node_modules", (t, done) => {
			const appDir = path.join(extendsNpmWorkspaceDir, "packages", "app");
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx"],
				mainFields: ["browser", "main"],
				mainFiles: ["index"],
				tsconfig: path.join(appDir, "tsconfig.json"),
			});

			resolver.resolve({}, appDir, "@pkg/util", {}, (err, result) => {
				if (err) return done(err);
				if (!result) return done(new Error("No result"));
				assert.deepStrictEqual(
					result,
					path.join(
						extendsNpmWorkspaceDir,
						"node_modules",
						"@my-tsconfig",
						"base",
						"src",
						"util.ts",
					),
				);
				done();
			});
		});
	});

	// Regression for webpack/webpack#21551: published packages often ship a
	// monorepo tsconfig.json whose `extends` points at a repo-root file that
	// is not published (e.g. `../../tsconfig-base.json`). With `tsconfig: true`,
	// discovering that file must not abort ordinary resolution inside the package.
	// Like TypeScript's findConfigFile, the first existing config wins — load
	// failure soft-fails (no paths) and must not fall through to a parent
	// tsconfig's path mappings.
	describe("bug: published package tsconfig with missing relative extends (#21551)", () => {
		const brokenPkgExtendsDir = path.resolve(
			__dirname,
			"fixtures",
			"tsconfig-paths",
			"broken-pkg-extends",
		);
		const pkgDir = path.join(
			brokenPkgExtendsDir,
			"node_modules",
			"@scope",
			"pkg",
		);

		it("should resolve a relative request inside the package when tsconfig: true finds its broken tsconfig.json", (t, done) => {
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".js"],
				mainFields: ["main"],
				mainFiles: ["index"],
				tsconfig: true,
			});

			resolver.resolve(
				{},
				path.join(pkgDir, "dist"),
				"./sibling",
				{},
				(err, result) => {
					if (err) return done(err);
					if (!result) return done(new Error("No result"));
					assert.deepStrictEqual(
						result,
						path.join(pkgDir, "dist", "sibling.js"),
					);
					done();
				},
			);
		});

		it("must not apply a parent tsconfig's paths after the nearer config fails to load", (t, done) => {
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".js"],
				mainFields: ["main"],
				mainFiles: ["index"],
				tsconfig: true,
			});

			resolver.resolve(
				{},
				path.join(pkgDir, "dist"),
				"@app/hello",
				{},
				(err, result) => {
					// Parent broken-pkg-extends/tsconfig.json maps @app/* → ./src/*,
					// but TypeScript stops at the package's own (broken) config and
					// does not adopt the parent's paths.
					if (
						!err &&
						result === path.join(brokenPkgExtendsDir, "src", "hello.js")
					) {
						return done(
							new Error(
								"incorrectly applied parent tsconfig paths after load failure",
							),
						);
					}
					assert.ok(err, "expected @app/hello not to resolve via parent paths");
					done();
				},
			);
		});
	});

	describe("extends a missing relative path containing slashes", () => {
		const missingRelativeSlashDir = path.resolve(
			__dirname,
			"fixtures",
			"tsconfig-paths",
			"extends-missing-relative-slash",
		);

		it("surfaces ENOENT for the joined relative path, not a mangled node_modules path", () => {
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts", ".tsx"],
				mainFields: ["browser", "main"],
				mainFiles: ["index"],
				tsconfig: path.join(missingRelativeSlashDir, "tsconfig.json"),
				useSyncFileSystemCalls: true,
			});

			const expectedMissing = path.resolve(
				missingRelativeSlashDir,
				"..",
				"..",
				"tsconfig-base.json",
			);

			let err;
			try {
				resolver.resolveSync({}, missingRelativeSlashDir, "@x/y");
			} catch (err_) {
				err = err_;
			}
			assert.ok(err);
			assert.strictEqual(
				/** @type {NodeJS.ErrnoException} */ (err).code,
				"ENOENT",
			);
			assert.ok(
				/** @type {Error} */ (err).message.includes(expectedMissing),
				`expected error to mention ${expectedMissing}, got: ${
					/** @type {Error} */ (err).message
				}`,
			);
			assert.ok(
				!(
					/** @type {Error} */ (err).message.includes(
						`${path.sep}tsconfig-paths${path.sep}tsconfig-base.json`,
					)
				),
				"must not rewrite ../../tsconfig-base.json via node_modules fallback",
			);
		});
	});

	describe("extends resolution (#706)", () => {
		const extendsResolutionDir = path.resolve(
			__dirname,
			"fixtures",
			"tsconfig-paths",
			"extends-resolution",
		);

		for (const [description, project] of [
			["a package subpath mapped by `exports`", "pkg-exports"],
			["the `tsconfig` field of a package", "pkg-tsconfig-field"],
			["a relative file without a .json name", "non-json-name"],
			["'..' as a directory, not a sibling '<dir>.json'", "parent-dir/app"],
			["a bare file name, which tsc rejects", "bare-file-name"],
		]) {
			it(`should resolve paths inherited from ${description}`, (t, done) => {
				const projectDir = path.join(extendsResolutionDir, project);
				const resolver = ResolverFactory.createResolver({
					fileSystem,
					extensions: [".ts", ".tsx"],
					mainFields: ["browser", "main"],
					mainFiles: ["index"],
					tsconfig: path.join(projectDir, "tsconfig.json"),
				});

				resolver.resolve({}, projectDir, "@app/util", {}, (err, result) => {
					if (err) return done(err);
					if (!result) return done(new Error("No result"));
					assert.deepStrictEqual(
						result,
						path.join(projectDir, "src", "util.ts"),
					);
					done();
				});
			});
		}
	});

	describe("paths and baseUrl inherited through extends", () => {
		const extendsPathsBaseDir = path.resolve(
			__dirname,
			"fixtures",
			"tsconfig-paths",
			"extends-paths-base",
		);

		/**
		 * @param {string} name fixture directory name
		 * @param {string} request request to resolve
		 * @returns {string} resolved path
		 */
		const resolveIn = (name, request) => {
			const dir = path.join(extendsPathsBaseDir, name);
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts"],
				useSyncFileSystemCalls: true,
				tsconfig: path.join(dir, "tsconfig.json"),
			});
			return /** @type {string} */ (resolver.resolveSync({}, dir, request));
		};

		/**
		 * @param {string[]} segments path segments inside the fixtures directory
		 * @returns {string} absolute fixture path
		 */
		const fixture = (...segments) =>
			path.join(extendsPathsBaseDir, ...segments);

		it("should resolve inherited paths without baseUrl relative to the config that declares them", () => {
			assert.strictEqual(
				resolveIn("relative", "@/foo"),
				path.join(extendsPathsBaseDir, "relative", "src", "foo.ts"),
			);
		});

		it("should resolve inherited paths without baseUrl from a package config relative to that config", () => {
			assert.strictEqual(
				resolveIn("package", "@/foo"),
				path.join(extendsPathsBaseDir, "package", "src", "foo.ts"),
			);
		});

		// eslint-disable-next-line no-template-curly-in-string
		it("should substitute ${configDir} in an inherited baseUrl with the root config directory", () => {
			assert.strictEqual(
				resolveIn("config-dir-base-url", "foo"),
				path.join(extendsPathsBaseDir, "config-dir-base-url", "src", "foo.ts"),
			);
		});

		it("should resolve inherited paths relative to the baseUrl of the root config", () => {
			assert.strictEqual(
				resolveIn("root-base-url", "@/foo"),
				path.join(extendsPathsBaseDir, "root-base-url", "lib", "foo.ts"),
			);
		});

		it("should treat an empty baseUrl in the root config as the root config directory", () => {
			assert.strictEqual(
				resolveIn("empty-base-url-root", "@/foo"),
				path.join(extendsPathsBaseDir, "empty-base-url-root", "src", "foo.ts"),
			);
		});

		it("should resolve non-relative requests from an empty baseUrl in the root config", () => {
			assert.strictEqual(
				resolveIn("empty-base-url-root", "src/foo"),
				path.join(extendsPathsBaseDir, "empty-base-url-root", "src", "foo.ts"),
			);
		});

		it("should treat an empty inherited baseUrl as the directory of the config that declares it", () => {
			assert.strictEqual(
				resolveIn("empty-base-url-inherited", "@/foo"),
				path.join(
					extendsPathsBaseDir,
					"empty-base-url-inherited",
					"configs",
					"src",
					"foo.ts",
				),
			);
		});

		it("should resolve paths declared in the middle of an extends chain relative to that config", () => {
			assert.strictEqual(
				resolveIn("chain-paths-middle", "@/foo"),
				fixture("chain-paths-middle", "src", "foo.ts"),
			);
		});

		it("should resolve paths declared at the end of an extends chain relative to that config", () => {
			assert.strictEqual(
				resolveIn("chain-paths-leaf", "@/foo"),
				fixture("chain-paths-leaf", "src", "foo.ts"),
			);
		});

		it("should resolve inherited paths relative to a baseUrl inherited from further up the chain", () => {
			assert.strictEqual(
				resolveIn("chain-base-url-leaf", "@/foo"),
				fixture("chain-base-url-leaf", "configs", "base", "src", "foo.ts"),
			);
		});

		it("should resolve paths from an earlier extends entry relative to a baseUrl from a later one", () => {
			assert.strictEqual(
				resolveIn("array-paths-then-base-url", "@/foo"),
				fixture("array-paths-then-base-url", "b", "src", "foo.ts"),
			);
		});

		it("should use the paths of the last extends entry relative to that config", () => {
			assert.strictEqual(
				resolveIn("array-later-paths-win", "@/foo"),
				fixture("array-later-paths-win", "src", "foo.ts"),
			);
		});

		// eslint-disable-next-line no-template-curly-in-string
		it("should resolve inherited paths relative to an inherited ${configDir} baseUrl", () => {
			assert.strictEqual(
				resolveIn("config-dir-base-url-with-paths", "@/foo"),
				fixture("config-dir-base-url-with-paths", "src", "foo.ts"),
			);
		});

		// eslint-disable-next-line no-template-curly-in-string
		it("should substitute ${configDir} in a baseUrl from a package resolved through exports", () => {
			assert.strictEqual(
				resolveIn("package-exports-config-dir", "foo"),
				fixture("package-exports-config-dir", "src", "foo.ts"),
			);
		});

		it("should resolve an inherited catch-all pattern without baseUrl relative to its config", () => {
			assert.strictEqual(
				resolveIn("wildcard-only", "foo"),
				fixture("wildcard-only", "src", "foo.ts"),
			);
		});

		it("should not use inherited paths when the root config sets empty paths", () => {
			assert.throws(
				() => resolveIn("root-clears-paths", "@/foo"),
				/Can't resolve '@\/foo'/,
			);
		});

		it("should resolve inherited paths of a referenced project relative to their config", () => {
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts"],
				useSyncFileSystemCalls: true,
				tsconfig: {
					configFile: fixture("reference", "tsconfig.json"),
					references: "auto",
				},
			});
			assert.strictEqual(
				resolver.resolveSync({}, fixture("reference", "app"), "@/foo"),
				fixture("reference", "app", "src", "foo.ts"),
			);
		});

		it("should keep the references of a config for later loads after another config extends it", () => {
			const sharedFileSystem = new CachedInputFileSystem(fs, 4000);
			const extending = ResolverFactory.createResolver({
				fileSystem: sharedFileSystem,
				extensions: [".ts"],
				useSyncFileSystemCalls: true,
				tsconfig: fixture("reference", "extends-root.json"),
			});
			extending.resolveSync({}, fixture("reference"), "./extends-root.json");
			const referencing = ResolverFactory.createResolver({
				fileSystem: sharedFileSystem,
				extensions: [".ts"],
				useSyncFileSystemCalls: true,
				tsconfig: {
					configFile: fixture("reference", "tsconfig.json"),
					references: "auto",
				},
			});
			assert.strictEqual(
				referencing.resolveSync({}, fixture("reference", "app"), "@/foo"),
				fixture("reference", "app", "src", "foo.ts"),
			);
		});

		it("should resolve inherited paths with asynchronous file system calls", (t, done) => {
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts"],
				tsconfig: fixture("chain-paths-middle", "tsconfig.json"),
			});
			resolver.resolve(
				{},
				fixture("chain-paths-middle"),
				"@/foo",
				{},
				(err, result) => {
					if (err) return done(err);
					assert.strictEqual(
						result,
						fixture("chain-paths-middle", "src", "foo.ts"),
					);
					done();
				},
			);
		});
	});

	describe("when the tsconfig changes", () => {
		/** @type {string} */
		let dir;
		/** @type {string[]} */
		const files = [];
		/** @type {string[]} */
		const dirs = [];

		/**
		 * @param {string} name file name relative to the temporary directory
		 * @param {string} content file content
		 */
		const write = (name, content) => {
			const file = path.join(dir, name);
			if (!files.includes(file)) files.push(file);
			fs.writeFileSync(file, content);
		};

		/**
		 * @param {string[]} paths what `@/*` maps to
		 * @returns {string} tsconfig content
		 */
		const pathsConfig = (paths) =>
			JSON.stringify({ compilerOptions: { paths: { "@/*": paths } } });

		before(() => {
			// The resolver returns real paths; macOS's temporary directory is a symlink
			dir = fs.realpathSync(
				fs.mkdtempSync(path.join(os.tmpdir(), "enhanced-resolve-tsconfig-")),
			);
			for (const name of ["a", "b"]) {
				fs.mkdirSync(path.join(dir, name));
				dirs.push(path.join(dir, name));
				write(path.join(name, "x.ts"), "");
			}
		});

		after(() => {
			// `fs.rmSync` needs Node.js 14.14, older runtimes run this suite too.
			for (const file of files) fs.unlinkSync(file);
			for (const directory of dirs) fs.rmdirSync(directory);
			fs.rmdirSync(dir);
		});

		it("should not reuse a map for another config with the same contents", (t, done) => {
			write(path.join("a", "tsconfig.json"), pathsConfig(["./*"]));
			write(path.join("b", "tsconfig.json"), pathsConfig(["./*"]));
			const shared = Buffer.from(pathsConfig(["./*"]));
			let reads = 0;
			const resolver = ResolverFactory.createResolver({
				fileSystem: {
					...fs,
					readFile: /** @type {typeof fs.readFile} */ (
						/** @type {unknown} */ (
							/**
							 * @param {string} file file
							 * @param {(err: Error | null, data?: Buffer) => void} callback callback
							 * @returns {void}
							 */
							(file, callback) => {
								if (path.basename(file) === "tsconfig.json") {
									reads++;
									return callback(null, shared);
								}
								fs.readFile(file, callback);
							}
						)
					),
				},
				extensions: [".ts"],
				tsconfig: true,
			});
			resolver.resolve({}, path.join(dir, "a"), "@/x", {}, (err, a) => {
				if (err) return done(err);
				assert.strictEqual(a, path.join(dir, "a", "x.ts"));
				resolver.resolve({}, path.join(dir, "b"), "@/x", {}, (err2, b) => {
					if (err2) return done(err2);
					assert.strictEqual(b, path.join(dir, "b", "x.ts"));
					// one read per resolve: the cache miss reuses the parsed root
					assert.strictEqual(reads, 2);
					done();
				});
			});
		});

		it("should resolve with a tsconfig that is a JSON primitive", () => {
			const resolver = ResolverFactory.createResolver({
				fileSystem: new CachedInputFileSystem(fs, 60000),
				extensions: [".ts"],
				tsconfig: path.join(dir, "tsconfig.json"),
				useSyncFileSystemCalls: true,
			});
			write("tsconfig.json", "true");
			assert.strictEqual(
				resolver.resolveSync({}, dir, "./a/x"),
				path.join(dir, "a", "x.ts"),
			);
		});

		it("should use the new paths once the file system is purged", () => {
			const cachedFileSystem = new CachedInputFileSystem(fs, 60000);
			const resolver = ResolverFactory.createResolver({
				fileSystem: cachedFileSystem,
				extensions: [".ts"],
				tsconfig: path.join(dir, "tsconfig.json"),
				useSyncFileSystemCalls: true,
			});
			write("tsconfig.json", pathsConfig(["a/*"]));
			assert.strictEqual(
				resolver.resolveSync({}, dir, "@/x"),
				path.join(dir, "a", "x.ts"),
			);
			assert.strictEqual(
				resolver.resolveSync({}, dir, "@/x"),
				path.join(dir, "a", "x.ts"),
			);
			write("tsconfig.json", pathsConfig(["b/*"]));
			cachedFileSystem.purge(path.join(dir, "tsconfig.json"));
			assert.strictEqual(
				resolver.resolveSync({}, dir, "@/x"),
				path.join(dir, "b", "x.ts"),
			);
		});

		it("should use the new paths of an extended config once it is purged", () => {
			const cachedFileSystem = new CachedInputFileSystem(fs, 60000);
			const resolver = ResolverFactory.createResolver({
				fileSystem: cachedFileSystem,
				extensions: [".ts"],
				tsconfig: path.join(dir, "tsconfig.json"),
				useSyncFileSystemCalls: true,
			});
			write("tsconfig.json", JSON.stringify({ extends: "./base.json" }));
			write("base.json", pathsConfig(["a/*"]));
			assert.strictEqual(
				resolver.resolveSync({}, dir, "@/x"),
				path.join(dir, "a", "x.ts"),
			);
			write("base.json", pathsConfig(["b/*"]));
			cachedFileSystem.purge(path.join(dir, "base.json"));
			assert.strictEqual(
				resolver.resolveSync({}, dir, "@/x"),
				path.join(dir, "b", "x.ts"),
			);
		});
	});

	describe("malformed and unusual configs", () => {
		/** @type {string} */
		let dir;

		/**
		 * `fs.rmSync` needs Node.js 14.14, older runtimes run this suite too.
		 * @param {string} target file or directory to remove
		 */
		const remove = (target) => {
			const stats = fs.lstatSync(target);
			if (stats.isDirectory()) {
				for (const name of fs.readdirSync(target)) {
					remove(path.join(target, name));
				}
				fs.rmdirSync(target);
			} else {
				fs.unlinkSync(target);
			}
		};

		/**
		 * @param {Record<string, unknown>} files file contents by path relative to `root`
		 * @param {string=} root directory to write to
		 * @returns {string} the directory
		 */
		const writeFiles = (files, root = fs.mkdtempSync(path.join(dir, "p-"))) => {
			for (const name of Object.keys(files)) {
				const file = path.join(root, name);
				fs.mkdirSync(path.dirname(file), { recursive: true });
				const content = files[name];
				fs.writeFileSync(
					file,
					typeof content === "string" ? content : JSON.stringify(content),
				);
			}
			return root;
		};

		/**
		 * @param {string} name directory name
		 * @returns {string} the directory in the temporary directory
		 */
		const inTemp = (name) => path.join(dir, name);

		before(() => {
			// The resolver returns real paths; macOS's temporary directory is a symlink
			dir = fs.realpathSync(
				fs.mkdtempSync(path.join(os.tmpdir(), "enhanced-resolve-tsconfig-")),
			);
		});

		after(() => {
			remove(dir);
		});

		/** @type {[string, unknown][]} */
		const invalidConfigs = [
			["paths is a number", { compilerOptions: { paths: 5 } }],
			["paths is a string", { compilerOptions: { paths: "x" } }],
			["a paths value is a string", { compilerOptions: { paths: { a: "b" } } }],
			[
				"a paths value has a number",
				{ compilerOptions: { paths: { a: [1] } } },
			],
			["a paths value is null", { compilerOptions: { paths: { a: null } } }],
			["extends is a number", { extends: 1 }],
			["extends has a number", { extends: [1] }],
			["extends is an object", { extends: {} }],
			["references is a string", { references: "x" }],
			["references has a number", { references: [1] }],
			["a reference path is a number", { references: [{ path: 1 }] }],
			["baseUrl is a boolean", { compilerOptions: { baseUrl: true } }],
			["compilerOptions is a string", { compilerOptions: "x" }],
			["the config is null", null],
			["the config is a number", 5],
		];

		for (const [name, config] of invalidConfigs) {
			it(`should ignore invalid values when ${name}`, (t, done) => {
				const root = writeFiles({ "tsconfig.json": config, "a.ts": "" });
				const resolver = ResolverFactory.createResolver({
					fileSystem: new CachedInputFileSystem(fs, 4000),
					extensions: [".ts"],
					tsconfig: {
						configFile: path.join(root, "tsconfig.json"),
						references: "auto",
					},
				});
				resolver.resolve({}, root, "./a", {}, (err, result) => {
					if (err) return done(err);
					assert.strictEqual(result, path.join(root, "a.ts"));
					done();
				});
			});
		}

		it("should keep valid values next to invalid ones", () => {
			const root = writeFiles({
				"tsconfig.json": {
					compilerOptions: { paths: { "@/*": ["./src/*", 1], bad: "x" } },
				},
				"src/x.ts": "",
			});
			const resolver = ResolverFactory.createResolver({
				fileSystem: new CachedInputFileSystem(fs, 4000),
				extensions: [".ts"],
				tsconfig: path.join(root, "tsconfig.json"),
				useSyncFileSystemCalls: true,
			});
			assert.strictEqual(
				resolver.resolveSync({}, root, "@/x"),
				path.join(root, "src", "x.ts"),
			);
		});

		for (const useSyncFileSystemCalls of [false, true]) {
			it(`should extend a package in a directory with "#" (${useSyncFileSystemCalls ? "sync" : "async"})`, (t, done) => {
				const root = writeFiles(
					{
						"node_modules/base-cfg/package.json": { name: "base-cfg" },
						"node_modules/base-cfg/tsconfig.json": {
							compilerOptions: {
								// eslint-disable-next-line no-template-curly-in-string
								paths: { "@lib/*": ["${configDir}/src/lib/*"] },
							},
						},
						"tsconfig.json": { extends: "base-cfg" },
						"src/lib/x.ts": "",
					},
					inTemp(`p#${useSyncFileSystemCalls ? "sync" : "async"}`),
				);
				const resolver = ResolverFactory.createResolver({
					fileSystem: new CachedInputFileSystem(fs, 4000),
					extensions: [".ts"],
					tsconfig: path.join(root, "tsconfig.json"),
					useSyncFileSystemCalls,
				});
				resolver.resolve(
					{},
					path.join(root, "src"),
					"@lib/x",
					{},
					(err, result) => {
						if (err) return done(err);
						assert.strictEqual(
							result,
							path.join(root, "src", "lib", "x.ts").replace(/#/g, "\0#"),
						);
						done();
					},
				);
			});
		}

		it("should look for modules in baseUrl once, not once per ancestor", (t, done) => {
			const root = writeFiles({
				"tsconfig.json": { compilerOptions: { baseUrl: "." } },
				"a/b/c/d/.keep": "",
			});
			const resolver = ResolverFactory.createResolver({
				fileSystem: new CachedInputFileSystem(fs, 4000),
				extensions: [".ts"],
				tsconfig: path.join(root, "tsconfig.json"),
			});
			/** @type {string[]} */
			const messages = [];
			resolver.resolve(
				{},
				path.join(root, "a", "b", "c", "d"),
				"missing",
				{ log: (message) => messages.push(message) },
				(err) => {
					if (!err) return done(new Error("expected an error"));
					const lookups = messages.filter(
						(message) => message.trim() === `looking for modules in ${root}`,
					);
					assert.strictEqual(lookups.length, 1);
					done();
				},
			);
		});

		it("should build the paths map once while extended and referenced configs are unchanged", () => {
			const root = writeFiles({
				"tsconfig.json": {
					extends: "./base.json",
					references: [{ path: "./ref" }],
				},
				"base.json": { compilerOptions: { paths: { "@/*": ["./a/*"] } } },
				"ref/tsconfig.json": {
					compilerOptions: { paths: { "~/*": ["./x/*"] } },
				},
				"ref/x/y.ts": "",
				"ref/z/y.ts": "",
				"a/x.ts": "",
			});
			const cachedFileSystem = new CachedInputFileSystem(fs, 60000);
			const resolver = ResolverFactory.createResolver({
				fileSystem: cachedFileSystem,
				extensions: [".ts"],
				tsconfig: {
					configFile: path.join(root, "tsconfig.json"),
					references: "auto",
				},
				useSyncFileSystemCalls: true,
			});
			const build = TsconfigPathsPlugin.prototype._buildTsconfigPathsMap;
			let builds = 0;
			TsconfigPathsPlugin.prototype._buildTsconfigPathsMap =
				function _buildTsconfigPathsMap(...args) {
					builds++;
					return build.apply(this, args);
				};
			try {
				for (let i = 0; i < 3; i++) {
					assert.strictEqual(
						resolver.resolveSync({}, root, "@/x"),
						path.join(root, "a", "x.ts"),
					);
				}
				assert.strictEqual(builds, 1);
				const ref = path.join(root, "ref");
				assert.strictEqual(
					resolver.resolveSync({}, ref, "~/y"),
					path.join(ref, "x", "y.ts"),
				);
				assert.strictEqual(builds, 1);

				writeFiles(
					{
						"tsconfig.json": {
							compilerOptions: { paths: { "~/*": ["./z/*"] } },
						},
					},
					ref,
				);
				cachedFileSystem.purge(path.join(ref, "tsconfig.json"));
				assert.strictEqual(
					resolver.resolveSync({}, ref, "~/y"),
					path.join(ref, "z", "y.ts"),
				);
				assert.strictEqual(builds, 2);
			} finally {
				TsconfigPathsPlugin.prototype._buildTsconfigPathsMap = build;
			}
		});

		it('should keep a valid "__proto__" paths key next to an invalid one', () => {
			const root = writeFiles({
				"tsconfig.json":
					'{"compilerOptions":{"paths":{"__proto__":["./a/x"],"bad":false}}}',
				"a/x.ts": "",
			});
			const resolver = ResolverFactory.createResolver({
				fileSystem: new CachedInputFileSystem(fs, 4000),
				extensions: [".ts"],
				tsconfig: path.join(root, "tsconfig.json"),
				useSyncFileSystemCalls: true,
			});
			assert.strictEqual(
				resolver.resolveSync({}, root, "__proto__"),
				path.join(root, "a", "x.ts"),
			);
		});

		it("should keep inherited paths when only the child's baseUrl is invalid", () => {
			const root = writeFiles({
				"tsconfig.json": {
					extends: "./base.json",
					compilerOptions: { baseUrl: true },
				},
				"base.json": { compilerOptions: { paths: { "@/*": ["./a/*"] } } },
				"a/x.ts": "",
			});
			const resolver = ResolverFactory.createResolver({
				fileSystem: new CachedInputFileSystem(fs, 4000),
				extensions: [".ts"],
				tsconfig: path.join(root, "tsconfig.json"),
				useSyncFileSystemCalls: true,
			});
			assert.strictEqual(
				resolver.resolveSync({}, root, "@/x"),
				path.join(root, "a", "x.ts"),
			);
		});

		it("should use the config a changed package.json selects for extends", () => {
			const root = writeFiles({
				"tsconfig.json": { extends: "cfg" },
				"node_modules/cfg/package.json": { name: "cfg", tsconfig: "./a.json" },
				"node_modules/cfg/a.json": {
					// eslint-disable-next-line no-template-curly-in-string
					compilerOptions: { paths: { "@/*": ["${configDir}/a/*"] } },
				},
				"node_modules/cfg/b.json": {
					// eslint-disable-next-line no-template-curly-in-string
					compilerOptions: { paths: { "@/*": ["${configDir}/b/*"] } },
				},
				"a/x.ts": "",
				"b/x.ts": "",
			});
			const cachedFileSystem = new CachedInputFileSystem(fs, 60000);
			const resolver = ResolverFactory.createResolver({
				fileSystem: cachedFileSystem,
				extensions: [".ts"],
				tsconfig: path.join(root, "tsconfig.json"),
				useSyncFileSystemCalls: true,
			});
			assert.strictEqual(
				resolver.resolveSync({}, root, "@/x"),
				path.join(root, "a", "x.ts"),
			);
			const manifest = path.join(root, "node_modules", "cfg", "package.json");
			fs.writeFileSync(
				manifest,
				JSON.stringify({ name: "cfg", tsconfig: "./b.json" }),
			);
			cachedFileSystem.purge(manifest);
			assert.strictEqual(
				resolver.resolveSync({}, root, "@/x"),
				path.join(root, "b", "x.ts"),
			);
		});

		describe("references that name a config file", () => {
			const app = {
				compilerOptions: { paths: { "@/*": ["./src/*"] } },
				include: ["src"],
			};
			// Would replace a package in the app if its paths applied there
			const mocks = {
				compilerOptions: { paths: { pkg: ["./test/mock.ts"] } },
				include: ["test"],
			};
			const pkg = {
				"node_modules/pkg/index.ts": "",
				"test/mock.ts": "",
				"src/a.ts": "",
			};

			/**
			 * @param {string} root directory of the main tsconfig.json
			 * @param {EXPECTED_ANY=} options resolver options
			 * @param {string=} configFile main config
			 * @returns {(from: string, request: string, issuer?: string) => string | false} resolves a request from a directory in `root`, relative to it
			 */
			const createResolve = (
				root,
				options = {},
				configFile = "tsconfig.json",
			) => {
				const resolver = ResolverFactory.createResolver({
					fileSystem: new CachedInputFileSystem(fs, 4000),
					extensions: [".ts"],
					mainFiles: ["index"],
					tsconfig: {
						configFile: path.join(root, configFile),
						references: "auto",
					},
					useSyncFileSystemCalls: true,
					...options,
				});
				return (from, request, issuer) => {
					const directory = path.join(root, from);
					const context = issuer
						? { issuer: path.join(directory, issuer) }
						: {};
					try {
						const result = /** @type {string} */ (
							resolver.resolveSync(context, directory, request)
						);
						return path.relative(root, result).replace(/\\/g, "/");
					} catch (_err) {
						return false;
					}
				};
			};

			/**
			 * @param {string[]} names referenced paths
			 * @returns {EXPECTED_ANY} a config with nothing but references
			 */
			const solution = (...names) => ({
				files: [],
				references: names.map((name) => ({ path: name })),
			});

			for (const names of [
				["./tsconfig.app.json", "./tsconfig.test.json"],
				["./tsconfig.test.json", "./tsconfig.app.json"],
			]) {
				it(`should use each config for the files it includes (${names[0]} first)`, () => {
					const resolve = createResolve(
						writeFiles({
							...pkg,
							"tsconfig.json": solution(...names),
							"tsconfig.app.json": app,
							"tsconfig.test.json": mocks,
							"src/deep/b.ts": "",
						}),
					);
					assert.strictEqual(resolve("src", "@/a"), "src/a.ts");
					assert.strictEqual(resolve("src/deep", "@/a"), "src/a.ts");
					assert.strictEqual(
						resolve("src", "pkg"),
						"node_modules/pkg/index.ts",
					);
					assert.strictEqual(resolve("test", "pkg"), "test/mock.ts");
					assert.strictEqual(resolve("test", "@/a"), false);
					// no config includes the directory
					assert.strictEqual(resolve(".", "@/a"), false);
					assert.strictEqual(resolve(".", "pkg"), "node_modules/pkg/index.ts");
				});
			}

			it("should load a config file listed in the options", () => {
				const root = writeFiles({
					...pkg,
					"tsconfig.json": { files: [] },
					"tsconfig.app.json": app,
				});
				assert.strictEqual(
					createResolve(root, {
						tsconfig: {
							configFile: path.join(root, "tsconfig.json"),
							references: ["./tsconfig.app.json"],
						},
					})("src", "@/a"),
					"src/a.ts",
				);
			});

			it("should leave out the directories a config excludes", () => {
				const resolve = createResolve(
					writeFiles({
						...pkg,
						"tsconfig.json": solution(
							"./tsconfig.app.json",
							"./tsconfig.test.json",
						),
						"tsconfig.app.json": {
							...app,
							include: ["src/**/*.ts", "src/**/*.vue"],
							exclude: ["src/**/__tests__/*", "src/legacy", "src/**/*.old.ts"],
						},
						"tsconfig.test.json": {
							...mocks,
							include: ["src/**/__tests__/*"],
						},
					}),
				);
				assert.strictEqual(resolve("src/x", "@/a"), "src/a.ts");
				assert.strictEqual(
					resolve("src/x", "pkg"),
					"node_modules/pkg/index.ts",
				);
				assert.strictEqual(resolve("src/x/__tests__", "pkg"), "test/mock.ts");
				assert.strictEqual(resolve("src/x/__tests__", "@/a"), false);
				assert.strictEqual(resolve("src/legacy/x", "@/a"), false);
			});

			it("should not apply a config that selects single files", () => {
				const resolve = createResolve(
					writeFiles({
						...pkg,
						"tsconfig.json": solution(
							"./tsconfig.test.json",
							"./tsconfig.setup.json",
							"./tsconfig.app.json",
						),
						"tsconfig.test.json": { ...mocks, include: ["src/**/*.test.ts"] },
						"tsconfig.setup.json": {
							compilerOptions: mocks.compilerOptions,
							files: ["src/setup.ts"],
						},
						"tsconfig.app.json": app,
					}),
				);
				assert.strictEqual(resolve("src", "pkg"), "node_modules/pkg/index.ts");
				assert.strictEqual(resolve("src", "@/a"), "src/a.ts");
			});

			it("should use the config of each file with `cacheWithContext`", () => {
				const root = writeFiles({
					...pkg,
					"tsconfig.json": solution(
						"./tsconfig.app.json",
						"./tsconfig.test.json",
						"./tsconfig.setup.json",
					),
					"tsconfig.app.json": {
						...app,
						exclude: ["src/**/*.test.ts", "src/setup.ts"],
					},
					"tsconfig.test.json": { ...mocks, include: ["src/**/*.test.ts"] },
					"tsconfig.setup.json": {
						compilerOptions: { paths: { pkg: ["./src/a.ts"] } },
						files: ["src/setup.ts"],
						exclude: ["src"],
					},
				});
				const real = "node_modules/pkg/index.ts";
				for (const options of [
					{ cacheWithContext: true },
					{ cacheWithContext: true, unsafeCache: true },
				]) {
					const resolve = createResolve(root, options);
					for (let i = 0; i < 2; i++) {
						assert.strictEqual(resolve("src", "pkg", "a.ts"), real);
						assert.strictEqual(
							resolve("src", "pkg", "a.test.ts"),
							"test/mock.ts",
						);
						assert.strictEqual(resolve("src", "pkg", "setup.ts"), "src/a.ts");
						assert.strictEqual(resolve("src", "@/a", "a.ts"), "src/a.ts");
						assert.strictEqual(resolve("src", "@/a", "a.test.ts"), false);
						// Without a file of the directory, only the directory counts
						assert.strictEqual(resolve("src", "pkg"), real);
						assert.strictEqual(resolve("src", "pkg", "../x/b.test.ts"), real);
					}
				}
				// Caches that leave out the issuer would mix up the files
				for (const options of [{}, { cacheWithContext: false }]) {
					const resolve = createResolve(root, options);
					assert.strictEqual(resolve("src", "pkg", "a.test.ts"), real);
				}
			});

			it("should use the config of a file no pattern takes by its directory", () => {
				const resolve = createResolve(
					writeFiles({
						...pkg,
						"tsconfig.json": solution("./tsconfig.app.json"),
						"tsconfig.app.json": app,
					}),
					{ cacheWithContext: true },
				);
				assert.strictEqual(resolve("src", "@/a", "a.vue"), "src/a.ts");
			});

			it("should apply configs outside of their directory", () => {
				const resolve = createResolve(
					writeFiles({
						...pkg,
						"tsconfig.json": solution(
							"./config/tsconfig.app.json",
							"./tools",
							"./own",
						),
						"config/tsconfig.app.json": {
							compilerOptions: { paths: { "@/*": ["../src/*"] } },
							include: ["../src", "../own"],
							exclude: ["../src/skip"],
						},
						"tools/tsconfig.json": {
							compilerOptions: { paths: { pkg: ["../test/mock.ts"] } },
							include: [".", "../test"],
						},
						"own/tsconfig.json": {
							compilerOptions: { paths: { "@/*": ["../test/*"] } },
							include: ["**/*"],
						},
					}),
				);
				assert.strictEqual(resolve("src", "@/a"), "src/a.ts");
				assert.strictEqual(resolve("src/deep", "@/a"), "src/a.ts");
				assert.strictEqual(resolve("src/skip", "@/a"), false);
				assert.strictEqual(resolve("src", "pkg"), "node_modules/pkg/index.ts");
				assert.strictEqual(resolve("test", "pkg"), "test/mock.ts");
				assert.strictEqual(resolve("tools", "pkg"), "test/mock.ts");
				// its own config comes first
				assert.strictEqual(resolve("own", "@/mock"), "test/mock.ts");
				assert.strictEqual(resolve("own", "@/a"), false);
			});

			it("should apply a listed file outside of the config's directory", () => {
				const resolve = createResolve(
					writeFiles({
						...pkg,
						"tsconfig.json": solution("./config/a.json"),
						"config/a.json": {
							compilerOptions: { paths: { "@/*": ["../src/*"] } },
							files: ["../test/one.ts"],
						},
					}),
					{ cacheWithContext: true },
				);
				assert.strictEqual(resolve("test", "@/a", "one.ts"), "src/a.ts");
				assert.strictEqual(resolve("test", "@/a", "two.ts"), false);
			});

			it("should apply configs outside of their directory through symlinks", () => {
				const root = writeFiles({
					"app/tsconfig.json": solution("./config/a.json"),
					"app/config/a.json": {
						compilerOptions: { paths: { "@/*": ["../src/*"] } },
						include: ["../src"],
					},
					"app/src/a.ts": "",
				});
				fs.symlinkSync(
					path.join(root, "app"),
					path.join(root, "link"),
					"junction",
				);
				const resolve = createResolve(root, {}, "link/tsconfig.json");
				assert.strictEqual(resolve("link/src", "@/a"), "app/src/a.ts");
				assert.strictEqual(resolve("app/src", "@/a"), "app/src/a.ts");
				assert.strictEqual(resolve("link/other", "@/a"), false);
			});

			it("should apply an absolute include beside the config's directory", () => {
				const root = writeFiles({
					"tsconfig.json": solution("./app"),
					"app-shared/src/a.ts": "",
				});
				fs.mkdirSync(path.join(root, "app"));
				const config = {
					compilerOptions: { paths: { "@/*": ["../app-shared/src/*"] } },
					include: [`${root.replace(/\\/g, "/")}/app-shared/src`],
				};
				fs.writeFileSync(
					path.join(root, "app", "tsconfig.json"),
					JSON.stringify(config),
				);
				assert.strictEqual(
					createResolve(root)("app-shared/src", "@/a"),
					"app-shared/src/a.ts",
				);
			});

			it("should keep the main config first beside a symlinked reference", () => {
				const root = writeFiles({
					"external/app/tsconfig.json": {
						compilerOptions: { paths: { alias: ["./ref"] } },
						include: ["../../project/src"],
					},
					"external/app/ref.ts": "",
					"project/tsconfig.json": {
						include: ["src"],
						compilerOptions: { paths: { alias: ["./main"] } },
						references: [{ path: "./app" }],
					},
					"project/main.ts": "",
					"project/src/a.ts": "",
				});
				fs.symlinkSync(
					path.join(root, "external/app"),
					path.join(root, "project/app"),
					"junction",
				);
				assert.strictEqual(
					createResolve(
						root,
						{},
						"project/tsconfig.json",
					)("project/src", "alias"),
					"project/main.ts",
				);
			});

			it("should apply outside includes beside a reference in a symlinked directory", () => {
				const root = writeFiles({
					"external/config/a.json": {
						compilerOptions: { paths: { "@/*": ["../src/*"] } },
						include: ["../src"],
					},
					"external/src/a.ts": "",
					"project/tsconfig.json": {
						references: [
							{ path: "../link/config/a.json" },
							{ path: "../moved/config/b.json" },
						],
					},
					"other/config/b.json": {
						compilerOptions: { paths: { "#/*": ["../src/*"] } },
						include: ["../src"],
					},
					"other/src/b.ts": "",
					"moved/src/b.ts": "",
				});
				fs.symlinkSync(
					path.join(root, "external"),
					path.join(root, "link"),
					"junction",
				);
				// Only `moved/config` is a symlink, so `moved` isn't `other`
				fs.symlinkSync(
					path.join(root, "other/config"),
					path.join(root, "moved/config"),
					"junction",
				);
				const resolve = createResolve(root, {}, "project/tsconfig.json");
				assert.strictEqual(resolve("external/src", "@/a"), "external/src/a.ts");
				assert.strictEqual(resolve("link/src", "@/a"), "external/src/a.ts");
				assert.strictEqual(resolve("other/src", "#/b"), "other/src/b.ts");
				assert.strictEqual(resolve("moved/src", "#/b"), false);
			});

			it("should apply outside includes when the main config is in the symlinked directory", () => {
				const root = writeFiles({
					"external/config/tsconfig.json": {
						references: [{ path: "./sub/a.json" }],
					},
					"external/config/sub/a.json": {
						compilerOptions: { paths: { "@/*": ["../../src/*"] } },
						include: ["../../src"],
					},
					"external/src/a.ts": "",
				});
				fs.symlinkSync(
					path.join(root, "external"),
					path.join(root, "link"),
					"junction",
				);
				const resolve = createResolve(root, {}, "link/config/tsconfig.json");
				assert.strictEqual(resolve("external/src", "@/a"), "external/src/a.ts");
				assert.strictEqual(resolve("link/src", "@/a"), "external/src/a.ts");
			});

			it("should apply the main config to its real directory", () => {
				const root = writeFiles({
					"project/tsconfig.json": {
						compilerOptions: { paths: { "@/*": ["./src/*"] } },
					},
					"project/src/a.ts": "",
				});
				fs.symlinkSync(
					path.join(root, "project"),
					path.join(root, "link"),
					"junction",
				);
				const resolve = createResolve(root, {}, "link/tsconfig.json");
				assert.strictEqual(resolve("link/src", "@/a"), "project/src/a.ts");
				assert.strictEqual(resolve("project/src", "@/a"), "project/src/a.ts");
			});

			it("should apply the main config through the symlink of a reference", () => {
				const root = writeFiles({
					"project/tsconfig.json": {
						compilerOptions: { paths: { "@/*": ["./src/*"] } },
						references: [{ path: "../link/app/a.json" }],
					},
					"project/src/a.ts": "",
					"project/packages/app/a.json": {
						compilerOptions: { paths: { "#/*": ["./*"] } },
						include: ["src"],
					},
					"project/packages/other/b.ts": "",
				});
				fs.symlinkSync(
					path.join(root, "project/packages"),
					path.join(root, "link"),
					"junction",
				);
				const resolve = createResolve(root, {}, "project/tsconfig.json");
				assert.strictEqual(resolve("link/other", "@/a"), "project/src/a.ts");
			});

			it("should keep the fallback of a `baseUrl` through symlinks", () => {
				const root = writeFiles({
					"real/tsconfig.json": {
						...solution("./app"),
						compilerOptions: { paths: { alias: ["./mapped"] } },
					},
					"real/app/tsconfig.json": { compilerOptions: { baseUrl: "./src" } },
					"real/app/src/own.ts": "",
					"real/mapped.ts": "",
				});
				fs.symlinkSync(
					path.join(root, "real"),
					path.join(root, "link"),
					"junction",
				);
				for (const configFile of ["real/tsconfig.json", "link/tsconfig.json"]) {
					const resolve = createResolve(root, {}, configFile);
					for (const from of ["real/app", "link/app"]) {
						if (configFile[0] === "r" && from[0] === "l") continue;
						assert.strictEqual(resolve(from, "alias"), "real/mapped.ts");
						assert.strictEqual(resolve(from, "own"), "real/app/src/own.ts");
					}
				}
			});

			it("should use the `baseUrl` of a reference without `paths`", () => {
				const resolve = createResolve(
					writeFiles({
						"tsconfig.json": {
							...solution("./app", "./tsconfig.lib.json"),
							compilerOptions: {
								paths: { "main/*": ["./main/*"], util: ["./main/util"] },
							},
						},
						"app/tsconfig.json": {
							compilerOptions: { baseUrl: "./src" },
							references: [{ path: "./inner" }],
						},
						"app/inner/tsconfig.json": { compilerOptions: { baseUrl: "." } },
						"tsconfig.lib.json": {
							compilerOptions: { baseUrl: "./lib" },
							include: ["lib"],
						},
						"app/src/util.ts": "",
						"app/inner/own.ts": "",
						"lib/util.ts": "",
						"main/util.ts": "",
						"main/x.ts": "",
					}),
				);
				assert.strictEqual(resolve("app", "util"), "app/src/util.ts");
				assert.strictEqual(resolve("app/inner", "own"), "app/inner/own.ts");
				assert.strictEqual(resolve("app/inner", "util"), "app/src/util.ts");
				assert.strictEqual(resolve("lib", "util"), "lib/util.ts");
				assert.strictEqual(resolve("main", "util"), "main/util.ts");
				// the paths of the main config still apply
				for (const from of ["app", "app/inner", "lib"]) {
					assert.strictEqual(resolve(from, "main/x"), "main/x.ts");
				}
			});

			it("should keep `preferRelative` and `aliasFields` without a matching path", () => {
				const root = writeFiles({
					"tsconfig.json": {
						...solution("./tsconfig.app.json"),
						compilerOptions: { paths: { other: ["./main/other"] } },
					},
					"tsconfig.app.json": {
						compilerOptions: { baseUrl: "./mapped", paths: {} },
						include: ["src"],
					},
					"package.json": { browser: { pkg: "./src/browser.ts" } },
					"mapped/pkg.ts": "",
					"src/browser.ts": "",
					"src/pkg.ts": "",
				});
				assert.strictEqual(createResolve(root)("src", "pkg"), "mapped/pkg.ts");
				assert.strictEqual(
					createResolve(root, { preferRelative: true })("src", "pkg"),
					"src/pkg.ts",
				);
				assert.strictEqual(
					createResolve(root, { aliasFields: ["browser"] })("src", "pkg"),
					"src/browser.ts",
				);
			});

			it("should yield each result once", (t, done) => {
				const root = writeFiles({
					"tsconfig.json": {
						...solution("./tsconfig.app.json"),
						compilerOptions: {
							paths: { pkg: ["./main/pkg"], "*": ["./any/*"] },
						},
					},
					"tsconfig.app.json": {
						compilerOptions: { baseUrl: "./mapped", paths: {} },
						include: ["src"],
					},
					"any/pkg.ts": "",
					"main/pkg.ts": "",
					"mapped/pkg.ts": "",
					"node_modules/pkg/index.ts": "",
				});
				const resolver = ResolverFactory.createResolver({
					fileSystem: fs,
					extensions: [".ts"],
					tsconfig: {
						configFile: path.join(root, "tsconfig.json"),
						references: "auto",
					},
				});
				/** @type {string[]} */
				const results = [];
				/**
				 * @param {EXPECTED_ANY} result result
				 * @returns {void}
				 */
				const yield_ = (result) => {
					results.push(path.relative(root, result.path).replace(/\\/g, "/"));
				};
				let runs = 2;
				const run = () => {
					results.length = 0;
					resolver.resolve(
						{},
						path.join(root, "src"),
						"pkg",
						{ yield: yield_ },
						(err) => {
							if (err) return done(err);
							assert.deepStrictEqual(results, [
								"mapped/pkg.ts",
								"main/pkg.ts",
								"any/pkg.ts",
								"node_modules/pkg/index.ts",
							]);
							if (--runs === 0) return done();
							run();
						},
					);
				};
				run();
			});

			it("should use `*` targets that are not a directory", () => {
				const root = writeFiles({
					"tsconfig.json": {
						...solution("./tsconfig.app.json"),
						compilerOptions: {
							paths: { "*": ["./gen/*.gen", "./main/*"], foo: ["./main/foo"] },
						},
					},
					"tsconfig.app.json": {
						compilerOptions: {
							baseUrl: "./base",
							paths: { "*": ["../src/*/index", "../any.d.ts"] },
						},
						include: ["app"],
					},
					"base/own.ts": "",
					"gen/bar.gen.ts": "",
					"main/bar.ts": "",
					"main/foo.ts": "",
					"main/only.ts": "",
					"node_modules/pkg/index.ts": "",
					"src/foo/index.ts": "",
				});
				const resolve = createResolve(root);
				assert.strictEqual(resolve("", "bar"), "gen/bar.gen.ts");
				assert.strictEqual(resolve("", "only"), "main/only.ts");
				assert.strictEqual(resolve("", "pkg"), "node_modules/pkg/index.ts");
				assert.strictEqual(resolve("", "missing"), false);
				assert.strictEqual(resolve("app", "foo"), "src/foo/index.ts");
				assert.strictEqual(resolve("app", "own"), "base/own.ts");
				assert.strictEqual(resolve("app", "bar"), "gen/bar.gen.ts");
				// a target without a wildcard takes every module
				fs.writeFileSync(path.join(root, "any.d.ts"), "");
				assert.strictEqual(createResolve(root)("app", "pkg"), "any.d.ts");
			});

			it("should replace extensions before the fallback", () => {
				const resolve = createResolve(
					writeFiles({
						"tsconfig.json": {
							...solution("./tsconfig.app.json"),
							compilerOptions: { paths: { "lib/*": ["./main/*"] } },
						},
						"tsconfig.app.json": {
							compilerOptions: { paths: { "*": ["./src/*"] } },
							include: ["src"],
						},
						"main/x.ts": "",
						"src/lib/x.ts": "",
					}),
					{ extensionAlias: { ".js": [".ts", ".js"] } },
				);
				assert.strictEqual(resolve("src", "lib/x.js"), "src/lib/x.ts");
			});

			it("should include everything but packages by default", () => {
				const resolve = createResolve(
					writeFiles({
						...pkg,
						"tsconfig.json": solution("./tsconfig.app.json"),
						"tsconfig.app.json": { compilerOptions: app.compilerOptions },
					}),
				);
				assert.strictEqual(resolve(".", "@/a"), "src/a.ts");
				assert.strictEqual(resolve("other/deep", "@/a"), "src/a.ts");
				assert.strictEqual(resolve("node_modules/pkg", "@/a"), false);
			});

			it("should ignore invalid and accept absolute patterns", () => {
				const resolve = createResolve(
					writeFiles({
						...pkg,
						"tsconfig.json": solution("./tsconfig.app.json"),
						"tsconfig.app.json": {
							...app,
							// eslint-disable-next-line no-template-curly-in-string
							include: [1, "", "${configDir}/src/?/s*"],
							exclude: "src",
						},
						"src/b/style/c.ts": "",
					}),
				);
				assert.strictEqual(resolve("src/b/style", "@/a"), false);
				const whole = createResolve(
					writeFiles({
						...pkg,
						"tsconfig.json": solution("./tsconfig.app.json"),
						"tsconfig.app.json": {
							...app,
							// eslint-disable-next-line no-template-curly-in-string
							include: [".", "${configDir}/src/?/*"],
							exclude: ["src/gen/**/*"],
						},
					}),
				);
				assert.strictEqual(whole("any", "@/a"), "src/a.ts");
				assert.strictEqual(whole("src/gen/x", "@/a"), false);
			});

			it("should prefer the main config for the files it includes", () => {
				const files = {
					...pkg,
					"tsconfig.app.json": {
						...app,
						compilerOptions: { paths: { "@/*": ["./src/*"], pkg: ["./x"] } },
					},
					"x.ts": "",
					"main/a.ts": "",
					"main/b.ts": "",
				};
				const compilerOptions = { paths: { "@/*": ["./main/*"] } };
				const references = [{ path: "./tsconfig.app.json" }];
				const included = createResolve(
					writeFiles({
						...files,
						"tsconfig.json": { compilerOptions, references },
					}),
				);
				assert.strictEqual(included("src", "@/a"), "main/a.ts");
				assert.strictEqual(included("src", "pkg"), "node_modules/pkg/index.ts");
				// Without files of its own, its paths are still a fallback
				const empty = createResolve(
					writeFiles({
						...files,
						"tsconfig.json": { files: [], compilerOptions, references },
					}),
				);
				assert.strictEqual(empty("src", "@/a"), "src/a.ts");
				assert.strictEqual(empty("src", "@/b"), "main/b.ts");
				assert.strictEqual(empty("src", "pkg"), "x.ts");
				assert.strictEqual(empty(".", "@/a"), "main/a.ts");
			});

			it("should try all paths of the selected config before the fallback", () => {
				/**
				 * @param {EXPECTED_ANY} main paths of the main config
				 * @param {EXPECTED_ANY} selected paths of the referenced config
				 * @returns {(from: string, request: string) => string | false} resolve function
				 */
				const create = (main, selected) =>
					createResolve(
						writeFiles({
							"tsconfig.json": {
								...solution("./tsconfig.app.json"),
								compilerOptions: { paths: main },
							},
							"tsconfig.app.json": {
								compilerOptions: { paths: selected },
								include: ["src"],
							},
							"main/sub/x.ts": "",
							"main/sub/y.ts": "",
							"src/sub/x.ts": "",
						}),
					);
				// The longer pattern of the selected config finds nothing
				const longer = create(
					{ "@/*": ["./main/*"] },
					{ "@/sub/*": ["./missing/*"] },
				);
				assert.strictEqual(longer("src", "@/sub/x"), "main/sub/x.ts");
				// The longer pattern is in the main config
				const shorter = create(
					{ "@/sub/*": ["./main/sub/*"] },
					{ "@/*": ["./src/*"] },
				);
				assert.strictEqual(shorter("src", "@/sub/x"), "src/sub/x.ts");
				assert.strictEqual(shorter("src", "@/sub/y"), "main/sub/y.ts");
				const any = create({ "*": ["./main/*"] }, { "*": ["./src/*"] });
				assert.strictEqual(any("src", "sub/x"), "src/sub/x.ts");
				assert.strictEqual(any("src", "sub/y"), "main/sub/y.ts");
				assert.strictEqual(any("src", "sub/z"), false);
			});

			it("should try the `*` path and `baseUrl` of the selected config before the fallback", () => {
				for (const compilerOptions of [
					{ paths: { "*": ["./src/*"] } },
					{ baseUrl: "./src", paths: { "@/*": ["./*"] } },
				]) {
					const resolve = createResolve(
						writeFiles({
							"tsconfig.json": {
								...solution("./tsconfig.app.json"),
								compilerOptions: {
									paths: { pkg: ["./main/pkg"], "lib/*": ["./main/lib/*"] },
								},
							},
							"tsconfig.app.json": { compilerOptions, include: ["src"] },
							"main/pkg.ts": "",
							"main/lib/x.ts": "",
							"main/lib/y.ts": "",
							"src/pkg.ts": "",
							"src/lib/x.ts": "",
							"node_modules/dep/index.ts": "",
						}),
					);
					assert.strictEqual(resolve("src", "pkg"), "src/pkg.ts");
					assert.strictEqual(resolve("src", "lib/x"), "src/lib/x.ts");
					assert.strictEqual(resolve("src", "lib/y"), "main/lib/y.ts");
					assert.strictEqual(
						resolve("src", "dep"),
						"node_modules/dep/index.ts",
					);
					assert.strictEqual(resolve("src", "missing"), false);
					assert.strictEqual(resolve("main", "pkg"), "main/pkg.ts");
				}
			});

			it("should not include packages through a wildcard in a name", () => {
				const resolve = createResolve(
					writeFiles({
						...pkg,
						"tsconfig.json": solution("./tsconfig.app.json"),
						"tsconfig.app.json": { ...app, include: ["src/n*/*", "src/.h*/*"] },
					}),
				);
				assert.strictEqual(resolve("src/name", "@/a"), "src/a.ts");
				assert.strictEqual(resolve("src/.hidden", "@/a"), "src/a.ts");
				assert.strictEqual(resolve("src/node_modules", "@/a"), false);
			});

			it("should exclude the output directories unless `exclude` is set", () => {
				const resolve = createResolve(
					writeFiles({
						"p/tsconfig.json": solution("./a.json", "./b/b.json", "./c/c.json"),
						"p/a.json": {
							compilerOptions: {
								paths: { "@/*": ["./src/*"] },
								outDir: "dist",
								declarationDir: "./types",
							},
						},
						"base/base.json": {
							compilerOptions: {
								outDir: "../p/b/out",
								// eslint-disable-next-line no-template-curly-in-string
								declarationDir: "${configDir}/dts",
							},
						},
						"p/b/b.json": {
							extends: "../../base/base.json",
							compilerOptions: { paths: { "~/*": ["../src/*"] } },
						},
						"p/c/c.json": {
							compilerOptions: {
								paths: { "#/*": ["../src/*"] },
								outDir: "out",
							},
							exclude: [],
						},
						"p/src/a.ts": "",
					}),
					{},
					"p/tsconfig.json",
				);
				assert.strictEqual(resolve("p/lib", "@/a"), "p/src/a.ts");
				assert.strictEqual(resolve("p/dist/x", "@/a"), false);
				assert.strictEqual(resolve("p/types", "@/a"), false);
				assert.strictEqual(resolve("p/b/x", "~/a"), "p/src/a.ts");
				assert.strictEqual(resolve("p/b/out", "~/a"), false);
				assert.strictEqual(resolve("p/b/dts", "~/a"), false);
				assert.strictEqual(resolve("p/c/out", "#/a"), "p/src/a.ts");
			});

			it("should use config files of projects in other directories", () => {
				const lib = {
					compilerOptions: { paths: { "~/*": ["./src/*"] } },
					include: ["src"],
				};
				const resolve = createResolve(
					writeFiles({
						"tsconfig.json": solution(
							"./tsconfig.app.json",
							"./a/tsconfig.json",
							"./b",
							"./missing.json",
						),
						// Includes the projects below too, but theirs come first
						"tsconfig.app.json": {
							compilerOptions: { paths: { "~/*": ["./root/*"] } },
						},
						"a/tsconfig.json": solution("./tsconfig.lib.json"),
						"a/tsconfig.lib.json": {
							...lib,
							references: [{ path: "../tsconfig.app.json" }],
						},
						"b/tsconfig.json": {
							compilerOptions: { paths: { "~/*": ["./own/*"] } },
						},
						"root/x.ts": "",
						"a/src/x.ts": "",
						"b/own/x.ts": "",
					}),
				);
				assert.strictEqual(resolve("a/src", "~/x"), "a/src/x.ts");
				assert.strictEqual(resolve("a", "~/x"), "root/x.ts");
				assert.strictEqual(resolve("b/src", "~/x"), "b/own/x.ts");
				assert.strictEqual(resolve("src", "~/x"), "root/x.ts");
			});

			it("should resolve inherited patterns from the extended config", () => {
				const resolve = createResolve(
					writeFiles({
						"app/tsconfig.json": solution("./tsconfig.app.json"),
						"app/tsconfig.app.json": {
							extends: "../base.json",
							compilerOptions: { paths: { "@/*": ["./src/*"] } },
						},
						"base.json": {
							include: ["app/src", 1],
							// eslint-disable-next-line no-template-curly-in-string
							exclude: ["${configDir}/src/gen"],
						},
						"app/src/a.ts": "",
					}),
					{},
					"app/tsconfig.json",
				);
				assert.strictEqual(resolve("app/src", "@/a"), "app/src/a.ts");
				assert.strictEqual(resolve("app/src/gen", "@/a"), false);
				assert.strictEqual(resolve("app", "@/a"), false);
			});

			it("should use the paths through symlinks", () => {
				const root = writeFiles({
					"app/tsconfig.json": {
						...solution("./tsconfig.app.json"),
						compilerOptions: { paths: { "main/*": ["./src/*"] } },
					},
					"app/tsconfig.app.json": app,
					"app/src/a.ts": "",
				});
				fs.symlinkSync(
					path.join(root, "app"),
					path.join(root, "link"),
					"junction",
				);
				const resolve = createResolve(root, {}, "link/tsconfig.json");
				assert.strictEqual(resolve("link/src", "@/a"), "app/src/a.ts");
				assert.strictEqual(resolve("link/src", "main/a"), "app/src/a.ts");
				assert.strictEqual(resolve("app/src", "@/a"), "app/src/a.ts");
			});

			it("should order the configs the same whichever loads first", (t, done) => {
				const root = writeFiles({
					"tsconfig.json": solution("./a.json", "./b.json", "./c.json"),
					"a.json": solution("./c.json"),
					"b.json": { compilerOptions: { paths: { "@/*": ["./b/*"] } } },
					"c.json": { compilerOptions: { paths: { "@/*": ["./c/*"] } } },
					"b/x.ts": "",
					"c/x.ts": "",
				});
				const slow = ["", "a.json", "b.json", "c.json"];
				const next = () => {
					const name = slow.pop();
					if (name === undefined) return done();
					const fileSystem = Object.create(fs);
					/**
					 * @param {string} file file
					 * @param {EXPECTED_ANY} callback callback
					 */
					fileSystem.readFile = (file, callback) => {
						setTimeout(
							() => fs.readFile(file, callback),
							path.basename(file) === name ? 20 : 0,
						);
					};
					const resolver = ResolverFactory.createResolver({
						fileSystem,
						extensions: [".ts"],
						tsconfig: {
							configFile: path.join(root, "tsconfig.json"),
							references: "auto",
						},
					});
					resolver.resolve({}, root, "@/x", {}, (err, result) => {
						if (err) return done(err);
						assert.strictEqual(result, path.join(root, "b", "x.ts"));
						next();
					});
				};
				next();
			});

			it("should see changes of a referenced config file", () => {
				const root = writeFiles({
					...pkg,
					"tsconfig.json": solution("./tsconfig.app.json"),
					"tsconfig.app.json": app,
				});
				const fileSystem = new CachedInputFileSystem(fs, 60000);
				const resolve = createResolve(root, { fileSystem });
				assert.strictEqual(resolve("src", "@/a"), "src/a.ts");
				writeFiles({ "tsconfig.app.json": { ...app, include: ["x"] } }, root);
				fileSystem.purge(path.join(root, "tsconfig.app.json"));
				assert.strictEqual(resolve("src", "@/a"), false);
			});

			it("should work with Windows paths and without realpath", (t, done) => {
				const { Volume } = require("memfs");

				const files = Volume.fromJSON({
					"/repo/tsconfig.json": JSON.stringify(
						solution("./tsconfig.app.json"),
					),
					"/repo/tsconfig.app.json": JSON.stringify(app),
					"/repo/src/a.ts": "",
					"/tsconfig.json": JSON.stringify(solution("./tsconfig.app.json")),
					"/tsconfig.app.json": JSON.stringify(app),
					"/src/a.ts": "",
				});
				/** @type {EXPECTED_ANY} */
				const fileSystem = {};
				for (const name of [
					"readFile",
					"stat",
					"lstat",
					"readlink",
					"readdir",
				]) {
					fileSystem[name] = (
						/** @type {string} */ file,
						/** @type {EXPECTED_ANY[]} */ ...args
					) =>
						/** @type {EXPECTED_ANY} */ (files)[name](
							file.replace(/^C:/i, "").replace(/\\/g, "/") || "/",
							...args,
						);
				}
				const cases = [
					["C:\\repo", "C:\\repo\\src", "C:\\repo\\src\\a.ts"],
					["C:\\", "C:\\src", "C:\\src\\a.ts"],
					["/", "/src", "/src/a.ts"],
				];
				const next = () => {
					const item = cases.pop();
					if (item === undefined) return done();
					const [root, from, expected] = item;
					ResolverFactory.createResolver({
						fileSystem,
						extensions: [".ts"],
						symlinks: false,
						tsconfig: {
							configFile: `${root}${/[\\/]$/.test(root) ? "" : "\\"}tsconfig.json`,
							references: "auto",
						},
					}).resolve({}, from, "@/a", {}, (err, result) => {
						if (err) return done(err);
						assert.strictEqual(result, expected);
						next();
					});
				};
				next();
			});
		});

		it("should apply a symlinked reference under the symlink path too", () => {
			const root = writeFiles({
				"tsconfig.json": { references: [{ path: "./link" }] },
				"project/tsconfig.json": {
					compilerOptions: { paths: { "~/*": ["./x/*"] } },
				},
				"project/x/y.ts": "",
			});
			fs.symlinkSync(
				path.join(root, "project"),
				path.join(root, "link"),
				"junction",
			);
			const resolver = ResolverFactory.createResolver({
				fileSystem: new CachedInputFileSystem(fs, 4000),
				extensions: [".ts"],
				symlinks: false,
				tsconfig: {
					configFile: path.join(root, "tsconfig.json"),
					references: "auto",
				},
				useSyncFileSystemCalls: true,
			});
			assert.strictEqual(
				resolver.resolveSync({}, path.join(root, "link"), "~/y"),
				path.join(root, "project", "x", "y.ts"),
			);
		});

		it("should apply references nested in a symlinked reference under the symlink path", () => {
			const root = writeFiles({
				"tsconfig.json": { references: [{ path: "./link" }] },
				"project/tsconfig.json": {
					compilerOptions: { paths: { "~/*": ["./x/*"] } },
					references: [{ path: "./child" }],
				},
				"project/x/y.ts": "",
				"project/child/tsconfig.json": {
					compilerOptions: { paths: { "~/*": ["./c/*"] } },
				},
				"project/child/c/y.ts": "",
			});
			fs.symlinkSync(
				path.join(root, "project"),
				path.join(root, "link"),
				"junction",
			);
			const resolver = ResolverFactory.createResolver({
				fileSystem: new CachedInputFileSystem(fs, 4000),
				extensions: [".ts"],
				symlinks: false,
				tsconfig: {
					configFile: path.join(root, "tsconfig.json"),
					references: "auto",
				},
				useSyncFileSystemCalls: true,
			});
			assert.strictEqual(
				resolver.resolveSync({}, path.join(root, "link", "child"), "~/y"),
				path.join(root, "project", "child", "c", "y.ts"),
			);
		});

		it("should rebuild the paths map when an extensionless extends becomes a file", (t, done) => {
			const root = writeFiles({
				"tsconfig.json": { extends: "./base" },
				"base.json": { compilerOptions: { paths: { "@/*": ["./a/*"] } } },
				"a/x.ts": "",
				"b/x.ts": "",
			});
			const cachedFileSystem = new CachedInputFileSystem(fs, 60000);
			const extensionless = path.join(root, "base");
			// Purging "base" from the cache would purge "base.json" too
			const fileSystem = Object.create(cachedFileSystem);
			/**
			 * @param {string} file file
			 * @param {(err: NodeJS.ErrnoException | null, stats?: fs.Stats) => void} callback callback
			 * @returns {void}
			 */
			fileSystem.stat = (file, callback) => {
				if (file === extensionless) return fs.stat(file, callback);
				return cachedFileSystem.stat(file, callback);
			};
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts"],
				tsconfig: path.join(root, "tsconfig.json"),
			});
			resolver.resolve({}, root, "@/x", {}, (err, result) => {
				if (err) return done(err);
				assert.strictEqual(result, path.join(root, "a", "x.ts"));
				// Still no "base" file: the cached map is used
				resolver.resolve({}, root, "@/x", {}, (err1, result1) => {
					if (err1) return done(err1);
					assert.strictEqual(result1, path.join(root, "a", "x.ts"));
					writeFiles(
						{ base: { compilerOptions: { paths: { "@/*": ["./b/*"] } } } },
						root,
					);
					resolver.resolve({}, root, "@/x", {}, (err2, result2) => {
						if (err2) return done(err2);
						assert.strictEqual(result2, path.join(root, "b", "x.ts"));
						done();
					});
				});
			});
		});

		it("should not cache a paths map built from two versions of a config", (t, done) => {
			const root = writeFiles({
				"tsconfig.json": { references: [{ path: "./r1" }, { path: "./r2" }] },
				"base.json": "",
				"r1/tsconfig.json": { extends: "../base.json" },
				"r2/tsconfig.json": { extends: "../base.json" },
				"r1/a/x.ts": "",
				"r1/b/x.ts": "",
			});
			const base = path.join(root, "base.json");
			/**
			 * @param {string} target directory of the mapping
			 * @returns {Buffer} base.json contents
			 */
			const baseWith = (target) =>
				Buffer.from(
					JSON.stringify({
						compilerOptions: {
							paths: { "@/*": [`\${configDir}/${target}/*`] },
						},
					}),
				);
			const first = baseWith("a");
			const later = baseWith("b");
			let reads = 0;
			const cachedFileSystem = new CachedInputFileSystem(fs, 60000);
			// The first read of base.json sees an older version than the next ones
			const fileSystem = Object.create(cachedFileSystem);
			/**
			 * @param {string} file file
			 * @param {(err: null, data: Buffer) => void} callback callback
			 * @returns {void}
			 */
			fileSystem.readFile = (file, callback) => {
				if (file === base) return callback(null, reads++ === 0 ? first : later);
				return cachedFileSystem.readFile(file, callback);
			};
			const resolver = ResolverFactory.createResolver({
				fileSystem,
				extensions: [".ts"],
				tsconfig: {
					configFile: path.join(root, "tsconfig.json"),
					references: "auto",
				},
			});
			const r1 = path.join(root, "r1");
			resolver.resolve({}, r1, "@/x", {}, (err) => {
				if (err) return done(err);
				resolver.resolve({}, r1, "@/x", {}, (err2, result) => {
					if (err2) return done(err2);
					assert.strictEqual(result, path.join(r1, "b", "x.ts"));
					done();
				});
			});
		});

		it("should map references behind nested symlinks whatever order they load in", () => {
			const root = writeFiles({
				"tsconfig.json": {
					references: [{ path: "./project/childLink" }, { path: "./link" }],
				},
				"project/tsconfig.json": {
					compilerOptions: { paths: { "~/*": ["./x/*"] } },
					references: [{ path: "./childLink" }],
				},
				"project/x/y.ts": "",
				"child/tsconfig.json": {
					compilerOptions: { paths: { "~/*": ["./c/*"] } },
				},
				"child/c/y.ts": "",
			});
			fs.symlinkSync(
				path.join(root, "child"),
				path.join(root, "project", "childLink"),
				"junction",
			);
			fs.symlinkSync(
				path.join(root, "project"),
				path.join(root, "link"),
				"junction",
			);
			const resolver = ResolverFactory.createResolver({
				fileSystem: new CachedInputFileSystem(fs, 4000),
				extensions: [".ts"],
				symlinks: false,
				tsconfig: {
					configFile: path.join(root, "tsconfig.json"),
					references: "auto",
				},
				useSyncFileSystemCalls: true,
			});
			assert.strictEqual(
				resolver.resolveSync({}, path.join(root, "link", "childLink"), "~/y"),
				path.join(root, "child", "c", "y.ts"),
			);
		});

		it("should keep the reference map small with symlinks into their own project", () => {
			const links = Array.from({ length: 8 }, (_, i) => `self${i}`);
			const root = writeFiles({
				"tsconfig.json": {
					references: links.map((link) => ({ path: `./project/${link}` })),
				},
				"project/tsconfig.json": {
					compilerOptions: { paths: { "~/*": ["./x/*"] } },
				},
				"project/x/y.ts": "",
			});
			for (const link of links) {
				fs.symlinkSync(
					path.join(root, "project"),
					path.join(root, "project", link),
					"junction",
				);
			}
			const resolver = ResolverFactory.createResolver({
				fileSystem: new CachedInputFileSystem(fs, 4000),
				extensions: [".ts"],
				symlinks: false,
				tsconfig: {
					configFile: path.join(root, "tsconfig.json"),
					references: "auto",
				},
				useSyncFileSystemCalls: true,
			});
			const start = Date.now();
			assert.strictEqual(
				resolver.resolveSync({}, path.join(root, "project", "self0"), "~/y"),
				path.join(root, "project", "x", "y.ts"),
			);
			assert.ok(Date.now() - start < 5000);
		});

		it("should rebuild the paths map when a reference symlink moves", () => {
			const root = writeFiles({
				"tsconfig.json": { references: [{ path: "./link" }] },
				"a/tsconfig.json": { compilerOptions: { paths: { "~/*": ["./x/*"] } } },
				"a/x/y.ts": "",
				"b/tsconfig.json": { compilerOptions: { paths: { "~/*": ["./z/*"] } } },
				"b/z/y.ts": "",
			});
			const link = path.join(root, "link");
			fs.symlinkSync(path.join(root, "a"), link, "junction");
			const cachedFileSystem = new CachedInputFileSystem(fs, 60000);
			const resolver = ResolverFactory.createResolver({
				fileSystem: cachedFileSystem,
				extensions: [".ts"],
				symlinks: false,
				tsconfig: {
					configFile: path.join(root, "tsconfig.json"),
					references: "auto",
				},
				useSyncFileSystemCalls: true,
			});
			assert.strictEqual(
				resolver.resolveSync({}, link, "~/y"),
				path.join(root, "a", "x", "y.ts"),
			);
			fs.unlinkSync(link);
			fs.symlinkSync(path.join(root, "b"), link, "junction");
			cachedFileSystem.purge(link);
			assert.strictEqual(
				resolver.resolveSync({}, link, "~/y"),
				path.join(root, "b", "z", "y.ts"),
			);
		});

		it("should load references with a file system without realpath", (t, done) => {
			const root = writeFiles({
				"tsconfig.json": { references: [{ path: "./ref" }] },
				"ref/tsconfig.json": {
					compilerOptions: { paths: { "~/*": ["./x/*"] } },
				},
				"ref/x/y.ts": "",
			});
			const resolver = ResolverFactory.createResolver({
				fileSystem: {
					...new CachedInputFileSystem(fs, 4000),
					realpath: undefined,
				},
				extensions: [".ts"],
				tsconfig: {
					configFile: path.join(root, "tsconfig.json"),
					references: "auto",
				},
			});
			const ref = path.join(root, "ref");
			resolver.resolve({}, ref, "~/y", {}, (err, result) => {
				if (err) return done(err);
				assert.strictEqual(result, path.join(ref, "x", "y.ts"));
				done();
			});
		});

		it("should load a project reached through two symlinks once", (t, done) => {
			const root = writeFiles({
				"tsconfig.json": {
					compilerOptions: { paths: { "@root/*": ["./*"] } },
					references: [{ path: "./a" }, { path: "./b" }],
				},
				"x.ts": "",
				"project/tsconfig.json": {
					compilerOptions: { paths: { "@project/*": ["./*"] } },
					// A cycle back to the root project
					references: [{ path: ".." }],
				},
			});
			for (const name of ["a", "b"]) {
				fs.symlinkSync(
					path.join(root, "project"),
					path.join(root, name),
					"junction",
				);
			}
			const load = TsconfigPathsPlugin.prototype._loadTsconfig;
			/** @type {string[]} */
			const loaded = [];
			TsconfigPathsPlugin.prototype._loadTsconfig = function _loadTsconfig(
				resolver,
				configFilePath,
				...args
			) {
				loaded.push(configFilePath);
				return load.call(this, resolver, configFilePath, ...args);
			};
			const resolver = ResolverFactory.createResolver({
				fileSystem: new CachedInputFileSystem(fs, 4000),
				extensions: [".ts"],
				tsconfig: {
					configFile: path.join(root, "tsconfig.json"),
					references: "auto",
				},
			});
			resolver.resolve({}, root, "./x", {}, (err, result) => {
				TsconfigPathsPlugin.prototype._loadTsconfig = load;
				if (err) return done(err);
				assert.strictEqual(result, path.join(root, "x.ts"));
				assert.deepStrictEqual(loaded.sort(), [
					path.join(root, "project", "tsconfig.json"),
					path.join(root, "tsconfig.json"),
				]);
				done();
			});
		});
	});
});

describe("TsconfigPathsPlugin rare paths", () => {
	const { Volume } = require("memfs");

	const pathsConfig = JSON.stringify({
		compilerOptions: { paths: { "@/*": ["./src/*"] } },
	});

	/**
	 * @param {Record<string, string>} files files
	 * @param {import("../lib/ResolverFactory").UserResolveOptions["tsconfig"]} tsconfig tsconfig option
	 * @param {Partial<import("../lib/ResolverFactory").UserResolveOptions>=} options more resolver options
	 * @returns {{ resolver: import("../").Resolver, volume: ReturnType<typeof Volume.fromJSON>, cachedFs: CachedInputFileSystem }} resolver
	 */
	const create = (files, tsconfig, options = {}) => {
		const volume = Volume.fromJSON(files);
		const cachedFs = new CachedInputFileSystem(
			/** @type {import("../lib/CachedInputFileSystem").BaseFileSystem} */ (
				/** @type {unknown} */ (volume)
			),
			60000,
		);
		const resolver = ResolverFactory.createResolver({
			fileSystem: cachedFs,
			extensions: [".ts", ".js"],
			useSyncFileSystemCalls: true,
			...(tsconfig !== undefined && { tsconfig }),
			...options,
		});
		return { resolver, volume, cachedFs };
	};

	it("should find the config upward with an options object without a file", () => {
		const plugin = new TsconfigPathsPlugin({});
		assert.strictEqual(plugin.isAutoConfigFile, true);
		assert.strictEqual(plugin.configFile, "tsconfig.json");
		const { resolver } = create(
			{ "/p/tsconfig.json": pathsConfig, "/p/src/x.ts": "", "/p/a/b.ts": "" },
			undefined,
			{ plugins: [plugin] },
		);
		const fileDependencies = new Set();
		/** @type {string | false | undefined} */
		let result;
		resolver.resolve({}, "/p/a", "@/x", { fileDependencies }, (err, r) => {
			assert.ifError(err);
			result = r;
		});
		assert.strictEqual(result, "/p/src/x.ts");
		assert.ok(fileDependencies.has("/p/tsconfig.json"));
	});

	it("should resolve a module when no config exists up to the root", () => {
		const { resolver } = create({ "/p/node_modules/m/index.js": "" }, true);
		assert.strictEqual(
			resolver.resolveSync({}, "/p", "m"),
			"/p/node_modules/m/index.js",
		);
	});

	it("should record the config for a module request with a config file", () => {
		const { resolver } = create(
			{ "/p/tsconfig.json": pathsConfig, "/p/node_modules/m/index.js": "" },
			"/p/tsconfig.json",
		);
		const fileDependencies = new Set();
		/** @type {string | false | undefined} */
		let result;
		resolver.resolve({}, "/p", "m", { fileDependencies }, (err, r) => {
			assert.ifError(err);
			result = r;
		});
		assert.strictEqual(result, "/p/node_modules/m/index.js");
		assert.ok(fileDependencies.has("/p/tsconfig.json"));
	});

	it("should use the main config for a request without a path", (t, done) => {
		const { resolver } = create(
			{ "/p/tsconfig.json": pathsConfig, "/p/src/x.ts": "" },
			undefined,
		);
		const plugin = new TsconfigPathsPlugin("/p/tsconfig.json");
		/** @type {import("../").ResolveRequest} */
		const request = { path: false, request: "@/x" };
		plugin._getTsconfigPathsMap(resolver, request, {}, (err, map) => {
			if (err) return done(err);
			assert.ok(map);
			assert.strictEqual(
				plugin._selectPathsDataForContext(request.path, map),
				map.main,
			);
			done();
		});
	});

	it("should pass on an error from the upward tsconfig search", (t, done) => {
		const { resolver } = create({ "/p/src/x.ts": "" }, undefined);
		const plugin = new TsconfigPathsPlugin(true);
		const error = new Error("search failed");
		plugin._findTsconfigUpward = (_resolver, _startDir, callback) =>
			callback(error);
		/** @type {import("../").ResolveRequest} */
		const request = { path: "/p/src", request: "@/x" };
		plugin._getTsconfigPathsMap(resolver, request, {}, (err) => {
			assert.strictEqual(err, error);
			assert.strictEqual(request.tsconfigPathsMap, null);
			done();
		});
	});

	it("should pass on a config error of a module request", (t, done) => {
		const { resolver } = create({}, "/p/tsconfig.json");
		resolver
			.getHook("raw-module")
			.callAsync({ path: "/p", request: "m" }, {}, (err) => {
				assert.ok(err);
				assert.strictEqual(
					/** @type {NodeJS.ErrnoException} */ (err).code,
					"ENOENT",
				);
				done();
			});
	});

	it("should ignore the paths outside of every project", () => {
		const { resolver } = create(
			{
				"/p/tsconfig.json": JSON.stringify({
					compilerOptions: { paths: { "@/*": ["./src/*"] } },
					references: [{ path: "./ref" }],
				}),
				"/p/ref/tsconfig.json": pathsConfig,
				"/p/src/m.ts": "",
				"/other/node_modules/@/m/index.js": "",
				"/other/x.ts": "",
			},
			{ configFile: "/p/tsconfig.json", references: "auto" },
		);
		for (let i = 0; i < 2; i++) {
			// The second time the context is cached as outside of every project
			assert.strictEqual(
				resolver.resolveSync({}, "/other", "@/m"),
				"/other/node_modules/@/m/index.js",
			);
			assert.strictEqual(
				resolver.resolveSync({}, "/other", "./x"),
				"/other/x.ts",
			);
		}
	});

	it("should pass on an error of the mapped request", () => {
		const { resolver } = create(
			{ "/p/tsconfig.json": pathsConfig, "/p/src/x.ts": "" },
			"/p/tsconfig.json",
			{
				plugins: [
					{
						/**
						 * @param {import("../").Resolver} resolver resolver
						 */
						apply(resolver) {
							resolver
								.getHook("internal-resolve")
								.tapAsync(
									{ name: "Fail", stage: -100 },
									(request, resolveContext, callback) =>
										callback(new Error(`failed ${request.request}`)),
								);
						},
					},
				],
			},
		);
		assert.throws(() => resolver.resolveSync({}, "/p", "@/x"), /failed/);
	});

	it("should load a reference with an empty list of references", () => {
		const { resolver } = create(
			{
				"/p/tsconfig.json": JSON.stringify({ references: [{ path: "./ref" }] }),
				"/p/ref/tsconfig.json": JSON.stringify({
					compilerOptions: { paths: { "@/*": ["./src/*"] } },
					references: [],
				}),
				"/p/ref/src/x.ts": "",
			},
			{ configFile: "/p/tsconfig.json", references: "auto" },
		);
		assert.strictEqual(
			resolver.resolveSync({}, "/p/ref", "@/x"),
			"/p/ref/src/x.ts",
		);
	});

	it("should skip a reference that does not exist", () => {
		const { resolver } = create(
			{
				"/p/tsconfig.json": JSON.stringify({
					compilerOptions: { paths: { "@/*": ["./src/*"] } },
					references: [{ path: "./missing" }],
				}),
				"/p/src/x.ts": "",
			},
			{ configFile: "/p/tsconfig.json", references: "auto" },
		);
		assert.strictEqual(resolver.resolveSync({}, "/p", "@/x"), "/p/src/x.ts");
	});

	it("should fail with a missing config in an extends list", () => {
		const { resolver } = create(
			{
				"/p/tsconfig.json": JSON.stringify({ extends: ["./missing.json"] }),
				"/p/x.ts": "",
			},
			"/p/tsconfig.json",
		);
		assert.throws(() => resolver.resolveSync({}, "/p", "./x"), /ENOENT/);
	});

	it("should rebuild the paths map when an extended config is deleted", () => {
		const { resolver, volume, cachedFs } = create(
			{
				"/p/tsconfig.json": JSON.stringify({ extends: "./base.json" }),
				"/p/base.json": pathsConfig,
				"/p/src/x.ts": "",
			},
			"/p/tsconfig.json",
		);
		assert.strictEqual(resolver.resolveSync({}, "/p", "@/x"), "/p/src/x.ts");
		volume.unlinkSync("/p/base.json");
		cachedFs.purge("/p/base.json");
		assert.throws(() => resolver.resolveSync({}, "/p", "@/x"), /ENOENT/);
	});

	it("should rebuild the paths map when a reference is deleted", () => {
		const { resolver, volume, cachedFs } = create(
			{
				"/p/tsconfig.json": JSON.stringify({ references: [{ path: "./ref" }] }),
				"/p/ref/tsconfig.json": pathsConfig,
				"/p/ref/src/x.ts": "",
			},
			{ configFile: "/p/tsconfig.json", references: "auto" },
		);
		assert.strictEqual(
			resolver.resolveSync({}, "/p/ref", "@/x"),
			"/p/ref/src/x.ts",
		);
		// The mapped source stays, so a stale paths map would still resolve it
		volume.unlinkSync("/p/ref/tsconfig.json");
		cachedFs.purge("/p/ref/tsconfig.json");
		assert.throws(
			() => resolver.resolveSync({}, "/p/ref", "@/x"),
			/Can't resolve '@\/x'/,
		);
	});
});
