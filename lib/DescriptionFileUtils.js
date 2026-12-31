/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/

"use strict";

const forEachBail = require("./forEachBail");
const { getDerivedCache } = require("./util/derivedCache");
const { decodeText } = require("./util/fs");
const { PATH_CACHE_LIMIT } = require("./util/path");

/** @import { DerivedCache } from "./util/derivedCache.js" */
/** @import Resolver, { JsonObject, JsonValue, ResolveContext } from "./Resolver.js" */

/**
 * @typedef {object} DescriptionFileInfo
 * @property {JsonObject=} content content
 * @property {string} path path
 * @property {string} directory directory
 */

/**
 * @callback ErrorFirstCallback
 * @param {Error | null=} error
 * @param {DescriptionFileInfo=} result
 */

/**
 * @typedef {object} Result
 * @property {string} path path to description file
 * @property {string} directory directory of description file
 * @property {JsonObject} content content of description file
 */

const CHAR_SLASH = 47;
const CHAR_BACKSLASH = 92;

/** @type {JsonObject} */
const EMPTY_DESCRIPTION_FILE = Object.freeze({});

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
function cdUp(directory) {
	if (directory.length <= 1) return null;
	for (let i = directory.length - 1; i >= 0; i--) {
		const code = directory.charCodeAt(i);
		if (code === CHAR_SLASH || code === CHAR_BACKSLASH) {
			return directory.slice(0, i || 1);
		}
	}
	return null;
}

/** @type {Map<string, string | null>} */
const cdUpCache = new Map();

/**
 * Same as `cdUp`, but hands back the same string for a directory, so the maps
 * keyed by it hash each parent once instead of once per resolve.
 * @param {string} directory directory
 * @returns {string | null} parent directory or null
 */
function cachedCdUp(directory) {
	let parent = cdUpCache.get(directory);
	if (parent === undefined) {
		parent = cdUp(directory);
		if (cdUpCache.size >= PATH_CACHE_LIMIT) cdUpCache.clear();
		cdUpCache.set(directory, parent);
	}
	return parent;
}

/**
 * What a walk up from a directory finds: the description file `info`, or a
 * missing one at `path`, after which it goes on with `next`.
 * @typedef {{ path: string, info: DescriptionFileInfo, next: undefined } | { path: string, info: undefined, next: WalkStep }} WalkStep
 */

/**
 * @param {WalkStep} step first step of a known walk
 * @param {DescriptionFileInfo | undefined} oldInfo description file of the request, which ends a walk that gets to it
 * @param {ResolveContext} resolveContext resolveContext
 * @returns {DescriptionFileInfo | undefined} description file, or undefined when the walk has to be done
 */
function followWalk(step, oldInfo, resolveContext) {
	let last = step;
	while (last.next !== undefined) last = last.next;
	const { info } = /** @type {{ info: DescriptionFileInfo }} */ (last);
	const endsWithOldInfo =
		oldInfo !== undefined && oldInfo.directory === info.directory;
	if (
		oldInfo !== undefined &&
		!endsWithOldInfo &&
		oldInfo.directory.length > info.directory.length
	) {
		return;
	}
	if (resolveContext.missingDependencies) {
		for (let node = step; node.next !== undefined; node = node.next) {
			resolveContext.missingDependencies.add(node.path);
		}
	}
	if (endsWithOldInfo) return oldInfo;
	if (resolveContext.fileDependencies) {
		resolveContext.fileDependencies.add(last.path);
	}
	return info;
}

/**
 * @param {Resolver} resolver resolver
 * @param {string} directory directory
 * @param {string[]} filenames filenames
 * @param {DescriptionFileInfo | undefined} oldInfo oldInfo
 * @param {ResolveContext} resolveContext resolveContext
 * @param {ErrorFirstCallback} callback callback
 */
function loadDescriptionFile(
	resolver,
	directory,
	filenames,
	oldInfo,
	resolveContext,
	callback,
) {
	// Resolves from one directory repeat the same walk, so the steps above the
	// first level are kept as long as the file system keeps the read results.
	const filename = filenames.length === 1 ? filenames[0] : undefined;
	// Steps are kept by file path, which tells the directory of the walk only
	// for a plain name.
	/** @type {DerivedCache<WalkStep> | undefined} */
	let walks =
		filename === undefined || filename.includes("/") || filename.includes("\\")
			? undefined
			: getDerivedCache(resolver.fileSystem.readJson);
	const version = walks === undefined ? 0 : walks.version;
	/** @type {string[] | undefined} */
	let missed;
	/**
	 * @param {WalkStep} step step that follows the missed levels
	 * @returns {void}
	 */
	const storeWalk = (step) => {
		if (walks === undefined || missed === undefined) return;
		walks.setDerived(step.path, step, version);
		for (let i = missed.length - 1; i >= 0; i--) {
			step = { path: missed[i], info: undefined, next: step };
			walks.setDerived(step.path, step, version);
		}
	};
	// Hoist the per-filename iterator and the per-level done callback out
	// of `findDescriptionFile`. They both close over `directory`, which we
	// reassign as we walk up the tree, so the same closures keep working
	// across every level — the previous implementation re-allocated both
	// arrows on every recursion step, which adds up on deep walks (multiple
	// `DescriptionFilePlugin` taps per resolve, each climbing several
	// directories looking for `package.json`).
	/**
	 * @param {string} filename filename
	 * @param {(err?: null | Error, result?: null | Result) => void} iterCallback callback
	 * @returns {void}
	 */
	const iterFilename = (filename, iterCallback) => {
		const descriptionFilePath = resolver.join(directory, filename);

		/**
		 * @param {(null | Error)=} err error
		 * @param {JsonObject=} resolvedContent content
		 * @returns {void}
		 */
		function onJson(err, resolvedContent) {
			if (err) {
				if (resolveContext.log) {
					resolveContext.log(
						`${descriptionFilePath} (directory description file): ${err}`,
					);
				} else {
					// A cached file system hands back the same error on every
					// read, so add the prefix only once.
					const prefix = `${descriptionFilePath} (directory description file): `;
					if (!err.message.startsWith(prefix)) {
						err.message = `${prefix}${err}`;
					}
				}
				return iterCallback(err);
			}
			iterCallback(null, {
				// Plugins key caches on the content, so JSON that is not an
				// object (`null`, a number, a string) reads as an empty one.
				content:
					typeof resolvedContent === "object" && resolvedContent !== null
						? resolvedContent
						: EMPTY_DESCRIPTION_FILE,
				directory,
				path: descriptionFilePath,
			});
		}

		if (resolver.fileSystem.readJson) {
			resolver.fileSystem.readJson(descriptionFilePath, (err, content) => {
				if (err) {
					if (
						typeof (/** @type {NodeJS.ErrnoException} */ (err).code) !==
						"undefined"
					) {
						if (resolveContext.missingDependencies) {
							resolveContext.missingDependencies.add(descriptionFilePath);
						}
						return iterCallback();
					}
					if (resolveContext.fileDependencies) {
						resolveContext.fileDependencies.add(descriptionFilePath);
					}
					return onJson(err);
				}
				if (resolveContext.fileDependencies) {
					resolveContext.fileDependencies.add(descriptionFilePath);
				}
				onJson(null, content);
			});
		} else {
			resolver.fileSystem.readFile(descriptionFilePath, (err, content) => {
				if (err) {
					if (resolveContext.missingDependencies) {
						resolveContext.missingDependencies.add(descriptionFilePath);
					}
					return iterCallback();
				}
				if (resolveContext.fileDependencies) {
					resolveContext.fileDependencies.add(descriptionFilePath);
				}

				/** @type {JsonObject | undefined} */
				let json;

				if (content) {
					try {
						json = JSON.parse(decodeText(content));
					} catch (/** @type {unknown} */ err_) {
						return onJson(/** @type {Error} */ (err_));
					}
				} else {
					return onJson(new Error("No content in file"));
				}

				onJson(null, json);
			});
		}
	};
	// Forward-declared so the helpers below can reference each other
	// without falling foul of `no-use-before-define`.
	/** @type {() => void} */
	let findDescriptionFile;
	// A level that finishes synchronously moves up in the loop below, so deep
	// paths don't take one stack frame per directory
	let inLevel = false;
	let nextLevel = false;
	/**
	 * @param {(null | Error)=} err error
	 * @param {(null | Result)=} result result
	 * @returns {void}
	 */
	const onLevelDone = (err, result) => {
		if (err) return callback(err);
		if (result) {
			if (missed !== undefined) {
				storeWalk({ path: result.path, info: result, next: undefined });
			}
			return callback(null, result);
		}
		// Check the cache here: `cachedCdUp` then only runs on a miss and stays cold
		let dir = cdUpCache.get(directory);
		if (dir === undefined) dir = cachedCdUp(directory);
		if (!dir) {
			return callback();
		}
		if (walks !== undefined) {
			// The first level is always read, so a cached walk stays asynchronous
			const path = resolver.join(directory, /** @type {string} */ (filename));
			if (missed !== undefined) {
				missed.push(path);
			} else if (
				path.length > directory.length + filenames[0].length &&
				path.startsWith(directory)
			) {
				missed = [path];
			} else {
				// `join` changed the directory (`/a/../b`), so its parents aren't
				// spelled like the file paths the steps are kept by
				walks = undefined;
			}
		}
		if (walks !== undefined && missed !== undefined) {
			const step = walks.getDerived(
				resolver.join(dir, /** @type {string} */ (filename)),
			);
			const info = step && followWalk(step, oldInfo, resolveContext);
			if (info) {
				if (missed.length > 1) storeWalk(/** @type {WalkStep} */ (step));
				return callback(null, info);
			}
		}
		directory = dir;
		if (inLevel) {
			nextLevel = true;
			return;
		}
		return findDescriptionFile();
	};
	findDescriptionFile = () => {
		do {
			if (oldInfo && oldInfo.directory === directory) {
				// We already have info for this directory and can reuse it
				return callback(null, oldInfo);
			}
			nextLevel = false;
			inLevel = true;
			if (filename !== undefined) {
				iterFilename(filename, onLevelDone);
			} else {
				forEachBail(filenames, iterFilename, onLevelDone);
			}
			inLevel = false;
		} while (nextLevel);
	};
	findDescriptionFile();
}

/**
 * @param {JsonObject} content content
 * @param {string | string[]} field field
 * @returns {JsonValue | undefined} field data
 */
function getField(content, field) {
	if (!content) return undefined;
	if (Array.isArray(field)) {
		/** @type {JsonValue} */
		let current = content;
		for (let j = 0; j < field.length; j++) {
			if (current === null || typeof current !== "object") {
				current = null;
				break;
			}
			current = /** @type {JsonValue} */ (
				/** @type {JsonObject} */
				(current)[field[j]]
			);
		}
		return current;
	}
	return content[field];
}

module.exports.cachedCdUp = cachedCdUp;
module.exports.cdUp = cdUp;
module.exports.getField = getField;
module.exports.loadDescriptionFile = loadDescriptionFile;
