export = TsconfigPathsPlugin;
declare class TsconfigPathsPlugin {
	/**
	 * @param {true | string | TsconfigOptions} configFileOrOptions tsconfig file path or options object
	 * @param {boolean=} useIssuer whether results may depend on `context.issuer`, which needs caches that keep it apart
	 */
	constructor(
		configFileOrOptions: true | string | TsconfigOptions,
		useIssuer?: boolean | undefined,
	);
	/** @type {boolean} */
	useIssuer: boolean;
	/** @type {boolean} */
	isAutoConfigFile: boolean;
	/** @type {string} */
	configFile: string;
	/** @type {TsconfigReference[] | "auto"} */
	references: TsconfigReference[] | "auto";
	/** @type {string | undefined} */
	baseUrl: string | undefined;
	/**
	 * Paths maps by the parsed tsconfig.json they were built from; a cached
	 * file system hands back the same object until the file changes.
	 * @type {WeakMap<JsonObject, { configPath: string, map: TsconfigPathsMap, files: [string, unknown][], realPaths: [string, string | typeof READ_FAILED][], isFile: [string, boolean][] }>}
	 */
	_pathsMapCache: WeakMap<
		Resolver.JsonObject,
		{
			configPath: string;
			map: Resolver.TsconfigPathsMap;
			files: [string, unknown][];
			realPaths: [string, string | typeof READ_FAILED][];
			isFile: [string, boolean][];
		}
	>;
	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver: Resolver): void;
	/**
	 * Try the aliases of the paths data, then the ones of its fallback
	 * @param {Resolver} resolver the resolver
	 * @param {ResolveStepHook} target target
	 * @param {TsconfigPathsData} data paths data
	 * @param {ResolveRequest} request the request
	 * @param {ResolveContext} resolveContext the resolve context
	 * @param {(err?: null | Error, result?: null | ResolveRequest) => void} callback the callback
	 * @returns {void}
	 */
	_resolvePaths(
		resolver: Resolver,
		target: Resolver.ResolveStepHook,
		data: Resolver.TsconfigPathsData,
		request: Resolver.ResolveRequest,
		resolveContext: Resolver.ResolveContext,
		callback: (
			err?: null | Error,
			result?: null | Resolver.ResolveRequest,
		) => void,
	): void;
	/**
	 * Get TsconfigPathsMap for the request (with caching)
	 * @param {Resolver} resolver the resolver
	 * @param {ResolveRequest} request the request
	 * @param {ResolveContext} resolveContext the resolve context
	 * @param {(err: Error | null, result?: TsconfigPathsMap | null) => void} callback the callback
	 * @returns {void}
	 */
	_getTsconfigPathsMap(
		resolver: Resolver,
		request: Resolver.ResolveRequest,
		resolveContext: Resolver.ResolveContext,
		callback: (
			err: Error | null,
			result?: Resolver.TsconfigPathsMap | null,
		) => void,
	): void;
	/**
	 * Walk up from startDir to the filesystem root looking for tsconfig.json.
	 * Like TypeScript's own `findConfigFile` / `forEachAncestorDirectory`.
	 * @param {Resolver} resolver the resolver
	 * @param {string} startDir the directory to start searching from
	 * @param {(err: Error | null, result?: TsconfigPathsMap | null) => void} callback the callback
	 * @returns {void}
	 */
	_findTsconfigUpward(
		resolver: Resolver,
		startDir: string,
		callback: (
			err: Error | null,
			result?: Resolver.TsconfigPathsMap | null,
		) => void,
	): void;
	/**
	 * Load tsconfig.json and build complete TsconfigPathsMap
	 * Includes main project paths and all referenced projects
	 * @param {Resolver} resolver the resolver
	 * @param {string} absTsconfigPath absolute path to tsconfig.json
	 * @param {(err: Error | null, result?: TsconfigPathsMap) => void} callback the callback
	 * @returns {void}
	 */
	_loadTsconfigPathsMap(
		resolver: Resolver,
		absTsconfigPath: string,
		callback: (err: Error | null, result?: Resolver.TsconfigPathsMap) => void,
	): void;
	/**
	 * Build the TsconfigPathsMap of a tsconfig.json, with its referenced projects.
	 * Also passes the other inputs it was built from, for the cache.
	 * @param {Resolver} resolver the resolver
	 * @param {string} absTsconfigPath absolute path to tsconfig.json
	 * @param {JsonObject} parsed the parsed tsconfig.json
	 * @param {(err: Error | null, result?: TsconfigPathsMap, inputs?: BuildInputs) => void} callback the callback
	 * @returns {void}
	 */
	_buildTsconfigPathsMap(
		resolver: Resolver,
		absTsconfigPath: string,
		parsed: Resolver.JsonObject,
		callback: (
			err: Error | null,
			result?: Resolver.TsconfigPathsMap,
			inputs?: BuildInputs,
		) => void,
	): void;
	/**
	 * Select the correct TsconfigPathsData based on request.path (context-aware)
	 * Matches the behavior of tsconfig-paths-webpack-plugin
	 * @param {string | false} requestPath the request path
	 * @param {TsconfigPathsMap} tsconfigPathsMap the tsconfig paths map
	 * @param {Context=} requestContext context of the request
	 * @returns {TsconfigPathsData | null} the selected paths data
	 */
	_selectPathsDataForContext(
		requestPath: string | false,
		tsconfigPathsMap: Resolver.TsconfigPathsMap,
		requestContext?: Resolver.Context | undefined,
	): Resolver.TsconfigPathsData | null;
	/**
	 * Load tsconfig from extends path
	 * @param {Resolver} resolver the resolver
	 * @param {string} configFilePath current config file path
	 * @param {string} extendedConfigValue extends value
	 * @param {Set<string>} fileDependencies the file dependencies
	 * @param {Set<string>} visitedConfigPaths config paths being loaded (for circular extends detection)
	 * @param {(err: Error | null, result?: Tsconfig) => void} callback callback
	 * @returns {void}
	 */
	_loadTsconfigFromExtends(
		resolver: Resolver,
		configFilePath: string,
		extendedConfigValue: string,
		fileDependencies: Set<string>,
		visitedConfigPaths: Set<string>,
		callback: (err: Error | null, result?: Tsconfig) => void,
	): void;
	/**
	 * Load referenced tsconfig projects. Like in tsc, a reference names a
	 * directory with a tsconfig.json, or a config file when it ends with ".json".
	 * @param {Resolver} resolver the resolver
	 * @param {string} context the context
	 * @param {TsconfigReference[]} references array of references
	 * @param {Set<string>} fileDependencies the file dependencies
	 * @param {{ [baseUrl: string]: TsconfigPathsData }} referenceMatchMap the map to populate with the tsconfig.json of each directory
	 * @param {ReferencedProject[]} projects the list to fill, in the order of the references
	 * @param {(err: Error | null) => void} callback callback
	 * @param {Map<string, ReferencedProject>=} loadedProjects projects by config path, so that each one loads once
	 * @returns {void}
	 */
	_loadTsconfigReferences(
		resolver: Resolver,
		context: string,
		references: TsconfigReference[],
		fileDependencies: Set<string>,
		referenceMatchMap: {
			[baseUrl: string]: Resolver.TsconfigPathsData;
		},
		projects: ReferencedProject[],
		callback: (err: Error | null) => void,
		loadedProjects?: Map<string, ReferencedProject> | undefined,
	): void;
	/**
	 * Load tsconfig.json with extends support
	 * @param {Resolver} resolver the resolver
	 * @param {string} configFilePath absolute path to tsconfig.json
	 * @param {Set<string>} fileDependencies the file dependencies
	 * @param {Set<string> | undefined} visitedConfigPaths config paths being loaded (for circular extends detection)
	 * @param {(err: Error | null, result?: Tsconfig) => void} callback callback
	 * @returns {void}
	 */
	_loadTsconfig(
		resolver: Resolver,
		configFilePath: string,
		fileDependencies: Set<string>,
		visitedConfigPaths: Set<string> | undefined,
		callback: (err: Error | null, result?: Tsconfig) => void,
	): void;
	/**
	 * Apply `extends` to a parsed tsconfig.json and record its file dependencies
	 * @param {Resolver} resolver the resolver
	 * @param {string} configFilePath absolute path to tsconfig.json
	 * @param {JsonObject} parsed the parsed tsconfig.json
	 * @param {Set<string>} fileDependencies the file dependencies
	 * @param {Set<string>} visited config paths being loaded (for circular extends detection)
	 * @param {(err: Error | null, result?: Tsconfig) => void} callback callback
	 * @returns {void}
	 */
	_expandTsconfig(
		resolver: Resolver,
		configFilePath: string,
		parsed: Resolver.JsonObject,
		fileDependencies: Set<string>,
		visited: Set<string>,
		callback: (err: Error | null, result?: Tsconfig) => void,
	): void;
}
declare namespace TsconfigPathsPlugin {
	export {
		TsconfigCompilerOptions,
		TsconfigReference,
		Tsconfig,
		ReferencedProject,
		BuildInputs,
	};
}
import type Resolver from "./Resolver.js";
declare const READ_FAILED: unique symbol;
import type { TsconfigOptions } from "./ResolverFactory.js";
type TsconfigCompilerOptions = {
	/**
	 * Base URL for resolving paths
	 */
	baseUrl?: string | undefined;
	/**
	 * TypeScript paths mapping
	 */
	paths?:
		| {
				[key: string]: string[];
		  }
		| undefined;
	/**
	 * Directory of the emitted files
	 */
	outDir?: string | undefined;
	/**
	 * Directory of the emitted declarations
	 */
	declarationDir?: string | undefined;
	/**
	 * directory of the config file that declares `paths`, used when there is no `baseUrl`
	 */
	pathsBasePath?: string | undefined;
};
type TsconfigReference = {
	/**
	 * Path to the referenced project
	 */
	path: string;
};
type Tsconfig = {
	/**
	 * Compiler options
	 */
	compilerOptions?: TsconfigCompilerOptions | undefined;
	/**
	 * Extended configuration paths
	 */
	extends?: (string | string[]) | undefined;
	/**
	 * Project references
	 */
	references?: TsconfigReference[] | undefined;
	/**
	 * Files of the project
	 */
	files?: string[] | undefined;
	/**
	 * Patterns of the files of the project
	 */
	include?: string[] | undefined;
	/**
	 * Patterns of the files left out of `include`
	 */
	exclude?: string[] | undefined;
};
/**
 * A referenced project, with the projects it references itself.
 */
type ReferencedProject = {
	/**
	 * directory of its config file
	 */
	context: string;
	/**
	 * whether its config file is the tsconfig.json of the directory
	 */
	isDefault: boolean;
	/**
	 * its config, `undefined` when it can't be loaded
	 */
	config?: Tsconfig | undefined;
	/**
	 * its paths data, `undefined` without `paths` and `baseUrl`
	 */
	data?: Resolver.TsconfigPathsData | undefined;
	/**
	 * the projects it references
	 */
	references: ReferencedProject[];
};
type BuildInputs = {
	/**
	 * what each tsconfig.json read parsed to
	 */
	files: Map<string, unknown>;
	/**
	 * real path of each reference directory
	 */
	realPaths: Map<string, string | typeof READ_FAILED>;
	/**
	 * whether each extensionless `extends` path is a file
	 */
	isFile: Map<string, boolean>;
	/**
	 * directories of the references whose tsconfig.json has a `baseUrl` and no `paths`
	 */
	withoutPaths: Set<string>;
	/**
	 * false when an input cannot be checked again
	 */
	cacheable: boolean;
};
