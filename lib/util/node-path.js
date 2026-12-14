/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Alexander Akait @alexander-akait
*/

"use strict";

// The subset of Node's `path` the resolver uses, for every runtime: the results match
// Node.js 24, Windows device and reserved names included, on every host and in browsers.
// Inputs are always strings here, so Node's argument type checks are left out.

const SLASH = 47;
const BACKSLASH = 92;
const DOT = 46;
const COLON = 58;

/**
 * Tells whether a character code separates Windows path segments.
 * @param {number} code character code
 * @returns {boolean} true for `/` and `\`
 */
const isWin32Separator = (code) => code === SLASH || code === BACKSLASH;

/**
 * Tells whether a character code is an ASCII letter, which can name a Windows drive.
 * @param {number} code character code
 * @returns {boolean} true for `A` to `Z` and `a` to `z`
 */
const isDriveLetter = (code) =>
	(code >= 65 && code <= 90) || (code >= 97 && code <= 122);

const WINDOWS_RESERVED_NAMES = new Set([
	"CON",
	"PRN",
	"AUX",
	"NUL",
	"COM1",
	"COM2",
	"COM3",
	"COM4",
	"COM5",
	"COM6",
	"COM7",
	"COM8",
	"COM9",
	"LPT1",
	"LPT2",
	"LPT3",
	"LPT4",
	"LPT5",
	"LPT6",
	"LPT7",
	"LPT8",
	"LPT9",
	"COM\u00B9",
	"COM\u00B2",
	"COM\u00B3",
	"LPT\u00B9",
	"LPT\u00B2",
	"LPT\u00B3",
]);

/**
 * Tells whether the part of a path before its first `:` is a Windows reserved device name, as Node.js 22 checks it.
 * Like Node.js, a `colonIndex` of -1 reads the path without its last character.
 * @param {string} path path to read
 * @param {number} colonIndex index of the first `:`, or -1
 * @returns {boolean} true for a name such as `CON`, `nul` or `COM1`
 */
const isWindowsReservedName = (path, colonIndex) => {
	const end = colonIndex === -1 ? path.length - 1 : colonIndex;
	if (end !== 3 && end !== 4) return false;
	return WINDOWS_RESERVED_NAMES.has(path.slice(0, end).toUpperCase());
};

// a POSIX path without these is already normalized
const DENORMALIZED_REGEXP = /\/\/|(?:^|\/)\.\.?(?:\/|$)/;
// WHY: a `/`, `\\`, `.` or `..` segment needs normalizing; a `:` names a drive,
// a device or a reserved name, which resolve by rules of their own.
const WIN32_DENORMALIZED_REGEXP = /\/|\\\\|(?:^|\\)\.\.?(?:\\|$)/;
const SLASH_GLOBAL_REGEXP = /\//g;

/**
 * Replaces every `/` with `\`.
 * @param {string} path path to convert
 * @returns {string} path with backslashes only
 */
const toBackslashes = (path) =>
	path.includes("/") ? path.replace(SLASH_GLOBAL_REGEXP, "\\") : path;

/**
 * Normalizes the segments of a path that uses one separator: drops empty and `.` segments and applies `..`.
 * @param {string} path path to normalize
 * @param {boolean} allowAboveRoot keep a leading `..` that has nothing left to remove
 * @param {number} separator character code of the separator, `/` or `\`
 * @returns {string} segments joined with the separator, without a leading or trailing one
 */
const normalizeSegments = (path, allowAboveRoot, separator) => {
	const sep = separator === SLASH ? "/" : "\\";
	let result = "";
	// segments in `result` that a `..` can remove, every one but a leading `..`
	let removable = 0;
	// kept segments not yet in `result`: one run of `path`, copied in a single slice
	let runStart = -1;
	let runEnd = -1;
	let start = 0;
	for (let index = 0; index <= path.length; index++) {
		if (index < path.length && path.charCodeAt(index) !== separator) continue;
		const size = index - start;
		if (size === 0 || (size === 1 && path.charCodeAt(start) === DOT)) {
			// empty or `.` segment
		} else if (
			size === 2 &&
			path.charCodeAt(start) === DOT &&
			path.charCodeAt(start + 1) === DOT
		) {
			if (runStart !== -1) {
				const run = path.slice(runStart, runEnd);
				result = result === "" ? run : `${result}${sep}${run}`;
				runStart = -1;
			}
			if (removable > 0) {
				const cut = result.lastIndexOf(sep);
				result = cut === -1 ? "" : result.slice(0, cut);
				removable--;
			} else if (allowAboveRoot) {
				result = result === "" ? ".." : `${result}${sep}..`;
			}
		} else {
			if (runStart === -1) {
				runStart = start;
			} else if (runEnd !== start - 1) {
				const run = path.slice(runStart, runEnd);
				result = result === "" ? run : `${result}${sep}${run}`;
				runStart = start;
			}
			runEnd = index;
			removable++;
		}
		start = index + 1;
	}
	if (runStart !== -1) {
		const run = path.slice(runStart, runEnd);
		result = result === "" ? run : `${result}${sep}${run}`;
	}
	return result;
};

/**
 * Normalizes a non-empty path that has a `//`, `.` or `..` segment.
 * @param {string} path path to normalize
 * @returns {string} normalized path
 */
const normalizePosixPath = (path) => {
	const isAbsolute = path.charCodeAt(0) === SLASH;
	const trailingSeparator = path.charCodeAt(path.length - 1) === SLASH;
	const normalized = normalizeSegments(path, !isAbsolute, SLASH);
	if (normalized === "") {
		if (isAbsolute) return "/";
		return trailingSeparator ? "./" : ".";
	}
	const withTrailing = trailingSeparator ? `${normalized}/` : normalized;
	return isAbsolute ? `/${withTrailing}` : withTrailing;
};

/**
 * Normalizes a path as `path.posix.normalize()` does.
 * @param {string} path path to normalize
 * @returns {string} normalized path
 */
const posixNormalize = (path) => {
	if (path === "") return ".";
	return DENORMALIZED_REGEXP.test(path) ? normalizePosixPath(path) : path;
};

/**
 * Returns the end of the last segment, past any trailing separators.
 * @param {string} path path to read
 * @param {number} start first index that may hold the segment
 * @param {boolean} windows whether `\` also separates segments
 * @returns {number} index after the last non-separator character, `start` when there is none
 */
const lastSegmentEnd = (path, start, windows) => {
	let end = path.length;
	while (end > start) {
		const code = path.charCodeAt(end - 1);
		if (code !== SLASH && !(windows && code === BACKSLASH)) break;
		end--;
	}
	return end;
};

/**
 * Returns the start of the segment that ends at `end`.
 * @param {string} path path to read
 * @param {number} start first index that may hold the segment
 * @param {number} end end of the segment
 * @param {boolean} windows whether `\` also separates segments
 * @returns {number} index of the first character of the segment
 */
const segmentStart = (path, start, end, windows) => {
	let index = end;
	while (index > start) {
		const code = path.charCodeAt(index - 1);
		if (code === SLASH || (windows && code === BACKSLASH)) break;
		index--;
	}
	return index;
};

/**
 * Returns the directory of a path as `path.posix.dirname()` does.
 * @param {string} path path to read
 * @returns {string} directory
 */
const posixDirname = (path) => {
	if (path === "") return ".";
	const hasRoot = path.charCodeAt(0) === SLASH;
	const end = lastSegmentEnd(path, 0, false);
	const separator = end === 0 ? -1 : path.lastIndexOf("/", end - 1);
	if (separator <= 0) return hasRoot ? "/" : ".";
	// like Node.js, `//a` keeps both leading separators and `a//b` keeps one of the two
	if (separator === 1 && hasRoot) return "//";
	return path.slice(0, separator);
};

/**
 * Returns the last segment of a path without `suffix`, scanning from the end as Node.js does.
 * With a suffix, a path of only separators is kept as it is.
 * @param {string} path path to read
 * @param {string | undefined} suffix suffix to remove, such as an extension
 * @param {number} start first index that may hold the segment
 * @param {boolean} windows whether `\` also separates segments
 * @returns {string} last segment
 */
const basenameFrom = (path, suffix, start, windows) => {
	if (suffix === undefined || suffix === "" || suffix.length > path.length) {
		const end = lastSegmentEnd(path, start, windows);
		return path.slice(segmentStart(path, start, end, windows), end);
	}
	if (suffix === path) return "";
	let first = start;
	let end = -1;
	let suffixIndex = suffix.length - 1;
	let segmentEnd = -1;
	for (let index = path.length - 1; index >= start; index--) {
		const code = path.charCodeAt(index);
		if (code === SLASH || (windows && code === BACKSLASH)) {
			if (segmentEnd !== -1) {
				first = index + 1;
				break;
			}
			continue;
		}
		if (segmentEnd === -1) segmentEnd = index + 1;
		if (suffixIndex >= 0) {
			if (code === suffix.charCodeAt(suffixIndex)) {
				if (--suffixIndex === -1) end = index;
			} else {
				suffixIndex = -1;
				end = segmentEnd;
			}
		}
	}
	if (first === end) end = segmentEnd;
	else if (end === -1) end = path.length;
	return path.slice(first, end);
};

/**
 * Returns the last segment of a path as `path.posix.basename()` does.
 * @param {string} path path to read
 * @param {string=} suffix suffix to remove, such as an extension
 * @returns {string} last segment
 */
const posixBasename = (path, suffix) => basenameFrom(path, suffix, 0, false);

/**
 * Tells whether a path starts with a drive such as `C:`.
 * @param {string} path path to read
 * @returns {boolean} true when the path starts with a letter and `:`
 */
const hasDrive = (path) =>
	path.length >= 2 &&
	path.charCodeAt(1) === COLON &&
	isDriveLetter(path.charCodeAt(0));

/**
 * Finds a UNC root such as `\\server\share`, as Node.js does.
 * @param {string} path path starting with two separators
 * @returns {{ server: string, shareStart: number, shareEnd: number } | undefined} the root, or `undefined`
 */
const matchUncRoot = (path) => {
	const { length } = path;
	let index = 2;
	while (index < length && !isWin32Separator(path.charCodeAt(index))) index++;
	if (index === length || index === 2) return undefined;
	const server = path.slice(2, index);
	const separatorsStart = index;
	while (index < length && isWin32Separator(path.charCodeAt(index))) index++;
	if (index === length || index === separatorsStart) return undefined;
	const shareStart = index;
	while (index < length && !isWin32Separator(path.charCodeAt(index))) index++;
	return { server, shareStart, shareEnd: index };
};

/**
 * Finds the end of a UNC root such as `\\server\share` without reading its parts.
 * @param {string} path path starting with two separators
 * @returns {number} index after the share name, or -1 without a UNC root
 */
const uncShareEnd = (path) => {
	const { length } = path;
	let index = 2;
	while (index < length && !isWin32Separator(path.charCodeAt(index))) index++;
	if (index === length || index === 2) return -1;
	const separatorsStart = index;
	while (index < length && isWin32Separator(path.charCodeAt(index))) index++;
	if (index === length || index === separatorsStart) return -1;
	while (index < length && !isWin32Separator(path.charCodeAt(index))) index++;
	return index;
};

/**
 * Normalizes a path as `path.win32.normalize()` of Node.js 22 does.
 * @param {string} path path to normalize
 * @returns {string} normalized path
 */
const win32Normalize = (path) => {
	const { length } = path;
	if (length === 0) return ".";
	if (
		path.charCodeAt(1) === COLON &&
		path.charCodeAt(2) === BACKSLASH &&
		isDriveLetter(path.charCodeAt(0)) &&
		!path.includes(":", 2) &&
		!WIN32_DENORMALIZED_REGEXP.test(path)
	) {
		return path;
	}
	const code = path.charCodeAt(0);
	if (length === 1) return code === SLASH ? "\\" : path;
	let rootEnd = 0;
	/** @type {string | undefined} */
	let device;
	let isAbsolute = false;
	if (isWin32Separator(code)) {
		isAbsolute = true;
		if (isWin32Separator(path.charCodeAt(1))) {
			const unc = matchUncRoot(path);
			if (unc !== undefined) {
				const { server, shareStart, shareEnd } = unc;
				if (server === "." || server === "?") {
					// a device root such as `\\.\PHYSICALDRIVE0`
					device = `\\\\${server}`;
					rootEnd = 4;
					const colonIndex = path.indexOf(":");
					const possibleDevice = path.slice(4, colonIndex + 1);
					if (
						isWindowsReservedName(possibleDevice, possibleDevice.length - 1)
					) {
						device = `\\\\?\\${possibleDevice}`;
						rootEnd = 4 + possibleDevice.length;
					}
				} else if (shareEnd === length) {
					return `\\\\${server}\\${path.slice(shareStart)}\\`;
				} else {
					device = `\\\\${server}\\${path.slice(shareStart, shareEnd)}`;
					rootEnd = shareEnd;
				}
			}
		} else {
			rootEnd = 1;
		}
	} else {
		const colonIndex = path.indexOf(":");
		if (colonIndex > 0) {
			if (colonIndex === 1 && isDriveLetter(code)) {
				device = path.slice(0, 2);
				rootEnd = 2;
				if (length > 2 && isWin32Separator(path.charCodeAt(2))) {
					isAbsolute = true;
					rootEnd = 3;
				}
			} else if (isWindowsReservedName(path, colonIndex)) {
				device = path.slice(0, colonIndex + 1);
				rootEnd = colonIndex + 1;
			}
		}
	}
	let tail =
		rootEnd < length
			? normalizeSegments(
					toBackslashes(path.slice(rootEnd)),
					!isAbsolute,
					BACKSLASH,
				)
			: "";
	if (tail.length === 0 && !isAbsolute) tail = ".";
	if (tail.length > 0 && isWin32Separator(path.charCodeAt(length - 1))) {
		tail += "\\";
	}
	if (!isAbsolute && device === undefined && path.includes(":")) {
		// WHY: a relative tail such as `C:` would read as a drive (CVE-2024-36139),
		// so Node.js 22 prefixes `.\` to it and to any tail with a `:` that ends a
		// segment; we match it so the same input gives the same path everywhere.
		if (hasDrive(tail)) return `.\\${tail}`;
		let index = path.indexOf(":");
		do {
			if (
				index === length - 1 ||
				isWin32Separator(path.charCodeAt(index + 1))
			) {
				return `.\\${tail}`;
			}
		} while ((index = path.indexOf(":", index + 1)) !== -1);
	}
	if (isWindowsReservedName(path, path.indexOf(":"))) {
		return `.\\${device === undefined ? "" : device}${tail}`;
	}
	if (device === undefined) return isAbsolute ? `\\${tail}` : tail;
	return isAbsolute ? `${device}\\${tail}` : `${device}${tail}`;
};

/**
 * Returns the directory of a path as `path.win32.dirname()` does.
 * @param {string} path path to read
 * @returns {string} directory
 */
const win32Dirname = (path) => {
	const { length } = path;
	if (length === 0) return ".";
	const code = path.charCodeAt(0);
	if (length === 1) return isWin32Separator(code) ? path : ".";
	let rootEnd = -1;
	let offset = 0;
	if (isWin32Separator(code)) {
		rootEnd = offset = 1;
		if (isWin32Separator(path.charCodeAt(1))) {
			const shareEnd = uncShareEnd(path);
			if (shareEnd === length) return path;
			if (shareEnd !== -1) rootEnd = offset = shareEnd + 1;
		}
	} else if (path.charCodeAt(1) === COLON && isDriveLetter(code)) {
		rootEnd = offset =
			length > 2 && isWin32Separator(path.charCodeAt(2)) ? 3 : 2;
	}
	// one backward scan: trailing separators, then the last segment
	let inSegment = false;
	for (let index = length - 1; index >= offset; index--) {
		if (isWin32Separator(path.charCodeAt(index))) {
			if (inSegment) return path.slice(0, index);
		} else {
			inSegment = true;
		}
	}
	return rootEnd === -1 ? "." : path.slice(0, rootEnd);
};

/**
 * Returns the last segment of a path as `path.win32.basename()` does.
 * @param {string} path path to read
 * @param {string=} suffix suffix to remove, such as an extension
 * @returns {string} last segment
 */
const win32Basename = (path, suffix) =>
	basenameFrom(path, suffix, hasDrive(path) ? 2 : 0, true);

module.exports = {
	posix: {
		basename: posixBasename,
		dirname: posixDirname,
		normalize: posixNormalize,
	},
	win32: {
		basename: win32Basename,
		dirname: win32Dirname,
		normalize: win32Normalize,
	},
};
