"use strict";

const assert = require("assert");
const fs = require("fs");

const path = require("path");
const {
	CachedInputFileSystem,
	CloneBasenamePlugin,
	ResolverFactory,
} = require("../");
const { describe, it } = require("./_runner");

describe("plugins", () => {
	it("should resolve with the CloneBasenamePlugin", (t, done) => {
		const resolver = ResolverFactory.createResolver({
			fileSystem: require("fs"),
			plugins: [
				new CloneBasenamePlugin(
					"after-existing-directory",
					"undescribed-raw-file",
				),
			],
		});

		resolver.resolve(
			{},
			__dirname,
			"./fixtures/directory-default",
			{},
			(err, result) => {
				if (err) return done(err);
				if (!result) return done(new Error("No result"));
				assert.deepStrictEqual(
					result,
					path.resolve(
						__dirname,
						"fixtures/directory-default/directory-default.js",
					),
				);
				done();
			},
		);
	});

	it("should ignore 'false'/'null'/'undefined' plugins", (t, done) => {
		const FailedPlugin = class {
			apply() {
				throw new Error("FailedPlugin");
			}
		};
		const falsy = false;
		const resolver = ResolverFactory.createResolver({
			fileSystem: require("fs"),
			plugins: [
				0,
				"",
				false,
				null,
				undefined,
				falsy && new FailedPlugin(),
				new CloneBasenamePlugin(
					"after-existing-directory",
					"undescribed-raw-file",
				),
			],
		});

		resolver.resolve(
			{},
			__dirname,
			"./fixtures/directory-default",
			{},
			(err, result) => {
				if (err) return done(err);
				if (!result) return done(new Error("No result"));
				assert.deepStrictEqual(
					result,
					path.resolve(
						__dirname,
						"fixtures/directory-default/directory-default.js",
					),
				);
				done();
			},
		);
	});

	it("function-style plugins are invoked during createResolver with the resolver instance", () => {
		const nodeFileSystem = new CachedInputFileSystem(fs, 4000);
		let seenResolver;
		const r = ResolverFactory.createResolver({
			fileSystem: nodeFileSystem,
			plugins: [
				function fnPlugin(resolver) {
					seenResolver = resolver;
				},
			],
		});
		assert.strictEqual(seenResolver, r);
	});

	it("should run the custom plugin example from the README", () => {
		const { Volume } = require("memfs");

		class MyLibSrcPlugin {
			/**
			 * @param {import("../lib/Resolver")} resolver resolver
			 */
			apply(resolver) {
				const target = resolver.ensureHook("resolve");
				resolver
					.getHook("described-resolve")
					.tapAsync("MyLibSrcPlugin", (request, resolveContext, callback) => {
						if (
							!request.request ||
							!request.request.startsWith("my-lib/") ||
							// The rewritten request comes back here; don't rewrite it again.
							request.request.startsWith("my-lib/src/")
						) {
							return callback();
						}
						const newRequest = {
							...request,
							request: request.request.replace(/^my-lib\//, "my-lib/src/"),
						};
						resolver.doResolve(
							target,
							newRequest,
							"rewrote my-lib → my-lib/src",
							resolveContext,
							callback,
						);
					});
			}
		}

		const myResolver = ResolverFactory.createResolver({
			// @ts-expect-error for tests
			fileSystem: Volume.fromJSON(
				{ "/node_modules/my-lib/src/foo.js": "" },
				"/",
			),
			useSyncFileSystemCalls: true,
			extensions: [".js", ".json"],
			plugins: [new MyLibSrcPlugin()],
		});
		assert.strictEqual(
			myResolver.resolveSync({}, "/", "my-lib/foo"),
			"/node_modules/my-lib/src/foo.js",
		);
	});

	it("should join a relative request once with preferRelative and preferAbsolute", () => {
		const resolver = ResolverFactory.createResolver({
			fileSystem: require("fs"),
			preferRelative: true,
			preferAbsolute: true,
		});
		const joins = resolver
			.getHook("normal-resolve")
			.taps.filter((tap) => tap.name === "JoinRequestPlugin");
		assert.strictEqual(joins.length, 1);
	});
});

describe("result hook", () => {
	it("should fail the resolve when a result hook fails", (t, done) => {
		const resolver = ResolverFactory.createResolver({
			fileSystem: new CachedInputFileSystem(fs, 4000),
			extensions: [".js"],
		});
		resolver.hooks.result.tapAsync(
			"Fail",
			(request, resolveContext, callback) =>
				callback(new Error(`rejected ${request.path}`)),
		);
		const fixtures = path.join(__dirname, "fixtures");
		resolver.resolve({}, fixtures, "./a", {}, (err, result) => {
			assert.strictEqual(
				/** @type {Error} */ (err).message,
				`rejected ${path.join(fixtures, "a.js")}`,
			);
			assert.strictEqual(result, undefined);
			done();
		});
	});
});
