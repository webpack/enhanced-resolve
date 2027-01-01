/*
	MIT License https://www.opensource.org/licenses/mit-license.php
*/

"use strict";

const { isWindowsPath } = require("./path");

/** @import Resolver from "../Resolver.js" */
/** @import { CompiledAliasOptions } from "../AliasUtils.js" */

/**
 * @typedef {object} TsconfigPathsMap
 * @property {TsconfigPathsData} main main tsconfig paths data
 * @property {string} mainContext main tsconfig base URL (absolute path)
 * @property {{ [baseUrl: string]: TsconfigPathsData }} refs referenced tsconfig paths data mapped by baseUrl
 * @property {{ [context: string]: TsconfigPathsData }} allContexts all contexts (main + refs) for quick lookup
 * @property {string[]} contextList precomputed `Object.keys(allContexts)` — read-only; used on the `_selectPathsDataForContext` hot path
 * @property {[string, string][]} links symlinked directories with their real paths
 * @property {TsconfigProjects | undefined} projects configs chosen by the files they include, `undefined` without any
 * @property {Set<string>} fileDependencies file dependencies
 */

/**
 * @typedef {object} TsconfigProject
 * @property {TsconfigFiles} files the files it includes
 * @property {TsconfigPathsData | undefined} data its paths data, `undefined` to use what applies to the directory anyway
 */

/**
 * @typedef {object} TsconfigProjects
 * @property {{ context: string, projects: TsconfigProject[] }[]} byDirectory configs by their directory (absolute path), innermost first
 * @property {TsconfigProject[]} outside configs that include something outside of their directory
 * @property {boolean} perFile whether files of one directory can use different configs
 */

/**
 * @typedef {object} TsconfigPathsData
 * @property {CompiledAliasOptions} alias tsconfig file data
 * @property {string[]} modules tsconfig file data
 * @property {string[] | undefined} patterns every target of the `*` path and `baseUrl`, only when one of them isn't a directory in `modules`
 * @property {TsconfigPathsData=} fallback paths data to try when this one finds nothing
 */

/**
 * @typedef {object} TsconfigCompilerOptions
 * @property {string=} baseUrl Base URL for resolving paths
 * @property {{ [key: string]: string[] }=} paths TypeScript paths mapping
 * @property {string=} outDir Directory of the emitted files
 * @property {string=} declarationDir Directory of the emitted declarations
 * @property {string=} pathsBasePath directory of the config file that declares `paths`, used when there is no `baseUrl`
 */

/**
 * @typedef {object} TsconfigReference
 * @property {string} path Path to the referenced project
 */

/**
 * @typedef {object} Tsconfig
 * @property {TsconfigCompilerOptions=} compilerOptions Compiler options
 * @property {string | string[]=} extends Extended configuration paths
 * @property {TsconfigReference[]=} references Project references
 * @property {string[]=} files Files of the project
 * @property {string[]=} include Patterns of the files of the project
 * @property {string[]=} exclude Patterns of the files left out of `include`
 */

/**
 * A referenced project, with the projects it references itself.
 * @typedef {object} ReferencedProject
 * @property {string} context directory of its config file
 * @property {boolean} isDefault whether its config file is the tsconfig.json of the directory
 * @property {Tsconfig=} config its config, `undefined` when it can't be loaded
 * @property {TsconfigPathsData=} data its paths data, `undefined` without `paths` and `baseUrl`
 * @property {ReferencedProject[]} references the projects it references
 */

/**
 * @typedef {object} BuildInputs
 * @property {Map<string, unknown>} files what each tsconfig.json read parsed to
 * @property {Map<string, string | symbol>} realPaths real path of each reference directory
 * @property {Map<string, boolean>} isFile whether each extensionless `extends` path is a file
 * @property {Set<string>} withoutPaths directories of the references whose tsconfig.json has a `baseUrl` and no `paths`
 * @property {boolean} cacheable false when an input cannot be checked again
 */

/**
 * Which files and directories a tsconfig.json applies to.
 * @typedef {object} TsconfigFiles
 * @property {string} root directory of the config, without a trailing separator
 * @property {boolean} windows whether `root` is a Windows path
 * @property {RegExp | null} include matches the directories it includes, `null` when it includes none as a whole
 * @property {RegExp | null} exclude matches the files and directories it excludes
 * @property {RegExp | null} includeFile matches the files it includes, before `exclude`
 * @property {Set<string>} files the files it lists, which `exclude` doesn't affect
 * @property {boolean} perFile whether files of one directory can differ
 * @property {boolean} outside whether it includes something outside of `root`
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
 * @param {string} path an absolute path
 * @param {boolean} windows whether it is a Windows path
 * @returns {string} the path with forward slashes and without a trailing one
 */
const normalize = (path, windows) => {
	const trimmed = path.replace(TRAILING_SEPARATORS_RE, "");
	return windows ? trimmed.replace(BACKSLASH_RE, "/") : trimmed;
};

/**
 * Compile what a config includes. When only the directory of a request is known
 * and not its file, just the patterns that take every file of a directory count:
 * "src" does, "src/*.test.ts" and `files` don't.
 * @param {Resolver} resolver resolver instance
 * @param {string} configDir directory of the config
 * @param {{ files?: unknown, include?: unknown, exclude?: unknown, compilerOptions?: { outDir?: unknown, declarationDir?: unknown } }} config the config
 * @returns {TsconfigFiles} what it includes
 */
const compileTsconfigFiles = (resolver, configDir, config) => {
	const windows = isWindowsPath(configDir);
	const root = configDir.replace(TRAILING_SEPARATORS_RE, "");
	const rootPath = normalize(root, windows);
	/**
	 * @param {string} pattern a pattern
	 * @returns {string} its absolute path
	 */
	const toAbsolute = (pattern) =>
		normalize(
			resolver.join(
				configDir,
				// eslint-disable-next-line no-template-curly-in-string
				pattern.split("${configDir}").join(configDir),
			),
			windows,
		);
	/**
	 * @param {string} pattern a pattern
	 * @returns {string[]} segments of its absolute path
	 */
	const toSegments = (pattern) => {
		const absolute = toAbsolute(pattern);
		const segments = absolute.split("/");
		if (absolute === rootPath) segments.push("**", "*");
		return segments;
	};
	/**
	 * @param {string} absolute an absolute path
	 * @returns {boolean} whether it is outside of the directory of the config
	 */
	const isOutside = (absolute) => !`${absolute}/`.startsWith(`${rootPath}/`);

	let perFile = false;
	let outside = false;
	/** @type {string[]} */
	const included = [];
	/** @type {string[]} */
	const includedFiles = [];
	for (const pattern of toPatterns(config.include) ||
		(Array.isArray(config.files) ? [] : DEFAULT_INCLUDE)) {
		const segments = toSegments(pattern);
		const last = segments[segments.length - 1];
		// Not allowed in tsc
		if (last === "**") continue;
		if (isOutside(segments.join("/"))) outside = true;
		if (!FILE_SEGMENT_RE.test(last)) {
			segments.push("**");
			included.push(toSource(segments, true));
			segments.push("*");
		} else if (ANY_FILE_RE.test(last)) {
			included.push(toSource(segments.slice(0, -1), true));
		} else {
			perFile = true;
		}
		includedFiles.push(toSource(segments, true));
	}

	/** @type {Set<string>} */
	const files = new Set();
	for (const file of toPatterns(config.files) || []) {
		const absolute = toAbsolute(file);
		if (isOutside(absolute)) outside = true;
		perFile = true;
		files.add(windows ? absolute.toLowerCase() : absolute);
	}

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
		if (FILE_SEGMENT_RE.test(segments[segments.length - 1])) perFile = true;
		excluded.push(toSource(segments, false));
	}

	const flags = windows ? "i" : "";
	/**
	 * @param {string[]} sources sources of regular expressions
	 * @param {string} end source of the end
	 * @returns {RegExp | null} matches any of them, `null` without any
	 */
	const anyOf = (sources, end) =>
		sources.length === 0
			? null
			: new RegExp(`^(?:${sources.join("|")})${end}`, flags);
	return {
		root,
		windows,
		include: anyOf(included, "$"),
		exclude: anyOf(excluded, "(?:/|$)"),
		includeFile: anyOf(includedFiles, "$"),
		files,
		perFile,
		outside,
	};
};

/**
 * @param {TsconfigFiles} files what a config includes
 * @param {string} directory a directory
 * @returns {boolean} whether the config includes the directory
 */
const includesDirectory = ({ windows, include, exclude }, directory) => {
	if (include === null) return false;
	const path = normalize(directory, windows);
	return include.test(path) && (exclude === null || !exclude.test(path));
};

/**
 * @param {TsconfigFiles} files what a config includes
 * @param {string} file a file
 * @returns {boolean} whether the config includes the file
 */
const includesFile = ({ windows, files, includeFile, exclude }, file) => {
	const path = normalize(file, windows);
	if (files.has(windows ? path.toLowerCase() : path)) return true;
	return (
		includeFile !== null &&
		includeFile.test(path) &&
		(exclude === null || !exclude.test(path))
	);
};

module.exports.compileTsconfigFiles = compileTsconfigFiles;
module.exports.includesDirectory = includesDirectory;
module.exports.includesFile = includesFile;
