export = realPath;
import type Resolver from "../Resolver.js";
import type { WriteOnlySet } from "../ResolverFactory.js";
/**
 * Resolve every symlink in an absolute path one segment at a time, so a `..`
 * leaves the real directory. Node's JS `fs.realpath` can loop on such links.
 * @param {Resolver} resolver resolver
 * @param {string} path absolute path
 * @param {WriteOnlySet<string> | undefined} fileDependencies records each path read
 * @param {(realPath: string | undefined) => void} callback `undefined` on a loop
 * @returns {void}
 */
declare const realPath: (
	resolver: Resolver,
	path: string,
	fileDependencies: WriteOnlySet<string> | undefined,
	callback: (realPath: string | undefined) => void,
) => void;
