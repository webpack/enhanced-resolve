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
/** @typedef {{ path: string, callback: LstatCallback }} Lookup */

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
// A `statSync` in nanoseconds that blocks longer than asking for the file costs,
// as on a network disk
const SLOW_STAT = 100000;
// Slow ones in a row, or one in ten for long, that end the use of listings
const MAX_SLOW_STATS = 5;

const ASCII_RE = /^[\0-\u007F]*$/;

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
 * @param {string} path a path
 * @returns {NodeJS.ErrnoException} the error of `lstat` for a missing file
 */
const createMissingError = (path) => {
	const { stackTraceLimit } = Error;
	// Like errors of the file system, it has no stack, which would cost more than it
	Error.stackTraceLimit = 0;
	const error = new Error(`ENOENT: no such file or directory, lstat '${path}'`);
	Error.stackTraceLimit = stackTraceLimit;
	return Object.assign(error, {
		errno: -2,
		code: "ENOENT",
		syscall: "lstat",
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
 * An `lstat` that answers missing files from a listing of their directory. The
 * directory's timestamps are compared after each lookup starts, so an answer is
 * never older than the one of a real `lstat`. A `statSync` of a local directory
 * costs a small part of an async call, and lookups of one tick share it.
 * @param {FileSystem} fileSystem file system
 * @returns {{ lstat: Lstat, release: () => void } | undefined} the function and one that drops the listings, `undefined` when listings can't be trusted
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
	 * @param {string} path path
	 * @param {LstatCallback} callback callback
	 * @returns {void}
	 */
	const askFile = (path, callback) => {
		lstat.call(fileSystem, path, callback);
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
		stat.call(fileSystem, path, (err, stats) => {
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
	 * @param {string} parent path of its directory, "" for the root
	 * @param {string} path path
	 * @param {LstatCallback} callback callback
	 * @returns {void}
	 */
	const askUnlisted = (parent, path, callback) => {
		lstat.call(fileSystem, path, (err, stats) => {
			if (err && err.code === "ENOENT") countMiss(parent);
			callback(err, stats);
		});
	};

	/**
	 * @param {string} path path of the directory
	 * @param {Directory} directory directory with a listing
	 * @returns {boolean} whether the directory is still the one listed
	 */
	const isCurrent = (path, directory) => {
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
		return isUnchanged(
			/** @type {import("fs").Stats} */ (directory.stats),
			stats,
		);
	};

	/**
	 * @param {string} path path of the directory
	 * @param {Directory} directory directory with lookups of names it doesn't have
	 * @returns {void}
	 */
	const answer = (path, directory) => {
		const lookups = directory.waiting;
		directory.waiting = [];
		const current = isCurrent(path, directory);
		if (!current) {
			directory.names = undefined;
			directory.stats = undefined;
			// One that keeps changing isn't worth listing each time
			directory.listAt = directory.misses * 2;
		}
		for (const { path, callback } of lookups) {
			if (!current) {
				askFile(path, callback);
				continue;
			}
			try {
				callback(createMissingError(path));
			} catch (err) {
				// The others still get their answer
				rethrowLater(err);
			}
		}
	};

	return {
		lstat: (path, options, callback) => {
			if (callback !== undefined) {
				return lstat.call(fileSystem, path, options, callback);
			}
			callback = /** @type {LstatCallback} */ (options);
			if (slowStats >= MAX_SLOW_STATS) return askFile(path, callback);
			if (totalLookups < MIN_TOTAL_LOOKUPS) {
				totalLookups++;
				return lstat.call(fileSystem, path, callback);
			}
			const separator = typeof path === "string" ? path.lastIndexOf("/") : -1;
			// A trailing slash or dot doesn't name an entry
			if (
				separator < 0 ||
				separator === path.length - 1 ||
				path.endsWith("/.") ||
				path.endsWith("/..")
			) {
				return askFile(path, callback);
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
				return askUnlisted(parent, path, callback);
			}
			const name = path.slice(separator + 1);
			// Even an old listing tells which files are worth asking for
			if (directory.names.has(fold(name))) return askFile(path, callback);
			// The comparison comes after the lookup, and the answer stays asynchronous
			if (directory.waiting.length === 0) {
				nextTick(answer, parent || "/", directory);
			}
			directory.misses++;
			directory.waiting.push({ path, callback });
		},
		release: () => directories.clear(),
	};
};

module.exports.createListedLstat = createListedLstat;
