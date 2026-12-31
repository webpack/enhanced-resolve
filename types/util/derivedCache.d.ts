/**
 * Values computed from cached results of one file system function. All of them
 * go as soon as the file system drops any of those results.
 */
export type DerivedCache<T> = {
	/**
	 * grows whenever cached results are dropped
	 */
	version: number;
	/**
	 * get a value
	 */
	getDerived: (key: string) => T | undefined;
	/**
	 * set a value computed from results read since `version`
	 */
	setDerived: (key: string, value: T, version: number) => void;
};
export type CachedFunction =
	| FileSystem["readlink"]
	| SyncFileSystem["readlinkSync"]
	| FileSystem["readJson"]
	| SyncFileSystem["readJsonSync"];
/**
 * @template T
 * @param {CachedFunction} fn file system function
 * @returns {DerivedCache<T> | undefined} its derived cache, if it has one
 */
export function getDerivedCache<T>(
	fn: CachedFunction,
): DerivedCache<T> | undefined;
/**
 * @param {CachedFunction} fn function that reads through the cache
 * @param {DerivedCache<unknown> | undefined} derivedCache its derived cache
 * @returns {void}
 */
export function setDerivedCache(
	fn: CachedFunction,
	derivedCache: DerivedCache<unknown> | undefined,
): void;
/**
 * @param {FileSystem["readlink"]} readlink function that calls the current `readlinkSync` of `fileSystem`
 * @param {SyncFileSystem} fileSystem file system
 * @returns {void}
 */
export function setSyncCall(
	readlink: FileSystem["readlink"],
	fileSystem: SyncFileSystem,
): void;
import type { FileSystem } from "../Resolver.js";
import type { SyncFileSystem } from "../Resolver.js";
