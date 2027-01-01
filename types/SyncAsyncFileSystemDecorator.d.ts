export = SyncAsyncFileSystemDecorator;
import type { SyncFileSystem } from "./util/fs.js";
declare class SyncAsyncFileSystemDecorator {
	fs: SyncFileSystem;
	lstat: import("./util/fs.js").LStat | undefined;
	lstatSync: import("./util/fs.js").LStatSync | undefined;
	stat: import("./util/fs.js").Stat;
	statSync: import("./util/fs.js").StatSync;
	readdir: import("./util/fs.js").Readdir;
	readdirSync: import("./util/fs.js").ReaddirSync;
	readFile: import("./util/fs.js").ReadFile;
	readFileSync: import("./util/fs.js").ReadFileSync;
	readlink: import("./util/fs.js").Readlink;
	readlinkSync: import("./util/fs.js").ReadlinkSync;
	readJson: import("./util/fs.js").ReadJson | undefined;
	readJsonSync: import("./util/fs.js").ReadJsonSync | undefined;
	realpath: import("./util/fs.js").RealPath | undefined;
	realpathSync: import("./util/fs.js").RealPathSync | undefined;
	/**
	 * @param {SyncFileSystem} fs file system implementation
	 */
	constructor(fs: SyncFileSystem);
}
