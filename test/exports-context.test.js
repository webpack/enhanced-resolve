"use strict";

const assert = require("assert");
const { Volume } = require("memfs");
const { ResolverFactory } = require("../");
const { getExportsMappings } = require("../lib/util/entrypoints");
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
		exportsContext: true,
		...options,
	});

/**
 * @param {import("../lib/Resolver")} resolver resolver
 * @param {string} request request
 * @returns {Promise<{ path: string | false, exportsMappings: import("../lib/util/entrypoints").ExportsMapping[] | undefined }[]>} results
 */
const resolve = (resolver, request) =>
	new Promise((resolve, reject) => {
		const results = [];
		const context = {
			yield: ({ path, exportsMappings }) => {
				results.push({ path, exportsMappings });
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
		exportsMappings: [{ key: "./*", targets: ["./es/lang/*.js"] }],
	},
];

describe("exportsContext", () => {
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
					(result).exportsMappings,
					languagesResult[0].exportsMappings,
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
			[{ path: `${root}/lib/lang`, exportsMappings: undefined }],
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
					exportsMappings: [{ key: "./*", targets: ["./es/*.js"] }],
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
			{ exportsContext: false },
			{ resolveToContext: false },
		]) {
			await assert.rejects(
				() => resolve(createResolver(languages, options), "pkg/lib/lang"),
				/is not exported under the condition "import" from package/,
			);
		}
	});
});

describe("getExportsMappings", () => {
	const conditions = new Set(["import"]);
	/** @type {{ name: string, field: import("../lib/util/entrypoints").ExportsField, request: string, expected: import("../lib/util/entrypoints").ExportsMapping[] }[]} */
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
				{ key: "./*", targets: ["./dist/lang/*.js"] },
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
			name: "collects every usable target of an array",
			field: {
				"./*": [
					{ node: "./node/*.js" },
					{ import: ["./es/*.js"] },
					"other/*.js",
					"./../*.js",
					"./lib/*.js",
				],
			},
			request: ".",
			expected: [{ key: "./*", targets: ["./es/*.js", "./lib/*.js"] }],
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
			name: "returns nothing for a field without subpaths",
			field: "./index.js",
			request: ".",
			expected: [],
		},
	];

	for (const { name, field, request, expected } of cases) {
		it(name, () => {
			assert.deepStrictEqual(
				getExportsMappings(field, request, conditions),
				expected,
			);
		});
	}
});
