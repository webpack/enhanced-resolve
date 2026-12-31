/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/

"use strict";

/** @import Resolver, { IStats, ResolveStepHook } from "./Resolver.js" */
/** @import { ListedLStat } from "./CachedInputFileSystem.js" */

module.exports = class FileExistsPlugin {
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
		const useLstat = Boolean(fs.lstat);
		// WHY: a file may be created after its directory was listed; a failed resolve
		// runs again with a log, and asks for each file then.
		const { lstatListed } = /** @type {{ lstatListed?: ListedLStat }} */ (fs);
		resolver
			.getHook(this.source)
			.tapAsync("FileExistsPlugin", (request, resolveContext, callback) => {
				const file = request.path;
				if (!file) return callback();
				// WHY: a file that isn't a link has the same lstat as stat, and
				// SymlinkPlugin and callers sharing a CachedInputFileSystem read
				// that cached lstat instead of calling readlink on the file.
				let followed = !useLstat;
				/**
				 * @param {null | NodeJS.ErrnoException=} err error
				 * @param {IStats=} stat stats of the file, links followed once `followed`
				 * @returns {void}
				 */
				const check = (err, stat) => {
					if (!followed) {
						followed = true;
						// Any other lstat error or an unclear result asks stat, as before
						if (
							err
								? err.code !== "ENOENT" && err.code !== "ENOTDIR"
								: !stat ||
									typeof stat.isSymbolicLink !== "function" ||
									stat.isSymbolicLink()
						) {
							return fs.stat(file, check);
						}
					}
					// Combine the two miss branches: a stat failure and a
					// "not a file" result share the same handling — record the
					// path on `missingDependencies`, log the right reason, then
					// bail. The error-message ternary picks the wording that
					// matched the failing condition.
					if (err || !stat || !stat.isFile()) {
						if (resolveContext.missingDependencies) {
							resolveContext.missingDependencies.add(file);
						}
						if (resolveContext.log) {
							resolveContext.log(
								err || !stat
									? `${file} doesn't exist`
									: `${file} is not a file`,
							);
						}
						return callback();
					}
					if (resolveContext.fileDependencies) {
						resolveContext.fileDependencies.add(file);
					}
					resolver.doResolve(
						target,
						request,
						resolveContext.log ? `existing file: ${file}` : null,
						resolveContext,
						callback,
					);
				};
				if (followed) {
					fs.stat(file, check);
				} else if (lstatListed && !resolveContext.log) {
					lstatListed(file, check);
				} else {
					/** @type {NonNullable<typeof fs.lstat>} */ (fs.lstat)(file, check);
				}
			});
	}
};
