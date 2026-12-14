"use strict";

const assert = require("assert");

const path = require("path");
const { pathToFileURL } = require("url");
const fileURLToPath = require("../lib/util/fileURLToPath");
const { describe, it } = require("./_runner");

describe("fileURLToPath", () => {
	// Expected values are pinned literals (computed once from Node's reference
	// `url.fileURLToPath`) rather than computed at test time: the `{ windows }`
	// option only exists on Node >= 20.13/22.1 and is ignored by Bun and older
	// runtimes, so calling the runtime's own `fileURLToPath` here would compare
	// against host-platform output and fail spuriously.
	const posixCases = [
		["file:///", "/"],
		["file:///a/b/c", "/a/b/c"],
		["file:///a%20b/c", "/a b/c"],
		["file:///a/b%2Bc", "/a/b+c"],
		["file:///with%23hash/file.js", "/with#hash/file.js"],
		["file:///%E4%B8%AD%E6%96%87/x", "/中文/x"],
	];

	const windowsCases = [
		["file:///C:/foo", "C:\\foo"],
		["file:///C:/a%20b/c", "C:\\a b\\c"],
		["file:///c:/foo/bar.js", "c:\\foo\\bar.js"],
		["file://server/share/file.js", "\\\\server\\share\\file.js"],
		["file:///D:/%E4%B8%AD%E6%96%87/x", "D:\\中文\\x"],
	];

	describe("posix branch", () => {
		for (const [input, expected] of posixCases) {
			it(`converts ${input}`, () => {
				assert.strictEqual(fileURLToPath(input, { windows: false }), expected);
			});
		}
	});

	describe("windows branch", () => {
		for (const [input, expected] of windowsCases) {
			it(`converts ${input}`, () => {
				assert.strictEqual(fileURLToPath(input, { windows: true }), expected);
			});
		}
	});

	it("accepts a URL instance", () => {
		const url = new URL("file:///home/user/project");
		assert.strictEqual(
			fileURLToPath(url, { windows: false }),
			"/home/user/project",
		);
	});

	it("round-trips pathToFileURL on the host platform", () => {
		// Build a host-absolute path so the round-trip is correct on Windows
		// (drive letter) as well as POSIX, using the host-default platform branch.
		const pth = path.resolve("a b", "c");
		assert.strictEqual(fileURLToPath(pathToFileURL(pth)), pth);
	});

	it("throws for a non-file: scheme", () => {
		assert.throws(
			() => fileURLToPath("https://example.com/x"),
			(err) => err instanceof Error && err.message.includes("scheme file"),
		);
	});

	it("throws for an encoded slash in the posix branch", () => {
		assert.throws(
			() => fileURLToPath("file:///a%2fb", { windows: false }),
			/encoded \/ characters/,
		);
	});

	it("throws for an encoded backslash in the windows branch", () => {
		assert.throws(
			() => fileURLToPath("file:///C:/a%5cb", { windows: true }),
			/encoded \\ or \/ characters/,
		);
	});

	it("throws for a non-absolute windows drive path", () => {
		assert.throws(
			() => fileURLToPath("file:///foo", { windows: true }),
			(err) => err instanceof Error && err.message.includes("must be absolute"),
		);
	});

	it("throws for a windows root URL without a drive", () => {
		assert.throws(
			() => fileURLToPath("file:///", { windows: true }),
			(err) =>
				err instanceof TypeError && err.message.includes("must be absolute"),
		);
	});

	it("throws for a trailing percent sign in the windows branch", () => {
		assert.throws(
			() => fileURLToPath("file:///C:/a%", { windows: true }),
			(err) => err instanceof URIError,
		);
	});

	it("throws for a trailing percent sign in the posix branch", () => {
		assert.throws(
			() => fileURLToPath("file:///a%", { windows: false }),
			(err) => err instanceof URIError,
		);
	});

	it("throws for a posix host that is not empty", () => {
		assert.throws(
			() => fileURLToPath("file://host/x", { windows: false }),
			/host/,
		);
	});

	it("decodes a UNC path with an ASCII host in the windows branch", () => {
		assert.strictEqual(
			fileURLToPath("file://server/share/file.js", { windows: true }),
			"\\\\server\\share\\file.js",
		);
	});

	// cspell:ignore aagokeh dqo историк bcher bücher
	const uncHostCases = [
		["xn--h1aagokeh", "\\\\историк\\a"],
		["a.xn--ls8h", "\\\\a.💩\\a"],
		// an ASCII part before the last `-`
		["xn--bcher-kva", "\\\\bücher\\a"],
		// mapped to lowercase before decoding
		["XN--BCHER-KVA", "\\\\bücher\\a"],
		["Bücher", "\\\\bücher\\a"],
		["ＡＢＣ", "\\\\abc\\a"],
		// read as an IPv4 address
		["0", "\\\\0.0.0.0\\a"],
		// a code point no host may hold
		["a@b", "\\\\\\a"],
		// non-canonical punycode, which Node.js still decodes
		["xn---dqo34k", "\\\\䫔䖱\\a"],
		// decodes to U+0080, which UTS #46 refuses
		["xn--abc", "\\\\xn--abc\\a"],
		// decodes to the mapped `É`
		["xn--dca", "\\\\xn--dca\\a"],
		// decodes past U+10FFFF
		["xn--g4953g", "\\\\xn--g4953g\\a"],
		// ends inside a number
		["xn--9", "\\\\xn--9\\a"],
		// holds a character that isn't a punycode digit
		["xn--a-!", "\\\\xn--a-!\\a"],
	];

	/**
	 * Tells whether the running URL parser accepts a host, as `url.domainToUnicode()` asks it to.
	 * @param {string} hostname host
	 * @returns {boolean} true when the hostname setter takes it
	 */
	const parserAcceptsHost = (hostname) => {
		const url = new URL("ws://a");
		url.hostname = hostname;
		return url.hostname !== "a";
	};

	describe("decodes the host of a UNC path as Node.js 24 does", () => {
		for (const [hostname, expected] of uncHostCases) {
			it(`reads file://${hostname}/a`, () => {
				// a URL-like object, since only newer URL parsers accept some of these hosts
				const url = {
					href: `file://${hostname}/a`,
					protocol: "file:",
					hostname,
					pathname: "/a",
				};
				// like Node.js, a host the running URL parser refuses becomes empty
				assert.strictEqual(
					fileURLToPath(/** @type {URL} */ (/** @type {unknown} */ (url)), {
						windows: true,
					}),
					parserAcceptsHost(hostname) ? expected : "\\\\\\a",
				);
			});
		}
	});

	it("reads an href with dot segments as the URL parser does", () => {
		assert.strictEqual(
			fileURLToPath("file:///a/./b/../c", { windows: false }),
			"/a/c",
		);
	});

	const errorCases = [
		[
			"file:///a%2fb",
			false,
			"ERR_INVALID_FILE_URL_PATH",
			"File URL path must not include encoded / characters",
			"file:///a%2fb",
		],
		[
			"file:///C:/a%5cb",
			true,
			"ERR_INVALID_FILE_URL_PATH",
			"File URL path must not include encoded \\ or / characters",
			"file:///C:/a%5cb",
		],
		[
			"file:///foo",
			true,
			"ERR_INVALID_FILE_URL_PATH",
			"File URL path must be absolute",
			"file:///foo",
		],
		[
			"https://example.com/x",
			false,
			"ERR_INVALID_URL_SCHEME",
			"The URL must be of scheme file",
			undefined,
		],
		[
			"file://host/x",
			false,
			"ERR_INVALID_FILE_URL_HOST",
			`File URL host must be "localhost" or empty on ${process.platform}`,
			undefined,
		],
	];

	describe("throws the errors of Node.js", () => {
		for (const [input, windows, code, message, errorInput] of errorCases) {
			it(`throws ${code} for ${input}`, () => {
				assert.throws(
					() =>
						fileURLToPath(/** @type {string} */ (input), {
							windows: /** @type {boolean} */ (windows),
						}),
					(err) =>
						err instanceof TypeError &&
						/** @type {TypeError & { code: string }} */ (err).code === code &&
						err.message === message &&
						/** @type {TypeError & { input?: string }} */ (err).input ===
							errorInput,
				);
			});
		}
	});

	const receivedCases = [
		[undefined, "undefined"],
		[null, "null"],
		[1, "type number (1)"],
		[-0, "type number (-0)"],
		[BigInt(2), "type bigint (2n)"],
		[true, "type boolean (true)"],
		[Symbol("s"), "type symbol (Symbol(s))"],
		[function named() {}, "function named"],
		[{ href: "file:///a" }, "an instance of Object"],
		[Object.create(null), "[Object: null prototype] {}"],
		[Object.assign(Object.create(null), { a: 1 }), "[Object: null prototype]"],
		[{ constructor: "x" }, "[Object]"],
		[{ constructor: { name: "" } }, "[Object]"],
		[new (class {})(), "{}"],
	];

	describe("refuses a value that is no URL as Node.js does", () => {
		for (const [value, received] of receivedCases) {
			it(`describes ${received}`, () => {
				assert.throws(
					() =>
						fileURLToPath(/** @type {URL} */ (/** @type {unknown} */ (value))),
					(err) =>
						err instanceof TypeError &&
						/** @type {TypeError & { code: string }} */ (err).code ===
							"ERR_INVALID_ARG_TYPE" &&
						err.message ===
							`The "path" argument must be of type string or an instance of URL. Received ${received}`,
				);
			});
		}
	});
});
