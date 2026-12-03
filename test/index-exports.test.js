"use strict";

const assert = require("assert");
const resolve = require("../");
const { describe, it } = require("./_runner");

describe("index exports", () => {
	it("exposes the plugin classes through lazy getters", () => {
		assert.strictEqual(
			resolve.CloneBasenamePlugin,
			require("../lib/CloneBasenamePlugin"),
		);
		assert.strictEqual(resolve.LogInfoPlugin, require("../lib/LogInfoPlugin"));
		assert.strictEqual(
			resolve.TsconfigPathsPlugin,
			require("../lib/TsconfigPathsPlugin"),
		);
		assert.strictEqual(resolve.forEachBail, require("../lib/forEachBail"));
	});

	it("exposes the factories through lazy getters", () => {
		assert.strictEqual(
			resolve.ResolverFactory,
			require("../lib/ResolverFactory"),
		);
		assert.strictEqual(
			resolve.CachedInputFileSystem,
			require("../lib/CachedInputFileSystem"),
		);
		assert.strictEqual(typeof resolve.create.sync, "function");
		assert.strictEqual(typeof resolve.create.promise, "function");
	});

	it("is frozen", () => {
		assert.ok(Object.isFrozen(resolve));
		assert.ok(Object.isFrozen(resolve.create));
	});
});
