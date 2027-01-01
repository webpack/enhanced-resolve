/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Alexander Akait @alexander-akait
*/

"use strict";

const { HAS_NODE_API, nextTick, rethrowLater } = require("./nodeApi");

/** @import { FileSystem, IStats } from "../Resolver.js" */

/** @typedef {(err: NodeJS.ErrnoException | null, stats?: IStats) => void} LstatCallback */
/** @typedef {(path: string, options: { bigint?: boolean } | LstatCallback, callback?: LstatCallback) => void} Lstat */
/** @typedef {(path: string, callback: (err: NodeJS.ErrnoException | null, stats?: import("fs").Stats) => void) => void} Stat */
/** @typedef {(path: string) => import("fs").Stats} StatSync */
/** @typedef {(path: string, callback: (err: NodeJS.ErrnoException | null, names?: string[]) => void) => void} Readdir */
/** @typedef {"lstat" | "stat"} Syscall */
/** @typedef {{ syscall: Syscall, path: string, callback: LstatCallback }} Lookup */

/**
 * @typedef {object} Directory
 * @property {number} misses missing files asked for so far
 * @property {number} listAt number of misses that makes a listing worth it
 * @property {number} retryAt time before which it isn't listed
 * @property {boolean} loading whether it is being listed
 * @property {import("fs").Stats | undefined} stats its stats from before it was listed
 * @property {Set<string> | undefined} names folded names of its entries
 * @property {Lookup[]} waiting lookups the next comparison answers
 */

// Short runs have nothing to gain, so they don't even count lookups
const MIN_TOTAL_LOOKUPS = 100;
// A few missing files per directory are cheaper to ask for than to list, and a
// listing doesn't help with those that exist
const MIN_MISSES = 4;
// Directory size in bytes that one more miss makes worth reading
const SIZE_PER_MISS = 4096;
// A change this soon after another may leave the same timestamp: FAT counts 2s
const TIMESTAMP_GRANULARITY = 2000;
// A `statSync` in nanoseconds that blocks longer than an async call keeps the
// thread busy: a local disk takes about a tenth of it, a network disk far more
const SLOW_STAT = 20000;
// Slow ones in a row, or one in ten for long, after which only `stat` is used
const MAX_SLOW_STATS = 5;

// Longer ones, in UTF-16 units of up to 3 bytes, may be too long to ask for: 255
// bytes for a name, 1024 for a path on macOS
const MAX_NAME_LENGTH = 85;
const MAX_PATH_LENGTH = 341;

const ASCII_RE = /^[\0-\u007F]*$/;
// Node.js refuses the first and writes an unpaired one of the others as U+FFFD
const SPECIAL_RE = /[\0\uD800-\uDFFF]/;

/**
 * Upper case last: it joins the letters lower case keeps apart, as both small sigmas.
 * @param {string} name file name
 * @returns {string} name with the case and Unicode form a file system may ignore removed
 */
const fold = (name) =>
	ASCII_RE.test(name)
		? name.toUpperCase()
		: name.normalize("NFC").toLowerCase().toUpperCase().normalize("NFC");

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

/**
 * @param {import("fs").Stats} a stats
 * @param {import("fs").Stats} b stats
 * @returns {boolean} whether no entry was added or removed in between
 */
const isUnchanged = (a, b) =>
	a.mtimeMs === b.mtimeMs &&
	a.ctimeMs === b.ctimeMs &&
	a.ino === b.ino &&
	a.dev === b.dev;

/**
 * An `lstat` and a `stat` that answer missing files from a listing of their
 * directory. The directory's timestamps are compared after each lookup starts, so
 * an answer is never older than a real one. A `statSync` of a local directory costs
 * a small part of an async call; a slow disk is asked with `stat`, which doesn't
 * block. Lookups of one tick share the comparison.
 * @param {FileSystem} fileSystem file system
 * @returns {{ lstat: Lstat, stat: Lstat, release: () => void } | undefined} the functions and one that drops the listings, `undefined` when listings can't be trusted
 */
const createListedLstat = (fileSystem) => {
	const { lstat, stat, statSync, readdir } =
		/** @type {{ lstat?: Lstat, stat?: Stat, statSync?: StatSync, readdir?: Readdir }} */ (
			/** @type {unknown} */ (fileSystem)
		);
	if (
		!HAS_NODE_API ||
		// Windows also finds names that a listing doesn't have, as short names
		process.platform === "win32" ||
		!lstat ||
		!stat ||
		!statSync ||
		!readdir
	) {
		return undefined;
	}
	/**
	 * A directory is only a number of misses until there are enough of them
	 * @type {Map<string, number | Directory>}
	 */
	const directories = new Map();
	// Lookups often follow each other in one directory
	let lastParent = "";
	let totalLookups = 0;
	let slowStats = 0;

	/**
	 * @param {Syscall} syscall what to ask
	 * @param {string} path path
	 * @param {LstatCallback} callback callback
	 * @returns {void}
	 */
	const askFile = (syscall, path, callback) => {
		if (syscall === "lstat") lstat.call(fileSystem, path, callback);
		else stat.call(fileSystem, path, callback);
	};

	/**
	 * For where nobody would catch it when the file system throws instead of answering.
	 * @param {Syscall} syscall what to ask
	 * @param {string} path path
	 * @param {LstatCallback} callback callback, called once
	 * @returns {void}
	 */
	const askFileSafe = (syscall, path, callback) => {
		let answered = false;
		try {
			askFile(syscall, path, (err, stats) => {
				answered = true;
				callback(err, stats);
			});
		} catch (err) {
			// This one is from the callback
			if (answered) throw err;
			callback(/** @type {NodeJS.ErrnoException} */ (err));
		}
	};

	/**
	 * @param {string} path path of the directory
	 * @param {Directory} directory directory to list
	 * @returns {void}
	 */
	const load = (path, directory) => {
		directory.loading = true;
		/**
		 * @param {number} listAt number of misses to try again at
		 * @returns {void}
		 */
		const stop = (listAt) => {
			directory.loading = false;
			directory.listAt = listAt;
		};
		askFileSafe("stat", path, (err, stats) => {
			if (err) return stop(directory.misses * 2);

			// Only the real file system is known to keep these timestamps
			const { Stats } = require("graceful-fs");

			if (!(stats instanceof Stats)) return stop(Infinity);
			const listAt = Math.ceil(stats.size / SIZE_PER_MISS);
			if (listAt > directory.misses) return stop(listAt);
			const now = Date.now();
			const changed = Math.max(stats.mtimeMs, stats.ctimeMs);
			if (now - changed <= TIMESTAMP_GRANULARITY) {
				directory.retryAt = now + TIMESTAMP_GRANULARITY;
				return stop(directory.listAt);
			}
			try {
				readdir.call(fileSystem, path, (err, names) => {
					if (
						err ||
						!Array.isArray(names) ||
						(names.length > 0 && typeof names[0] !== "string")
					) {
						return stop(Infinity);
					}
					directory.loading = false;
					directory.stats = stats;
					directory.names = new Set(names.map(fold));
				});
			} catch (_err) {
				stop(Infinity);
			}
		});
	};

	/**
	 * @param {string} parent path of a directory without a listing, "" for the root
	 * @returns {void}
	 */
	const countMiss = (parent) => {
		let directory = directories.get(parent);
		if (directory === undefined || typeof directory === "number") {
			const misses = (directory || 0) + 1;
			if (misses < MIN_MISSES) {
				directories.set(parent, misses);
				return;
			}
			directory = {
				misses: misses - 1,
				listAt: MIN_MISSES,
				retryAt: 0,
				loading: false,
				stats: undefined,
				names: undefined,
				waiting: [],
			};
			directories.set(parent, directory);
		}
		directory.misses++;
		if (
			directory.names === undefined &&
			!directory.loading &&
			directory.misses >= directory.listAt &&
			(directory.retryAt === 0 || Date.now() >= directory.retryAt)
		) {
			load(parent || "/", directory);
		}
	};

	/**
	 * @param {Syscall} syscall what to ask
	 * @param {string} parent path of its directory, "" for the root
	 * @param {string} path path
	 * @param {LstatCallback} callback callback
	 * @returns {void}
	 */
	const askUnlisted = (syscall, parent, path, callback) => {
		askFile(syscall, path, (err, stats) => {
			if (err && err.code === "ENOENT") countMiss(parent);
			callback(err, stats);
		});
	};

	/**
	 * @param {string} path path of the directory
	 * @param {import("fs").Stats} listed its stats from before it was listed
	 * @returns {boolean} whether the directory is still the one listed
	 */
	const isCurrentSync = (path, listed) => {
		const start = process.hrtime();
		let stats;
		try {
			stats = statSync.call(fileSystem, path);
		} catch (_err) {
			return false;
		}
		const [seconds, nanoseconds] = process.hrtime(start);
		if (seconds > 0 || nanoseconds > SLOW_STAT) {
			slowStats++;
		} else if (slowStats > 0) {
			slowStats = Math.max(0, slowStats - 0.1);
		}
		return isUnchanged(listed, stats);
	};

	/**
	 * @param {Directory} directory directory of the lookups
	 * @param {import("fs").Stats} listed stats of the listing they were compared with
	 * @param {Lookup[]} lookups lookups of names the listing doesn't have
	 * @param {boolean} current whether the directory is still the one listed
	 * @returns {void}
	 */
	const answer = (directory, listed, lookups, current) => {
		// An older comparison says nothing about a newer listing
		if (!current && directory.stats === listed) {
			directory.names = undefined;
			directory.stats = undefined;
			// One that keeps changing isn't worth listing each time
			directory.listAt = directory.misses * 2;
		}
		for (const { syscall, path, callback } of lookups) {
			try {
				if (current) callback(createMissingError(syscall, path));
				else askFileSafe(syscall, path, callback);
			} catch (err) {
				// The others still get their answer
				rethrowLater(err);
			}
		}
	};

	/**
	 * @param {string} path path of the directory
	 * @param {Directory} directory directory with lookups of names it doesn't have
	 * @param {import("fs").Stats} listed stats of the listing they were compared with
	 * @returns {void}
	 */
	const compare = (path, directory, listed) => {
		const lookups = directory.waiting;
		directory.waiting = [];
		if (slowStats < MAX_SLOW_STATS) {
			return answer(directory, listed, lookups, isCurrentSync(path, listed));
		}
		askFileSafe("stat", path, (err, stats) => {
			answer(
				directory,
				listed,
				lookups,
				!err && isUnchanged(listed, /** @type {import("fs").Stats} */ (stats)),
			);
		});
	};

	/**
	 * @param {Syscall} syscall what to ask
	 * @returns {Lstat} the function that asks it
	 */
	const createLookup = (syscall) => (path, options, callback) => {
		if (callback !== undefined) {
			/** @type {Lstat} */
			(syscall === "lstat" ? lstat : stat).call(
				fileSystem,
				path,
				options,
				callback,
			);
			return;
		}
		callback = /** @type {LstatCallback} */ (options);
		if (totalLookups < MIN_TOTAL_LOOKUPS) {
			totalLookups++;
			return askFile(syscall, path, callback);
		}
		const separator = typeof path === "string" ? path.lastIndexOf("/") : -1;
		// A trailing slash or dot doesn't name an entry
		if (
			separator < 0 ||
			separator === path.length - 1 ||
			path.endsWith("/.") ||
			path.endsWith("/..")
		) {
			return askFile(syscall, path, callback);
		}
		if (lastParent.length !== separator || !path.startsWith(lastParent)) {
			lastParent = path.slice(0, separator);
		}
		const parent = lastParent;
		const directory = directories.get(parent);
		if (
			directory === undefined ||
			typeof directory === "number" ||
			directory.names === undefined
		) {
			return askUnlisted(syscall, parent, path, callback);
		}
		const name = path.slice(separator + 1);
		// The error of these isn't always `ENOENT`
		if (
			name.length > MAX_NAME_LENGTH ||
			path.length > MAX_PATH_LENGTH ||
			SPECIAL_RE.test(name)
		) {
			return askFile(syscall, path, callback);
		}
		// Even an old listing tells which files are worth asking for
		if (directory.names.has(fold(name))) {
			return askFile(syscall, path, callback);
		}
		// The comparison comes after the lookup, and the answer stays asynchronous
		if (directory.waiting.length === 0) {
			nextTick(
				compare,
				parent || "/",
				directory,
				/** @type {import("fs").Stats} */ (directory.stats),
			);
		}
		directory.misses++;
		directory.waiting.push({ syscall, path, callback });
	};

	return {
		lstat: createLookup("lstat"),
		stat: createLookup("stat"),
		release: () => directories.clear(),
	};
};

module.exports.createListedLstat = createListedLstat;
