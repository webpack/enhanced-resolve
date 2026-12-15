"use strict";

const assert = require("assert");

const nodePath = require("path");
const nodePathPort = require("../lib/util/node-path");
const { describe, it } = require("./_runner");

// The resolver's own `path` functions must behave exactly like Node's `path`.
// Parity is asserted directly against Node's real module.
describe("node-path", () => {
	const posixCases = [
		"",
		".",
		"..",
		"/",
		"//",
		"///",
		"/foo/bar",
		"/foo/bar/",
		"foo/bar",
		"foo/./bar",
		"foo/../bar",
		"foo/bar/..",
		"../../foo",
		"/foo/../../bar",
		"/a//b////c/d/../e",
		"./foo/bar/",
		"foo/bar/baz.js",
		"a/b/c/../../../../d",
		"/..",
		"/../..",
		"./",
		"../",
		"...",
		"/...//",
		".hidden/file",
		"a/b/./././c",
		"/a/b/c/../../..",
		"/a/b/c/../../../..",
		"node_modules/pkg/index.js",
		"//a",
	];

	const win32Cases = [
		"",
		".",
		"\\",
		"\\\\",
		"C:\\foo\\bar",
		"C:\\foo\\..\\bar",
		"C:/foo/bar",
		"c:\\a\\b\\..\\c",
		"\\foo\\bar",
		"\\\\server\\share\\file",
		"\\\\server\\share\\dir\\..\\file",
		"\\\\server\\share",
		"\\\\server\\share\\",
		"C:foo\\bar",
		"C:",
		"C:.",
		"C:..\\foo",
		"C:\\foo\\bar\\",
		"foo\\bar\\..\\baz",
		"foo/bar\\baz",
		"C:\\a\\b\\..\\..\\..\\c",
		"\\\\server\\share\\a\\..\\..\\b",
		"C:\\\\\\foo",
		"\\\\?\\C:\\foo",
		"\\\\?\\C:\\foo\\bar",
		"/",
		"foo",
	];

	// DOS device paths and the CVE-2024-36139 colon-segment guard are Node 22+
	// behaviors, so they're pinned to literal expected values (computed from
	// Node 22) rather than compared to the runtime's `path`, which may be older
	// (e.g. bun lacks the `.\\` colon guard).
	const win32Pinned = [
		["\\\\.\\", "\\"],
		["\\\\?\\", "\\?\\"],
		["\\\\.\\pipe\\a\\..\\b", "\\\\.\\pipe\\b"],
		["\\\\?\\C:\\foo\\..\\bar", "\\\\?\\C:\\bar"],
		["\\\\?\\C:\\foo\\", "\\\\?\\C:\\foo\\"],
		[
			"\\\\?\\UNC\\server\\share\\dir\\..\\file",
			"\\\\?\\UNC\\server\\share\\file",
		],
		["a/C:", ".\\a\\C:"],
		["../C:", ".\\..\\C:"],
		["foo\\bar:baz", "foo\\bar:baz"],
		["./c:x", ".\\c:x"],
		["\\\\.\\COM1:", "\\\\?\\COM1:\\"],
		["CON", "CON"],
		["COM1:", ".\\COM1:."],
	];

	describe("posix.normalize", () => {
		for (const input of posixCases) {
			it(`matches Node for ${JSON.stringify(input)}`, () => {
				assert.strictEqual(
					nodePathPort.posix.normalize(input),
					nodePath.posix.normalize(input),
				);
			});
		}
	});

	describe("win32.normalize", () => {
		for (const input of win32Cases) {
			it(`matches Node for ${JSON.stringify(input)}`, () => {
				assert.strictEqual(
					nodePathPort.win32.normalize(input),
					nodePath.win32.normalize(input),
				);
			});
		}
	});

	describe("win32.normalize device paths and colon guard (pinned to Node 22)", () => {
		for (const [input, expected] of win32Pinned) {
			it(`normalizes ${JSON.stringify(input)}`, () => {
				assert.strictEqual(nodePathPort.win32.normalize(input), expected);
			});
		}
	});

	describe("posix.dirname", () => {
		for (const input of posixCases) {
			it(`matches Node for ${JSON.stringify(input)}`, () => {
				assert.strictEqual(
					nodePathPort.posix.dirname(input),
					nodePath.posix.dirname(input),
				);
			});
		}
	});

	describe("win32.dirname", () => {
		for (const input of win32Cases) {
			it(`matches Node for ${JSON.stringify(input)}`, () => {
				assert.strictEqual(
					nodePathPort.win32.dirname(input),
					nodePath.win32.dirname(input),
				);
			});
		}
	});

	describe("basename", () => {
		/** @type {[string, string?][]} */
		const cases = [
			["/foo/bar/baz.js"],
			["/foo/bar/baz.js", ".js"],
			["/foo/bar/"],
			["foo.js", ".js"],
			["foo.js", ".ts"],
			["/"],
			[""],
			["index"],
			["a/b/c.test.js", ".js"],
			["foo.js", "foo.js"],
			["/a/foo.js", "foo.js"],
			["/a/b/", "b"],
			["/a/xb", "ab"],
			["a/b//", "b"],
			["aaa", "a"],
			["/b", "ab"],
			// a drive, which only windows reads as a root
			["C:/foo/bar.js", ".js"],
			["C:"],
			["C:foo"],
			["c:/"],
		];
		for (const [input, suffix] of cases) {
			it(`matches Node for ${JSON.stringify(input)} / ${JSON.stringify(suffix)}`, () => {
				assert.strictEqual(
					nodePathPort.posix.basename(input, suffix),
					nodePath.posix.basename(input, suffix),
				);
				const windowsInput = input.replace(/\//g, "\\");
				assert.strictEqual(
					nodePathPort.win32.basename(windowsInput, suffix),
					nodePath.win32.basename(windowsInput, suffix),
				);
			});
		}
	});
});
