export declare var createResolver: (options: UserResolveOptions) => Resolver;
import Resolver = require("./Resolver");
import type { AliasOption as AliasOptionEntry } from "./AliasUtils.js";
import type { FileSystem, JsonObject } from "./util/fs.js";
import type {
	PackageMapOptions,
	PackageMapPackages,
} from "./util/packageMap.js";
import type { TsconfigPathsMap } from "./util/tsconfigFiles.js";
import type { SubpathMapping } from "./util/entrypoints.js";
import type { ParsedIdentifier } from "./util/identifier.js";
import type { AsyncSeriesBailHook, AsyncSeriesHook, SyncHook } from "tapable";
export type KnownContext = {
	/**
	 * environments
	 */
	environments?: string[] | undefined;
	/**
	 * package id of the importing file in the package map, propagated from a previous result to disambiguate package entries that share a location (`@experimental`, see the `packageMap` option)
	 */
	packageId?: string | undefined;
};
export type Context = KnownContext & Record<any, any>;
export type ErrorWithDetail = Error & {
	details?: string;
};
export type ResolveCallback = (
	err: ErrorWithDetail | null,
	res?: string | false,
	req?: ResolveRequest,
) => void;
export type BaseResolveRequest = {
	/**
	 * path
	 */
	path: string | false;
	/**
	 * content
	 */
	context?: Context | undefined;
	/**
	 * description file path
	 */
	descriptionFilePath?: string | undefined;
	/**
	 * description file root
	 */
	descriptionFileRoot?: string | undefined;
	/**
	 * description file data
	 */
	descriptionFileData?: JsonObject | undefined;
	/**
	 * tsconfig paths map
	 */
	tsconfigPathsMap?: (TsconfigPathsMap | null | undefined) | undefined;
	/**
	 * relative path
	 */
	relativePath?: string | undefined;
	/**
	 * true when need to ignore symlinks, otherwise false
	 */
	ignoreSymlinks?: boolean | undefined;
	/**
	 * true when full specified, otherwise false
	 */
	fullySpecified?: boolean | undefined;
	/**
	 * package id the request was resolved to in the package map, to be propagated to resolutions made from the resulting file (`@experimental`, see the `packageMap` option)
	 */
	packageId?: string | undefined;
	/**
	 * set with the `resolveToSubpaths` option, when the requested directory itself is not mapped: the subpaths mapped below it by priority, `path` is the package root then
	 */
	subpathMappings?: SubpathMapping[] | undefined;
	/**
	 * inner request for internal usage
	 */
	__innerRequest?: string | undefined;
	/**
	 * inner request for internal usage
	 */
	__innerRequest_request?: string | undefined;
	/**
	 * inner relative path for internal usage
	 */
	__innerRequest_relativePath?: string | undefined;
	/**
	 * internal: shared marker `RestrictionsPlugin` flips when it filters out an existing target, letting `ExportsFieldPlugin` fall back instead of erroring
	 */
	__restrictionsMarker?:
		| {
				blocked: boolean;
		  }
		| undefined;
};
export type ResolveRequest = BaseResolveRequest & Partial<ParsedIdentifier>;
export type WriteOnlySet<T> = {
	add: (item: T) => void;
};
export type ResolveContextYield = (request: ResolveRequest) => void;
export type ResolveContext = {
	/**
	 * directories that was found on file system
	 */
	contextDependencies?: WriteOnlySet<string> | undefined;
	/**
	 * files that was found on file system
	 */
	fileDependencies?: WriteOnlySet<string> | undefined;
	/**
	 * dependencies that was not found on file system
	 */
	missingDependencies?: WriteOnlySet<string> | undefined;
	/**
	 * tip of the resolver call stack (a singly-linked list with Set-like API). For instance, `resolve → parsedResolve → describedResolve`. Accepts a legacy `Set<string>` for back-compat with older callers; it is normalized internally without a hot-path branch.
	 */
	stack?:
		(ReturnType<typeof Resolver.createStackEntry> | Set<string>) | undefined;
	/**
	 * log function
	 */
	log?: ((str: string) => void) | undefined;
	/**
	 * yield result, if provided plugins can return several results
	 */
	yield?: ResolveContextYield | undefined;
};
export type ResolveStepHook = AsyncSeriesBailHook<
	[ResolveRequest, ResolveContext],
	ResolveRequest | null
>;
export type KnownHooks = {
	/**
	 * resolve step hook
	 */
	resolveStep: SyncHook<[ResolveStepHook, ResolveRequest], void>;
	/**
	 * no resolve hook
	 */
	noResolve: SyncHook<[ResolveRequest, Error]>;
	/**
	 * resolve hook
	 */
	resolve: ResolveStepHook;
	/**
	 * result hook
	 */
	result: AsyncSeriesHook<[ResolveRequest, ResolveContext]>;
};
export type EnsuredHooks = {
	[key: string]: ResolveStepHook;
};
export type ResolveFunctionAsync = {
	(
		context: Context,
		parent: string | URL,
		specifier: string | URL,
		resolveContext: ResolveContext,
		callback: ResolveCallback,
	): void;
	(
		context: Context,
		parent: string | URL,
		specifier: string | URL,
		callback: ResolveCallback,
	): void;
	(
		parent: string | URL,
		specifier: string | URL,
		resolveContext: ResolveContext,
		callback: ResolveCallback,
	): void;
	(
		parent: string | URL,
		specifier: string | URL,
		callback: ResolveCallback,
	): void;
};
export type ResolveFunction = {
	(
		context: Context,
		parent: string | URL,
		specifier: string | URL,
		resolveContext?: ResolveContext,
	): string | false;
	(
		parent: string | URL,
		specifier: string | URL,
		resolveContext?: ResolveContext,
	): string | false;
};
export type ResolveFunctionPromise = {
	(
		context: Context,
		parent: string | URL,
		specifier: string | URL,
		resolveContext?: ResolveContext,
	): Promise<string | false>;
	(
		parent: string | URL,
		specifier: string | URL,
		resolveContext?: ResolveContext,
	): Promise<string | false>;
};
export type ResolveOptionsOptionalFS = Omit<UserResolveOptions, "fileSystem"> &
	Partial<Pick<UserResolveOptions, "fileSystem">>;
export type MainFieldOptions = {
	name: string | string[];
	forceRelative: boolean;
};
export type MainFieldParent = {
	root: string;
	data: JsonObject;
	next: MainFieldParent | undefined;
};
export type PathRestriction = {
	/**
	 * type of the restriction
	 */
	type: "path";
	/**
	 * normalized path the request has to be inside of
	 */
	rule: string;
};
export type RegExpRestriction = {
	/**
	 * type of the restriction
	 */
	type: "regexp";
	/**
	 * pattern the request has to match
	 */
	rule: RegExp;
};
export type Restriction = PathRestriction | RegExpRestriction;
export type ExtensionAliasOption = {
	alias: string | string[];
	extension: string;
};
export type Cache = {
	[k: string]: undefined | ResolveRequest | ResolveRequest[];
};
export type PnpApiImpl = {
	/**
	 * resolve to unqualified
	 */
	resolveToUnqualified: (
		packageName: string,
		issuer: string,
		options: {
			considerBuiltins: boolean;
		},
	) => string | null;
};
export type AliasOptionNewRequest = string | string[] | false;
export type AliasOptions = {
	[k: string]: AliasOptionNewRequest;
};
export type UserAliasOptionNewRequest = string | URL | (string | URL)[] | false;
export type UserAliasOptions = {
	[k: string]: UserAliasOptionNewRequest;
};
export type UserAliasOptionEntry = {
	alias: UserAliasOptionNewRequest;
	name: string;
	onlyModule?: boolean;
};
export type ExtensionAliasOptions = {
	[k: string]: string | string[];
};
export type Falsy = false | 0 | "" | null | undefined;
export type Plugin =
	| {
			apply: (resolver: Resolver) => void;
	  }
	| ((this: Resolver, resolver: Resolver) => void)
	| Falsy;
export type TsconfigOptions = {
	/**
	 * A relative path to the tsconfig file based on cwd, or an absolute path of tsconfig file
	 */
	configFile?: string | undefined;
	/**
	 * References to other tsconfig files. 'auto' inherits from TypeScript config, or an array of relative/absolute paths
	 */
	references?: (string[] | "auto") | undefined;
	/**
	 * Override baseUrl from tsconfig.json. If provided, this value will be used instead of the baseUrl in the tsconfig file
	 */
	baseUrl?: string | undefined;
};
export type UserTsconfigOptions = {
	/**
	 * A path, or `file:` URL, pointing at the tsconfig file
	 */
	configFile?: (string | URL) | undefined;
	/**
	 * References to other tsconfig files. 'auto' inherits from TypeScript config, or an array of relative/absolute paths or `file:` URLs
	 */
	references?: ((string | URL)[] | "auto") | undefined;
	/**
	 * Override baseUrl from tsconfig.json with a path or `file:` URL
	 */
	baseUrl?: (string | URL) | undefined;
};
export type UserPackageMapOptions = {
	/**
	 * A path, or `file:` `URL` instance, pointing at the package map file. Required together with `packages`, whose relative `url` values are resolved against it
	 */
	configFile?: (string | URL) | undefined;
	/**
	 * An already-parsed `packages` object, used instead of reading `configFile` from disk
	 */
	packages?: PackageMapPackages | undefined;
};
export type UserResolveOptions = {
	/**
	 * A list of module alias configurations or an object which maps key to value
	 */
	alias?: (UserAliasOptions | UserAliasOptionEntry[]) | undefined;
	/**
	 * A list of module alias configurations or an object which maps key to value, applied only after modules option
	 */
	fallback?: (UserAliasOptions | UserAliasOptionEntry[]) | undefined;
	/**
	 * An object which maps extension to extension aliases
	 */
	extensionAlias?: ExtensionAliasOptions | undefined;
	/**
	 * Also apply `extensionAlias` to paths resolved through the package.json `exports` field. Off by default (Node.js-aligned); when enabled, matches TypeScript's behavior for packages that ship TS sources alongside compiled JS.
	 */
	extensionAliasForExports?: boolean | undefined;
	/**
	 * A list of alias fields in description files
	 */
	aliasFields?: (string | string[])[] | undefined;
	/**
	 * A function which decides whether a request should be cached or not. An object is passed with at least `path` and `request` properties.
	 */
	cachePredicate?: ((predicate: ResolveRequest) => boolean) | undefined;
	/**
	 * Whether or not the unsafeCache should include request context as part of the cache key.
	 */
	cacheWithContext?: boolean | undefined;
	/**
	 * A list of description files to read from
	 */
	descriptionFiles?: string[] | undefined;
	/**
	 * A list of exports field condition names.
	 */
	conditionNames?: string[] | undefined;
	/**
	 * Enforce that a extension from extensions must be used
	 */
	enforceExtension?: boolean | undefined;
	/**
	 * A list of exports fields in description files
	 */
	exportsFields?: (string | string[])[] | undefined;
	/**
	 * A list of imports fields in description files
	 */
	importsFields?: (string | string[])[] | undefined;
	/**
	 * A list of extensions which should be tried for files
	 */
	extensions?: string[] | undefined;
	/**
	 * The file system which should be used
	 */
	fileSystem: FileSystem;
	/**
	 * Use this cache object to unsafely cache the successful requests
	 */
	unsafeCache?: (Cache | boolean) | undefined;
	/**
	 * Resolve symlinks to their symlinked location
	 */
	symlinks?: boolean | undefined;
	/**
	 * A prepared Resolver to which the plugins are attached
	 */
	resolver?: Resolver | undefined;
	/**
	 * A list of directories to resolve modules from, can be absolute path, folder name, or a `file:` URL
	 */
	modules?: ((string | URL)[] | string | URL) | undefined;
	/**
	 * A list of main fields in description files
	 */
	mainFields?:
		| (
				| string
				| string[]
				| {
						name: string | string[];
						forceRelative: boolean;
				  }
		  )[]
		| undefined;
	/**
	 * A list of main files in directories
	 */
	mainFiles?: string[] | undefined;
	/**
	 * A list of additional resolve plugins which should be applied
	 */
	plugins?: Plugin[] | undefined;
	/**
	 * A Node.js package map file path (or `file:` `URL` instance), or an object with the already-parsed `packages`. When set, bare specifiers resolve through the map instead of `node_modules` (`@experimental`)
	 */
	packageMap?: (string | URL | UserPackageMapOptions) | undefined;
	/**
	 * A PnP API that should be used - null is "never", undefined is "auto"
	 */
	pnpApi?: (PnpApiImpl | null) | undefined;
	/**
	 * A list of root paths, each an absolute path or a `file:` URL
	 */
	roots?: (string | URL)[] | undefined;
	/**
	 * The request is already fully specified and no extensions or directories are resolved for it
	 */
	fullySpecified?: boolean | undefined;
	/**
	 * Resolve to a context instead of a file
	 */
	resolveToContext?: boolean | undefined;
	/**
	 * With `resolveToContext`, resolve a directory the package.json `exports` or `imports` field does not map to the subpaths it maps below that directory, reported as `subpathMappings` of the result
	 */
	resolveToSubpaths?: boolean | undefined;
	/**
	 * A list of resolve restrictions, each an absolute path, a `file:` URL, or a RegExp
	 */
	restrictions?: (string | URL | RegExp)[] | undefined;
	/**
	 * Use only the sync constraints of the file system calls
	 */
	useSyncFileSystemCalls?: boolean | undefined;
	/**
	 * Prefer to resolve module requests as relative requests before falling back to modules
	 */
	preferRelative?: boolean | undefined;
	/**
	 * Prefer to resolve server-relative urls as absolute paths before falling back to resolve in roots
	 */
	preferAbsolute?: boolean | undefined;
	/**
	 * TypeScript config file path (or `file:` URL) or config object with configFile and references
	 */
	tsconfig?: (string | URL | boolean | UserTsconfigOptions) | undefined;
};
export type ResolveOptions = {
	/**
	 * alias
	 */
	alias: AliasOptionEntry[];
	/**
	 * fallback
	 */
	fallback: AliasOptionEntry[];
	/**
	 * alias fields
	 */
	aliasFields: Set<string | string[]>;
	/**
	 * extension alias
	 */
	extensionAlias: ExtensionAliasOption[];
	/**
	 * apply extension alias to exports field targets
	 */
	extensionAliasForExports: boolean;
	/**
	 * cache predicate
	 */
	cachePredicate: (predicate: ResolveRequest) => boolean;
	/**
	 * cache with context
	 */
	cacheWithContext: boolean;
	/**
	 * A list of exports field condition names.
	 */
	conditionNames: Set<string>;
	/**
	 * description files
	 */
	descriptionFiles: string[];
	/**
	 * enforce extension
	 */
	enforceExtension: boolean;
	/**
	 * exports fields
	 */
	exportsFields: Set<string | string[]>;
	/**
	 * imports fields
	 */
	importsFields: Set<string | string[]>;
	/**
	 * extensions
	 */
	extensions: Set<string>;
	/**
	 * fileSystem
	 */
	fileSystem: FileSystem;
	/**
	 * unsafe cache
	 */
	unsafeCache: Cache | false;
	/**
	 * symlinks
	 */
	symlinks: boolean;
	/**
	 * resolver
	 */
	resolver?: Resolver | undefined;
	/**
	 * modules
	 */
	modules: (string | string[])[];
	/**
	 * main fields
	 */
	mainFields: {
		name: string[];
		forceRelative: boolean;
	}[];
	/**
	 * main files
	 */
	mainFiles: Set<string>;
	/**
	 * plugins
	 */
	plugins: Plugin[];
	/**
	 * package map
	 */
	packageMap: PackageMapOptions | null;
	/**
	 * pnp API
	 */
	pnpApi: PnpApiImpl | null;
	/**
	 * roots
	 */
	roots: Set<string>;
	/**
	 * fully specified
	 */
	fullySpecified: boolean;
	/**
	 * resolve to context
	 */
	resolveToContext: boolean;
	/**
	 * resolve a directory to the subpaths mapped below it
	 */
	resolveToSubpaths: boolean;
	/**
	 * restrictions
	 */
	restrictions: Set<string | RegExp>;
	/**
	 * prefer relative
	 */
	preferRelative: boolean;
	/**
	 * prefer absolute
	 */
	preferAbsolute: boolean;
	/**
	 * tsconfig file path or config object
	 */
	tsconfig: string | boolean | TsconfigOptions;
};
