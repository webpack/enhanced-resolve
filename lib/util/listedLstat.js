/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Alexander Akait @alexander-akait
*/

"use strict";

const { HAS_NODE_API } = require("./nodeApi");

/** @import { FileSystem, IStats } from "../Resolver.js" */

/** @typedef {(err: NodeJS.ErrnoException | null, stats?: IStats) => void} LstatCallback */
/** @typedef {(path: string, options: { bigint?: boolean } | LstatCallback, callback?: LstatCallback) => void} Lstat */
/** @typedef {(path: string, callback: (err: NodeJS.ErrnoException | null, stats?: import("fs").Stats) => void) => void} Stat */
/** @typedef {(path: string, callback: (err: NodeJS.ErrnoException | null, names?: string[]) => void) => void} Readdir */
/** @typedef {{ path: string, name: string, callback: LstatCallback }} Lookup */

/**
 * @typedef {object} Directory
 * @property {number} lookups files asked for so far
 * @property {number} listAt number of lookups that makes a listing worth it
 * @property {number} retryAt time before which it isn't listed
 * @property {boolean} loading whether it is being listed
 * @property {import("fs").Stats | undefined} stats its stats from before it was listed
 * @property {Set<string> | undefined} names folded names of its entries
 * @property {boolean} checking whether its stats are being compared
 * @property {Lookup[]} waiting lookups the next comparison answers
 */

// Short runs have nothing to gain, so they don't even count lookups
const MIN_TOTAL_LOOKUPS = 100;
// A few files per directory are cheaper to ask for than to list
const MIN_LOOKUPS = 16;
// Directory size in bytes that one more lookup makes worth reading
const SIZE_PER_LOOKUP = 4096;
// A change this soon after another may leave the same timestamp: FAT counts 2s
const TIMESTAMP_GRANULARITY = 2000;
// Misses answered in each other's callbacks before the stack is unwound
const MAX_DEPTH = 50;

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
 * never older than the one of a real `lstat`. Misses that follow each other, as
 * the extensions of one request, share a comparison.
 * @param {FileSystem} fileSystem file system
 * @returns {{ lstat: Lstat, release: () => void } | undefined} the function and one that drops the listings, `undefined` when listings can't be trusted
 */
const createListedLstat = (fileSystem) => {
	const { lstat, stat, readdir } =
		/** @type {{ lstat?: Lstat, stat?: Stat, readdir?: Readdir }} */ (
			/** @type {unknown} */ (fileSystem)
		);
	if (
		!HAS_NODE_API ||
		// Windows also finds names that a listing doesn't have, as short names
		process.platform === "win32" ||
		!lstat ||
		!stat ||
		!readdir
	) {
		return undefined;
	}
	/**
	 * A directory is only a number of lookups until there are enough of them
	 * @type {Map<string, number | Directory>}
	 */
	const directories = new Map();
	// Lookups often follow each other in one directory
	let lastParent = "";
	/** @type {Directory | undefined} */
	let current;
	let currentName = "";
	let depth = 0;
	let totalLookups = 0;

	/**
	 * @param {string} path path
	 * @param {LstatCallback} callback callback
	 * @returns {void}
	 */
	const askFile = (path, callback) => {
		lstat.call(fileSystem, path, callback);
	};

	/**
	 * @param {Directory} directory directory whose listing was just compared
	 * @param {Lookup} lookup a lookup of a name it doesn't have
	 * @returns {void}
	 */
	const answer = (directory, lookup) => {
		const previous = current;
		const previousName = currentName;
		if (current !== directory || !lookup.name.startsWith(currentName)) {
			current = directory;
			currentName = lookup.name;
		}
		depth++;
		try {
			lookup.callback(createMissingError(lookup.path));
		} finally {
			depth--;
			current = previous;
			currentName = previousName;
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
		 * @param {number} listAt number of lookups to try again at
		 * @returns {void}
		 */
		const stop = (listAt) => {
			directory.loading = false;
			directory.listAt = listAt;
		};
		stat.call(fileSystem, path, (err, stats) => {
			if (err) return stop(directory.lookups * 2);

			// Only the real file system is known to keep these timestamps
			const { Stats } = require("graceful-fs");

			if (!(stats instanceof Stats)) return stop(Infinity);
			const listAt = Math.ceil(stats.size / SIZE_PER_LOOKUP);
			if (listAt > directory.lookups) return stop(listAt);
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
	 * @param {string} path path of the directory
	 * @param {Directory} directory directory with a listing
	 * @returns {void}
	 */
	const check = (path, directory) => {
		const lookups = directory.waiting;
		directory.waiting = [];
		directory.checking = true;
		stat.call(fileSystem, path, (err, stats) => {
			directory.checking = false;
			if (
				err ||
				directory.names === undefined ||
				!isUnchanged(
					/** @type {import("fs").Stats} */ (directory.stats),
					/** @type {import("fs").Stats} */ (stats),
				)
			) {
				directory.names = undefined;
				directory.stats = undefined;
				lookups.push(...directory.waiting);
				directory.waiting = [];
				for (const lookup of lookups) askFile(lookup.path, lookup.callback);
				return;
			}
			// These came after the comparison started, so it may be too old for them
			if (directory.waiting.length > 0) check(path, directory);
			for (const lookup of lookups) answer(directory, lookup);
		});
	};

	return {
		lstat: (path, options, callback) => {
			if (callback !== undefined) {
				return lstat.call(fileSystem, path, options, callback);
			}
			callback = /** @type {LstatCallback} */ (options);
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
			let directory = directories.get(parent);
			if (directory === undefined || typeof directory === "number") {
				const lookups = (directory || 0) + 1;
				if (lookups < MIN_LOOKUPS) {
					directories.set(parent, lookups);
					return askFile(path, callback);
				}
				directory = {
					lookups: lookups - 1,
					listAt: MIN_LOOKUPS,
					retryAt: 0,
					loading: false,
					stats: undefined,
					names: undefined,
					checking: false,
					waiting: [],
				};
				directories.set(parent, directory);
			}
			directory.lookups++;
			if (directory.names === undefined) {
				if (
					!directory.loading &&
					directory.lookups >= directory.listAt &&
					(directory.retryAt === 0 || Date.now() >= directory.retryAt)
				) {
					load(parent || "/", directory);
				}
				return askFile(path, callback);
			}
			const name = path.slice(separator + 1);
			// Even an old listing tells which files are worth asking for
			if (directory.names.has(fold(name))) return askFile(path, callback);
			const lookup = { path, name, callback };
			// Only for the extensions of one request: a callback may also have
			// created a file and ask for it
			if (
				current === directory &&
				name.startsWith(currentName) &&
				depth < MAX_DEPTH
			) {
				return answer(directory, lookup);
			}
			directory.waiting.push(lookup);
			if (!directory.checking) check(parent || "/", directory);
		},
		release: () => directories.clear(),
	};
};

module.exports.createListedLstat = createListedLstat;
