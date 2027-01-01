export = SyncAsyncFileSystemDecorator;
import type { SyncFileSystem } from "./types.js";
declare class SyncAsyncFileSystemDecorator {
	fs: SyncFileSystem;
	lstat: import("./types.js").LStat | undefined;
	lstatSync: import("./types.js").LStatSync | undefined;
	stat: import("./types.js").Stat;
	statSync: import("./types.js").StatSync;
	readdir: import("./types.js").Readdir;
	readdirSync: import("./types.js").ReaddirSync;
	readFile: import("./types.js").ReadFile;
	readFileSync: import("./types.js").ReadFileSync;
	readlink: import("./types.js").Readlink;
	readlinkSync: import("./types.js").ReadlinkSync;
	readJson: import("./types.js").ReadJson | undefined;
	readJsonSync: import("./types.js").ReadJsonSync | undefined;
	realpath: import("./types.js").RealPath | undefined;
	realpathSync: import("./types.js").RealPathSync | undefined;
	/**
	 * @param {SyncFileSystem} fs file system implementation
	 */
	constructor(fs: SyncFileSystem);
}
