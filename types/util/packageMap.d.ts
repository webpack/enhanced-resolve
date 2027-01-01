export { createError };
export { findPackageIds };
export { parsePackageMap };
import type { JsonObject } from "./fs.js";
export type PackageMapOptions = {
	/**
	 * absolute path of the configuration file, read lazily when `packages` is not given
	 */
	configFile: string;
	/**
	 * an already-parsed `packages` object, used instead of reading `configFile`
	 */
	packages: PackageMapPackages | null;
};
export type PackageMapCallback = (
	err: Error | null,
	packageMap?: PackageMap,
) => void;
export type PackageMapDependencies = {
	[specifier: string]: string;
};
export type PackageMapPackage = {
	/**
	 * an absolute or relative `file:` URL, resolved against the configuration file
	 */
	url: string;
	/**
	 * bare specifier to package id
	 */
	dependencies?: PackageMapDependencies | undefined;
};
export type PackageMapPackages = {
	[id: string]: PackageMapPackage;
};
export type PackageMapJson = {
	/**
	 * package entries by package id
	 */
	packages: PackageMapPackages;
};
export type PackageMapEntry = {
	/**
	 * the package id this entry is keyed by
	 */
	id: string;
	/**
	 * absolute filesystem path the entry's `url` points at
	 */
	path: string;
	/**
	 * bare specifier to package id
	 */
	dependencies: Map<string, string>;
};
export type PackageMap = {
	/**
	 * entries by package id
	 */
	packages: Map<string, PackageMapEntry>;
	/**
	 * package ids by location, longest path first
	 */
	locations: {
		path: string;
		ids: string[];
	}[];
};
/** @import { JsonObject } from "./fs.js" */
/**
 * @typedef {object} PackageMapOptions
 * @property {string} configFile absolute path of the configuration file, read lazily when `packages` is not given
 * @property {PackageMapPackages | null} packages an already-parsed `packages` object, used instead of reading `configFile`
 */
/** @typedef {(err: Error | null, packageMap?: PackageMap) => void} PackageMapCallback */
/** @typedef {{ [specifier: string]: string }} PackageMapDependencies */
/**
 * A single entry of the configuration file's `packages` object.
 * @typedef {object} PackageMapPackage
 * @property {string} url an absolute or relative `file:` URL, resolved against the configuration file
 * @property {PackageMapDependencies=} dependencies bare specifier to package id
 */
/** @typedef {{ [id: string]: PackageMapPackage }} PackageMapPackages */
/**
 * The parsed contents of a package map configuration file.
 * @typedef {object} PackageMapJson
 * @property {PackageMapPackages} packages package entries by package id
 */
/**
 * @typedef {object} PackageMapEntry
 * @property {string} id the package id this entry is keyed by
 * @property {string} path absolute filesystem path the entry's `url` points at
 * @property {Map<string, string>} dependencies bare specifier to package id
 */
/**
 * @typedef {object} PackageMap
 * @property {Map<string, PackageMapEntry>} packages entries by package id
 * @property {{ path: string, ids: string[] }[]} locations package ids by location, longest path first
 */
/**
 * @param {string} message message
 * @param {string} code error code
 * @returns {Error & { code: string }} the error
 */
declare function createError(
	message: string,
	code: string,
): Error & {
	code: string;
};
/**
 * Parse and validate a package map configuration file.
 *
 * Dangling dependency targets are rejected here rather than at resolution
 * time: the map is static, so a broken table is a configuration error that is
 * better surfaced once and in full.
 * @param {JsonObject} data the parsed configuration file contents
 * @param {string} configFilePath absolute path of the configuration file, used as the base for relative urls
 * @returns {PackageMap} the parsed package map
 */
declare function parsePackageMap(
	data: JsonObject,
	configFilePath: string,
): PackageMap;
/**
 * Find the package ids whose location contains `filePath`. More than one id is
 * returned when several package entries share the same `url`, which the caller
 * has to disambiguate with an explicit package id.
 * @param {PackageMap} packageMap the package map
 * @param {string} filePath an absolute filesystem path
 * @returns {string[]} the matching package ids, empty when the path is outside every package
 */
declare function findPackageIds(
	packageMap: PackageMap,
	filePath: string,
): string[];
