export = getPaths;
import type { FileSystem } from "./util/fs.js";
/** @import { FileSystem } from "./util/fs.js" */
/**
 * Walk `path` from tip to root, returning every ancestor directory (plus the
 * input itself) in `paths`, and each corresponding segment name in `segments`.
 *
 * The return value may be shared across callers via `getPathsCached` — treat
 * it as read-only. Callers that need to mutate (currently only
 * `SymlinkPlugin`) should `slice()` the arrays locally before writing.
 * @param {string} path path
 * @returns {{ paths: string[], segments: string[] }} paths and segments
 */
declare function getPaths(path: string): {
	paths: string[];
	segments: string[];
};
declare namespace getPaths {
	export { getPathsCached };
}
/**
 * Memoized `getPaths`. The returned object is shared across callers — do
 * not mutate the `paths` or `segments` arrays in-place; `slice()` first if
 * you need a mutable copy.
 * @param {FileSystem} fileSystem filesystem used as the cache namespace
 * @param {string} path path
 * @returns {{ paths: string[], segments: string[] }} paths and segments
 */
declare function getPathsCached(
	fileSystem: FileSystem,
	path: string,
): {
	paths: string[];
	segments: string[];
};
