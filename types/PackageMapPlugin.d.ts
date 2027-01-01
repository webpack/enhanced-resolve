export = PackageMapPlugin;
declare namespace PackageMapPlugin {
	export { PackageMapOptions, PackageMapCallback };
}
/**
 * Resolves bare specifiers through a Node.js package map instead of walking
 * `node_modules`: the importing package's `dependencies` table names the
 * package id to use, and that entry's location is handed to the regular
 * resolution pipeline to finish the job (`exports`, `main`, extensions...).
 *
 * The importing package is taken from an explicit package id when the caller
 * propagates one (`context.packageId`, or `packageId` carried over from a
 * previous result) and located by path otherwise. Two situations are hard
 * errors rather than a miss, because guessing would silently resolve to the
 * wrong package: the importer sitting outside every mapped package, and
 * several package entries sharing the importer's location. A specifier that is
 * simply absent from `dependencies` is reported as unresolved, and no
 * `node_modules` fallback is attempted.
 * @experimental Package maps are stability 1 (experimental) in Node.js and are
 * only reachable there behind `--experimental-package-map`. This plugin tracks
 * that specification and may change with it, including in a patch release.
 */
declare class PackageMapPlugin {
	source: string | ResolveStepHook;
	options: PackageMapOptions;
	symlinks: boolean;
	target: string | ResolveStepHook;
	/** @type {PackageMap | undefined} */
	_packageMap: PackageMap | undefined;
	/** @type {PackageMapCallback[] | undefined} */
	_pending: PackageMapCallback[] | undefined;
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {PackageMapOptions} options package map options
	 * @param {boolean} symlinks whether the resolver resolves symlinks
	 * @param {string | ResolveStepHook} target target
	 */
	constructor(
		source: string | ResolveStepHook,
		options: PackageMapOptions,
		symlinks: boolean,
		target: string | ResolveStepHook,
	);
	/**
	 * Read and parse the configuration file once, queueing every request that
	 * arrives while the read is in flight so a cold start does not re-read the
	 * same file for each of them.
	 * @param {Resolver} resolver the resolver
	 * @param {ResolveContext} resolveContext resolve context
	 * @param {PackageMapCallback} callback callback
	 * @returns {void}
	 */
	_getPackageMap(
		resolver: Resolver,
		resolveContext: ResolveContext,
		callback: PackageMapCallback,
	): void;
	/**
	 * Hand back the configuration file path package locations resolve against:
	 * its real path when the resolver follows symlinks, and the path as given
	 * otherwise. A configuration file whose real path cannot be read (it may not
	 * exist, or the file system may not implement it) is used as-is, so the
	 * read below reports the problem.
	 * @param {Resolver} resolver the resolver
	 * @param {(configFile: string) => void} callback callback
	 * @returns {void}
	 */
	_resolveConfigFile(
		resolver: Resolver,
		callback: (configFile: string) => void,
	): void;
	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver: Resolver): void;
}
import type Resolver from "./Resolver.js";
import type { ResolveContext, ResolveStepHook } from "./Resolver.js";
import type { PackageMap, PackageMapPackages } from "./util/packageMap.js";
type PackageMapOptions = {
	/**
	 * absolute path of the configuration file, read lazily when `packages` is not given
	 */
	configFile: string;
	/**
	 * an already-parsed `packages` object, used instead of reading `configFile`
	 */
	packages: PackageMapPackages | null;
};
type PackageMapCallback = (err: Error | null, packageMap?: PackageMap) => void;
