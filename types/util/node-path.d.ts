declare const _exports: {
	posix: {
		basename: typeof posixBasename;
		dirname: typeof posixDirname;
		normalize: typeof posixNormalize;
	};
	win32: {
		basename: typeof win32Basename;
		dirname: typeof win32Dirname;
		normalize: typeof win32Normalize;
	};
};
export = _exports;
/**
 * Normalizes a path as `path.posix.normalize()` does.
 * @param {string} path path to normalize
 * @returns {string} normalized path
 */
declare const posixNormalize: (path: string) => string;
/**
 * Returns the directory of a path as `path.posix.dirname()` does.
 * @param {string} path path to read
 * @returns {string} directory
 */
declare const posixDirname: (path: string) => string;
/**
 * Returns the last segment of a path as `path.posix.basename()` does.
 * @param {string} path path to read
 * @param {string=} suffix suffix to remove, such as an extension
 * @returns {string} last segment
 */
declare const posixBasename: (
	path: string,
	suffix?: string | undefined,
) => string;
/**
 * Normalizes a path as `path.win32.normalize()` of Node.js 22 does.
 * @param {string} path path to normalize
 * @returns {string} normalized path
 */
declare const win32Normalize: (path: string) => string;
/**
 * Returns the directory of a path as `path.win32.dirname()` does.
 * @param {string} path path to read
 * @returns {string} directory
 */
declare const win32Dirname: (path: string) => string;
/**
 * Returns the last segment of a path as `path.win32.basename()` does.
 * @param {string} path path to read
 * @param {string=} suffix suffix to remove, such as an extension
 * @returns {string} last segment
 */
declare const win32Basename: (
	path: string,
	suffix?: string | undefined,
) => string;
