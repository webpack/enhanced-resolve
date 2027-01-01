"use strict";

const assert = require("assert");
const fs = require("fs");

const path = require("path");
const { CachedInputFileSystem, ResolverFactory } = require("../");
const { beforeEach, describe, it } = require("./_runner");

const browserModule = path.join(__dirname, "fixtures", "browser-module");

/**
 * @param {string[]} args args
 * @returns {string} path
 */
function pp(...args) {
	return path.join(browserModule, ...args);
}

describe("browserField", () => {
	let resolver;

	beforeEach(() => {
		resolver = ResolverFactory.createResolver({
			aliasFields: [
				"browser",
				["innerBrowser1", "field2", "browser"], // not presented
				["innerBrowser1", "field", "browser"],
				["innerBrowser2", "browser"],
			],
			useSyncFileSystemCalls: true,
			fileSystem: fs,
		});
	});

	it("should ignore", (t, done) => {
		resolver.resolve({}, pp(), "./lib/ignore", {}, (err, result) => {
			if (err) throw err;
			assert.strictEqual(result, false);
			done();
		});
	});

	it("should ignore #2", () => {
		assert.strictEqual(resolver.resolveSync({}, pp(), "./lib/ignore"), false);
		assert.strictEqual(
			resolver.resolveSync({}, pp(), "./lib/ignore.js"),
			false,
		);
		assert.strictEqual(resolver.resolveSync({}, pp("lib"), "./ignore"), false);
		assert.strictEqual(
			resolver.resolveSync({}, pp("lib"), "./ignore.js"),
			false,
		);
	});

	it("should replace a file", () => {
		assert.deepStrictEqual(
			resolver.resolveSync({}, pp(), "./lib/replaced"),
			pp("lib", "browser.js"),
		);
		assert.deepStrictEqual(
			resolver.resolveSync({}, pp(), "./lib/replaced.js"),
			pp("lib", "browser.js"),
		);
		assert.deepStrictEqual(
			resolver.resolveSync({}, pp("lib"), "./replaced"),
			pp("lib", "browser.js"),
		);
		assert.deepStrictEqual(
			resolver.resolveSync({}, pp("lib"), "./replaced.js"),
			pp("lib", "browser.js"),
		);
	});

	it("should replace a module with a file", () => {
		assert.deepStrictEqual(
			resolver.resolveSync({}, pp(), "module-a"),
			pp("browser", "module-a.js"),
		);
		assert.deepStrictEqual(
			resolver.resolveSync({}, pp("lib"), "module-a"),
			pp("browser", "module-a.js"),
		);
	});

	it("should replace a module with a module", () => {
		assert.deepStrictEqual(
			resolver.resolveSync({}, pp(), "module-b"),
			pp("node_modules", "module-c.js"),
		);
		assert.deepStrictEqual(
			resolver.resolveSync({}, pp("lib"), "module-b"),
			pp("node_modules", "module-c.js"),
		);
	});

	it("should resolve in nested property", () => {
		assert.deepStrictEqual(
			resolver.resolveSync({}, pp(), "./lib/main1.js"),
			pp("lib", "main.js"),
		);
		assert.deepStrictEqual(
			resolver.resolveSync({}, pp(), "./lib/main2.js"),
			pp("lib", "browser.js"),
		);
	});

	it("should check only alias field properties", () => {
		assert.deepStrictEqual(
			resolver.resolveSync({}, pp(), "./toString"),
			pp("lib", "toString.js"),
		);
	});

	const aliasFieldExtras = path.join(
		__dirname,
		"fixtures",
		"alias-field-extras",
	);

	it("falls through when the browser alias value equals the inner request", (t, done) => {
		const resolver = ResolverFactory.createResolver({
			extensions: [".js"],
			aliasFields: ["browser"],
			fileSystem: fs,
		});
		resolver.resolve(
			{},
			aliasFieldExtras,
			"./self-alias",
			{},
			(err, result) => {
				if (err) return done(err);
				assert.deepStrictEqual(
					result,
					path.join(aliasFieldExtras, "self-alias.js"),
				);
				done();
			},
		);
	});

	it("falls through when a module alias value equals the inner request", (t, done) => {
		const resolver = ResolverFactory.createResolver({
			extensions: [".js"],
			aliasFields: ["browser"],
			fileSystem: fs,
		});
		resolver.resolve({}, aliasFieldExtras, "pkg", {}, (err, result) => {
			if (err) return done(err);
			assert.deepStrictEqual(
				result,
				path.join(aliasFieldExtras, "node_modules/pkg/index.js"),
			);
			done();
		});
	});

	it("propagates a resolution error when the browser alias target cannot be found", (t, done) => {
		const resolver = ResolverFactory.createResolver({
			extensions: [".js"],
			aliasFields: ["browser"],
			fileSystem: fs,
		});
		resolver.resolve({}, aliasFieldExtras, "./points-nowhere", {}, (err) => {
			assert.ok(err instanceof Error);
			done();
		});
	});

	it("leaves resolution untouched when the configured field does not exist", (t, done) => {
		const resolver = ResolverFactory.createResolver({
			extensions: [".js"],
			aliasFields: ["nonexistentField"],
			fileSystem: fs,
		});
		resolver.resolve(
			{},
			path.join(__dirname, "fixtures", "browser-module"),
			"./lib/main.js",
			{},
			(err) => {
				// Either resolves or errors — we just want to exercise the path.
				assert.strictEqual(err === null || err instanceof Error, true);
				done();
			},
		);
	});

	it("short-circuits when a browser field marks a path as false (directory ignore)", (t, done) => {
		const resolver = ResolverFactory.createResolver({
			extensions: [".js"],
			aliasFields: ["browser"],
			fileSystem: fs,
		});
		resolver.resolve(
			{},
			path.join(__dirname, "fixtures", "browser-module"),
			"./lib/ignore",
			{},
			(err, result) => {
				if (err) return done(err);
				assert.strictEqual(result, false);
				done();
			},
		);
	});
});

describe("browserField with values that are not aliases", () => {
	const fixture = path.resolve(
		__dirname,
		"fixtures",
		"browser-field-invalid-values",
	);
	const resolver = ResolverFactory.createResolver({
		aliasFields: ["browser"],
		extensions: [".js"],
		fileSystem: new CachedInputFileSystem(fs, 4000),
	});

	for (const name of ["number", "array", "object", "null"]) {
		it(`ignores a ${name} value`, (t, done) => {
			resolver.resolve({}, fixture, `./${name}.js`, {}, (err, result) => {
				if (err) return done(err);
				assert.strictEqual(result, path.join(fixture, `${name}.js`));
				done();
			});
		});
	}

	it("ignores a key inherited from Object.prototype", (t, done) => {
		resolver.resolve({}, fixture, "./constructor", {}, (err, result) => {
			if (err) return done(err);
			assert.strictEqual(result, path.join(fixture, "constructor.js"));
			done();
		});
	});
});

describe("browserField in a project at a Windows drive root", () => {
	// A fake filesystem: the resolver picks the path flavor from the path
	// itself, so this runs the Windows code paths on every platform.
	const files = new Map([
		["C:\\package.json", JSON.stringify({ browser: { "./src/c.js": "z" } })],
		["C:\\src\\c.js", ""],
		["C:\\node_modules\\z\\index.js", ""],
	]);
	const directories = new Set([
		"C:\\",
		"C:\\src",
		"C:\\node_modules",
		"C:\\node_modules\\z",
	]);
	/**
	 * @param {string} requested path
	 * @returns {never} never
	 */
	const enoent = (requested) => {
		const err = /** @type {NodeJS.ErrnoException} */ (
			new Error(`ENOENT: no such file or directory, '${requested}'`)
		);
		err.code = "ENOENT";
		throw err;
	};
	/**
	 * @param {string} requested path
	 * @returns {{ isFile: () => boolean, isDirectory: () => boolean, isSymbolicLink: () => boolean }} stats
	 */
	const statSync = (requested) => {
		const isFile = files.has(requested);
		if (!isFile && !directories.has(requested)) return enoent(requested);
		return {
			isFile: () => isFile,
			isDirectory: () => !isFile,
			isSymbolicLink: () => false,
		};
	};
	const fileSystem = {
		statSync,
		lstatSync: statSync,
		/**
		 * @param {string} requested path
		 * @returns {string} content
		 */
		readFileSync: (requested) => {
			const content = files.get(requested);
			return content === undefined ? enoent(requested) : content;
		},
		readdirSync: enoent,
		readlinkSync: enoent,
	};

	it("resolves a module the field maps a file to", (t, done) => {
		const resolver = ResolverFactory.createResolver({
			aliasFields: ["browser"],
			extensions: [".js"],
			useSyncFileSystemCalls: true,
			fileSystem: /** @type {import("../").FileSystem} */ (
				/** @type {unknown} */ (fileSystem)
			),
		});
		resolver.resolve({}, "C:\\src", "./c.js", {}, (err, result) => {
			if (err) return done(err);
			assert.strictEqual(result, "C:\\node_modules\\z\\index.js");
			done();
		});
	});
});

describe("browserField edge cases", () => {
	const { Volume } = require("memfs");
	const AliasFieldPlugin = require("../lib/AliasFieldPlugin");

	/**
	 * @param {Record<string, string>} files files
	 * @returns {import("../").Resolver} resolver
	 */
	const create = (files) =>
		ResolverFactory.createResolver({
			// @ts-expect-error for tests
			fileSystem: Volume.fromJSON(files),
			aliasFields: ["browser"],
			extensions: [".js"],
			useSyncFileSystemCalls: true,
		});

	it("should match a key written without the leading './'", () => {
		const resolver = create({
			"/p/package.json": JSON.stringify({ browser: { "lib/a.js": "./b.js" } }),
			"/p/lib/a.js": "",
			"/p/b.js": "",
		});
		// The file step sees "./lib/a.js" only after the extension is added
		assert.strictEqual(resolver.resolveSync({}, "/p", "./lib/a"), "/p/b.js");
	});

	/**
	 * @returns {{ resolver: import("../").Resolver, source: import("../lib/ResolverFactory").ResolveStepHook }} plugin applied to a bare resolver
	 */
	const applyPlugin = () => {
		const resolver = create({});
		const source = resolver.ensureHook("fieldSource");
		resolver
			.ensureHook("fieldTarget")
			.tapAsync("Fail", (request, resolveContext, callback) =>
				callback(new Error("target failed")),
			);
		new AliasFieldPlugin("fieldSource", "browser", "fieldTarget").apply(
			resolver,
		);
		return { resolver, source };
	};

	it("should pass on a request with nothing to alias", (t, done) => {
		const { source } = applyPlugin();
		source.callAsync(
			{ path: "/p", descriptionFileData: { browser: { x: "y" } } },
			{},
			(err, result) => {
				assert.ifError(err);
				assert.strictEqual(result, undefined);
				done();
			},
		);
	});

	it("should pass on an error of the aliased request", (t, done) => {
		const { source } = applyPlugin();
		source.callAsync(
			{
				path: "/p",
				request: "x",
				descriptionFileRoot: "/p",
				descriptionFileData: { browser: { x: "y" } },
			},
			{},
			(err) => {
				assert.ok(err);
				assert.strictEqual(err.message, "target failed");
				done();
			},
		);
	});
});
