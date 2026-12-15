/*
	MIT License https://www.opensource.org/licenses/mit-license.php
*/

"use strict";

// A port of `url.fileURLToPath` of Node.js 24 that needs no Node.js built-in, so the
// resolver also runs in browsers; it throws the same errors with the same codes.

const COLON = 58;
const SLASH_GLOBAL_REGEXP = /\//g;
const HAS_PROCESS = typeof process !== "undefined";
const IS_WINDOWS = HAS_PROCESS && process.platform === "win32";

/**
 * @param {number} code character code
 * @returns {boolean} true for an ASCII letter
 */
const isDriveLetter = (code) =>
	(code >= 65 && code <= 90) || (code >= 97 && code <= 122);

/**
 * Creates a `TypeError` carrying the `code` Node.js gives the same failure.
 * @param {string} code error code, such as `ERR_INVALID_ARG_TYPE`
 * @param {string} message error message
 * @returns {TypeError & { code: string }} the error
 */
const createTypeError = (code, message) => {
	const error = /** @type {TypeError & { code: string }} */ (
		new TypeError(message)
	);
	error.code = code;
	return error;
};

/**
 * Describes a value of the wrong type as the messages of Node.js do.
 * @param {unknown} value value that was received
 * @returns {string} description, such as `type number (1)`
 */
const describeReceived = (value) => {
	if (value === null || value === undefined) return String(value);
	switch (typeof value) {
		case "bigint":
			return `type bigint (${value}n)`;
		case "number":
			return `type number (${Object.is(value, -0) ? "-0" : value})`;
		case "boolean":
		case "symbol":
			return `type ${typeof value} (${String(value)})`;
		case "function":
			return `function ${value.name}`;
	}
	/** @type {{ constructor?: { name?: unknown } | null }} */
	const object = value;
	// WHY: `constructor` can be any value, so Node.js reads a non-empty string `name`
	// or falls back to `util.inspect(value, { depth: -1 })`, which this follows
	const owner = object.constructor;
	const name = owner ? owner.name : undefined;
	if (typeof name === "string" && name !== "") return `an instance of ${name}`;
	const prefix =
		Object.getPrototypeOf(value) === null ? "[Object: null prototype]" : "";
	if (Object.keys(value).length === 0) return prefix ? `${prefix} {}` : "{}";
	return prefix || "[Object]";
};

const PUNYCODE_BASE = 36;
const PUNYCODE_T_MIN = 1;
const PUNYCODE_T_MAX = 26;

/**
 * Scales a punycode delta into the next bias, as RFC 3492 section 6.1 defines.
 * @param {number} delta delta to adapt
 * @param {number} pointCount code points decoded so far
 * @param {boolean} first whether this is the first delta
 * @returns {number} new bias
 */
const adaptPunycodeBias = (delta, pointCount, first) => {
	let scaled = first ? Math.floor(delta / 700) : delta >> 1;
	scaled += Math.floor(scaled / pointCount);
	let k = 0;
	while (scaled > ((PUNYCODE_BASE - PUNYCODE_T_MIN) * PUNYCODE_T_MAX) >> 1) {
		scaled = Math.floor(scaled / (PUNYCODE_BASE - PUNYCODE_T_MIN));
		k += PUNYCODE_BASE;
	}
	return (
		k +
		Math.floor(((PUNYCODE_BASE - PUNYCODE_T_MIN + 1) * scaled) / (scaled + 38))
	);
};

/**
 * Decodes the punycode of an `xn--` label, as RFC 3492 section 6.2 defines.
 * @param {string} encoded lowercase label without its `xn--` prefix, as the host parser returns it
 * @returns {string | undefined} decoded label, `undefined` when it isn't valid punycode
 */
const decodePunycode = (encoded) => {
	/** @type {number[]} */
	const output = [];
	const delimiter = encoded.lastIndexOf("-");
	for (let index = 0; index < delimiter; index++) {
		output.push(encoded.charCodeAt(index));
	}
	let point = 128;
	let bias = 72;
	let i = 0;
	for (let index = delimiter + 1; index < encoded.length;) {
		const previous = i;
		let weight = 1;
		for (let k = PUNYCODE_BASE; ; k += PUNYCODE_BASE) {
			if (index >= encoded.length) return undefined;
			const code = encoded.charCodeAt(index++);
			const digit =
				code >= 48 && code <= 57
					? code - 22
					: code >= 97 && code <= 122
						? code - 97
						: PUNYCODE_BASE;
			if (digit >= PUNYCODE_BASE) return undefined;
			i += digit * weight;
			const threshold =
				k <= bias
					? PUNYCODE_T_MIN
					: k >= bias + PUNYCODE_T_MAX
						? PUNYCODE_T_MAX
						: k - bias;
			if (digit < threshold) break;
			weight *= PUNYCODE_BASE - threshold;
		}
		const count = output.length + 1;
		bias = adaptPunycodeBias(i - previous, count, previous === 0);
		point += Math.floor(i / count);
		if (point > 0x10ffff) return undefined;
		i %= count;
		output.splice(i++, 0, point);
	}
	return String.fromCodePoint(...output);
};

/**
 * Tells whether UTS #46 accepts a decoded label, by letting the URL parser encode it again.
 * An accepted label encodes to an `xn--` label that decodes back to the same text.
 * @param {string} label decoded label
 * @returns {boolean} true when the label is valid
 */
const isValidUnicodeLabel = (label) => {
	/** @type {string} */
	let hostname;
	try {
		hostname = new URL(`http://${label}/`).hostname;
	} catch (_err) {
		return false;
	}
	return (
		hostname.startsWith("xn--") &&
		!hostname.includes(".") &&
		decodePunycode(hostname.slice(4)) === label
	);
};

/**
 * Decodes the labels of a host to Unicode, as `url.domainToUnicode()` does: the host parser maps
 * the host first (lowercase, UTS #46, IPv4) and a host it refuses becomes empty.
 * @param {string} hostname host
 * @returns {string} host with its labels in Unicode
 */
const hostToUnicode = (hostname) => {
	// WHY: the setter keeps the old host when it refuses one, so two URLs that
	// start with different hosts tell a refused host from an accepted one
	const first = new URL("ws://a");
	const second = new URL("ws://b");
	first.hostname = hostname;
	second.hostname = hostname;
	const mapped = first.hostname;
	if (mapped !== second.hostname) return "";
	if (!mapped.includes("xn--")) return mapped;
	return mapped
		.split(".")
		.map((label) => {
			if (!label.startsWith("xn--")) return label;
			const decoded = decodePunycode(label.slice(4));
			// like Node.js 24, an invalid label stays as it is
			return decoded !== undefined && isValidUnicodeLabel(decoded)
				? decoded
				: label;
		})
		.join(".");
};

// WHY: the URL parser returns such an href unchanged, so its path is the text after
// `file://`; a space, `\`, `|`, `?`, `#` or a fourth `/` would be rewritten.
const PARSED_UNCHANGED_FILE_URL_REGEXP =
	/^file:\/\/\/(?!\/)[\w\-.~!$&'()*+,;=:@/%]*$/;
// `.` and `..` segments, which the URL parser removes
const DOT_SEGMENT_REGEXP = /\/\.\.?(?:\/|$)|%2e/i;

/**
 * Creates the error Node.js throws for a `file:` URL whose path names no file of this platform.
 * @param {string} message error message
 * @param {string} href the URL
 * @returns {TypeError & { code: string, input: string }} the error
 */
const createFileUrlPathError = (message, href) => {
	const error =
		/** @type {TypeError & { code: string, input: string }} */
		(createTypeError("ERR_INVALID_FILE_URL_PATH", message));
	error.input = href;
	return error;
};

/**
 * Tells whether a value is a URL as Node.js checks it, which also accepts the `URL` of another realm.
 * @param {unknown} value value to check, of any type
 * @returns {value is URL} true for a URL
 */
const isUrl = (value) => {
	if (!value) return false;
	/** @type {{ href?: string, protocol?: string, auth?: unknown, path?: unknown }} */
	const object = value;
	return Boolean(
		object.href &&
		object.protocol &&
		object.auth === undefined &&
		object.path === undefined,
	);
};

/**
 * Converts a `file:` URL to a path as `url.fileURLToPath()` does.
 * @param {string | URL} fileUrl `file:` URL to convert
 * @param {{ windows?: boolean }=} options whether to return a Windows path
 * @returns {string} absolute path
 */
const fileURLToPath = (fileUrl, options) => {
	let hostname = "";
	/** @type {string} */
	let pathname;
	/** @type {string} */
	let href;
	if (
		typeof fileUrl === "string" &&
		PARSED_UNCHANGED_FILE_URL_REGEXP.test(fileUrl) &&
		!DOT_SEGMENT_REGEXP.test(fileUrl)
	) {
		pathname = fileUrl.slice(7);
		href = fileUrl;
	} else {
		const url = typeof fileUrl === "string" ? new URL(fileUrl) : fileUrl;
		if (!isUrl(url)) {
			throw createTypeError(
				"ERR_INVALID_ARG_TYPE",
				`The "path" argument must be of type string or an instance of URL. Received ${describeReceived(
					url,
				)}`,
			);
		}
		if (url.protocol !== "file:") {
			throw createTypeError(
				"ERR_INVALID_URL_SCHEME",
				"The URL must be of scheme file",
			);
		}
		// Chromium keeps a `localhost` host that the URL standard, as Node.js follows it, empties
		if (url.hostname !== "localhost") hostname = url.hostname;
		pathname = url.pathname;
		href = url.href;
	}
	const windows =
		options !== undefined && options.windows !== undefined
			? options.windows
			: IS_WINDOWS;
	if (!windows) {
		if (hostname !== "") {
			throw createTypeError(
				"ERR_INVALID_FILE_URL_HOST",
				`File URL host must be "localhost" or empty${
					HAS_PROCESS ? ` on ${process.platform}` : ""
				}`,
			);
		}
		if (!pathname.includes("%")) return pathname;
		if (/%2f/i.test(pathname)) {
			throw createFileUrlPathError(
				"File URL path must not include encoded / characters",
				href,
			);
		}
		return decodeURIComponent(pathname);
	}
	const escaped = pathname.includes("%");
	if (escaped && /%(?:2f|5c)/i.test(pathname)) {
		throw createFileUrlPathError(
			"File URL path must not include encoded \\ or / characters",
			href,
		);
	}
	pathname = pathname.replace(SLASH_GLOBAL_REGEXP, "\\");
	if (escaped) pathname = decodeURIComponent(pathname);
	if (hostname !== "") return `\\\\${hostToUnicode(hostname)}${pathname}`;
	if (
		pathname.charCodeAt(2) !== COLON ||
		!isDriveLetter(pathname.charCodeAt(1))
	) {
		throw createFileUrlPathError("File URL path must be absolute", href);
	}
	return pathname.slice(1);
};

module.exports = fileURLToPath;
