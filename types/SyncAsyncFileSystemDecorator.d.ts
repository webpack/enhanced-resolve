export = SyncAsyncFileSystemDecorator;
/**
 * @param {SyncFileSystem} fs file system implementation
 * @constructor
 */
declare function SyncAsyncFileSystemDecorator(fs: SyncFileSystem): void;
declare class SyncAsyncFileSystemDecorator {
	/**
	 * @param {SyncFileSystem} fs file system implementation
	 * @constructor
	 */
	constructor(fs: SyncFileSystem);
	fs: SyncFileSystem;
	lstat: import("./Resolver.js").LStat | undefined;
	lstatSync: import("./Resolver.js").LStatSync | undefined;
	stat: import("./Resolver.js").Stat;
	statSync: import("./Resolver.js").StatSync;
	readdir: import("./Resolver.js").Readdir;
	readdirSync: import("./Resolver.js").ReaddirSync;
	readFile: import("./Resolver.js").ReadFile;
	readFileSync: import("./Resolver.js").ReadFileSync;
	readlink: import("./Resolver.js").Readlink;
	readlinkSync: import("./Resolver.js").ReadlinkSync;
	readJson: import("./Resolver.js").ReadJson | undefined;
	readJsonSync: import("./Resolver.js").ReadJsonSync | undefined;
	realpath: import("./Resolver.js").RealPath | undefined;
	realpathSync: import("./Resolver.js").RealPathSync | undefined;
}
declare namespace SyncAsyncFileSystemDecorator {
	export {
		SyncOrAsyncFunction,
		ResultOfSyncOrAsyncFunction,
		ReadFileSyncOptions,
	};
}
import type { SyncFileSystem } from "./Resolver.js";
type SyncOrAsyncFunction = Function;
type ResultOfSyncOrAsyncFunction = any;
/**
 * Every option `readFileSync` accepts, as `readFile` passes it through.
 */
type ReadFileSyncOptions =
	| (ObjectEncodingOptions & {
			flag?: string | undefined;
	  })
	| BufferEncoding
	| null;
import type { ObjectEncodingOptions } from "./Resolver.js";
