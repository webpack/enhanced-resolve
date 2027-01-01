/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Alexander Akait @alexander-akait
*/

"use strict";

const { HAS_NODE_API } = require("./nodeApi");

/** @import { Syscall } from "./missingError.js" */
// eslint-disable-next-line jsdoc/reject-any-type
/** @typedef {any} EXPECTED_ANY */
/** @typedef {(err: NodeJS.ErrnoException | null, result?: EXPECTED_ANY) => void} Callback */
/** @typedef {(path: EXPECTED_ANY, options: EXPECTED_ANY, callback?: Callback) => void} AsyncMethod */

// Nanoseconds a call may block on average, below what an async one costs the
// thread: that one takes a few trips through the thread pool, a `readFile` more
const LOOKUP_PRICE = 20000;
const READ_PRICE = 50000;
// Nanoseconds all calls together may block beyond it. A slow disk uses them up
// at once; a few slow calls between many fast ones are fine
const MAX_DEBT = 10 * 1000 * 1000;

// Every so many answers, the call that waits longest goes first, so that none
// waits forever while others keep coming
const OLDEST_EVERY = 16;

// Bytes a file read this way may have
const MAX_SIZE = 1024 * 1024;

const NO_THROW = { throwIfNoEntry: false };
const METHODS = ["lstat", "stat", "readFile"];

// Taken before anyone can replace them, as fake timers do
const defer = HAS_NODE_API ? setImmediate : undefined;

// What only the source of the methods of Node.js, or of their `graceful-fs`
// versions, contains. Others, as in Bun and Deno, stay async.
const NODE_SOURCE = /\bbinding\b|\bReadFileContext\b|\bisUserFd\b/;
const GRACEFUL_FS_SOURCE = /\b0x100000000\b|\b4294967296\b|\bfs\$readFile\b/;

/**
 * Methods may have been replaced before this module was loaded, so being what
 * the module exports doesn't make them the ones of Node.js.
 * @returns {EXPECTED_ANY[]} for `fs` and `graceful-fs` the methods used here, when all are the original ones
 */
const getNativeFileSystems = () => {
	/** @type {EXPECTED_ANY[]} */
	const result = [];
	for (const fileSystem of [require("fs"), require("graceful-fs")]) {
		/** @type {EXPECTED_ANY} */
		const methods = {};
		for (const method of METHODS) {
			for (const name of [method, `${method}Sync`]) {
				const fn = /** @type {EXPECTED_ANY} */ (fileSystem)[name];
				const source = Function.prototype.toString.call(fn);
				if (
					!NODE_SOURCE.test(source) &&
					// It wraps what `fs` had, which was checked before
					(fileSystem === require("fs") || !GRACEFUL_FS_SOURCE.test(source))
				) {
					return result;
				}
				methods[name] = fn;
			}
		}
		result.push(methods);
	}
	return result;
};

const nativeFileSystems = HAS_NODE_API ? getNativeFileSystems() : [];

/**
 * @param {[number, number]} time difference of `process.hrtime`
 * @returns {number} nanoseconds
 */
const toNanoseconds = (time) => time[0] * 1e9 + time[1];

/**
 * A pipe or a huge file would block for long, and a file of `/proc` has no size.
 * @param {import("fs").Stats} stats stats
 * @returns {boolean} whether it can be read with the sync version
 */
const isSmallFile = (stats) =>
	stats.isFile() && stats.size > 0 && stats.size <= MAX_SIZE;

/**
 * An overridden method may answer differently than its sync version.
 * @param {EXPECTED_ANY} fileSystem file system
 * @returns {boolean} whether all methods used here are the ones of Node.js
 */
const isNative = (fileSystem) =>
	nativeFileSystems.some((methods) =>
		Object.keys(methods).every((name) => fileSystem[name] === methods[name]),
	);

/**
 * Asks with the sync version of a method as long as that is fast, as on a local
 * disk, where it costs a small part of the async one. Answers stay asynchronous.
 * @param {EXPECTED_ANY} fileSystem file system
 * @param {"lstat" | "stat" | "readFile"} name method name
 * @param {AsyncMethod=} asyncMethod what asks otherwise, by default the method itself
 * @returns {AsyncMethod} the method to use
 */
const syncWhileFast = (fileSystem, name, asyncMethod = fileSystem[name]) => {
	if (
		!HAS_NODE_API ||
		// Not measured there
		process.platform === "win32" ||
		!isNative(fileSystem)
	) {
		return /** @type {AsyncMethod} */ (asyncMethod);
	}

	// What is used of it works the same in all supported versions
	// eslint-disable-next-line n/no-unsupported-features/node-builtins
	const { AsyncResource } = require("async_hooks");
	const { createMissingError } = require("./missingError");

	const { lstatSync, readFileSync, statSync } = fileSystem;
	const isRead = name === "readFile";
	const checkSync = name === "lstat" ? lstatSync : statSync;
	const price = isRead ? READ_PRICE : LOOKUP_PRICE;
	const syscall = /** @type {Syscall} */ (isRead ? "open" : name);
	let debt = 0;
	let answers = 0;
	/** @type {{ path: string, callback: Callback, context: import("async_hooks").AsyncResource }[]} */
	const waiting = [];

	/**
	 * @param {string} path path
	 * @param {Callback} callback callback
	 * @returns {void}
	 */
	const askAsync = (path, callback) => {
		/** @type {AsyncMethod} */
		(asyncMethod).call(fileSystem, path, callback);
	};

	/**
	 * @param {string} path path
	 * @returns {Buffer | undefined} its content, `undefined` when it isn't a small file
	 */
	const readSmallFile = (path) => {
		const { closeSync, constants, fstatSync, openSync } = require("fs");

		// Something else may have replaced the file since it was checked. Opening a
		// pipe doesn't block this way, and nothing is read from it.
		const fd = openSync(path, constants.O_RDONLY | constants.O_NONBLOCK);
		try {
			return isSmallFile(fstatSync(fd))
				? readFileSync.call(fileSystem, fd)
				: undefined;
		} finally {
			closeSync(fd);
		}
	};

	/**
	 * @param {string} path path
	 * @returns {EXPECTED_ANY} the result, an error for a missing file, `undefined` when only the async version can tell
	 */
	const askSync = (path) => {
		try {
			const stats = checkSync.call(fileSystem, path, NO_THROW);
			if (stats !== undefined) {
				if (!isRead) return stats;
				return isSmallFile(stats) ? readSmallFile(path) : undefined;
			}
			// `statSync` also returns nothing below a file, which is `ENOTDIR`
			if (
				checkSync !== lstatSync &&
				lstatSync.call(fileSystem, path, NO_THROW) !== undefined
			) {
				return undefined;
			}
			return createMissingError(syscall, path);
		} catch (err) {
			return /** @type {NodeJS.ErrnoException} */ (err).code === "ENOENT"
				? createMissingError(syscall, path)
				: undefined;
		}
	};

	/**
	 * @param {string} path path
	 * @param {Callback} callback callback
	 * @returns {void}
	 */
	const answer = (path, callback) => {
		// Others answered before it may have turned out to be slow
		if (debt >= MAX_DEBT) return askAsync(path, callback);
		const start = process.hrtime();
		const result = askSync(path);
		debt = Math.max(0, debt + toNanoseconds(process.hrtime(start)) - price);
		if (result === undefined) return askAsync(path, callback);
		if (result instanceof Error) return callback(result);
		callback(null, result);
	};

	/**
	 * Answers mostly the newest call: a resolve that has started ends before others
	 * go on, which keeps less in memory.
	 * @returns {void}
	 */
	const answerNext = () => {
		answers = (answers + 1) % OLDEST_EVERY;
		const { path, callback, context } =
			/** @type {typeof waiting[0]} */
			(answers === 0 ? waiting.shift() : waiting.pop());
		// This immediate may be the one of another call
		context.runInAsyncScope(answer, undefined, path, callback);
	};

	return (path, options, callback) => {
		if (
			callback !== undefined ||
			debt >= MAX_DEBT ||
			// The async version throws for others right away, or has its own error
			typeof path !== "string" ||
			path === "" ||
			path.includes("\0")
		) {
			return /** @type {AsyncMethod} */ (asyncMethod).call(
				fileSystem,
				path,
				options,
				callback,
			);
		}
		// Not `nextTick`, which would keep other events waiting
		waiting.push({
			path,
			callback: options,
			context: new AsyncResource("SyncWhileFast"),
		});
		/** @type {typeof setImmediate} */ (defer)(answerNext);
	};
};

module.exports.syncWhileFast = syncWhileFast;
