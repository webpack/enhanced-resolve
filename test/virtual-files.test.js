"use strict";

const assert = require("assert");
const { Volume } = require("memfs");
const { CachedInputFileSystem, ResolverFactory } = require("../");
const { describe, it } = require("./_runner");

// eslint-disable-next-line jsdoc/reject-any-type
/** @typedef {any} EXPECTED_ANY */

// TODO remove in the next major release, with the workaround in FileExistsPlugin
describe("files webpack-virtual-modules adds", () => {
	/**
	 * @param {boolean} useSyncFileSystemCalls whether to resolve with sync calls
	 * @returns {import("../").Resolver} resolver of a file system with a virtual file
	 */
	const createResolver = (useSyncFileSystemCalls) => {
		const volume = Volume.fromJSON({ "/p/real.js": "" });
		/** @type {EXPECTED_ANY} */
		const fileSystem = new CachedInputFileSystem(
			/** @type {EXPECTED_ANY} */ (volume),
			4000,
		);
		// The plugin adds this method before resolvers are created, files later
		fileSystem._writeVirtualFile = () => {
			const { _data, _levels, _currentLevel } = fileSystem._statBackend;
			_data.set("/p/virtual.js", {
				result: volume.statSync("/p/real.js"),
				level: _levels[_currentLevel],
			});
		};
		const resolver = ResolverFactory.createResolver({
			fileSystem,
			extensions: [".js"],
			useSyncFileSystemCalls,
		});
		fileSystem._writeVirtualFile();
		return resolver;
	};

	it("should resolve them", (t, done) => {
		createResolver(false).resolve({}, "/p", "./virtual", {}, (err, result) => {
			if (err) return done(err);
			assert.strictEqual(result, "/p/virtual.js");
			done();
		});
	});

	it("should resolve them with sync calls", () => {
		assert.strictEqual(
			createResolver(true).resolveSync({}, "/p", "./virtual"),
			"/p/virtual.js",
		);
	});
});
