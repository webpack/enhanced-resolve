/*
	MIT License https://www.opensource.org/licenses/mit-license.php
*/

"use strict";

const { isWindowsPath } = require("./path");

/** @import Resolver from "../Resolver.js" */

/**
 * Which directories a tsconfig.json applies to.
 * @typedef {object} TsconfigFiles
 * @property {string} root directory of the config, without a trailing separator
 * @property {boolean} windows whether `root` is a Windows path
 * @property {RegExp} include matches the directories it includes
 * @property {RegExp | null} exclude matches the directories it excludes
 */

const DEFAULT_INCLUDE = ["**/*"];

const TRAILING_SEPARATORS_RE = /[/\\]+$/;
const BACKSLASH_RE = /\\/g;
const SPECIAL_CHARS_RE = /[\\^$.|+()[\]{}*?]/g;

// Like tsc, a last segment without a wildcard or an extension is a directory
const FILE_SEGMENT_RE = /[.*?]/;
// Selects files by nothing but their extension. Any other file name says
// nothing about the rest of the directory.
const ANY_FILE_RE = /^\*(?:\.(?:\*|(?!json$)\w+))?$/;

// Like tsc, wildcards don't match these unless a pattern names them
const NOT_PACKAGES =
	"(?!(?:node_modules|bower_components|jspm_packages)(?:/|$))";
const NOT_HIDDEN = "(?!\\.)";

const WILDCARD_RE = /[*?]/;

/**
 * @param {unknown} value a list in a tsconfig.json
 * @returns {string[] | undefined} its strings, `undefined` when it isn't a list
 */
const toPatterns = (value) =>
	Array.isArray(value)
		? value.filter((item) => typeof item === "string" && item !== "")
		: undefined;

/**
 * @param {string[]} segments segments of a directory pattern
 * @param {boolean} guarded whether wildcards leave out packages and hidden directories
 * @returns {string} source of a regular expression
 */
const toSource = (segments, guarded) => {
	// The first segment is the root: empty on POSIX, a drive on Windows
	let source = segments[0].replace(SPECIAL_CHARS_RE, "\\$&");
	for (let i = 1; i < segments.length; i++) {
		const segment = segments[i];
		if (segment === "**") {
			source += `(?:/${guarded ? NOT_HIDDEN + NOT_PACKAGES : ""}[^/]+)*?`;
			continue;
		}
		source += "/";
		if (guarded && WILDCARD_RE.test(segment)) {
			if (WILDCARD_RE.test(segment[0])) source += NOT_HIDDEN;
			source += NOT_PACKAGES;
		}
		source += segment.replace(SPECIAL_CHARS_RE, (char) =>
			char === "*" ? "[^/]*" : char === "?" ? "[^/]" : `\\${char}`,
		);
	}
	return source;
};

/**
 * Find the directories a config includes. The resolver knows the directory a
 * request comes from and not the file, so only patterns that take every file of
 * a directory count: "src" does, "src/*.test.ts" and `files` don't.
 * @param {Resolver} resolver resolver instance
 * @param {string} configDir directory of the config
 * @param {{ files?: unknown, include?: unknown, exclude?: unknown, compilerOptions?: { outDir?: unknown, declarationDir?: unknown } }} config the config
 * @returns {TsconfigFiles | null} the directories, `null` when it includes none
 */
const compileTsconfigFiles = (resolver, configDir, config) => {
	const windows = isWindowsPath(configDir);
	const root = configDir.replace(TRAILING_SEPARATORS_RE, "");
	/**
	 * @param {string} pattern a pattern
	 * @returns {string[]} segments of its absolute path
	 */
	const toSegments = (pattern) => {
		const absolute = resolver
			// eslint-disable-next-line no-template-curly-in-string
			.join(configDir, pattern.split("${configDir}").join(configDir))
			.replace(TRAILING_SEPARATORS_RE, "");
		const segments = (
			windows ? absolute.replace(BACKSLASH_RE, "/") : absolute
		).split("/");
		if (absolute === root) segments.push("**", "*");
		return segments;
	};

	/** @type {string[]} */
	const included = [];
	for (const pattern of toPatterns(config.include) ||
		(Array.isArray(config.files) ? [] : DEFAULT_INCLUDE)) {
		const segments = toSegments(pattern);
		const last = segments[segments.length - 1];
		if (!FILE_SEGMENT_RE.test(last)) {
			segments.push("**");
		} else if (ANY_FILE_RE.test(last)) {
			segments.pop();
		} else {
			continue;
		}
		included.push(toSource(segments, true));
	}
	if (included.length === 0) return null;

	/** @type {string[]} */
	const excluded = [];
	const { outDir, declarationDir } = config.compilerOptions || {};
	for (const pattern of toPatterns(config.exclude) ||
		/** @type {string[]} */ (toPatterns([outDir, declarationDir]))) {
		const segments = toSegments(pattern);
		// Excluding everything in a directory excludes the directory
		while (/^\*(?:\*|\.\*)?$/.test(segments[segments.length - 1])) {
			segments.pop();
		}
		excluded.push(toSource(segments, false));
	}

	const flags = windows ? "i" : "";
	return {
		root,
		windows,
		include: new RegExp(`^(?:${included.join("|")})$`, flags),
		exclude:
			excluded.length === 0
				? null
				: new RegExp(`^(?:${excluded.join("|")})(?:/|$)`, flags),
	};
};

/**
 * @param {TsconfigFiles} files the directories of a config
 * @param {string} context path the directory of the config was reached by, which may be a symlink
 * @param {string} directory `context` or a directory in it
 * @returns {boolean} whether the config includes the directory
 */
const includesDirectory = (files, context, directory) => {
	const { root, windows, include, exclude } = files;
	const { length } = context.replace(TRAILING_SEPARATORS_RE, "");
	const absolute = (root + directory.slice(length)).replace(
		TRAILING_SEPARATORS_RE,
		"",
	);
	const path = windows ? absolute.replace(BACKSLASH_RE, "/") : absolute;
	return include.test(path) && (exclude === null || !exclude.test(path));
};

module.exports.compileTsconfigFiles = compileTsconfigFiles;
module.exports.includesDirectory = includesDirectory;
