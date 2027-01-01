"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { CachedInputFileSystem, ResolverFactory } = require("../");
const { cachedCdUp, cdUp } = require("../lib/DescriptionFileUtils");
const TsconfigPathsPlugin = require("../lib/TsconfigPathsPlugin");
const getPaths = require("../lib/getPaths");
const { processExportsField } = require("../lib/util/entrypoints");
const { PATH_CACHE_LIMIT, createCachedBasename } = require("../lib/util/path");
const { describe, it } = require("./_runner");

/** @import { TsconfigPathsData, TsconfigPathsMap } from "../lib/util/tsconfigFiles.js" */

const { getPathsCached } = getPaths;

const fixtures = path.join(__dirname, "fixtures");
const missing = path.join(fixtures, "no-such-directory");

describe("cache limits", () => {
	it("should keep returning the parent directory past the limit", () => {
		const first = path.join(missing, "d0", "x");
		const parent = cachedCdUp(first);
		assert.strictEqual(parent, cdUp(first));
		for (let i = 1; i <= PATH_CACHE_LIMIT; i++) {
			cachedCdUp(path.join(missing, `d${i}`, "x"));
		}
		assert.strictEqual(cachedCdUp(first), parent);
		const { root } = path.parse(missing);
		assert.strictEqual(cachedCdUp(root), cdUp(root));
	});

	it("should keep returning the ancestors of a path past the limit", () => {
		const fileSystem = {};
		const first = path.join(missing, "d0");
		const { paths } = getPathsCached(
			/** @type {import("../lib/util/fs").FileSystem} */ (fileSystem),
			first,
		);
		for (let i = 1; i <= PATH_CACHE_LIMIT; i++) {
			getPathsCached(
				/** @type {import("../lib/util/fs").FileSystem} */ (fileSystem),
				path.join(missing, `d${i}`),
			);
		}
		const reloaded = getPathsCached(
			/** @type {import("../lib/util/fs").FileSystem} */ (fileSystem),
			first,
		);
		// A new array shows the cache started over
		assert.notStrictEqual(reloaded.paths, paths);
		assert.deepStrictEqual(reloaded.paths, paths);
		assert.deepStrictEqual(paths, getPaths(first).paths);
	});

	it("should count every suffix of one path in the basename cache", () => {
		const cachedBasename = createCachedBasename();
		const file = path.join(missing, "file.js");
		for (let i = 0; i <= PATH_CACHE_LIMIT; i++) {
			cachedBasename.fn(file, `.x${i}`);
		}
		const inner = cachedBasename.cache.get(file);
		assert.ok(inner);
		assert.strictEqual(inner.size, 1);
		assert.strictEqual(cachedBasename.fn(file, ".js"), "file");
	});

	it("should keep matching an exports field past the limit", () => {
		const resolveExport = processExportsField({ "./*": "./dist/*.js" });
		const conditions = new Set(["node"]);
		assert.deepStrictEqual(resolveExport("./x0", conditions), [
			["./dist/x0.js"],
			"./*",
		]);
		for (let i = 1; i <= PATH_CACHE_LIMIT; i++) {
			resolveExport(`./x${i}`, conditions);
		}
		assert.deepStrictEqual(resolveExport("./x0", conditions), [
			["./dist/x0.js"],
			"./*",
		]);
	});

	it("should keep selecting a tsconfig context past the limit", () => {
		const plugin = new TsconfigPathsPlugin(true);
		const a = path.join(missing, "a");
		const b = path.join(missing, "b");
		const dataA = /** @type {TsconfigPathsData} */ (
			/** @type {unknown} */ ({ name: "a" })
		);
		const dataB = /** @type {TsconfigPathsData} */ (
			/** @type {unknown} */ ({ name: "b" })
		);
		const map = /** @type {TsconfigPathsMap} */ (
			/** @type {unknown} */ ({
				main: dataA,
				allContexts: { [a]: dataA, [b]: dataB },
				contextList: [a, b],
				links: [],
			})
		);
		const first = path.join(b, "f0");
		assert.strictEqual(plugin._selectPathsDataForContext(first, map), dataB);
		for (let i = 1; i <= PATH_CACHE_LIMIT; i++) {
			plugin._selectPathsDataForContext(path.join(a, `f${i}`), map);
		}
		assert.strictEqual(plugin._selectPathsDataForContext(first, map), dataB);
	});

	it("should keep resolving modules from many directories past the limit", () => {
		const resolver = ResolverFactory.createResolver({
			fileSystem: new CachedInputFileSystem(fs, 4000),
			useSyncFileSystemCalls: true,
		});
		const expected = path.join(fixtures, "node_modules", "m1", "a.js");
		for (let i = 0; i <= PATH_CACHE_LIMIT; i++) {
			assert.strictEqual(
				resolver.resolveSync({}, path.join(missing, `d${i}`), "m1/a"),
				expected,
			);
		}
		assert.strictEqual(
			resolver.resolveSync({}, path.join(missing, "d0"), "m1/a"),
			expected,
		);
	});
});
