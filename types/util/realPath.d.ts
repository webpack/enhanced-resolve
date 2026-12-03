export = realPath;
/**
 * Resolve every symlink in an absolute path one segment at a time, so a `..`
 * leaves the real directory. Node's JS `fs.realpath` can loop on such links.
 * @param {Resolver} resolver resolver
 * @param {string} path absolute path
 * @param {WriteOnlySet<string> | undefined} fileDependencies records each path read
 * @param {(realPath: string | undefined) => void} callback `undefined` on a loop
 * @returns {void}
 */
declare function realPath(
	resolver: Resolver,
	path: string,
	fileDependencies: Resolver.WriteOnlySet<string> | undefined,
	callback: (realPath: string | undefined) => void,
): void;
import type Resolver from "../Resolver.js";
