/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Alexander Akait @alexander-akait
*/

"use strict";

/** @import { FileSystem, SyncFileSystem } from "../Resolver.js" */

/**
 * Values computed from cached results of one file system function. All of them
 * go as soon as the file system drops any of those results.
 * @template T
 * @typedef {object} DerivedCache
 * @property {number} version grows whenever cached results are dropped
 * @property {(key: string) => T | undefined} getDerived get a value
 * @property {(key: string, value: T, version: number) => void} setDerived set a value computed from results read since `version`
 */

/** @typedef {FileSystem["readlink"] | SyncFileSystem["readlinkSync"] | FileSystem["readJson"] | SyncFileSystem["readJsonSync"]} CachedFunction */
/** @typedef {"readlinkSync" | "readJsonSync"} SyncName */

// Keyed by the function, so a plugin that replaces it on a file system turns
// its derived cache off
/** @type {WeakMap<NonNullable<CachedFunction>, DerivedCache<unknown>>} */
const derivedCaches = new WeakMap();
/** @type {WeakMap<NonNullable<CachedFunction>, { fileSystem: SyncFileSystem, name: SyncName }>} */
const syncCalls = new WeakMap();

/**
 * @param {CachedFunction} fn function that reads through the cache
 * @param {DerivedCache<unknown>} derivedCache its derived cache
 * @returns {void}
 */
const setDerivedCache = (fn, derivedCache) => {
	if (fn) derivedCaches.set(fn, derivedCache);
};

/**
 * @param {CachedFunction} fn function that only calls a sync one
 * @param {SyncFileSystem} fileSystem file system of the sync one
 * @param {SyncName} name name of the sync one
 * @returns {void}
 */
const setSyncCall = (fn, fileSystem, name) => {
	if (fn) syncCalls.set(fn, { fileSystem, name });
};

/**
 * @template T
 * @param {CachedFunction} fn file system function
 * @returns {DerivedCache<T> | undefined} its derived cache, if it has one
 */
const getDerivedCache = (fn) => {
	if (!fn) return;
	let derivedCache = derivedCaches.get(fn);
	if (derivedCache === undefined) {
		const syncCall = syncCalls.get(fn);
		if (syncCall === undefined) return;
		const syncFn = syncCall.fileSystem[syncCall.name];
		derivedCache = syncFn && derivedCaches.get(syncFn);
	}
	return /** @type {DerivedCache<T> | undefined} */ (derivedCache);
};

module.exports.getDerivedCache = getDerivedCache;
module.exports.setDerivedCache = setDerivedCache;
module.exports.setSyncCall = setSyncCall;
