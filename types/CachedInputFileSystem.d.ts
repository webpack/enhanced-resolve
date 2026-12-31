export = CachedInputFileSystem;
declare class CachedInputFileSystem {
	/**
	 * @param {BaseFileSystem} fileSystem file system
	 * @param {number} duration duration in ms files are cached
	 */
	constructor(fileSystem: BaseFileSystem, duration: number);
	fileSystem: BaseFileSystem;
	_lstatBackend: OperationMergerBackend | CacheBackend;
	lstat: import("./Resolver.js").LStat | undefined;
	lstatSync: import("./Resolver.js").LStatSync | undefined;
	_statBackend: OperationMergerBackend | CacheBackend;
	stat: import("./Resolver.js").Stat;
	statSync: import("./Resolver.js").StatSync;
	_readdirBackend: OperationMergerBackend | CacheBackend;
	readdir: import("./Resolver.js").Readdir;
	readdirSync: import("./Resolver.js").ReaddirSync;
	_lstatListedBackend: OperationMergerBackend | CacheBackend;
	/**
	 * `lstat` that may answer a missing file from its directory's cached listing.
	 * @type {ListedLStat | undefined}
	 */
	lstatListed: ListedLStat | undefined;
	_readFileBackend: OperationMergerBackend | CacheBackend;
	readFile: import("./Resolver.js").ReadFile;
	readFileSync: import("./Resolver.js").ReadFileSync;
	_readJsonBackend: OperationMergerBackend | CacheBackend;
	readJson: import("./Resolver.js").ReadJson | undefined;
	readJsonSync: import("./Resolver.js").ReadJsonSync | undefined;
	_readlinkBackend: OperationMergerBackend | CacheBackend;
	readlink: import("./Resolver.js").Readlink;
	readlinkSync: import("./Resolver.js").ReadlinkSync;
	_realpathBackend: OperationMergerBackend | CacheBackend;
	realpath: import("./Resolver.js").RealPath | undefined;
	realpathSync: import("./Resolver.js").RealPathSync | undefined;
	/**
	 * @param {(string | Buffer | URL | number | (string | URL | Buffer | number)[] | Set<string | URL | Buffer | number>)=} what what to purge
	 * @param {{ exact?: boolean, readdirPrefix?: boolean }=} options options; `exact: true` removes only cache entries whose key matches `what` exactly instead of any entry whose key starts with `what`; with `exact: true`, `readdirPrefix: true` still removes every `readdir` entry whose key starts with `what`, so the listings of directories below a changed directory are dropped while their file stats are kept
	 */
	purge(
		what?:
			| (
					| string
					| Buffer
					| URL
					| number
					| (string | URL | Buffer | number)[]
					| Set<string | URL | Buffer | number>
			  )
			| undefined,
		options?:
			| {
					exact?: boolean;
					readdirPrefix?: boolean;
			  }
			| undefined,
	): void;
}
declare namespace CachedInputFileSystem {
	export {
		BaseFileSystem,
		FileSystemCallback,
		EXPECTED_FUNCTION,
		EXPECTED_ANY,
		Provide,
		Listing,
		ListingEntry,
		ListedLStat,
	};
}
declare class OperationMergerBackend {
	/**
	 * @param {EXPECTED_FUNCTION | undefined} provider async method in filesystem
	 * @param {EXPECTED_FUNCTION | undefined} syncProvider sync method in filesystem
	 * @param {BaseFileSystem} providerContext call context for the provider methods
	 */
	constructor(
		provider: EXPECTED_FUNCTION | undefined,
		syncProvider: EXPECTED_FUNCTION | undefined,
		providerContext: BaseFileSystem,
	);
	_provider: Function | undefined;
	_syncProvider: Function | undefined;
	_providerContext: BaseFileSystem;
	_activeAsyncOperations: Map<any, any>;
	provide:
		| ((
				path: PathLike | PathOrFileDescriptor,
				options: object | FileSystemCallback<EXPECTED_ANY> | undefined,
				callback?: FileSystemCallback<EXPECTED_ANY> | undefined,
		  ) => EXPECTED_ANY)
		| undefined;
	provideSync:
		| ((
				path: PathLike | PathOrFileDescriptor,
				options?: object | undefined,
		  ) => EXPECTED_ANY)
		| undefined;
	purge(): void;
	purgeParent(): void;
}
/**
 * @callback Provide
 * @param {PathLike | PathOrFileDescriptor} path path
 * @param {EXPECTED_ANY} options options
 * @param {FileSystemCallback<EXPECTED_ANY>} callback callback
 * @returns {void}
 */
declare class CacheBackend {
	/**
	 * @param {number} duration max cache duration of items
	 * @param {EXPECTED_FUNCTION | undefined} provider async method
	 * @param {EXPECTED_FUNCTION | undefined} syncProvider sync method
	 * @param {BaseFileSystem} providerContext call context for the provider methods
	 */
	constructor(
		duration: number,
		provider: EXPECTED_FUNCTION | undefined,
		syncProvider: EXPECTED_FUNCTION | undefined,
		providerContext: BaseFileSystem,
	);
	_duration: number;
	_provider: Function | undefined;
	_syncProvider: Function | undefined;
	_providerContext: BaseFileSystem;
	/** @type {Map<string, FileSystemCallback<EXPECTED_ANY>[]>} */
	_activeAsyncOperations: Map<string, FileSystemCallback<EXPECTED_ANY>[]>;
	/** @type {Map<string, { err: Error | null, result?: EXPECTED_ANY, level: Set<string> }>} */
	_data: Map<
		string,
		{
			err: Error | null;
			result?: EXPECTED_ANY;
			level: Set<string>;
		}
	>;
	/** @type {Set<string>[]} */
	_levels: Set<string>[];
	_currentLevel: number;
	_tickInterval: number;
	/** @type {STORAGE_MODE_IDLE | STORAGE_MODE_SYNC | STORAGE_MODE_ASYNC} */
	_mode: 0 | 1 | 2;
	/** @type {NodeJS.Timeout | undefined} */
	_timeout: NodeJS.Timeout | undefined;
	/** @type {number | undefined} */
	_nextDecay: number | undefined;
	/**
	 * Values computed from cached results, see `util/derivedCache`
	 * @type {Map<string, EXPECTED_ANY>}
	 */
	_derived: Map<string, EXPECTED_ANY>;
	/** @type {number} */
	version: number;
	/**
	 * @param {PathLike | PathOrFileDescriptor} path path
	 * @param {EXPECTED_ANY} options options
	 * @param {FileSystemCallback<EXPECTED_ANY>} callback callback
	 * @returns {void}
	 */
	provide(
		path: PathLike | PathOrFileDescriptor,
		options: EXPECTED_ANY,
		callback: FileSystemCallback<EXPECTED_ANY>,
	): void;
	/**
	 * @param {PathLike | PathOrFileDescriptor} path path
	 * @param {EXPECTED_ANY} options options
	 * @returns {EXPECTED_ANY} result
	 */
	provideSync(
		path: PathLike | PathOrFileDescriptor,
		options: EXPECTED_ANY,
	): EXPECTED_ANY;
	/**
	 * @param {string} key key
	 * @returns {EXPECTED_ANY} derived value
	 */
	getDerived(key: string): EXPECTED_ANY;
	/**
	 * @param {string} key key
	 * @param {EXPECTED_ANY} value value computed from cached results
	 * @param {number} version `version` before those results were read
	 */
	setDerived(key: string, value: EXPECTED_ANY, version: number): void;
	_dropDerived(): void;
	/**
	 * @param {(string | Buffer | URL | number | (string | URL | Buffer | number)[] | Set<string | URL | Buffer | number>)=} what what to purge
	 * @param {{ exact?: boolean }=} options options; `exact: true` removes only entries whose key matches `what` exactly instead of any entry whose key starts with `what`
	 */
	purge(
		what?:
			| (
					| string
					| Buffer
					| URL
					| number
					| (string | URL | Buffer | number)[]
					| Set<string | URL | Buffer | number>
			  )
			| undefined,
		options?:
			| {
					exact?: boolean;
			  }
			| undefined,
	): void;
	/**
	 * @param {(string | Buffer | URL | number | (string | URL | Buffer | number)[] | Set<string | URL | Buffer | number>)=} what what to purge
	 * @param {{ exact?: boolean }=} options options; `exact: true` removes only the parents' own entries
	 */
	purgeParent(
		what?:
			| (
					| string
					| Buffer
					| URL
					| number
					| (string | URL | Buffer | number)[]
					| Set<string | URL | Buffer | number>
			  )
			| undefined,
		options?:
			| {
					exact?: boolean;
			  }
			| undefined,
	): void;
	/**
	 * @param {string} path path
	 * @param {Error | null} err error
	 * @param {EXPECTED_ANY} result result
	 */
	_storeResult(path: string, err: Error | null, result: EXPECTED_ANY): void;
	_decayLevel(): void;
	_runDecays(): void;
	_enterAsyncMode(): void;
	_enterSyncModeWhenIdle(): void;
	_enterIdleMode(): void;
}
type BaseFileSystem = FileSystem & SyncFileSystem;
/**
 * <T>
 */
type FileSystemCallback<T> = import("./Resolver").FileSystemCallback<T>;
type EXPECTED_FUNCTION = Function;
type EXPECTED_ANY = any;
type Provide = (
	path: PathLike | PathOrFileDescriptor,
	options: EXPECTED_ANY,
	callback: FileSystemCallback<EXPECTED_ANY>,
) => void;
type Listing = {
	exact: Set<string>;
	folded: Set<string> | undefined;
};
type ListingEntry = {
	result: string[];
};
type ListedLStat = (
	path: string,
	callback: (err: NodeJS.ErrnoException | null, stats?: IStats) => void,
) => void;
import type { PathLike } from "./Resolver.js";
import type { PathOrFileDescriptor } from "./Resolver.js";
import type { FileSystem } from "./Resolver.js";
import type { SyncFileSystem } from "./Resolver.js";
import type { IStats } from "./Resolver.js";
