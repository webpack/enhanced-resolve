"use strict";

const assert = require("assert");
const { Volume } = require("memfs");
const { ResolverFactory } = require("../");
const { getExportsSubpaths } = require("../lib/util/entrypoints");
const { describe, it } = require("./_runner");

const root = "/app/node_modules/pkg";

/**
 * @param {import("../lib/util/entrypoints").ExportsField} exportsField exports field
 * @param {Partial<import("../lib/ResolverFactory").UserResolveOptions>=} options additional resolve options
 * @returns {import("../lib/Resolver")} context resolver
 */
const createResolver = (exportsField, options) =>
	ResolverFactory.createResolver({
		fileSystem: /** @type {import("../").FileSystem} */ (
			/** @type {unknown} */ (
				Volume.fromJSON({
					"/app/index.js": "",
					[`${root}/package.json`]: JSON.stringify({
						name: "pkg",
						exports: exportsField,
					}),
					[`${root}/index.js`]: "",
					[`${root}/lib/lang/a.js`]: "",
					[`${root}/es/lang/a.js`]: "",
				})
			)
		),
		useSyncFileSystemCalls: true,
		conditionNames: ["import"],
		resolveToContext: true,
		resolveToSubpaths: true,
		...options,
	});

/**
 * @param {import("../lib/Resolver")} resolver resolver
 * @param {string} request request
 * @returns {Promise<{ path: string | false, subpathMappings: import("../lib/util/entrypoints").SubpathMapping[] | undefined }[]>} results
 */
const resolve = (resolver, request) =>
	new Promise((resolve, reject) => {
		const results = [];
		const context = {
			yield: ({ path, subpathMappings }) => {
				results.push({ path, subpathMappings });
			},
		};
		resolver.resolve({}, "/app", request, context, (err) => {
			if (err) reject(err);
			else resolve(results);
		});
	});

const languages = {
	"./lib/lang/*": { require: "./lib/lang/*.js", import: "./es/lang/*.js" },
};
const languagesResult = [
	{
		path: root,
		subpathMappings: [{ key: "./*", targets: ["./es/lang/*.js"] }],
	},
];

describe("resolveToSubpaths", () => {
	it("should resolve a directory to the subpaths exported below it", async () => {
		const resolver = createResolver(languages);
		assert.deepStrictEqual(
			await resolve(resolver, "pkg/lib/lang"),
			languagesResult,
		);
		assert.deepStrictEqual(
			await resolve(resolver, "pkg/lib/lang/"),
			languagesResult,
		);
	});

	it("should report the mappings through the callback", (t, done) => {
		createResolver(languages).resolve(
			{},
			"/app",
			"pkg/lib/lang",
			{},
			(err, path, result) => {
				assert.strictEqual(err, null);
				assert.strictEqual(path, root);
				assert.deepStrictEqual(
					/** @type {import("../lib/ResolverFactory").ResolveRequest} */
					(result).subpathMappings,
					languagesResult[0].subpathMappings,
				);
				done();
			},
		);
	});

	it("should follow an alias to the package", async () => {
		assert.deepStrictEqual(
			await resolve(
				createResolver(languages, { alias: { short: "pkg/lib" } }),
				"short/lang",
			),
			languagesResult,
		);
	});

	it("should prefer a directory the exports field resolves", async () => {
		assert.deepStrictEqual(
			await resolve(createResolver({ "./*": "./*" }), "pkg/lib/lang"),
			[{ path: `${root}/lib/lang`, subpathMappings: undefined }],
		);
	});

	it("should handle a request that is exported as a file", async () => {
		assert.deepStrictEqual(
			await resolve(
				createResolver({ ".": "./index.js", "./*": "./es/*.js" }),
				"pkg",
			),
			[
				{
					path: root,
					subpathMappings: [{ key: "./*", targets: ["./es/*.js"] }],
				},
			],
		);
	});

	it("should keep failing when nothing is exported below the directory", async () => {
		const resolver = createResolver({
			...languages,
			"./private/*": null,
			"./node/*": { node: "./node/*.js" },
		});
		for (const request of ["pkg/other", "pkg/private", "pkg/node"]) {
			await assert.rejects(
				() => resolve(resolver, request),
				/is not exported under the condition "import" from package/,
			);
		}
		await assert.rejects(
			() => resolve(resolver, "pkg/other/"),
			/Resolving to directories is not possible with the exports field/,
		);
	});

	it("should respect restrictions", async () => {
		await assert.rejects(
			() =>
				resolve(
					createResolver(languages, { restrictions: ["/other"] }),
					"pkg/lib/lang",
				),
			/Can't resolve 'pkg\/lib\/lang'/,
		);
	});

	it("should do nothing without resolveToContext or when disabled", async () => {
		for (const options of [
			{ resolveToSubpaths: false },
			{ resolveToContext: false },
		]) {
			await assert.rejects(
				() => resolve(createResolver(languages, options), "pkg/lib/lang"),
				/is not exported under the condition "import" from package/,
			);
		}
	});
});

describe("resolveToSubpaths with the imports field", () => {
	/**
	 * @param {import("../lib/util/entrypoints").ImportsField} importsField imports field
	 * @param {Partial<import("../lib/ResolverFactory").UserResolveOptions>=} options additional resolve options
	 * @returns {import("../lib/Resolver")} context resolver
	 */
	const createImportsResolver = (importsField, options) =>
		createResolver(languages, {
			fileSystem: /** @type {import("../").FileSystem} */ (
				/** @type {unknown} */ (
					Volume.fromJSON({
						"/app/package.json": JSON.stringify({ imports: importsField }),
						"/app/src/lang/a.js": "",
						[`${root}/package.json`]: JSON.stringify({
							name: "pkg",
							exports: languages,
						}),
					})
				)
			),
			...options,
		});

	it("should resolve a directory to the subpaths imported below it", async () => {
		const resolver = createImportsResolver({
			"#lang/*": { import: "./src/lang/*.js" },
			"#lang/internal/*": null,
			"#lang/other": "pkg/other",
		});
		// Only a subpath of another package has a request, an excluded one doesn't
		const expected = [
			{
				path: "/app",
				subpathMappings: [
					{ key: "./other", targets: [], request: "pkg/other" },
					{ key: "./internal/*", targets: [] },
					{ key: "./*", targets: ["./src/lang/*.js"] },
				],
			},
		];
		assert.deepStrictEqual(await resolve(resolver, "#lang"), expected);
		assert.deepStrictEqual(await resolve(resolver, "#lang/"), expected);
	});

	it("should handle a request that is imported as a file", async () => {
		assert.deepStrictEqual(
			await resolve(
				createImportsResolver({ "#src/*": "./src/*.js" }),
				"#src/lang",
			),
			[
				{
					path: "/app",
					subpathMappings: [{ key: "./*", targets: ["./src/lang/*.js"] }],
				},
			],
		);
	});

	it("should report the request of subpaths that lead to another package", async () => {
		const resolver = createImportsResolver(
			{
				"#lang/conditional": { require: "./src/c.js", import: "pkg/c?query" },
				"#lang/fallback": ["../invalid.js", "pkg/fallback"],
				"#lang/builtin": "node:fs",
				"#lang/js": "pkg/index.js",
				"#lang/pkg/*": "@scope/pkg/*/index",
				"#lang/*": "./src/lang/*.js",
			},
			{ extensionAlias: { ".js": [".ts", ".js"] } },
		);
		const [{ subpathMappings }] = await resolve(resolver, "#lang");
		/** @type {Record<string, string>} */
		const requests = {};
		for (const { key, targets, request } of subpathMappings || []) {
			if (request === undefined) continue;
			assert.deepStrictEqual(targets, []);
			requests[key] = request;
		}
		assert.deepStrictEqual(requests, {
			"./conditional": "pkg/c?query",
			"./fallback": "pkg/fallback",
			"./builtin": "node:fs",
			"./js": "pkg/index.js",
			"./pkg/*": "@scope/pkg/*/index",
		});
	});

	it("should report an empty relative wildcard when the directory supplies the capture", async () => {
		const resolver = createImportsResolver({ "#*b": "./special/*-impl.js" });
		const [{ subpathMappings }] = await resolve(resolver, "#a");
		assert.deepStrictEqual(subpathMappings, [
			{ key: "./*b", targets: ["./special/a/*-impl.js"] },
			{ key: "./b", targets: ["./special/a/-impl.js"] },
		]);
	});

	it("should prefer a directory the imports field resolves", async () => {
		assert.deepStrictEqual(
			await resolve(
				createImportsResolver({ "#src/*": "./src/*" }),
				"#src/lang",
			),
			[{ path: "/app/src/lang", subpathMappings: undefined }],
		);
	});

	it("should follow an import to another package", async () => {
		assert.deepStrictEqual(
			await resolve(
				createImportsResolver({ "#pkg/*": "pkg/*" }),
				"#pkg/lib/lang",
			),
			languagesResult,
		);
	});

	it("should keep failing when nothing is imported below the directory", async () => {
		const resolver = createImportsResolver({
			"#lang/*": "pkg/lib/lang/*",
			"#missing": "./missing",
		});
		await assert.rejects(
			() => resolve(resolver, "#lang"),
			/Package import #lang is not imported from package/,
		);
		await assert.rejects(
			() => resolve(resolver, "#lang/"),
			/Resolving to directories is not possible with the imports field/,
		);
		await assert.rejects(
			() => resolve(resolver, "#missing"),
			/Can't resolve '#missing'/,
		);
		await assert.rejects(
			() =>
				resolve(
					createImportsResolver(
						{ "#lang/*": "./src/lang/*.js" },
						{ resolveToSubpaths: false },
					),
					"#lang",
				),
			/Package import #lang is not imported from package/,
		);
	});

	it("should take the first valid target of an array", async () => {
		const resolver = createImportsResolver({
			"#lang/a/*": ["./../*.js", "./src/a/*.js", "./src/other/*.js"],
			"#lang/b/*": ["pkg/*", "./src/b/*.js"],
		});
		const [{ subpathMappings }] = await resolve(resolver, "#lang");
		assert.deepStrictEqual(subpathMappings, [
			{ key: "./a/*", targets: ["./src/a/*.js"] },
			{ key: "./b/*", targets: [], request: "pkg/*" },
		]);
	});

	it("should stop at a target without a path", async () => {
		await assert.rejects(
			() =>
				resolve(
					createImportsResolver({ "#lang/*": ["?raw", "./src/*.js"] }),
					"#lang",
				),
			/Package import #lang is not imported from package/,
		);
	});

	it("should keep a literal star in the target of an exact key", async () => {
		const resolver = createImportsResolver(
			{ "#lang/a": "./src/*" },
			{ extensionAlias: { ".js": ".ts" } },
		);
		const [{ subpathMappings }] = await resolve(resolver, "#lang");
		assert.deepStrictEqual(subpathMappings, [
			{ key: "./a", targets: ["./src/*"] },
		]);
	});

	it("should describe the package root, not the issuer", async () => {
		const resolver = createImportsResolver({ "#lang/*": "./src/*.js" });
		const result = await new Promise((resolve, reject) => {
			resolver.resolve({}, "/app/src", "#lang", {}, (err, _path, request) =>
				err ? reject(err) : resolve(request),
			);
		});
		assert.strictEqual(result.path, "/app");
		assert.strictEqual(result.relativePath, ".");
	});

	it("should reject the targets a file request rejects", async () => {
		await assert.rejects(
			() =>
				resolve(createImportsResolver({ "#lang/*": "./src//*.js" }), "#lang"),
			/Package import #lang is not imported from package/,
		);
	});

	it("should report the files that file requests resolve to", async () => {
		const importsField = {
			"#src/*": "./src/*",
			"#js/*": "./src/*.js?raw",
			"#twice/*": "./twice/*/*",
			"#in/*/a.js": "./src/*/a.js",
		};
		const files = {
			"/app/package.json": JSON.stringify({ imports: importsField }),
			"/app/src/a.ts": "",
			"/app/src/b.js": "",
			"/app/src/c.css": "",
			"/app/src/x/a.js": "",
			"/app/src/x/y/a.js": "",
			"/app/twice/d.js/d.ts": "",
		};
		const fileSystem = /** @type {import("../").FileSystem} */ (
			/** @type {unknown} */ (Volume.fromJSON(files))
		);
		const options = { fileSystem, extensionAlias: { ".js": [".ts", ".js"] } };
		const contextResolver = createImportsResolver({}, options);
		const fileResolver = createImportsResolver(
			{},
			{ ...options, resolveToContext: false },
		);
		for (const [request, subpaths] of Object.entries({
			"#src": ["./a.js", "./a.ts", "./b.js", "./c.css", "./x/a.js"],
			"#js": ["./a", "./b", "./x/a"],
			"#twice": ["./d.js"],
			"#in/x": ["./a.js", "./y/a.js"],
		})) {
			const [{ subpathMappings = [] }] = await resolve(
				contextResolver,
				request,
			);
			for (const subpath of subpaths) {
				const [{ path: expected }] = await resolve(
					fileResolver,
					request + subpath.slice(1),
				);
				/** @type {string[]} */
				let candidates = [];
				for (const { key, targets } of subpathMappings) {
					const [prefix, suffix] = key.split("*", 2);
					if (
						suffix === undefined
							? key === subpath
							: subpath.length >= key.length &&
								subpath.startsWith(prefix) &&
								subpath.endsWith(suffix)
					) {
						const text = subpath.slice(
							prefix.length,
							suffix ? -suffix.length : undefined,
						);
						candidates = targets.map(
							(target) => `/app${target.slice(1).split("*").join(text)}`,
						);
						break;
					}
				}
				assert.strictEqual(
					candidates.find((file) => file in files),
					expected,
					`${request} ${subpath}`,
				);
			}
		}
	});

	it("should apply extension aliases where the field does", async () => {
		const extensionAlias = { ".js": [".ts", ".js"], ".mjs": ".mts" };
		assert.deepStrictEqual(
			await resolve(
				createImportsResolver(
					{
						"#lang/*": "./src/*.js",
						"#lang/module/*": "./src/*.mjs",
						"#lang/data/*": "./src/*.json",
					},
					{ extensionAlias },
				),
				"#lang",
			),
			[
				{
					path: "/app",
					subpathMappings: [
						{ key: "./module/*", targets: ["./src/*.mts"] },
						{ key: "./data/*", targets: ["./src/*.json"] },
						{ key: "./*", targets: ["./src/*.ts", "./src/*.js"] },
					],
				},
			],
		);
		assert.deepStrictEqual(
			await resolve(
				createResolver(languages, { extensionAlias }),
				"pkg/lib/lang",
			),
			languagesResult,
		);
		assert.deepStrictEqual(
			await resolve(
				createResolver(languages, {
					extensionAlias,
					extensionAliasForExports: true,
				}),
				"pkg/lib/lang",
			),
			[
				{
					path: root,
					subpathMappings: [
						{ key: "./*", targets: ["./es/lang/*.ts", "./es/lang/*.js"] },
					],
				},
			],
		);
	});
});

describe("getExportsSubpaths", () => {
	const conditions = new Set(["import"]);
	/** @type {{ name: string, field: import("../lib/util/entrypoints").ExportsField, request: string, expected: import("../lib/util/entrypoints").SubpathMapping[] }[]} */
	const cases = [
		{
			name: "sorts exact keys first, then by specificity",
			field: {
				"./*": "./dist/*.js",
				"./lang/*": "./lang/*.js",
				"./lang/internal/*": null,
				"./lang/*.css": "./css/*.css",
				"./lang/main": "./main.js",
				"./language": "./language.js",
			},
			request: "./lang",
			expected: [
				{ key: "./main", targets: ["./main.js"] },
				{ key: "./internal/*", targets: [] },
				{ key: "./*.css", targets: ["./css/*.css"] },
				{ key: "./*", targets: ["./lang/*.js"] },
			],
		},
		{
			name: "narrows every * of a target",
			field: { "./*": "./dist/*/*.js" },
			request: "./a$&",
			expected: [{ key: "./*", targets: ["./dist/a$&/*/a$&/*.js"] }],
		},
		{
			name: "keeps a partial file name",
			field: { "./lang/pre-*": "./pre/*.js" },
			request: "./lang",
			expected: [{ key: "./pre-*", targets: ["./pre/*.js"] }],
		},
		{
			name: "supports legacy folder mappings",
			field: { "./lib/": "./es/" },
			request: "./lib/lang",
			expected: [{ key: "./*", targets: ["./es/lang/*"] }],
		},
		{
			name: "takes the first valid target of an array",
			field: {
				"./*": [
					{ node: "./node/*.js" },
					"other/*.js",
					"./../*.js",
					{ import: ["./es/*.js"] },
					"./lib/*.js",
				],
			},
			request: ".",
			expected: [{ key: "./*", targets: ["./es/*.js"] }],
		},
		{
			name: "ignores malformed entries",
			field: {
				"./a*b*": "./*.js",
				"./dir/*/": "./dir/*/",
				"./bad/*": "./bad/",
				"./*": "./*.js",
			},
			request: ".",
			expected: [
				{ key: "./bad/*", targets: [] },
				{ key: "./*", targets: ["./*.js"] },
			],
		},
		{
			name: "returns nothing when an exclusion covers the other entries",
			field: { "./dir/*": null, "./*": "./dist/*" },
			request: "./dir",
			expected: [],
		},
		{
			name: "checks the path of a target and drops its query and fragment",
			field: {
				"./a/*": "./a/*.js?source=./src/../original",
				"./b/*": "./..?raw",
				"./c/*": "./c/*.js#hash",
			},
			request: ".",
			expected: [
				{ key: "./a/*", targets: ["./a/*.js"] },
				{ key: "./b/*", targets: [] },
				{ key: "./c/*", targets: ["./c/*.js"] },
			],
		},
		{
			name: "supports a directory that ends inside of the suffix",
			field: { "./*/a.js": "./dist/*/a.js" },
			request: "./x",
			expected: [
				{ key: "./*/a.js", targets: ["./dist/x/*/a.js"] },
				{ key: "./a.js", targets: ["./dist/x/a.js"] },
			],
		},
		{
			name: "keeps the suffix when the directory supplies the entire wildcard capture",
			field: { "./*b": "./special/*-impl.js" },
			request: "./a",
			expected: [
				{ key: "./*b", targets: ["./special/a/*-impl.js"] },
				{ key: "./b", targets: ["./special/a/-impl.js"] },
			],
		},
		{
			name: "does not match an empty original wildcard",
			field: { "./a/b*": "./special/*-impl.js", "./*": "./dist/*.js" },
			request: "./a",
			expected: [
				{ key: "./b*", targets: ["./special/*-impl.js"] },
				{ key: "./*", targets: ["./dist/a/*.js"] },
			],
		},
		{
			name: "keeps a higher priority exact exclusion",
			field: { "./*b": "./special/*-impl.js", "./a/b": null },
			request: "./a",
			expected: [
				{ key: "./b", targets: [] },
				{ key: "./*b", targets: ["./special/a/*-impl.js"] },
			],
		},
		{
			name: "returns nothing for a field without subpaths",
			field: "./index.js",
			request: ".",
			expected: [],
		},
	];

	for (const { name, field, request, expected } of cases) {
		it(name, () => {
			assert.deepStrictEqual(
				getExportsSubpaths(field, request, conditions),
				expected,
			);
		});
	}
});
