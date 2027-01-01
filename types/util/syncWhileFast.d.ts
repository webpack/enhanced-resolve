export { syncWhileFast };
export type EXPECTED_ANY = any;
export type Callback = (
	err: NodeJS.ErrnoException | null,
	result?: EXPECTED_ANY,
) => void;
export type AsyncMethod = (
	path: EXPECTED_ANY,
	options: EXPECTED_ANY,
	callback?: Callback,
) => void;
/**
 * Asks with the sync version of a method as long as that is fast, as on a local
 * disk, where it costs a small part of the async one. Answers stay asynchronous.
 * @param {EXPECTED_ANY} fileSystem file system
 * @param {"lstat" | "stat" | "readFile"} name method name
 * @param {AsyncMethod=} asyncMethod what asks otherwise, by default the method itself
 * @returns {AsyncMethod} the method to use
 */
declare const syncWhileFast: (
	fileSystem: EXPECTED_ANY,
	name: "lstat" | "stat" | "readFile",
	asyncMethod?: AsyncMethod | undefined,
) => AsyncMethod;
