"use strict";

const assert = require("assert");

const path = require("path");
const { pathToFileURL } = require("url");
const { createResolver } = require("../lib/ResolverFactory");
const { parseIdentifier } = require("../lib/util/identifier");
const { describe, it } = require("./_runner");

/**
 * @typedef {{ input: string, expected: [string, string, string] }} TestSuite
 */

describe("identifier", () => {
	/**
	 * @param {TestSuite[]} suites suites
	 */
	function run(suites) {
		for (const { input, expected } of suites) {
			it(input, () => {
				const parsed = parseIdentifier(input);

				if (!parsed) throw new Error("should not be null");

				assert.deepStrictEqual(parsed, expected);
			});
		}
	}

	describe("parse identifier. edge cases", () => {
		/** @type {TestSuite[]} */
		const tests = [
			{
				input: "path/#",
				expected: ["path/", "", "#"],
			},
			{
				input: "path/as/?",
				expected: ["path/as/", "?", ""],
			},
			{
				input: "path/#/?",
				expected: ["path/", "", "#/?"],
			},
			{
				input: "path/#repo#hash",
				expected: ["path/", "", "#repo#hash"],
			},
			{
				input: "path/#r#hash",
				expected: ["path/", "", "#r#hash"],
			},
			{
				input: "path/#repo/#repo2#hash",
				expected: ["path/", "", "#repo/#repo2#hash"],
			},
			{
				input: "path/#r/#r#hash",
				expected: ["path/", "", "#r/#r#hash"],
			},
			{
				input: "path/#/not/a/hash?not-a-query",
				expected: ["path/", "", "#/not/a/hash?not-a-query"],
			},
			{
				input: "#\0?\0#ab\0\0c?\0#\0\0query#?#\0fragment",
				expected: ["#?#ab\0c", "?#\0query", "#?#\0fragment"],
			},
		];

		run(tests);
	});

	// Tests for https://github.com/webpack/webpack/issues/16819
	// To embed a literal '#' in a filesystem path, the caller must use the
	// '\0#' null-byte escape. Unescaped '#' always starts a fragment.
	describe("parse identifier. '#' escape with \\0", () => {
		/** @type {TestSuite[]} */
		const tests = [
			// '\0#' in path is unescaped to '#' (part of directory name), no fragment
			{
				input: "/home/user/projects/test\0#/webpack/src/file.js",
				expected: ["/home/user/projects/test#/webpack/src/file.js", "", ""],
			},
			// '\0#' dir name, with a real (unescaped) '#' fragment at the end
			{
				input: "/projects/test\0#app/src/file.js#fragment",
				expected: ["/projects/test#app/src/file.js", "", "#fragment"],
			},
			// Multiple '\0#' escapes in dir names, then a real fragment
			{
				input: "/a\0#b/c\0#d/file.js#hash",
				expected: ["/a#b/c#d/file.js", "", "#hash"],
			},
			// '\0#' dir name with both query and fragment
			{
				input: "/projects/test\0#app/file.js?query#fragment",
				expected: ["/projects/test#app/file.js", "?query", "#fragment"],
			},
			// Unescaped '#' mid-segment is still treated as a fragment start
			// (callers must escape '#' in paths via '\0#' — see webpack#16819)
			{
				input: "/home/user/projects/test#/webpack/src/file.js",
				expected: ["/home/user/projects/test", "", "#/webpack/src/file.js"],
			},
		];

		run(tests);
	});

	describe("parse identifier. Windows-like paths", () => {
		/** @type {TestSuite[]} */
		const tests = [
			{
				input: "path\\#",
				expected: ["path\\", "", "#"],
			},
			{
				input: "C:path\\as\\?",
				expected: ["C:path\\as\\", "?", ""],
			},
			{
				input: "path\\#\\?",
				expected: ["path\\", "", "#\\?"],
			},
			{
				input: "path\\#repo#hash",
				expected: ["path\\", "", "#repo#hash"],
			},
			{
				input: "path\\#r#hash",
				expected: ["path\\", "", "#r#hash"],
			},
			{
				input: "path\\#/not/a/hash?not-a-query",
				expected: ["path\\", "", "#/not/a/hash?not-a-query"],
			},
			// Regression (webpack#16819): '\0#' null-byte escape correctly
			// embeds '#' in a Windows dir name (no fragment produced)
			{
				input: "C:\\Users\\test\0#proj\\webpack\\src\\file.js",
				expected: ["C:\\Users\\test#proj\\webpack\\src\\file.js", "", ""],
			},
			// Without escaping, '#' still starts a fragment (caller must escape)
			{
				input: "C:\\Users\\test#proj\\webpack\\src\\file.js",
				expected: ["C:\\Users\\test", "", "#proj\\webpack\\src\\file.js"],
			},
		];

		run(tests);
	});

	describe("parse identifier. DOS device paths", () => {
		/** @type {TestSuite[]} */
		const tests = [
			// The literal `?` inside `\\?\` is part of the prefix, not a query
			// separator. Same for the `.` in `\\.\`.
			{
				input: "\\\\?\\C:\\foo",
				expected: ["\\\\?\\C:\\foo", "", ""],
			},
			{
				input: "\\\\.\\C:\\foo",
				expected: ["\\\\.\\C:\\foo", "", ""],
			},
			{
				input: "\\\\?\\UNC\\server\\share\\file.js",
				expected: ["\\\\?\\UNC\\server\\share\\file.js", "", ""],
			},
			// Query/fragment past the prefix are still parsed normally.
			{
				input: "\\\\?\\C:\\foo?bar=1",
				expected: ["\\\\?\\C:\\foo", "?bar=1", ""],
			},
			{
				input: "\\\\?\\C:\\foo#frag",
				expected: ["\\\\?\\C:\\foo", "", "#frag"],
			},
			{
				input: "\\\\?\\C:\\foo?q=1#f",
				expected: ["\\\\?\\C:\\foo", "?q=1", "#f"],
			},
			// `\\foo` (plain UNC-ish, not a DOS device path) should not trigger
			// the prefix skip — its `?` would still be a query separator. We
			// don't have one to test that the fallback still works unchanged.
			{
				input: "\\\\server\\share\\file.js",
				expected: ["\\\\server\\share\\file.js", "", ""],
			},
		];

		run(tests);
	});

	describe("parse identifier. malformed inputs", () => {
		it("returns null for a single null-byte input (regex no-match)", () => {
			assert.strictEqual(parseIdentifier("\0"), null);
		});

		it("returns null for an empty input", () => {
			assert.strictEqual(parseIdentifier(""), null);
		});
	});

	describe("parse identifier. `file:` in a path segment", () => {
		/** @type {TestSuite[]} */
		const tests = [
			{
				input: "/foo/file:bar.js",
				expected: ["/foo/file:bar.js", "", ""],
			},
			{
				input: "./a/file:b.js",
				expected: ["./a/file:b.js", "", ""],
			},
			{
				input: "/tmp/profile:1.js",
				expected: ["/tmp/profile:1.js", "", ""],
			},
			{
				input: "./file:foo?query#fragment",
				expected: ["./file:foo", "?query", "#fragment"],
			},
		];

		run(tests);
	});

	describe("parse identifier. `file:` URLs", () => {
		// Built from real paths, so the drive letter Windows needs is there
		const file = path.resolve(__dirname, "fixtures", "a.js");
		const spaced = path.resolve(__dirname, "fixtures", "a b.js");
		const url = pathToFileURL(file).href;

		/** @type {TestSuite[]} */
		const tests = [
			{
				input: url,
				expected: [file, "", ""],
			},
			{
				input: pathToFileURL(spaced).href,
				expected: [spaced, "", ""],
			},
			{
				input: `FILE:${url.slice("file:".length)}`,
				expected: [file, "", ""],
			},
			{
				// Node's URL parser normalizes a single slash to three
				input: `file:${url.slice("file://".length)}`,
				expected: [file, "", ""],
			},
		];

		run(tests);
	});

	describe("parse identifier. `file:` without a slash", () => {
		/** @type {TestSuite[]} */
		const tests = [
			{
				// Node reads this as `/a/b.js`; a request keeps its own meaning
				input: "file:a/b.js",
				expected: ["file:a/b.js", "", ""],
			},
		];

		run(tests);
	});

	describe("Resolver.parse() output shape", () => {
		// ParsePlugin manually assigns these fields instead of spreading
		// the parse() result (see lib/ParsePlugin.js). If parse() gains or
		// loses a field, this test will fail — update ParsePlugin to match.
		it("should return exactly the expected keys", () => {
			const resolver = createResolver({
				fileSystem: /** @type {import("../lib/Resolver").FileSystem} */ ({}),
			});
			const parsed = resolver.parse("foo");
			const keys = Object.keys(parsed).sort();
			assert.deepStrictEqual(keys, [
				"directory",
				"file",
				"fragment",
				"internal",
				"module",
				"query",
				"request",
			]);
		});
	});
});

describe("parseIdentifier with an invalid file: URL", () => {
	it("returns null", () => {
		assert.strictEqual(parseIdentifier("file://host/a.js"), null);
		assert.strictEqual(parseIdentifier("file:///a%2Fb.js"), null);
	});
});
