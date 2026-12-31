/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/

"use strict";

/** @import Resolver, { IStats, ResolveStepHook } from "./Resolver.js" */

/** @typedef {{ exact: Set<string>, folded: Set<string> | undefined }} Listing */

/** @type {NodeJS.ErrnoException} */
const MISSING = Object.assign(new Error("not in its directory listing"), {
	code: "ENOENT",
});

/** @type {WeakMap<string[], Listing>} */
const listings = new WeakMap();

/**
 * @param {string} name file name
 * @returns {string} name with the case and Unicode form a file system may ignore removed
 */
const fold = (name) => name.normalize("NFC").toLowerCase();

/**
 * Tells whether a directory listing may hold the file, so a miss skips lstat.
 * @param {string[]} entries cached directory listing
 * @param {string} name file name
 * @returns {boolean} false only when no entry can be the file
 */
const mayHold = (entries, name) => {
	let listing = listings.get(entries);
	if (listing === undefined) {
		listing = { exact: new Set(entries), folded: undefined };
		listings.set(entries, listing);
	}
	if (listing.exact.has(name)) return true;
	// WHY: case-insensitive or normalization-insensitive file systems (macOS,
	// Windows, case-folding directories) find `a.JS` for `a.js`, so a name matching
	// an entry apart from case or Unicode form still asks lstat.
	if (listing.folded === undefined) {
		listing.folded = new Set();
		for (const entry of entries) listing.folded.add(fold(entry));
	}
	return listing.folded.has(fold(name));
};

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
		// WHY: most probed files are missing extensions in a few directories;
		// one cached listing per directory answers them without an lstat each.
		// Only a cached file system (with purge) keeps that listing for reuse.
		const useListing =
			useLstat &&
			typeof fs.readdir === "function" &&
			typeof (/** @type {{ purge?: unknown }} */ (fs).purge) === "function";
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
					return;
				}
				/**
				 * @returns {void}
				 */
				const lstat = () =>
					/** @type {NonNullable<typeof fs.lstat>} */ (fs.lstat)(file, check);
				const separator = file.lastIndexOf("/");
				if (
					!useListing ||
					// WHY: a file may be created after its directory was listed; a failed
					// resolve runs again with a log, and asks for each file then.
					resolveContext.log ||
					separator < 0 ||
					file.includes("\\")
				) {
					lstat();
					return;
				}
				const name = file.slice(separator + 1);
				fs.readdir(
					separator === 0 ? "/" : file.slice(0, separator),
					/**
					 * @param {null | NodeJS.ErrnoException=} err error
					 * @param {(string | Buffer | import("fs").Dirent)[]=} entries entries
					 * @returns {void}
					 */
					(err, entries) => {
						if (
							err
								? err.code === "ENOENT" || err.code === "ENOTDIR"
								: entries !== undefined &&
									name !== "" &&
									typeof entries[0] !== "object" &&
									!mayHold(/** @type {string[]} */ (entries), name)
						) {
							followed = true;
							return check(err || MISSING);
						}
						lstat();
					},
				);
			});
	}
};
