/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Alexander Akait @alexander-akait
*/

"use strict";

/** @typedef {"lstat" | "stat" | "open"} Syscall */

/**
 * @param {Syscall} syscall what was asked
 * @param {string} path a path
 * @returns {NodeJS.ErrnoException} its error for a missing file
 */
const createMissingError = (syscall, path) => {
	const { stackTraceLimit } = Error;
	// Like errors of the file system, it has no stack, which would cost more than it
	Error.stackTraceLimit = 0;
	const error = new Error(
		`ENOENT: no such file or directory, ${syscall} '${path}'`,
	);
	Error.stackTraceLimit = stackTraceLimit;
	return Object.assign(error, {
		errno: -2,
		code: "ENOENT",
		syscall,
		path,
	});
};

module.exports.createMissingError = createMissingError;
