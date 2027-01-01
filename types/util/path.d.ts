export { PATH_CACHE_LIMIT };
declare const _exported: Readonly<{
	Empty: 0;
	Normal: 1;
	Relative: 2;
	AbsoluteWin: 3;
	AbsolutePosix: 4;
	Internal: 5;
}>;
export { _exported as PathType };
export { createCachedBasename };
export { createCachedDirname };
export { createCachedJoin };
export { deprecatedInvalidSegmentRegEx };
export { dirname };
export { getType };
export { invalidSegmentRegEx };
export { isFileURL };
export { isInside };
export { isRelativeRequest };
export { isSubPath };
export { isWindowsPath };
export { join };
export { normalize };
export { toPath };
export type JoinCacheEntry = {
	/**
	 * cached join function
	 */
	fn: CachedJoin["fn"];
	/**
	 * the underlying cache map
	 */
	cache: CachedJoin["cache"];
};
export type DirnameCacheEntry = {
	/**
	 * cached dirname function
	 */
	fn: CachedDirname["fn"];
	/**
	 * the underlying cache map
	 */
	cache: CachedDirname["cache"];
};
export type BasenameCacheEntry = {
	/**
	 * cached dirname function
	 */
	fn: CachedBasename["fn"];
	/**
	 * the underlying cache map
	 */
	cache: CachedBasename["cache"];
};
export type PathCacheFunctions = {
	/**
	 * cached join
	 */
	join: JoinCacheEntry;
	/**
	 * cached dirname
	 */
	dirname: DirnameCacheEntry;
	/**
	 * cached basename
	 */
	basename: BasenameCacheEntry;
};
export type PathType = number;
/** @typedef {number} PathType */
declare const PathType: Readonly<{
	Empty: 0;
	Normal: 1;
	Relative: 2;
	AbsoluteWin: 3;
	AbsolutePosix: 4;
	Internal: 5;
}>;
declare const deprecatedInvalidSegmentRegEx: RegExp;
declare const invalidSegmentRegEx: RegExp;
/**
 * @param {string} maybePath a path
 * @returns {PathType} type of path
 */
declare const getType: (maybePath: string) => PathType;
/**
 * @param {string} maybePath a path
 * @returns {string} the normalized path
 */
declare const normalize: (maybePath: string) => string;
/**
 * @param {string} rootPath the root path
 * @param {string | undefined} request the request path
 * @returns {string} the joined path
 */
declare const join: (rootPath: string, request: string | undefined) => string;
/**
 * @param {string} maybePath a path
 * @returns {string} the directory name
 */
declare const dirname: (maybePath: string) => string;
declare const PATH_CACHE_LIMIT = 16384;
export type CachedJoin = {
	fn: (rootPath: string, request: string) => string;
	cache: Map<string, Map<string, string | undefined>>;
};
/** @typedef {{ fn: (rootPath: string, request: string) => string, cache: Map<string, Map<string, string | undefined>> }} CachedJoin */
/**
 * @returns {CachedJoin} cached join
 */
declare const createCachedJoin: () => CachedJoin;
export type CachedDirname = {
	fn: (maybePath: string) => string;
	cache: Map<string, string>;
};
/** @typedef {{ fn: (maybePath: string) => string, cache: Map<string, string> }} CachedDirname */
/**
 * @returns {CachedDirname} cached dirname
 */
declare const createCachedDirname: () => CachedDirname;
export type CachedBasename = {
	fn: (maybePath: string, suffix?: string) => string;
	cache: Map<string, Map<string | undefined, string | undefined>>;
};
/** @typedef {{ fn: (maybePath: string, suffix?: string) => string, cache: Map<string, Map<string | undefined, string | undefined>> }} CachedBasename */
/**
 * @returns {CachedBasename} cached basename
 */
declare const createCachedBasename: () => CachedBasename;
/**
 * Whether `request` is a relative request — i.e. matches `^\.\.?(?:\/|$)`.
 *
 * This is called on every `doResolve` via `UnsafeCachePlugin` and
 * `getInnerRequest`, so the char-code form is meaningfully faster than the
 * equivalent regex test: no regex state machine, no string object churn.
 * @param {string} request request string
 * @returns {boolean} true if request is relative
 */
declare const isRelativeRequest: (request: string) => boolean;
/**
 * Whether this is a Windows path, in which `/` and `\` are interchangeable and
 * paths compare case-insensitively, as opposed to a posix path, in which `\` is
 * an ordinary filename character. Decided by the root — a drive letter or a
 * leading `\` — which is where `path.win32` and `path.posix` disagree about
 * `parse(maybePath).root`, and never by the host platform, since Windows paths
 * are resolved on posix hosts and in browsers too. A path starting with `//`
 * stays posix: `path.win32` reads it as a UNC root, but here it cannot be told
 * apart from a posix path, where `\` has to keep being a filename character.
 * @param {string} maybePath a path
 * @returns {boolean} true, when the path is a Windows path
 */
declare const isWindowsPath: (maybePath: string) => boolean;
/**
 * Whether childPath is parentPath itself or a path under it, the answer node's
 * `relative(parentPath, childPath)` gives: not escaping upward and not
 * absolute. A trailing separator on the parent is not part of the boundary, so
 * `/a/b/` contains exactly what `/a/b` contains.
 * @param {string} parentPath parent directory path
 * @param {string} childPath child path to check
 * @returns {boolean} true if childPath is parentPath or is under it
 */
declare const isInside: (parentPath: string, childPath: string) => boolean;
/**
 * Check if childPath is a subdirectory of parentPath. Compares like `isInside`,
 * except that a path is not a subpath of itself.
 *
 * Called from `TsconfigPathsPlugin._selectPathsDataForContext` inside a loop
 * over every tsconfig-paths context on every resolve, so it's worth keeping
 * cheap: a native `startsWith` plus a separator char check answers it, and the
 * character loop only runs for a Windows path that the prefix test missed.
 * @param {string} parentPath parent directory path
 * @param {string} childPath child path to check
 * @returns {boolean} true if childPath is under parentPath
 */
declare const isSubPath: (parentPath: string, childPath: string) => boolean;
/**
 * Whether a string names a `file:` URL rather than a path. The scheme has to
 * open the string and be followed by a slash, as Node's own URL parser needs,
 * so a path segment spelled `file:` stays a path and `file:x.js` — which Node
 * reads as `/x.js` — stays the relative request it looks like.
 * @param {string} maybePath a path or a `file:` URL string
 * @returns {boolean} true when the string is a `file:` URL
 */
declare const isFileURL: (maybePath: string) => boolean;
/**
 * Convert a `file:` URL — a `URL` instance or a `file:/` string, the form
 * `import.meta.resolve` returns — to the path it names. Anything else is
 * returned unchanged, so a path passes through.
 * @param {string | URL} maybeURL a path, a `file:` URL string or a `file:` `URL` instance
 * @returns {string} a filesystem path
 */
declare const toPath: (maybeURL: string | URL) => string;
