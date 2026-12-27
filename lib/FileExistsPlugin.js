/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/

"use strict";

/** @import Resolver, { IStats, ResolveStepHook } from "./Resolver.js" */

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
		resolver
			.getHook(this.source)
			.tapAsync("FileExistsPlugin", (request, resolveContext, callback) => {
				const file = request.path;
				if (!file) return callback();
				/**
				 * @param {null | NodeJS.ErrnoException=} err error
				 * @param {IStats=} stat stats of the file, links followed
				 * @returns {void}
				 */
				const check = (err, stat) => {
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
				if (!fs.lstat) return fs.stat(file, check);
				// WHY: a file that isn't a link has the same lstat as stat, and
				// SymlinkPlugin and callers sharing a CachedInputFileSystem read
				// that cached lstat instead of calling readlink on the file.
				fs.lstat(file, (err, stat) => {
					// Any other lstat error or an unclear result asks stat, as before
					if (
						err
							? err.code === "ENOENT" || err.code === "ENOTDIR"
							: stat &&
								typeof stat.isSymbolicLink === "function" &&
								!stat.isSymbolicLink()
					) {
						return check(err, stat);
					}
					fs.stat(file, check);
				});
			});
	}
};
