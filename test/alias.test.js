"use strict";

const assert = require("assert");
const fs = require("fs");

const path = require("path");
const { Volume } = require("memfs");
const { ResolverFactory } = require("../");
const CachedInputFileSystem = require("../lib/CachedInputFileSystem");
const { beforeEach, describe, it } = require("./_runner");

const nodeFileSystem = new CachedInputFileSystem(fs, 4000);

describe("alias", () => {
	let resolver;

	beforeEach(() => {
		const fileSystem = Volume.fromJSON(
			{
				"/a/index": "",
				"/a/dir/index": "",
				"/recursive/index": "",
				"/recursive/dir/index": "",
				"/b/index": "",
				"/b/dir/index": "",
				"/c/index": "",
				"/c/dir/index": "",
				"/d/index.js": "",
				"/d/dir/.empty": "",
				"/e/index": "",
				"/e/anotherDir/index": "",
				"/e/dir/file": "",
				"/src/utils/a": "",
				"/src/components/b": "",
			},
			"/",
		);
		resolver = ResolverFactory.createResolver({
			alias: {
				aliasA: "a",
				b$: "a/index",
				c$: "/a/index",
				multiAlias: ["b", "c", "d", "e", "a"],
				recursive: "recursive/dir",
				"/d/dir": "/c/dir",
				"/d/index.js": "/c/index",
				// alias configuration should work
				"#": "/c/dir",
				"@": "/c/dir",
				"@*": "/*",
				"@e*": "/e/*",
				"@e*file": "/e*file",
				"shared/*": ["/src/utils/*", "/src/components/*"],
				ignored: false,
			},
			modules: "/",
			useSyncFileSystemCalls: true,
			// @ts-expect-error for tests
			fileSystem,
		});
	});

	it("should resolve a not aliased module", () => {
		assert.strictEqual(resolver.resolveSync({}, "/", "a"), "/a/index");
		assert.strictEqual(resolver.resolveSync({}, "/", "a/index"), "/a/index");
		assert.strictEqual(resolver.resolveSync({}, "/", "a/dir"), "/a/dir/index");
		assert.strictEqual(
			resolver.resolveSync({}, "/", "a/dir/index"),
			"/a/dir/index",
		);
	});

	it("should resolve an aliased module", () => {
		assert.strictEqual(resolver.resolveSync({}, "/", "aliasA"), "/a/index");
		assert.strictEqual(
			resolver.resolveSync({}, "/", "aliasA/index"),
			"/a/index",
		);
		assert.strictEqual(
			resolver.resolveSync({}, "/", "aliasA/dir"),
			"/a/dir/index",
		);
		assert.strictEqual(
			resolver.resolveSync({}, "/", "aliasA/dir/index"),
			"/a/dir/index",
		);
	});

	it('should resolve "#" alias', () => {
		assert.strictEqual(resolver.resolveSync({}, "/", "#"), "/c/dir/index");
		assert.strictEqual(
			resolver.resolveSync({}, "/", "#/index"),
			"/c/dir/index",
		);
	});

	it('should resolve "@" alias', () => {
		assert.strictEqual(resolver.resolveSync({}, "/", "@"), "/c/dir/index");
		assert.strictEqual(
			resolver.resolveSync({}, "/", "@/index"),
			"/c/dir/index",
		);
	});

	it("should resolve wildcard alias", () => {
		assert.strictEqual(resolver.resolveSync({}, "/", "@a"), "/a/index");
		assert.strictEqual(resolver.resolveSync({}, "/", "@a/dir"), "/a/dir/index");
		assert.strictEqual(
			resolver.resolveSync({}, "/", "@e/dir/file"),
			"/e/dir/file",
		);
		assert.strictEqual(
			resolver.resolveSync({}, "/", "@e/anotherDir"),
			"/e/anotherDir/index",
		);
		assert.strictEqual(
			resolver.resolveSync({}, "/", "@e/dir/file"),
			"/e/dir/file",
		);
	});

	it("should resolve an ignore module", () => {
		assert.strictEqual(resolver.resolveSync({}, "/", "ignored"), false);
	});

	it("should resolve a recursive aliased module", () => {
		assert.strictEqual(
			resolver.resolveSync({}, "/", "recursive"),
			"/recursive/dir/index",
		);
		assert.strictEqual(
			resolver.resolveSync({}, "/", "recursive/index"),
			"/recursive/dir/index",
		);
		assert.strictEqual(
			resolver.resolveSync({}, "/", "recursive/dir"),
			"/recursive/dir/index",
		);
		assert.strictEqual(
			resolver.resolveSync({}, "/", "recursive/dir/index"),
			"/recursive/dir/index",
		);
	});

	it("should resolve a file aliased module", () => {
		assert.strictEqual(resolver.resolveSync({}, "/", "b"), "/a/index");
		assert.strictEqual(resolver.resolveSync({}, "/", "c"), "/a/index");
	});

	it("should resolve a file aliased module with a query", () => {
		assert.strictEqual(
			resolver.resolveSync({}, "/", "b?query"),
			"/a/index?query",
		);
		assert.strictEqual(
			resolver.resolveSync({}, "/", "c?query"),
			"/a/index?query",
		);
	});

	it("should resolve a path in a file aliased module", () => {
		assert.strictEqual(resolver.resolveSync({}, "/", "b/index"), "/b/index");
		assert.strictEqual(resolver.resolveSync({}, "/", "b/dir"), "/b/dir/index");
		assert.strictEqual(
			resolver.resolveSync({}, "/", "b/dir/index"),
			"/b/dir/index",
		);
		assert.strictEqual(resolver.resolveSync({}, "/", "c/index"), "/c/index");
		assert.strictEqual(resolver.resolveSync({}, "/", "c/dir"), "/c/dir/index");
		assert.strictEqual(
			resolver.resolveSync({}, "/", "c/dir/index"),
			"/c/dir/index",
		);
	});

	it("should resolve a file aliased file", () => {
		assert.strictEqual(resolver.resolveSync({}, "/", "d"), "/c/index");
		assert.strictEqual(
			resolver.resolveSync({}, "/", "d/dir/index"),
			"/c/dir/index",
		);
	});

	it("should resolve a file in multiple aliased dirs", () => {
		assert.strictEqual(
			resolver.resolveSync({}, "/", "multiAlias/dir/file"),
			"/e/dir/file",
		);
		assert.strictEqual(
			resolver.resolveSync({}, "/", "multiAlias/anotherDir"),
			"/e/anotherDir/index",
		);
	});

	it("should log the correct info", (t, done) => {
		const log = [];
		resolver.resolve(
			{},
			"/",
			"aliasA/dir",
			{ log: (v) => log.push(v) },
			(err, result) => {
				if (err) return done(err);

				assert.strictEqual(result, "/a/dir/index");
				assert.deepStrictEqual(log, [
					"resolve 'aliasA/dir' in '/'",
					"  Parsed request is a module",
					"  No description file found in / or above",
					"  aliased with mapping 'aliasA': 'a' to 'a/dir'",
					"    Parsed request is a module",
					"    No description file found in / or above",
					"    resolve as module",
					"      looking for modules in /",
					"        existing directory /a",
					"          No description file found in /a or above",
					"          No description file found in /a or above",
					"          no extension",
					"            /a/dir is not a file",
					"          .js",
					"            /a/dir.js doesn't exist",
					"          .json",
					"            /a/dir.json doesn't exist",
					"          .node",
					"            /a/dir.node doesn't exist",
					"          as directory",
					"            existing directory /a/dir",
					"              No description file found in /a/dir or above",
					"              using path: /a/dir/index",
					"                No description file found in /a/dir or above",
					"                no extension",
					"                  existing file: /a/dir/index",
					"                    reporting result /a/dir/index",
				]);

				done();
			},
		);
	});

	it("should work with absolute paths", (t, done) => {
		const resolver = ResolverFactory.createResolver({
			alias: {
				[path.resolve(__dirname, "fixtures", "foo")]: false,
			},
			modules: path.resolve(__dirname, "fixtures"),
			fileSystem: nodeFileSystem,
		});

		resolver.resolve({}, __dirname, "foo/index", {}, (err, result) => {
			if (err) done(err);
			assert.strictEqual(result, false);
			done();
		});
	});

	// Regression guard for the `firstCharCode` screen added in
	// AliasUtils. Absolute-path aliases must keep matching both when the
	// request is a raw absolute-path string (`request.request`, hits the
	// `nameWithSlash` branch at the `raw-resolve` hook) and after
	// `JoinRequestPlugin` has turned it into a joined `request.path`
	// (hits the `absolutePath` branch at the `file` hook). If the
	// char-code screen ever diverges from the startsWith comparison
	// these resolves silently fall through to the original target.
	it("should not skip absolute path aliasing", () => {
		assert.strictEqual(resolver.resolveSync({}, "/", "/d/dir"), "/c/dir/index");
		assert.strictEqual(
			resolver.resolveSync({}, "/", "/d/dir/index"),
			"/c/dir/index",
		);
		assert.strictEqual(
			resolver.resolveSync({}, "/", "d/dir/index"),
			"/c/dir/index",
		);
		assert.strictEqual(resolver.resolveSync({}, "/", "d"), "/c/index");
	});

	it("should resolve a wildcard alias with multiple targets correctly", () => {
		assert.strictEqual(
			resolver.resolveSync({}, "/", "shared/b"),
			"/src/components/b",
		);
	});

	// `compileAliasOptions` runs once per plugin apply and computes up
	// front everything `aliasResolveHandler` reads on the hot path, so its
	// shape is what the resolve-time fast paths are written against. These
	// assert that shape directly — the resolve-level tests above can only
	// observe it indirectly, since both bucket layouts resolve identically.
	describe("compileAliasOptions", () => {
		const { compileAliasOptions } = require("../lib/AliasUtils");

		// A real resolver rather than a `join` stub: `absolutePath` is built
		// as `join(name, "_").slice(0, -1)`, so a stub that concatenated
		// would pin a shape the resolver never produces.
		const compileResolver = ResolverFactory.createResolver({
			fileSystem: nodeFileSystem,
		});

		/**
		 * @param {import("../lib/AliasUtils").AliasOption[]} options alias options
		 * @returns {import("../lib/AliasUtils").CompiledAliasOptions} compiled options
		 */
		const compile = (options) => compileAliasOptions(compileResolver, options);

		/**
		 * @param {import("../lib/AliasUtils").CompiledAliasOptions} compiled compiled options
		 * @param {string} char first character of the bucket
		 * @returns {string[]} alias names in that bucket, in declaration order
		 */
		const bucketNames = (compiled, char) => {
			const bucket = compiled.byFirstChar.get(char.charCodeAt(0));
			assert.ok(bucket, `expected a bucket for ${JSON.stringify(char)}`);
			return bucket.map((item) => item.name);
		};

		it("should bucket by first char code and enable buckets for distinct first chars", () => {
			const compiled = compile([
				{ name: "alpha", alias: "/a" },
				{ name: "avocado", alias: "/a2" },
				{ name: "bravo", alias: "/b" },
			]);

			assert.strictEqual(compiled.useBuckets, true);
			assert.strictEqual(compiled.hasAnyFirstChar, false);
			assert.strictEqual(compiled.byFirstChar.size, 2);
			// Declaration order is preserved inside a bucket — alias
			// precedence depends on it.
			assert.deepStrictEqual(bucketNames(compiled, "a"), ["alpha", "avocado"]);
			assert.deepStrictEqual(bucketNames(compiled, "b"), ["bravo"]);
			assert.deepStrictEqual(
				compiled.all.map((item) => item.name),
				["alpha", "avocado", "bravo"],
			);
		});

		it("should disable buckets when every alias shares one first char", () => {
			const compiled = compile([
				{ name: "alpha", alias: "/a" },
				{ name: "ant", alias: "/b" },
			]);

			// One bucket discriminates nothing, so the resolve path walks
			// `all` with the char-code screen instead of paying for `Map.get`.
			assert.strictEqual(compiled.useBuckets, false);
			assert.strictEqual(compiled.byFirstChar.size, 1);
			assert.deepStrictEqual(bucketNames(compiled, "a"), ["alpha", "ant"]);
		});

		it("should disable buckets when an empty-prefix wildcard is present", () => {
			const compiled = compile([
				{ name: "*", alias: "/*" },
				{ name: "alpha", alias: "/a" },
				{ name: "bravo", alias: "/b" },
			]);

			// `*` can match any first char, so a bucket scan would drop it
			// from every resolve.
			assert.strictEqual(compiled.hasAnyFirstChar, true);
			assert.strictEqual(compiled.useBuckets, false);
			assert.strictEqual(compiled.all[0].firstCharCode, -1);
			// The any-char entry is kept out of the buckets entirely.
			assert.strictEqual(compiled.byFirstChar.size, 2);
		});

		it("should return empty compiled options for an empty list", () => {
			const compiled = compile([]);

			assert.strictEqual(compiled.all.length, 0);
			assert.strictEqual(compiled.byFirstChar.size, 0);
			assert.strictEqual(compiled.hasAnyFirstChar, false);
			assert.strictEqual(compiled.useBuckets, false);
		});

		it("should precompute the wildcard prefix and suffix", () => {
			const compiled = compile([
				{ name: "foo/*", alias: "/bar/*" },
				{ name: "page/*.js", alias: "/pages/*.js" },
			]);

			const [prefixOnly, prefixAndSuffix] = compiled.all;

			assert.strictEqual(prefixOnly.wildcardPrefix, "foo/");
			assert.strictEqual(prefixOnly.wildcardSuffix, "");
			assert.strictEqual(prefixOnly.firstCharCode, "f".charCodeAt(0));

			assert.strictEqual(prefixAndSuffix.wildcardPrefix, "page/");
			assert.strictEqual(prefixAndSuffix.wildcardSuffix, ".js");
		});

		it("should not treat a name with two wildcards as a wildcard alias", () => {
			const compiled = compile([{ name: "a/*/b/*", alias: "/target" }]);

			assert.strictEqual(compiled.all[0].wildcardPrefix, null);
			assert.strictEqual(compiled.all[0].wildcardSuffix, null);
		});

		it("should normalize an absolute alias name into `absolutePath`", () => {
			const compiled = compile([
				{ name: "/abs/path", alias: "/target" },
				// Windows-style names are normalized with backslashes
				// regardless of the host OS, so this case runs everywhere.
				{ name: "C:\\abs\\path", alias: "/target" },
				{ name: "relative", alias: "/target" },
			]);

			const [posix, win, relative] = compiled.all;

			// Normalized through `resolver.join`, so it ends with a
			// separator — that is what the resolve-time `startsWith`
			// comparison expects.
			assert.strictEqual(posix.absolutePath, "/abs/path/");
			// `nameWithSlash` always appends "/", so for a native windows
			// name the two forms diverge — which is why the resolve path
			// tests both.
			assert.strictEqual(win.absolutePath, "C:\\abs\\path\\");
			assert.strictEqual(win.nameWithSlash, "C:\\abs\\path/");
			assert.strictEqual(relative.absolutePath, null);
		});

		it("should flag array aliases and normalize `onlyModule`", () => {
			const compiled = compile([
				{ name: "single", alias: "/a" },
				{ name: "multiple", alias: ["/a", "/b"] },
				{ name: "ignored", alias: false, onlyModule: true },
			]);

			assert.strictEqual(compiled.all[0].arrayAlias, false);
			assert.strictEqual(compiled.all[0].onlyModule, false);
			assert.strictEqual(compiled.all[1].arrayAlias, true);
			assert.strictEqual(compiled.all[2].onlyModule, true);
		});

		it("should use -1 as the first char code of an empty name", () => {
			const compiled = compile([{ name: "", alias: "/target" }]);

			assert.strictEqual(compiled.all[0].firstCharCode, -1);
			assert.strictEqual(compiled.hasAnyFirstChar, true);
			assert.strictEqual(compiled.byFirstChar.size, 0);
		});
	});

	// `onlyModule` restricts an alias to the exact request, so neither a
	// subpath of the alias name nor a relative request that merely contains
	// it is rewritten.
	describe("onlyModule", () => {
		const AliasPlugin = require("../lib/AliasPlugin");

		/**
		 * @param {boolean} onlyModule whether the alias is module-only
		 * @returns {import("../").Resolver} resolver
		 */
		const createResolver = (onlyModule) => {
			const fileSystem = Volume.fromJSON(
				{
					"/real/index": "",
					"/real/sub/file": "",
					"/mapped/index": "",
					"/mapped/sub/file": "",
				},
				"/",
			);

			return ResolverFactory.createResolver({
				extensions: [".js"],
				modules: "/",
				useSyncFileSystemCalls: true,
				// @ts-expect-error for tests
				fileSystem,
				plugins: [
					new AliasPlugin(
						"described-resolve",
						[{ name: "real", alias: "mapped", onlyModule }],
						"resolve",
					),
				],
			});
		};

		it("should alias the exact request when `onlyModule` is true", () => {
			const resolver = createResolver(true);

			assert.strictEqual(
				resolver.resolveSync({}, "/", "real"),
				"/mapped/index",
			);
		});

		it("should not alias a subpath request when `onlyModule` is true", () => {
			const resolver = createResolver(true);

			assert.strictEqual(
				resolver.resolveSync({}, "/", "real/sub/file"),
				"/real/sub/file",
			);
		});

		it("should not alias a relative request when `onlyModule` is true", () => {
			const resolver = createResolver(true);

			assert.strictEqual(
				resolver.resolveSync({}, "/", "./real/index"),
				"/real/index",
			);
		});

		it("should alias the exact request and subpaths when `onlyModule` is false", () => {
			const resolver = createResolver(false);

			assert.strictEqual(
				resolver.resolveSync({}, "/", "real"),
				"/mapped/index",
			);
			assert.strictEqual(
				resolver.resolveSync({}, "/", "real/sub/file"),
				"/mapped/sub/file",
			);
		});
	});

	// Absolute-path aliasing — OS-native (posix on Linux CI, backslash
	// on Windows CI).
	//
	// These cases drive the full `resolver.resolve` pipeline against the
	// real `test/fixtures/` tree with `CachedInputFileSystem` — no
	// filesystem or matcher mocking. Paths are built through the Node
	// `path` module, so on Linux the alias name uses forward slashes
	// and on Windows the same test code exercises native backslashes.
	// That covers the regression the previous commit fixed
	// (`nameWithSlash` hardcodes `/`, which silently skipped native
	// backslash windows subpaths at the `raw-resolve` hook).
	describe("absolute path aliasing (OS-native)", () => {
		const fixturesDir = path.resolve(__dirname, "fixtures");
		// `imaginary-foo` deliberately does NOT exist on disk so the
		// only way the resolver can succeed for requests under it is
		// through the alias.
		const aliasName = path.resolve(fixturesDir, "imaginary-foo");
		const aliasTarget = path.resolve(fixturesDir, "foo");
		const expectedIndex = path.resolve(aliasTarget, "index.js");

		const absResolver = ResolverFactory.createResolver({
			extensions: [".js"],
			alias: { [aliasName]: aliasTarget },
			fileSystem: nodeFileSystem,
		});

		it("aliases a raw absolute subpath request (raw-resolve hook)", (t, done) => {
			// path.join uses the OS-native separator, so on windows this
			// is `...\\imaginary-foo\\index` and exercises the backslash
			// fallback; on linux it is `.../imaginary-foo/index`.
			absResolver.resolve(
				{},
				fixturesDir,
				path.join(aliasName, "index"),
				{},
				(err, result) => {
					if (err) return done(err);
					assert.strictEqual(result, expectedIndex);
					done();
				},
			);
		});

		it("aliases a request that equals the alias name (exact equality)", (t, done) => {
			absResolver.resolve({}, fixturesDir, aliasName, {}, (err, result) => {
				if (err) return done(err);
				assert.strictEqual(result, expectedIndex);
				done();
			});
		});

		it("aliases after JoinRequestPlugin normalizes the path (file hook)", (t, done) => {
			// A relative request hits `JoinRequestPlugin` first, which
			// turns it into `request.path` with `request.request` set to
			// `undefined`. That hits the `absolutePath`-only branch of
			// the matcher.
			absResolver.resolve(
				{},
				fixturesDir,
				`./${path.basename(aliasName)}/index`,
				{},
				(err, result) => {
					if (err) return done(err);
					assert.strictEqual(result, expectedIndex);
					done();
				},
			);
		});

		it("does not fire for a different absolute prefix sharing the same head", (t, done) => {
			// `imaginary-food` shares `imaginary-foo` as a prefix but
			// not `imaginary-foo<sep>`. The alias must not fire, and
			// since `imaginary-food` does not exist, the resolve fails.
			const requestPath = path.join(fixturesDir, "imaginary-food", "index");
			absResolver.resolve({}, fixturesDir, requestPath, {}, (err, result) => {
				assert.ok(err instanceof Error);
				assert.ok(!result);
				done();
			});
		});
	});

	// Regression tests for the watch-mode fallback described in
	// https://github.com/webpack/enhanced-resolve/issues/395 and
	// https://github.com/webpack/enhanced-resolve/issues/250.
	//
	// When an alias maps to an array of target paths (used for
	// theme-override-style setups), a subsequent resolve after one of the
	// target files is deleted must gracefully fall back to the next target
	// in the array instead of holding on to the previously-resolved path.
	// Conversely, a newly created higher-priority file must be used on the
	// next resolve.
	describe("multi-target alias (theme override) watch-mode behavior", () => {
		const AliasPlugin = require("../lib/AliasPlugin");

		/**
		 * Builds a fresh resolver over an in-memory filesystem with a
		 * `theme` alias that maps to two directories in priority order.
		 * @param {Record<string, string>} files initial file contents keyed by absolute path
		 * @returns {{ resolver: import("../").Resolver, fileSystem: import("memfs").Volume }} helpers
		 */
		const createThemeResolver = (files) => {
			const fileSystem = Volume.fromJSON(files, "/");
			const resolver = ResolverFactory.createResolver({
				extensions: [".js"],
				useSyncFileSystemCalls: true,
				// @ts-expect-error for tests
				fileSystem,
				plugins: [
					new AliasPlugin(
						"described-resolve",
						[{ name: "theme", alias: ["/fancy-theme", "/default-theme"] }],
						"resolve",
					),
				],
			});

			return { resolver, fileSystem };
		};

		it("falls back to the next target once the preferred file is removed", () => {
			const { resolver, fileSystem } = createThemeResolver({
				"/fancy-theme/Hello.js": "",
				"/default-theme/Hello.js": "",
			});

			assert.strictEqual(
				resolver.resolveSync({}, "/", "theme/Hello"),
				"/fancy-theme/Hello.js",
			);

			fileSystem.unlinkSync("/fancy-theme/Hello.js");

			assert.strictEqual(
				resolver.resolveSync({}, "/", "theme/Hello"),
				"/default-theme/Hello.js",
			);
		});

		it("picks up a newly created higher-priority file", () => {
			const { resolver, fileSystem } = createThemeResolver({
				"/default-theme/Hello.js": "",
			});

			assert.strictEqual(
				resolver.resolveSync({}, "/", "theme/Hello"),
				"/default-theme/Hello.js",
			);

			fileSystem.mkdirSync("/fancy-theme");
			fileSystem.writeFileSync("/fancy-theme/Hello.js", "");

			assert.strictEqual(
				resolver.resolveSync({}, "/", "theme/Hello"),
				"/fancy-theme/Hello.js",
			);
		});

		it("reports a missing-higher-priority path as a missing dependency so watchers can invalidate", (t, done) => {
			const { resolver } = createThemeResolver({
				"/default-theme/Hello.js": "",
			});

			const fileDependencies = new Set();
			const missingDependencies = new Set();

			resolver.resolve(
				{},
				"/",
				"theme/Hello",
				{ fileDependencies, missingDependencies },
				(err, result) => {
					if (err) return done(err);
					assert.strictEqual(result, "/default-theme/Hello.js");
					// The winning file is tracked so that deletions invalidate.
					assert.strictEqual(
						fileDependencies.has("/default-theme/Hello.js"),
						true,
					);
					// The non-existent higher-priority file is tracked so that
					// its creation triggers a re-resolve (see issue #250).
					assert.strictEqual(
						missingDependencies.has("/fancy-theme/Hello.js"),
						true,
					);
					done();
				},
			);
		});
	});
});

describe("alias that matches its own target", () => {
	const fileSystem = Volume.fromJSON(
		{
			"/lib/dist/foo.js": "",
			"/r/new/foo.js": "",
			"/r/old/app/foo.js": "",
			"/p/x1.js": "",
			"/p/src/bar.js": "",
			"/p/node_modules/m0/.keep": "",
			"/p/node_modules/m1/.keep": "",
			"/p/node_modules/m2/.keep": "",
			"/p/node_modules/m3/.keep": "",
			"/p/node_modules/m4/.keep": "",
			"/p/node_modules/m5/.keep": "",
			"/p/node_modules/m6/.keep": "",
			"/p/node_modules/m7/.keep": "",
			"/p/node_modules/m8/x.js": "",
		},
		"/",
	);

	/**
	 * @param {import("../").ResolveOptions["alias"]} alias alias option
	 * @param {Partial<import("../").ResolveOptions>=} options other options
	 * @returns {import("../lib/Resolver")} resolver
	 */
	const create = (alias, options) =>
		ResolverFactory.createResolver({
			alias,
			extensions: [".js", ".json"],
			useSyncFileSystemCalls: true,
			// @ts-expect-error for tests
			fileSystem,
			...options,
		});

	it("should treat an absolute name with a trailing slash like one without", () => {
		assert.strictEqual(
			create({ "/r/old/": "/r/new" }).resolveSync({}, "/", "/r/old/foo"),
			"/r/new/foo.js",
		);
		assert.strictEqual(
			create({ "/r/old/": "/r/old/app/" }).resolveSync({}, "/", "/r/old/foo"),
			"/r/old/app/foo.js",
		);
		// A relative target keeps its trailing slash
		assert.strictEqual(
			create({ x: "./r/new/" }).resolveSync({}, "/", "x/foo"),
			"/r/new/foo.js",
		);
	});

	it("should not rewrite a wildcard target again", () => {
		assert.strictEqual(
			create({ "lib/*": "lib/dist/*" }, { modules: "/" }).resolveSync(
				{},
				"/",
				"lib/foo",
			),
			"/lib/dist/foo.js",
		);
	});

	it("should still rewrite a wildcard alias that removes a prefix", () => {
		assert.strictEqual(
			create({ "lib/*": "*" }, { modules: "/" }).resolveSync(
				{},
				"/",
				"lib/p/x1",
			),
			"/p/x1.js",
		);
	});

	it("should not rewrite a constant target that the name matches", () => {
		assert.strictEqual(
			create({ "*1": "x1" }, { modules: "/p" }).resolveSync({}, "/", "1"),
			"/p/x1.js",
		);
		assert.strictEqual(
			create({ "*.js": "./x1.js" }).resolveSync({}, "/p", "./a.js"),
			"/p/x1.js",
		);
		assert.strictEqual(
			create({ "*.js": "./x1.js" }).resolveSync({}, "/p", "/p/a.js"),
			"/p/x1.js",
		);
		// A missing target fails instead of overflowing the stack
		assert.throws(
			() => create({ "*.js": "./x2.js" }).resolveSync({}, "/p", "./a.js"),
			/Recursion in resolving/,
		);
	});

	it("should resolve a file alias with an absolute wildcard name from the file's directory", () => {
		assert.strictEqual(
			create({ "/p/*/foo": "./bar" }).resolveSync({}, "/p", "./src/foo"),
			"/p/src/bar.js",
		);
	});

	it("should keep a trailing backslash of a POSIX path", () => {
		const { compileAliasOptions } = require("../lib/AliasUtils");

		const [posix, windows] = compileAliasOptions(create({}), [
			{ name: "/a\\", alias: "/b\\" },
			{ name: "C:\\a\\", alias: "C:\\b\\" },
		]).all;
		assert.strictEqual(posix.name, "/a\\");
		assert.strictEqual(posix.alias, "/b\\");
		assert.strictEqual(windows.name, "C:\\a");
		assert.strictEqual(windows.alias, "C:\\b");
	});

	it("should apply a file alias to each candidate with enforceExtension", () => {
		/** @type {string[]} */
		const messages = [];
		assert.throws(() =>
			create({ "/p/src": "/p/lib" }, { enforceExtension: true }).resolveSync(
				{},
				"/p",
				"./src/foo",
				{ log: (message) => messages.push(message) },
			),
		);
		assert.ok(
			messages.some((message) =>
				message.includes("aliased with mapping '/p/src': '/p/lib'"),
			),
		);
	});

	it("should follow a chain of file aliases in linear steps", () => {
		/** @type {Record<string, string>} */
		const alias = {};
		for (let i = 0; i < 8; i++) alias[`/p/node_modules/m${i}`] = `m${i + 1}`;
		const resolver = create(alias);
		let steps = 0;
		resolver.hooks.resolveStep.tap("Test", () => {
			steps++;
		});
		assert.strictEqual(
			resolver.resolveSync({}, "/p", "m0/x"),
			"/p/node_modules/m8/x.js",
		);
		steps = 0;
		// Each candidate with an extension used to start a chain of its own
		assert.throws(() => resolver.resolveSync({}, "/p", "m0/missing"));
		assert.ok(steps < 1000, `${steps} steps`);
	});

	it("should resolve a file alias target from the directory of the name", () => {
		assert.strictEqual(
			create({ "/p/x0": "x1" }, { preferRelative: true }).resolveSync(
				{},
				"/p",
				"x0",
			),
			"/p/x1.js",
		);
	});
});

describe("alias handler edge cases", () => {
	const AliasPlugin = require("../lib/AliasPlugin");
	const {
		aliasResolveHandler,
		compileAliasOptions,
	} = require("../lib/AliasUtils");

	const createBare = () =>
		ResolverFactory.createResolver({
			// @ts-expect-error for tests
			fileSystem: Volume.fromJSON({ "/a/x.js": "", "/b/x.js": "" }),
			useSyncFileSystemCalls: true,
		});

	it("should accept a single alias option object", (t, done) => {
		const resolver = createBare();
		const plugin = new AliasPlugin(
			"aliasSource",
			{ name: "foo", alias: "/b/x.js" },
			"resolve",
		);
		assert.deepStrictEqual(plugin.options, [{ name: "foo", alias: "/b/x.js" }]);
		resolver.ensureHook("aliasSource");
		plugin.apply(resolver);
		resolver
			.getHook("aliasSource")
			.callAsync({ path: "/a", request: "foo" }, {}, (err, result) => {
				if (err) return done(err);
				assert.strictEqual(result && result.path, "/b/x.js");
				done();
			});
	});

	it("should keep the separator of a drive root", () => {
		const [item] = compileAliasOptions(createBare(), [
			{ name: "C:\\", alias: "D:\\" },
		]).all;
		assert.strictEqual(item.name, "C:\\");
		assert.strictEqual(item.alias, "D:\\");
	});

	it("should pass on a request without a request or path", (t, done) => {
		const resolver = createBare();
		const compiled = compileAliasOptions(resolver, [
			{ name: "foo", alias: "/b" },
		]);
		aliasResolveHandler(
			resolver,
			compiled,
			resolver.ensureHook("resolve"),
			{ path: false },
			{},
			(err, result) => {
				assert.ifError(err);
				assert.strictEqual(result, undefined);
				done();
			},
		);
	});

	it("should alias a path without a resolve stack", (t, done) => {
		const resolver = createBare();
		const compiled = compileAliasOptions(resolver, [
			{ name: "/a", alias: "/b" },
		]);
		/** @type {import("../").ResolveRequest[]} */
		const seen = [];
		const target = resolver.ensureHook("aliasTarget");
		target.tapAsync("Record", (request, resolveContext, callback) => {
			seen.push(request);
			callback(null, request);
		});
		// No stack: the candidate is not a file step below "raw-file"
		aliasResolveHandler(
			resolver,
			compiled,
			target,
			{ path: "/a/x.js" },
			{},
			(err, result) => {
				if (err) return done(err);
				assert.strictEqual(seen.length, 1);
				assert.strictEqual(result && result.request, "/b/x.js");
				done();
			},
		);
	});
});
