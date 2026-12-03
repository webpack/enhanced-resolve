"use strict";

const assert = require("assert");
const fs = require("fs");

/* eslint-disable jsdoc/reject-any-type */

const path = require("path");
const { CachedInputFileSystem, ResolverFactory } = require("../");
const { describe, it } = require("./_runner");

const fixtures = path.join(__dirname, "fixtures");
const nodeFileSystem = new CachedInputFileSystem(fs, 4000);

/**
 * Wrap a graceful-fs-style file system to drop `readJson`, forcing the
 * resolver to go through the JSONC parsing fallback path.
 * @returns {import("../lib/Resolver").FileSystem} filesystem without readJson
 */
function fsWithoutReadJson() {
	return /** @type {any} */ ({
		stat: fs.stat.bind(fs),
		statSync: fs.statSync.bind(fs),
		readdir: fs.readdir.bind(fs),
		readdirSync: fs.readdirSync.bind(fs),
		readFile: fs.readFile.bind(fs),
		readFileSync: fs.readFileSync.bind(fs),
		readlink: fs.readlink.bind(fs),
		readlinkSync: fs.readlinkSync.bind(fs),
		lstat: fs.lstat.bind(fs),
		lstatSync: fs.lstatSync.bind(fs),
		realpath: fs.realpath.bind(fs),
		realpathSync: fs.realpathSync.bind(fs),
	});
}

describe("description file (readFile fallback)", () => {
	it("surfaces 'No content in file' when the description file is empty", (t, done) => {
		const resolver = ResolverFactory.createResolver({
			fileSystem: fsWithoutReadJson(),
			extensions: [".js"],
		});
		resolver.resolve(
			{},
			path.join(fixtures, "empty-description-file"),
			".",
			{},
			(err) => {
				assert.ok(err instanceof Error);
				assert.match(
					/** @type {Error} */ (err).message,
					/No content in file|Unexpected end of JSON|Unexpected EOF|Can't resolve/,
				);
				done();
			},
		);
	});

	it("surfaces a parse error when the description file contains invalid JSON", (t, done) => {
		const resolver = ResolverFactory.createResolver({
			fileSystem: fsWithoutReadJson(),
			extensions: [".js"],
		});
		resolver.resolve(
			{},
			path.join(fixtures, "bad-description-file"),
			".",
			{},
			(err) => {
				assert.ok(err instanceof Error);
				done();
			},
		);
	});

	it("resolves through the readFile path when readJson is not available", (t, done) => {
		const resolver = ResolverFactory.createResolver({
			fileSystem: fsWithoutReadJson(),
			extensions: [".js"],
		});
		resolver.resolve({}, fixtures, "m1/a", {}, (err, result) => {
			if (err) return done(err);
			assert.deepStrictEqual(
				result,
				path.join(fixtures, "node_modules/m1/a.js"),
			);
			done();
		});
	});
});

describe("self-reference resolution", () => {
	const selfPkg = path.join(fixtures, "self-reference-pkg");

	it("resolves a package's own name via the exports field", (t, done) => {
		const resolver = ResolverFactory.createResolver({
			fileSystem: nodeFileSystem,
			conditionNames: ["node"],
			exportsFields: ["exports"],
		});
		resolver.resolve({}, selfPkg, "self-pkg", {}, (err, result) => {
			if (err) return done(err);
			assert.deepStrictEqual(result, path.join(selfPkg, "index.js"));
			done();
		});
	});

	it("resolves a sub-path via self-reference + exports", (t, done) => {
		const resolver = ResolverFactory.createResolver({
			fileSystem: nodeFileSystem,
			conditionNames: ["node"],
			exportsFields: ["exports"],
		});
		resolver.resolve({}, selfPkg, "self-pkg/sub", {}, (err, result) => {
			if (err) return done(err);
			assert.deepStrictEqual(result, path.join(selfPkg, "sub.js"));
			done();
		});
	});

	it("falls through when the request is not the package name", (t, done) => {
		const resolver = ResolverFactory.createResolver({
			fileSystem: nodeFileSystem,
			extensions: [".js"],
			conditionNames: ["node"],
			exportsFields: ["exports"],
		});
		resolver.resolve({}, selfPkg, "./index", {}, (err, result) => {
			if (err) return done(err);
			assert.deepStrictEqual(result, path.join(selfPkg, "index.js"));
			done();
		});
	});
});

describe("self-reference negative case", () => {
	it("does not self-reference when the package name doesn't match the request prefix", (t, done) => {
		const selfPkg = path.join(fixtures, "self-reference-pkg");
		const resolver = ResolverFactory.createResolver({
			extensions: [".js"],
			conditionNames: ["node"],
			exportsFields: ["exports"],
			fileSystem: nodeFileSystem,
		});
		resolver.resolve({}, selfPkg, "other-pkg", {}, (err) => {
			assert.ok(err instanceof Error);
			done();
		});
	});
});

describe("description file content", () => {
	for (const name of ["null", "number", "string", "boolean"]) {
		it(`resolves a package whose package.json is a ${name}`, () => {
			const resolver = ResolverFactory.createResolver({
				fileSystem: new CachedInputFileSystem(fs, 4000),
				useSyncFileSystemCalls: true,
			});
			const context = path.join(fixtures, "non-object-description-file");
			assert.strictEqual(
				resolver.resolveSync({}, context, `${name}-pkg`),
				path.join(context, "node_modules", `${name}-pkg`, "index.js"),
			);
		});
	}

	it("keeps the parse error message the same on every resolve", () => {
		const resolver = ResolverFactory.createResolver({
			fileSystem: new CachedInputFileSystem(fs, 4000),
			useSyncFileSystemCalls: true,
		});
		const context = path.join(fixtures, "bad-description-file");
		/** @type {string[]} */
		const messages = [];
		for (let i = 0; i < 3; i++) {
			assert.throws(
				() => resolver.resolveSync({}, context, "."),
				(/** @type {Error} */ err) => {
					messages.push(err.message);
					return true;
				},
			);
		}
		assert.strictEqual(messages[1], messages[0]);
		assert.strictEqual(messages[2], messages[0]);
	});
});

describe("DescriptionFilePlugin without a directory", () => {
	const DescriptionFilePlugin = require("../lib/DescriptionFilePlugin");

	/**
	 * @param {boolean} pathIsFile whether the request path is a file
	 * @param {import("../").ResolveRequest} request request
	 * @param {(err?: Error | null, result?: unknown) => void} callback callback
	 */
	const run = (pathIsFile, request, callback) => {
		const resolver = ResolverFactory.createResolver({
			fileSystem: nodeFileSystem,
		});
		const source = resolver.ensureHook("descriptionSource");
		new DescriptionFilePlugin(
			"descriptionSource",
			["package.json"],
			pathIsFile,
			"descriptionTarget",
		).apply(resolver);
		source.callAsync(request, {}, callback);
	};

	it("should pass on a request without a path", (t, done) => {
		run(false, { path: false }, (err, result) => {
			assert.ifError(err);
			assert.strictEqual(result, undefined);
			done();
		});
	});

	it("should pass on a file path that has no parent directory", (t, done) => {
		run(true, { path: "/" }, (err, result) => {
			assert.ifError(err);
			assert.strictEqual(result, undefined);
			done();
		});
	});
});
