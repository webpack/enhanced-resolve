export { cachedCdUp };
export { cdUp };
export { getField };
export { loadDescriptionFile };
import type { JsonObject, JsonValue } from "./util/fs.js";
import type { ResolveContext } from "./ResolverFactory.js";
import type Resolver from "./Resolver.js";
export type DescriptionFileInfo = {
	/**
	 * content
	 */
	content?: JsonObject | undefined;
	/**
	 * path
	 */
	path: string;
	/**
	 * directory
	 */
	directory: string;
};
export type ErrorFirstCallback = (
	error?: (Error | null) | undefined,
	result?: DescriptionFileInfo | undefined,
) => any;
export type Result = {
	/**
	 * path to description file
	 */
	path: string;
	/**
	 * directory of description file
	 */
	directory: string;
	/**
	 * content of description file
	 */
	content: JsonObject;
};
/**
 * Walk up one directory. Called once per package-root candidate and once per
 * `described-resolve` (to find the enclosing description file), so it's on
 * the resolver's hot path.
 *
 * Previous implementation called `lastIndexOf("/")` and `lastIndexOf("\\")`
 * separately and then picked the larger. For any non-trivial directory
 * string on POSIX, `lastIndexOf("\\")` scans the full string just to return
 * -1. A single reverse char-code scan does the same work in one pass.
 *
 * Any single-character directory is treated as a root — `directory.length
 * <= 1` collapses the `"/"`, `"\\"` and `""` branches into one compare.
 * Without the `"\\"` case, `cdUp("\\")` (reached from a UNC root or a DOS
 * device path like `\\?\…`) would return itself via `slice(0, i || 1)`
 * and trap `loadDescriptionFile` in an infinite loop. Once single-char
 * roots are filtered up front, the reverse scan always produces a
 * strictly shorter string.
 * @param {string} directory directory
 * @returns {string | null} parent directory or null
 */
declare function cdUp(directory: string): string | null;
/**
 * Same as `cdUp`, but hands back the same string for a directory, so the maps
 * keyed by it hash each parent once instead of once per resolve.
 * @param {string} directory directory
 * @returns {string | null} parent directory or null
 */
declare function cachedCdUp(directory: string): string | null;
export type WalkStep =
	| {
			directory: string;
			filename: string;
			path: string;
			info: DescriptionFileInfo;
			next: undefined;
	  }
	| {
			directory: string;
			filename: string;
			path: string;
			info: undefined;
			next: WalkStep;
	  };
/**
 * @param {Resolver} resolver resolver
 * @param {string} directory directory
 * @param {string[]} filenames filenames
 * @param {DescriptionFileInfo | undefined} oldInfo oldInfo
 * @param {ResolveContext} resolveContext resolveContext
 * @param {ErrorFirstCallback} callback callback
 */
declare function loadDescriptionFile(
	resolver: Resolver,
	directory: string,
	filenames: string[],
	oldInfo: DescriptionFileInfo | undefined,
	resolveContext: ResolveContext,
	callback: ErrorFirstCallback,
): void;
/**
 * @param {JsonObject} content content
 * @param {string | string[]} field field
 * @returns {JsonValue | undefined} field data
 */
declare function getField(
	content: JsonObject,
	field: string | string[],
): JsonValue | undefined;
