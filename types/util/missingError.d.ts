export { createMissingError };
export type Syscall = "lstat" | "stat" | "open";
/** @typedef {"lstat" | "stat" | "open"} Syscall */
/**
 * @param {Syscall} syscall what was asked
 * @param {string} path a path
 * @returns {NodeJS.ErrnoException} its error for a missing file
 */
declare const createMissingError: (
	syscall: Syscall,
	path: string,
) => NodeJS.ErrnoException;
