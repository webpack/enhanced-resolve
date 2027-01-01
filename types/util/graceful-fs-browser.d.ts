declare const _exports: {
	lstat: typeof unavailable;
	lstatSync: typeof unavailable;
	readFile: typeof unavailable;
	readFileSync: typeof unavailable;
	readdir: typeof unavailable;
	readdirSync: typeof unavailable;
	readlink: typeof unavailable;
	readlinkSync: typeof unavailable;
	realpath: typeof unavailable;
	realpathSync: typeof unavailable;
	stat: typeof unavailable;
	statSync: typeof unavailable;
};
export = _exports;
/**
 * Takes the arguments its callers pass - `readFile(path, callback)` and the
 * rest - so the declaration describes a call that actually compiles, even
 * though every one of them throws.
 * @param {...unknown} _args arguments, ignored
 * @returns {never} always throws
 */
declare const unavailable: (..._args: unknown[]) => never;
