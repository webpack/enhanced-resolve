export { compileTsconfigFiles };
export { includesDirectory };
export { includesFile };
import type Resolver from "../Resolver.js";
import type { CompiledAliasOptions } from "../AliasUtils.js";
export type TsconfigPathsMap = {
	/**
	 * main tsconfig paths data
	 */
	main: TsconfigPathsData;
	/**
	 * main tsconfig base URL (absolute path)
	 */
	mainContext: string;
	/**
	 * referenced tsconfig paths data mapped by baseUrl
	 */
	refs: {
		[baseUrl: string]: TsconfigPathsData;
	};
	/**
	 * all contexts (main + refs) for quick lookup
	 */
	allContexts: {
		[context: string]: TsconfigPathsData;
	};
	/**
	 * precomputed `Object.keys(allContexts)` — read-only; used on the `_selectPathsDataForContext` hot path
	 */
	contextList: string[];
	/**
	 * symlinked directories with their real paths
	 */
	links: [string, string][];
	/**
	 * configs chosen by the files they include, `undefined` without any
	 */
	projects: TsconfigProjects | undefined;
	/**
	 * file dependencies
	 */
	fileDependencies: Set<string>;
};
export type TsconfigProject = {
	/**
	 * the files it includes
	 */
	files: TsconfigFiles;
	/**
	 * its paths data, `undefined` to use what applies to the directory anyway
	 */
	data: TsconfigPathsData | undefined;
};
export type TsconfigProjects = {
	/**
	 * configs by their directory (absolute path), innermost first
	 */
	byDirectory: {
		context: string;
		projects: TsconfigProject[];
	}[];
	/**
	 * configs that include something outside of their directory
	 */
	outside: TsconfigProject[];
	/**
	 * whether files of one directory can use different configs
	 */
	perFile: boolean;
};
export type TsconfigPathsData = {
	/**
	 * tsconfig file data
	 */
	alias: CompiledAliasOptions;
	/**
	 * tsconfig file data
	 */
	modules: string[];
	/**
	 * every target of the `*` path and `baseUrl`, only when one of them isn't a directory in `modules`
	 */
	patterns: string[] | undefined;
	/**
	 * paths data to try when this one finds nothing
	 */
	fallback?: TsconfigPathsData | undefined;
};
export type TsconfigCompilerOptions = {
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
export type TsconfigReference = {
	/**
	 * Path to the referenced project
	 */
	path: string;
};
export type Tsconfig = {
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
export type ReferencedProject = {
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
	data?: TsconfigPathsData | undefined;
	/**
	 * the projects it references
	 */
	references: ReferencedProject[];
};
export type BuildInputs = {
	/**
	 * what each tsconfig.json read parsed to
	 */
	files: Map<string, unknown>;
	/**
	 * real path of each reference directory
	 */
	realPaths: Map<string, string | symbol>;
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
export type TsconfigFiles = {
	/**
	 * directory of the config, without a trailing separator
	 */
	root: string;
	/**
	 * whether `root` is a Windows path
	 */
	windows: boolean;
	/**
	 * matches the directories it includes, `null` when it includes none as a whole
	 */
	include: RegExp | null;
	/**
	 * matches the files and directories it excludes
	 */
	exclude: RegExp | null;
	/**
	 * matches the files it includes, before `exclude`
	 */
	includeFile: RegExp | null;
	/**
	 * the files it lists, which `exclude` doesn't affect
	 */
	files: Set<string>;
	/**
	 * whether files of one directory can differ
	 */
	perFile: boolean;
	/**
	 * whether it includes something outside of `root`
	 */
	outside: boolean;
};
/**
 * Compile what a config includes. When only the directory of a request is known
 * and not its file, just the patterns that take every file of a directory count:
 * "src" does, "src/*.test.ts" and `files` don't.
 * @param {Resolver} resolver resolver instance
 * @param {string} configDir directory of the config
 * @param {{ files?: unknown, include?: unknown, exclude?: unknown, compilerOptions?: { outDir?: unknown, declarationDir?: unknown } }} config the config
 * @returns {TsconfigFiles} what it includes
 */
declare const compileTsconfigFiles: (
	resolver: Resolver,
	configDir: string,
	config: {
		files?: unknown;
		include?: unknown;
		exclude?: unknown;
		compilerOptions?: {
			outDir?: unknown;
			declarationDir?: unknown;
		};
	},
) => TsconfigFiles;
/**
 * @param {TsconfigFiles} files what a config includes
 * @param {string} directory a directory
 * @returns {boolean} whether the config includes the directory
 */
declare const includesDirectory: (
	{ windows, include, exclude }: TsconfigFiles,
	directory: string,
) => boolean;
/**
 * @param {TsconfigFiles} files what a config includes
 * @param {string} file a file
 * @returns {boolean} whether the config includes the file
 */
declare const includesFile: (
	{ windows, files, includeFile, exclude }: TsconfigFiles,
	file: string,
) => boolean;
