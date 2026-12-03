"use strict";

const assert = require("assert");
const fs = require("fs");
const { Volume } = require("memfs");
const { CachedInputFileSystem, ResolverFactory } = require("../");
const { describe, it } = require("./_runner");

const nodeFileSystem = new CachedInputFileSystem(fs, 4000);

describe("mainFields normalization", () => {
	it("normalizes a bare string entry", () => {
		const r = ResolverFactory.createResolver({
			fileSystem: nodeFileSystem,
			mainFields: ["main"],
		});
		assert.deepStrictEqual(r.options.mainFields, [
			{ name: ["main"], forceRelative: true },
		]);
	});

	it("normalizes an array entry", () => {
		const r = ResolverFactory.createResolver({
			fileSystem: nodeFileSystem,
			mainFields: [["browser", "main"]],
		});
		assert.deepStrictEqual(r.options.mainFields, [
			{ name: ["browser", "main"], forceRelative: true },
		]);
	});

	it("preserves forceRelative on object entries with a string name", () => {
		const r = ResolverFactory.createResolver({
			fileSystem: nodeFileSystem,
			mainFields: [{ name: "main", forceRelative: false }],
		});
		assert.deepStrictEqual(r.options.mainFields, [
			{ name: ["main"], forceRelative: false },
		]);
	});

	it("preserves object entries with an array name", () => {
		const r = ResolverFactory.createResolver({
			fileSystem: nodeFileSystem,
			mainFields: [{ name: ["a", "b"], forceRelative: true }],
		});
		assert.deepStrictEqual(r.options.mainFields, [
			{ name: ["a", "b"], forceRelative: true },
		]);
	});

	it("follows a main field into a nested package with its own main field", () => {
		const r = ResolverFactory.createResolver({
			// @ts-expect-error for tests
			fileSystem: Volume.fromJSON({
				"/node_modules/pkg/package.json": JSON.stringify({ main: "./dist" }),
				"/node_modules/pkg/dist/package.json": JSON.stringify({
					main: "./main.js",
				}),
				"/node_modules/pkg/dist/main.js": "",
			}),
			useSyncFileSystemCalls: true,
		});
		assert.strictEqual(
			r.resolveSync({}, "/", "pkg"),
			"/node_modules/pkg/dist/main.js",
		);
	});

	it("follows a nested package whose description file equals its parent's", () => {
		const main = JSON.stringify({ main: "./lib" });
		const r = ResolverFactory.createResolver({
			// @ts-expect-error for tests
			fileSystem: Volume.fromJSON({
				"/node_modules/pkg/package.json": main,
				"/node_modules/pkg/lib/package.json": main,
				"/node_modules/pkg/lib/lib/index.js": "",
			}),
			useSyncFileSystemCalls: true,
		});
		assert.strictEqual(
			r.resolveSync({}, "/", "pkg"),
			"/node_modules/pkg/lib/lib/index.js",
		);
	});

	it("does not follow a main field through a link to its own package", () => {
		const fileSystem = Volume.fromJSON({
			"/node_modules/pkg/package.json": JSON.stringify({ main: "./self" }),
		});
		fileSystem.symlinkSync(".", "/node_modules/pkg/self");
		const r = ResolverFactory.createResolver({
			// @ts-expect-error for tests
			fileSystem,
			useSyncFileSystemCalls: true,
		});
		let steps = 0;
		r.hooks.resolveStep.tap("Count", () => steps++);
		assert.throws(() => r.resolveSync({}, "/", "pkg"), /Can't resolve 'pkg'/);
		assert.ok(steps < 1000, `took ${steps} steps`);
	});
});
