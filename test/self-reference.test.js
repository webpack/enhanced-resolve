"use strict";

const assert = require("assert");
const { Volume } = require("memfs");
const { ResolverFactory } = require("../");
const SelfReferencePlugin = require("../lib/SelfReferencePlugin");
const { describe, it } = require("./_runner");

describe("SelfReferencePlugin", () => {
	it("should not self-reference a package without a name", () => {
		const resolver = ResolverFactory.createResolver({
			// @ts-expect-error for tests
			fileSystem: Volume.fromJSON({
				"/app/package.json": JSON.stringify({ exports: "./index.js" }),
				"/app/index.js": "",
				"/app/src/x.js": "",
			}),
			useSyncFileSystemCalls: true,
		});
		assert.throws(
			() => resolver.resolveSync({}, "/app/src", "app"),
			/Can't resolve 'app'/,
		);
	});

	it("should self-reference a package by its name", () => {
		const resolver = ResolverFactory.createResolver({
			// @ts-expect-error for tests
			fileSystem: Volume.fromJSON({
				"/app/package.json": JSON.stringify({
					name: "app",
					exports: { ".": "./index.js", "./x": "./src/x.js" },
				}),
				"/app/index.js": "",
				"/app/src/x.js": "",
			}),
			useSyncFileSystemCalls: true,
		});
		assert.strictEqual(
			resolver.resolveSync({}, "/app/src", "app"),
			"/app/index.js",
		);
		assert.strictEqual(
			resolver.resolveSync({}, "/app/src", "app/x"),
			"/app/src/x.js",
		);
		assert.throws(
			() => resolver.resolveSync({}, "/app/src", "apple"),
			/Can't resolve 'apple'/,
		);
	});

	it("should skip a request without a request string", (t, done) => {
		const resolver = ResolverFactory.createResolver({
			// @ts-expect-error for tests
			fileSystem: Volume.fromJSON({}),
			useSyncFileSystemCalls: true,
		});
		resolver.ensureHook("self-test");
		new SelfReferencePlugin("self-test", "exports", "self-done").apply(
			resolver,
		);
		let reached = false;
		resolver.ensureHook("self-done").tapAsync("Test", (request, ctx, cb) => {
			reached = true;
			cb();
		});
		resolver.doResolve(
			resolver.ensureHook("self-test"),
			{
				path: "/app",
				request: undefined,
				descriptionFileData: { name: "app", exports: "./index.js" },
				descriptionFileRoot: "/app",
			},
			null,
			{},
			(err, result) => {
				assert.ifError(err);
				assert.strictEqual(result, undefined);
				assert.strictEqual(reached, false);
				done();
			},
		);
	});
});
