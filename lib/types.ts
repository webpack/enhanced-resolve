/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/

// Types shared by `lib/`. They live here because TypeScript can't export them
// from a file with `module.exports = value` in a way that every version accepts.

import type { AsyncSeriesBailHook, AsyncSeriesHook, SyncHook } from "tapable";
import type { CompiledAliasOptions } from "./AliasUtils.js";
import type Resolver from "./Resolver.js";
import type { UserResolveOptions } from "./ResolverFactory.js";
import type { PackageMap, PackageMapPackages } from "./util/packageMap.js";
import type { CachedBasename, CachedDirname, CachedJoin } from "./util/path.js";
import type { TsconfigFiles } from "./util/tsconfigFiles.js";

// Types of symbols that are private to a file in `lib/`
declare const alreadyTriedMainField: unique symbol;
declare const mainFieldParents: unique symbol;
declare const readFailed: unique symbol;
export type AlreadyTriedMainField = typeof alreadyTriedMainField;
export type MainFieldParents = typeof mainFieldParents;
export type ReadFailed = typeof readFailed;

type StackEntry = ReturnType<typeof Resolver.createStackEntry>;

export type JoinCacheEntry = {
	/**
	 * cached join function
	 */
	fn: CachedJoin["fn"];
	/**
	 * the underlying cache map
	 */
	cache: CachedJoin["cache"];
};

export type DirnameCacheEntry = {
	/**
	 * cached dirname function
	 */
	fn: CachedDirname["fn"];
	/**
	 * the underlying cache map
	 */
	cache: CachedDirname["cache"];
};

export type BasenameCacheEntry = {
	/**
	 * cached dirname function
	 */
	fn: CachedBasename["fn"];
	/**
	 * the underlying cache map
	 */
	cache: CachedBasename["cache"];
};

export type PathCacheFunctions = {
	/**
	 * cached join
	 */
	join: JoinCacheEntry;
	/**
	 * cached dirname
	 */
	dirname: DirnameCacheEntry;
	/**
	 * cached basename
	 */
	basename: BasenameCacheEntry;
};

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

export type PossibleFileSystemError = {
	/**
	 * code
	 */
	code?: string | undefined;
	/**
	 * number
	 */
	errno?: number | undefined;
	/**
	 * path
	 */
	path?: string | undefined;
	/**
	 * syscall
	 */
	syscall?: string | undefined;
};

export type FileSystemCallback<T> = (
	err: (PossibleFileSystemError & Error) | null,
	result?: T | undefined,
) => any;

export type PathLike = string | Buffer | URL;

export type PathOrFileDescriptor = PathLike | number;

export type ObjectEncodingOptions = {
	/**
	 * encoding
	 */
	encoding?: (BufferEncoding | null | undefined) | undefined;
};

export type EncodingOption =
	ObjectEncodingOptions | BufferEncoding | undefined | null;

export type StringCallback = (
	err: NodeJS.ErrnoException | null,
	result?: string,
) => void;

export type BufferCallback = (
	err: NodeJS.ErrnoException | null,
	result?: Buffer,
) => void;

export type StringOrBufferCallback = (
	err: NodeJS.ErrnoException | null,
	result?: string | Buffer,
) => void;

export type StatsCallback = (
	err: NodeJS.ErrnoException | null,
	result?: IStats,
) => void;

export type BigIntStatsCallback = (
	err: NodeJS.ErrnoException | null,
	result?: IBigIntStats,
) => void;

export type StatsOrBigIntStatsCallback = (
	err: NodeJS.ErrnoException | null,
	result?: IStats | IBigIntStats,
) => void;

export type ReadJsonCallback = (
	err: NodeJS.ErrnoException | Error | null,
	result?: JsonObject,
) => void;

export type IStatsBase<T> = {
	/**
	 * is file
	 */
	isFile: () => boolean;
	/**
	 * is directory
	 */
	isDirectory: () => boolean;
	/**
	 * is block device
	 */
	isBlockDevice: () => boolean;
	/**
	 * is character device
	 */
	isCharacterDevice: () => boolean;
	/**
	 * is symbolic link
	 */
	isSymbolicLink: () => boolean;
	/**
	 * is FIFO
	 */
	isFIFO: () => boolean;
	/**
	 * is socket
	 */
	isSocket: () => boolean;
	/**
	 * dev
	 */
	dev: T;
	/**
	 * ino
	 */
	ino: T;
	/**
	 * mode
	 */
	mode: T;
	/**
	 * nlink
	 */
	nlink: T;
	/**
	 * uid
	 */
	uid: T;
	/**
	 * gid
	 */
	gid: T;
	/**
	 * rdev
	 */
	rdev: T;
	/**
	 * size
	 */
	size: T;
	/**
	 * blksize
	 */
	blksize: T;
	/**
	 * blocks
	 */
	blocks: T;
	/**
	 * atime ms
	 */
	atimeMs: T;
	/**
	 * mtime ms
	 */
	mtimeMs: T;
	/**
	 * ctime ms
	 */
	ctimeMs: T;
	/**
	 * birthtime ms
	 */
	birthtimeMs: T;
	/**
	 * atime
	 */
	atime: Date;
	/**
	 * mtime
	 */
	mtime: Date;
	/**
	 * ctime
	 */
	ctime: Date;
	/**
	 * birthtime
	 */
	birthtime: Date;
};

export type IStats = IStatsBase<number>;

export type IBigIntStats = IStatsBase<bigint> & {
	atimeNs: bigint;
	mtimeNs: bigint;
	ctimeNs: bigint;
	birthtimeNs: bigint;
};

export type Dirent<T extends string | Buffer = string> = {
	/**
	 * true when is file, otherwise false
	 */
	isFile: () => boolean;
	/**
	 * true when is directory, otherwise false
	 */
	isDirectory: () => boolean;
	/**
	 * true when is block device, otherwise false
	 */
	isBlockDevice: () => boolean;
	/**
	 * true when is character device, otherwise false
	 */
	isCharacterDevice: () => boolean;
	/**
	 * true when is symbolic link, otherwise false
	 */
	isSymbolicLink: () => boolean;
	/**
	 * true when is FIFO, otherwise false
	 */
	isFIFO: () => boolean;
	/**
	 * true when is socket, otherwise false
	 */
	isSocket: () => boolean;
	/**
	 * name
	 */
	name: T;
	/**
	 * path
	 */
	parentPath: string;
	/**
	 * path
	 */
	path?: string | undefined;
};

export type StatOptions = {
	/**
	 * need bigint values
	 */
	bigint?: (boolean | undefined) | undefined;
};

export type StatSyncOptions = {
	/**
	 * need bigint values
	 */
	bigint?: (boolean | undefined) | undefined;
	/**
	 * throw if no entry
	 */
	throwIfNoEntry?: (boolean | undefined) | undefined;
};

export type ReadFile = {
	(
		path: PathOrFileDescriptor,
		options:
			| ({
					encoding?: null | undefined;
					flag?: string | undefined;
			  } & import("events").Abortable)
			| undefined
			| null,
		callback: BufferCallback,
	): void;
	(
		path: PathOrFileDescriptor,
		options:
			| ({
					encoding: BufferEncoding;
					flag?: string | undefined;
			  } & import("events").Abortable)
			| BufferEncoding,
		callback: StringCallback,
	): void;
	(
		path: PathOrFileDescriptor,
		options:
			| (ObjectEncodingOptions & {
					flag?: string | undefined;
			  } & import("events").Abortable)
			| BufferEncoding
			| undefined
			| null,
		callback: StringOrBufferCallback,
	): void;
	(path: PathOrFileDescriptor, callback: BufferCallback): void;
};

export type BufferEncodingOption =
	| "buffer"
	| {
			encoding: "buffer";
	  };

export type ReadFileSync = {
	(
		path: PathOrFileDescriptor,
		options?: {
			encoding?: null | undefined;
			flag?: string | undefined;
		} | null,
	): Buffer;
	(
		path: PathOrFileDescriptor,
		options:
			| {
					encoding: BufferEncoding;
					flag?: string | undefined;
			  }
			| BufferEncoding,
	): string;
	(
		path: PathOrFileDescriptor,
		options: ObjectEncodingOptions & {
			flag?: string | undefined;
		},
	): string | Buffer;
};

export type Readdir = {
	(
		path: PathLike,
		options:
			| {
					encoding: BufferEncoding | null;
					withFileTypes?: false | undefined;
					recursive?: boolean | undefined;
			  }
			| BufferEncoding
			| undefined
			| null,
		callback: (err: NodeJS.ErrnoException | null, files?: string[]) => void,
	): void;
	(
		path: PathLike,
		options:
			| {
					encoding: "buffer";
					withFileTypes?: false | undefined;
					recursive?: boolean | undefined;
			  }
			| "buffer",
		callback: (err: NodeJS.ErrnoException | null, files?: Buffer[]) => void,
	): void;
	(
		path: PathLike,
		options:
			| (ObjectEncodingOptions & {
					withFileTypes?: false | undefined;
					recursive?: boolean | undefined;
			  })
			| BufferEncoding
			| undefined
			| null,
		callback: (
			err: NodeJS.ErrnoException | null,
			files?: string[] | Buffer[],
		) => void,
	): void;
	(
		path: PathLike,
		callback: (err: NodeJS.ErrnoException | null, files?: string[]) => void,
	): void;
	(
		path: PathLike,
		options: ObjectEncodingOptions & {
			withFileTypes: true;
			recursive?: boolean | undefined;
		},
		callback: (
			err: NodeJS.ErrnoException | null,
			files?: Dirent<string>[],
		) => void,
	): void;
	(
		path: PathLike,
		options: {
			encoding: "buffer";
			withFileTypes: true;
			recursive?: boolean | undefined;
		},
		callback: (
			err: NodeJS.ErrnoException | null,
			files: Dirent<Buffer>[],
		) => void,
	): void;
};

export type ReaddirSync = {
	(
		path: PathLike,
		options?:
			| {
					encoding: BufferEncoding | null;
					withFileTypes?: false | undefined;
					recursive?: boolean | undefined;
			  }
			| BufferEncoding
			| null,
	): string[];
	(
		path: PathLike,
		options:
			| {
					encoding: "buffer";
					withFileTypes?: false | undefined;
					recursive?: boolean | undefined;
			  }
			| "buffer",
	): Buffer[];
	(
		path: PathLike,
		options?:
			| (ObjectEncodingOptions & {
					withFileTypes?: false | undefined;
					recursive?: boolean | undefined;
			  })
			| BufferEncoding
			| null,
	): string[] | Buffer[];
	(
		path: PathLike,
		options: ObjectEncodingOptions & {
			withFileTypes: true;
			recursive?: boolean | undefined;
		},
	): Dirent[];
	(
		path: PathLike,
		options: {
			encoding: "buffer";
			withFileTypes: true;
			recursive?: boolean | undefined;
		},
	): Dirent<Buffer>[];
};

export type ReadJson = (
	pathOrFileDescription: PathOrFileDescriptor,
	callback: ReadJsonCallback,
) => void;

export type ReadJsonSync = (
	pathOrFileDescription: PathOrFileDescriptor,
) => JsonObject;

export type Readlink = {
	(path: PathLike, options: EncodingOption, callback: StringCallback): void;
	(
		path: PathLike,
		options: BufferEncodingOption,
		callback: BufferCallback,
	): void;
	(
		path: PathLike,
		options: EncodingOption,
		callback: StringOrBufferCallback,
	): void;
	(path: PathLike, callback: StringCallback): void;
};

export type ReadlinkSync = {
	(path: PathLike, options?: EncodingOption): string;
	(path: PathLike, options: BufferEncodingOption): Buffer;
	(path: PathLike, options?: EncodingOption): string | Buffer;
};

export type LStat = {
	(path: PathLike, callback: StatsCallback): void;
	(
		path: PathLike,
		options:
			| (StatOptions & {
					bigint?: false | undefined;
			  })
			| undefined,
		callback: StatsCallback,
	): void;
	(
		path: PathLike,
		options: StatOptions & {
			bigint: true;
		},
		callback: BigIntStatsCallback,
	): void;
	(
		path: PathLike,
		options: StatOptions | undefined,
		callback: StatsOrBigIntStatsCallback,
	): void;
};

export type LStatSync = {
	(path: PathLike, options?: undefined): IStats;
	(
		path: PathLike,
		options?: StatSyncOptions & {
			bigint?: false | undefined;
			throwIfNoEntry: false;
		},
	): IStats | undefined;
	(
		path: PathLike,
		options: StatSyncOptions & {
			bigint: true;
			throwIfNoEntry: false;
		},
	): IBigIntStats | undefined;
	(
		path: PathLike,
		options?: StatSyncOptions & {
			bigint?: false | undefined;
			throwIfNoEntry?: true | undefined;
		},
	): IStats;
	(
		path: PathLike,
		options: StatSyncOptions & {
			bigint: true;
			throwIfNoEntry?: true | undefined;
		},
	): IBigIntStats;
	(
		path: PathLike,
		options: StatSyncOptions & {
			bigint: boolean;
			throwIfNoEntry?: undefined;
		},
	): IStats | IBigIntStats;
	(
		path: PathLike,
		options?: StatSyncOptions,
	): IStats | IBigIntStats | undefined;
};

export type Stat = {
	(path: PathLike, callback: StatsCallback): void;
	(
		path: PathLike,
		options:
			| (StatOptions & {
					bigint?: false | undefined;
			  })
			| undefined,
		callback: StatsCallback,
	): void;
	(
		path: PathLike,
		options: StatOptions & {
			bigint: true;
		},
		callback: BigIntStatsCallback,
	): void;
	(
		path: PathLike,
		options: StatOptions | undefined,
		callback: StatsOrBigIntStatsCallback,
	): void;
};

export type StatSync = {
	(path: PathLike, options?: undefined): IStats;
	(
		path: PathLike,
		options?: StatSyncOptions & {
			bigint?: false | undefined;
			throwIfNoEntry: false;
		},
	): IStats | undefined;
	(
		path: PathLike,
		options: StatSyncOptions & {
			bigint: true;
			throwIfNoEntry: false;
		},
	): IBigIntStats | undefined;
	(
		path: PathLike,
		options?: StatSyncOptions & {
			bigint?: false | undefined;
			throwIfNoEntry?: true | undefined;
		},
	): IStats;
	(
		path: PathLike,
		options: StatSyncOptions & {
			bigint: true;
			throwIfNoEntry?: true | undefined;
		},
	): IBigIntStats;
	(
		path: PathLike,
		options: StatSyncOptions & {
			bigint: boolean;
			throwIfNoEntry?: undefined;
		},
	): IStats | IBigIntStats;
	(
		path: PathLike,
		options?: StatSyncOptions,
	): IStats | IBigIntStats | undefined;
};

export type RealPath = {
	(path: PathLike, options: EncodingOption, callback: StringCallback): void;
	(
		path: PathLike,
		options: BufferEncodingOption,
		callback: BufferCallback,
	): void;
	(
		path: PathLike,
		options: EncodingOption,
		callback: StringOrBufferCallback,
	): void;
	(path: PathLike, callback: StringCallback): void;
};

export type RealPathSync = {
	(path: PathLike, options?: EncodingOption): string;
	(path: PathLike, options: BufferEncodingOption): Buffer;
	(path: PathLike, options?: EncodingOption): string | Buffer;
};

export type FileSystem = {
	/**
	 * read file method
	 */
	readFile: ReadFile;
	/**
	 * readdir method
	 */
	readdir: Readdir;
	/**
	 * read json method
	 */
	readJson?: ReadJson | undefined;
	/**
	 * read link method
	 */
	readlink: Readlink;
	/**
	 * lstat method
	 */
	lstat?: LStat | undefined;
	/**
	 * stat method
	 */
	stat: Stat;
	/**
	 * realpath method
	 */
	realpath?: RealPath | undefined;
};

export type SyncFileSystem = {
	/**
	 * read file sync method
	 */
	readFileSync: ReadFileSync;
	/**
	 * read dir sync method
	 */
	readdirSync: ReaddirSync;
	/**
	 * read json sync method
	 */
	readJsonSync?: ReadJsonSync | undefined;
	/**
	 * read link sync method
	 */
	readlinkSync: ReadlinkSync;
	/**
	 * lstat sync method
	 */
	lstatSync?: LStatSync | undefined;
	/**
	 * stat sync method
	 */
	statSync: StatSync;
	/**
	 * real path sync method
	 */
	realpathSync?: RealPathSync | undefined;
};

export type ParsedIdentifier = {
	/**
	 * request
	 */
	request: string;
	/**
	 * query
	 */
	query: string;
	/**
	 * fragment
	 */
	fragment: string;
	/**
	 * is directory
	 */
	directory: boolean;
	/**
	 * is module
	 */
	module: boolean;
	/**
	 * is file
	 */
	file: boolean;
	/**
	 * is internal
	 */
	internal: boolean;
};

export type JsonPrimitive = string | number | boolean | null;

export type JsonArray = JsonValue[];

export type JsonValue = JsonPrimitive | JsonObject | JsonArray;

export type JsonObject = {
	[Key in string]?: JsonValue | undefined;
};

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
	files: import("./util/tsconfigFiles").TsconfigFiles;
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
	alias: import("./AliasUtils").CompiledAliasOptions;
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
	stack?: (StackEntry | Set<string>) | undefined;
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

export type BaseFileSystem = FileSystem & SyncFileSystem;

export type EXPECTED_FUNCTION = Function;

export type EXPECTED_ANY = any;

export type Provide = (
	path: PathLike | PathOrFileDescriptor,
	options: EXPECTED_ANY,
	callback: FileSystemCallback<EXPECTED_ANY>,
) => void;

export type SyncOrAsyncFunction = Function;

export type ResultOfSyncOrAsyncFunction = any;

export type ReadFileSyncOptions =
	| (ObjectEncodingOptions & {
			flag?: string | undefined;
	  })
	| BufferEncoding
	| null;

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

export type MainFieldRequest = ResolveRequest & {
	[alreadyTriedMainField]?: string;
	[mainFieldParents]?: MainFieldParent;
};

export type StripJsonCommentsOptions = {
	/**
	 * Replace comments with whitespace
	 */
	whitespace?: boolean | undefined;
	/**
	 * Strip trailing commas
	 */
	trailingCommas?: boolean | undefined;
};

export type FunctionReturning<T> = () => T;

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

export type Alias = string | string[] | false;

export type AliasOption = {
	alias: Alias;
	name: string;
	onlyModule?: boolean;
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
	realPaths: Map<string, string | ReadFailed>;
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

export type ExtensionAliasOption = {
	alias: string | string[];
	extension: string;
};

export type GetPathsResult = {
	paths: string[];
	segments: string[];
};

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

export type Iterator<T, Z> = (
	item: T,
	callback: (err?: null | Error, result?: null | Z) => void,
	i: number,
) => void;

export type InnerCallback = (
	err?: null | Error,
	result?: null | ResolveRequest,
) => void;
