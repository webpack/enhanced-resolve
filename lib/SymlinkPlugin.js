/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/

"use strict";

const { getPathsCached } = require("./getPaths");
const { getDerivedCache } = require("./util/derivedCache");
const { PathType, getType } = require("./util/path");

const realPath = require("./util/realPath");

const PARENT_SEGMENT_REGEXP = /(?:^|[\\/])\.\.(?:[\\/]|$)/;
/**
 * @param {string} target relative POSIX link target
 * @returns {boolean} whether a `..` follows a name, which may be a symlink itself
 */
const hasInnerParentSegment = (target) => {
	let named = false;
	for (const part of target.split("/")) {
		if (part === "..") {
			if (named) return true;
		} else if (part !== "." && part !== "") {
			named = true;
		}
	}
	return false;
};

/** @import { DerivedCache } from "./util/derivedCache.js" */
/** @import { ResolveRequest, ResolveStepHook } from "./ResolverFactory.js" */
/** @import Resolver from "./Resolver.js" */

module.exports = class SymlinkPlugin {
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {string | ResolveStepHook} target target
	 */
	constructor(source, target) {
		this.source = source;
		this.target = target;
	}

	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver) {
		const target = resolver.ensureHook(this.target);
		const fs = resolver.fileSystem;
		resolver
			.getHook(this.source)
			.tapAsync("SymlinkPlugin", (request, resolveContext, callback) => {
				if (request.ignoreSymlinks) return callback();
				const { paths, segments } = getPathsCached(
					fs,
					/** @type {string} */ (request.path),
				);
				// `segments` is shared across callers via the cache.
				// The only place we need to mutate is `pathSegments[idx] = result`
				// when `fs.readlink` succeeds — which is rare (the vast majority
				// of paths contain no symlinks, e.g. every resolve on
				// `cache-predicate`'s no-symlink fixture). Defer the copy until
				// we actually see a symlink so the common no-symlink path stays
				// allocation-free.
				/** @type {string[] | null} */
				let pathSegments = null;

				let containsSymlink = false;
				let isLoop = false;
				const count = paths.length;
				// Read every link up front: cache hits made in one synchronous
				// burst share a single tick instead of one tick per ancestor.
				// The results are still walked in order below, so dependencies
				// are recorded exactly as a sequential walk would record them.
				/** @type {(string | Buffer | undefined)[]} */
				const links = [];
				// Files of one directory share its ancestors, so once none of
				// those is a link, only the file itself is read.
				/** @type {DerivedCache<true> | undefined} */
				const linkFree = count > 1 ? getDerivedCache(fs.readlink) : undefined;
				const version = linkFree === undefined ? 0 : linkFree.version;
				let readCount =
					linkFree !== undefined && linkFree.getDerived(paths[1]) ? 1 : count;
				let pending = readCount;
				/**
				 * @param {null | number=} idx index of the bailing link
				 * @returns {void}
				 */
				const finish = (idx) => {
					if (!containsSymlink) return callback();
					// The OS fails such a path with ELOOP
					if (isLoop) return callback(null, null);
					// `containsSymlink === true` implies we took a copy in
					// `pathSegments` already, so it's non-null. The copy is
					// our own, so `slice` to trim is fine and spreading to
					// "unshare" is no longer necessary.
					const own = /** @type {string[]} */ (pathSegments);
					const resultSegments =
						typeof idx === "number" ? own.slice(0, idx + 1) : own;
					// WHY: `join` collapses `..` lexically, which is wrong when an
					// ancestor is a symlink. Keep such links for the next pass, which
					// runs once the ancestors are resolved.
					let ancestorIsSymlink = false;
					for (let i = resultSegments.length - 1; i >= 0; i--) {
						const segment = resultSegments[i];
						if (segment === segments[i]) continue;
						if (
							ancestorIsSymlink &&
							PARENT_SEGMENT_REGEXP.test(segment) &&
							getType(segment) !== PathType.AbsoluteWin &&
							getType(segment) !== PathType.AbsolutePosix
						) {
							resultSegments[i] = segments[i];
						}
						ancestorIsSymlink = true;
					}
					const result = resultSegments.reduceRight((a, b) =>
						resolver.join(a, b),
					);
					/** @type {ResolveRequest} */
					const obj = {
						...request,
						path: result,
					};
					resolver.doResolve(
						target,
						obj,
						`resolved symlink to ${result}`,
						resolveContext,
						(err, innerResult) => {
							if (err) return callback(err);
							// The symlink-resolved (real) path is authoritative. If
							// resolving it produced a result, use it. If it did not —
							// e.g. a `restrictions` rule rejected the real target —
							// stop here with no result instead of letting the next
							// plugin report the original in-root symlink path, which
							// would leave the symlink unresolved and bypass
							// `restrictions`.
							if (innerResult) return callback(null, innerResult);
							return callback(null, null);
						},
					);
				};
				/**
				 * @param {number} idx index of a link with an inner `..`
				 * @returns {void}
				 */
				const followParents = (idx) =>
					realPath(
						resolver,
						paths[idx],
						resolveContext.fileDependencies,
						(realPath) => {
							if (realPath === undefined) {
								isLoop = true;
							} else {
								/** @type {string[]} */ (pathSegments)[idx] = realPath;
							}
							finish(idx);
						},
					);
				/** @type {(idx: number) => void} */
				let read;
				const walk = () => {
					if (
						readCount < count &&
						!(/** @type {DerivedCache<true>} */ (linkFree).getDerived(paths[1]))
					) {
						// Dropped while the file was read, so the ancestors may have changed
						readCount = count;
						pending = count - 1;
						for (let idx = 1; idx < count; idx++) read(idx);
						return;
					}
					for (let idx = 0; idx < count; idx++) {
						const path = paths[idx];
						if (resolveContext.fileDependencies) {
							resolveContext.fileDependencies.add(path);
						}
						const result = links[idx];
						if (!result) continue;
						// First symlink seen — take our own copy now, so
						// the cached `segments` array stays pristine for
						// sibling resolves.
						if (pathSegments === null) {
							pathSegments = [...segments];
						}
						pathSegments[idx] = /** @type {string} */ (result);
						containsSymlink = true;
						// Shortcut when absolute symlink found
						const resultType = getType(result.toString());
						if (
							resultType === PathType.AbsoluteWin ||
							resultType === PathType.AbsolutePosix
						) {
							return finish(idx);
						}
						// POSIX resolves `s/../a` after following `s`, so a lexical
						// join is wrong there; Windows joins it lexically itself
						if (
							getType(path) === PathType.AbsolutePosix &&
							hasInnerParentSegment(result.toString())
						) {
							return followParents(idx);
						}
					}
					if (linkFree !== undefined && readCount > 1 && !containsSymlink) {
						linkFree.setDerived(paths[1], true, version);
					}
					finish();
				};
				read = (idx) => {
					fs.readlink(paths[idx], (err, result) => {
						links[idx] = err ? undefined : result;
						if (--pending === 0) walk();
					});
				};
				if (fs.lstat) {
					// WHY: FileExistsPlugin cached the file's lstat, so a file that isn't a
					// link skips readlink, which fails with EINVAL there. Directories keep
					// readlink: one cached result serves every file below them.
					fs.lstat(paths[0], (err, stat) => {
						if (
							err ||
							!stat ||
							typeof stat.isSymbolicLink !== "function" ||
							stat.isSymbolicLink()
						) {
							return read(0);
						}
						if (--pending === 0) walk();
					});
				} else {
					read(0);
				}
				for (let idx = 1; idx < readCount; idx++) read(idx);
			});
	}
};
