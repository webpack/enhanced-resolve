/**
 * Returns the last segment of a path as `path.posix.basename()` does.
 * @param {string} path path to read
 * @param {string=} suffix suffix to remove, such as an extension
 * @returns {string} last segment
 */
declare function posixBasename(
	path: string,
	suffix?: string | undefined,
): string;
/**
 * Returns the directory of a path as `path.posix.dirname()` does.
 * @param {string} path path to read
 * @returns {string} directory
 */
declare function posixDirname(path: string): string;
/**
 * Normalizes a path as `path.posix.normalize()` does.
 * @param {string} path path to normalize
 * @returns {string} normalized path
 */
declare function posixNormalize(path: string): string;
/**
 * Returns the last segment of a path as `path.win32.basename()` does.
 * @param {string} path path to read
 * @param {string=} suffix suffix to remove, such as an extension
 * @returns {string} last segment
 */
declare function win32Basename(
	path: string,
	suffix?: string | undefined,
): string;
/**
 * Returns the directory of a path as `path.win32.dirname()` does.
 * @param {string} path path to read
 * @returns {string} directory
 */
declare function win32Dirname(path: string): string;
/**
 * Normalizes a path as `path.win32.normalize()` of Node.js 22 does.
 * @param {string} path path to normalize
 * @returns {string} normalized path
 */
declare function win32Normalize(path: string): string;
export namespace posix {
	export { posixBasename as basename };
	export { posixDirname as dirname };
	export { posixNormalize as normalize };
}
export namespace win32 {
	export { win32Basename as basename };
	export { win32Dirname as dirname };
	export { win32Normalize as normalize };
}
export {};
