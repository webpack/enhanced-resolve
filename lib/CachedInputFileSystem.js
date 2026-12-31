/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/

"use strict";

const { setDerivedCache } = require("./util/derivedCache");
const { nextTick, rethrowLater } = require("./util/nodeApi");

/** @import { FileSystem, IStats, PathLike, PathOrFileDescriptor, SyncFileSystem } from "./Resolver.js" */
/** @typedef {FileSystem & SyncFileSystem} BaseFileSystem */

/**
 * @template T
 * @typedef {import("./Resolver").FileSystemCallback<T>} FileSystemCallback<T>
 */

/**
 * @param {string} path path
 * @returns {string} dirname
 */
const dirname = (path) => {
	let idx = path.length - 1;
	while (idx >= 0) {
		const char = path.charCodeAt(idx);
		// slash or backslash
		if (char === 47 || char === 92) break;
		idx--;
	}
	if (idx < 0) return "";
	return path.slice(0, idx);
};

/**
 * `Buffer` is missing in a browser bundle, where paths are never buffers.
 * @param {EXPECTED_ANY} value value
 * @returns {value is Buffer} whether `value` is a `Buffer`
 */
const isBuffer = (value) =>
	typeof Buffer !== "undefined" && Buffer.isBuffer(value);

/**
 * @template T
 * @param {FileSystemCallback<T>[]} callbacks callbacks
 * @param {Error | null} err error
 * @param {T} result result
 */
const runCallbacks = (callbacks, err, result) => {
	if (callbacks.length === 1) {
		// Empty the list first: a callback that throws must not run again
		// when the same list is completed a second time.
		const callback = /** @type {FileSystemCallback<T>} */ (callbacks.pop());
		callback(err, result);
		return;
	}
	let error;
	for (const callback of callbacks) {
		try {
			callback(err, result);
		} catch (err) {
			if (!error) error = err;
		}
	}
	callbacks.length = 0;
	if (error) throw error;
};

/**
 * Completes async callbacks from a sync call. A callback that throws must not
 * replace the sync call's own result or error, so its error is rethrown later.
 * @template T
 * @param {FileSystemCallback<T>[]} callbacks callbacks
 * @param {Error | null} err error
 * @param {T} result result
 */
const runCallbacksFromSync = (callbacks, err, result) => {
	try {
		runCallbacks(callbacks, err, result);
	} catch (error) {
		rethrowLater(error);
	}
};

// eslint-disable-next-line jsdoc/reject-function-type
/** @typedef {Function} EXPECTED_FUNCTION */
// eslint-disable-next-line jsdoc/reject-any-type
/** @typedef {any} EXPECTED_ANY */

/**
 * The first pending cache hit is held in these slots (a scheduled tick is
 * pending iff `firstCallback` is set); later hits from the same synchronous
 * burst spill into `dispatchQueue` as flat [callback, err, result] triples
 * and are drained by the same tick. This keeps the common single-hit case
 * as cheap as a plain `nextTick` while bursts share one tick.
 * @type {FileSystemCallback<EXPECTED_ANY> | undefined}
 */
let firstCallback;
/** @type {Error | null} */
let firstErr = null;
/** @type {EXPECTED_ANY} */
let firstResult;
/** @type {EXPECTED_ANY[]} */
let dispatchQueue = [];
let dispatchQueueLength = 0;
/** @type {EXPECTED_ANY[]} */
let spareQueue = [];
// upper bound on the spill-array capacity kept alive between bursts
const MAX_RETAINED_QUEUE_LENGTH = 1024;

const runDispatch = () => {
	const callback = /** @type {FileSystemCallback<EXPECTED_ANY>} */ (
		firstCallback
	);
	const err = firstErr;
	const result = firstResult;
	// clear before calling: hits made from inside a callback start a new tick
	firstCallback = undefined;
	firstErr = null;
	firstResult = undefined;
	if (dispatchQueueLength === 0) {
		// single hit: no queue bookkeeping, a throw affects nobody else
		callback(err, result);
		return;
	}
	const queue = dispatchQueue;
	const length = dispatchQueueLength;
	// ping-pong the two arrays so draining never allocates
	dispatchQueue = spareQueue;
	dispatchQueueLength = 0;
	let i = -3;
	try {
		callback(err, result);
		for (i = 0; i < length; i += 3) {
			queue[i](queue[i + 1], queue[i + 2]);
		}
	} finally {
		// a throwing callback must not starve the rest: re-schedule the
		// remainder ahead of anything scheduled during this drain (matching
		// the old per-tick FIFO order) and rethrow
		i += 3;
		if (i < length) {
			if (firstCallback === undefined) {
				// no reentrant hit took the slot, so `dispatchQueue` is empty
				firstCallback = queue[i];
				firstErr = queue[i + 1];
				firstResult = queue[i + 2];
				nextTick(runDispatch);
				for (let j = i + 3; j < length; j++) {
					dispatchQueue[dispatchQueueLength++] = queue[j];
				}
			} else {
				// a reentrant hit claimed the slot (and scheduled the tick);
				// displace it behind the remainder to keep FIFO order
				const rest = queue.slice(i, length);
				rest.push(firstCallback, firstErr, firstResult);
				for (let j = 0; j < dispatchQueueLength; j++) {
					rest.push(dispatchQueue[j]);
				}
				[firstCallback, firstErr, firstResult] = rest;
				dispatchQueue = rest.slice(3);
				dispatchQueueLength = dispatchQueue.length;
			}
		}
		// release references but keep the backing store, so the next burst
		// does not have to re-grow the array from scratch
		for (let j = 0; j < length; j++) queue[j] = undefined;
		// bound the permanently retained capacity after a rare giant burst
		if (queue.length > MAX_RETAINED_QUEUE_LENGTH) {
			queue.length = MAX_RETAINED_QUEUE_LENGTH;
		}
		spareQueue = queue;
	}
};

/**
 * Cache hits stay asynchronous, but all hits from the same synchronous
 * execution share a single `nextTick` instead of scheduling one each.
 * @param {FileSystemCallback<EXPECTED_ANY>} callback callback
 * @param {Error | null} err error
 * @param {EXPECTED_ANY} result result
 */
const scheduleDispatch = (callback, err, result) => {
	if (firstCallback === undefined) {
		firstCallback = callback;
		firstErr = err;
		firstResult = result;
		nextTick(runDispatch);
	} else {
		const queue = dispatchQueue;
		queue[dispatchQueueLength] = callback;
		queue[dispatchQueueLength + 1] = err;
		queue[dispatchQueueLength + 2] = result;
		dispatchQueueLength += 3;
	}
};

/**
 * Sorts the purge prefixes and drops each one another prefix covers, so
 * `hasPrefix` can binary-search them.
 * @param {Iterable<string | URL | Buffer | number>} items items to purge
 * @returns {string[]} sorted prefixes, none a prefix of another
 */
const sortedPrefixes = (items) => {
	/** @type {string[]} */
	const sorted = Array.from(items, (item) =>
		typeof item !== "string" ? item.toString() : item,
	);
	sorted.sort();
	/** @type {string[]} */
	const prefixes = [];
	for (const item of sorted) {
		const last = prefixes[prefixes.length - 1];
		if (last === undefined || !item.startsWith(last)) prefixes.push(item);
	}
	return prefixes;
};

/**
 * Only the greatest prefix not above `key` can be a prefix of it: a string
 * between a prefix of `key` and `key` itself starts with that prefix too.
 * @param {string[]} prefixes result of `sortedPrefixes`
 * @param {string} key cache key
 * @returns {boolean} whether one of `prefixes` is a prefix of `key`
 */
const hasPrefix = (prefixes, key) => {
	let low = 0;
	let high = prefixes.length - 1;
	let found = -1;
	while (low <= high) {
		const middle = (low + high) >>> 1;
		if (prefixes[middle] <= key) {
			found = middle;
			low = middle + 1;
		} else {
			high = middle - 1;
		}
	}
	return found !== -1 && key.startsWith(prefixes[found]);
};

class OperationMergerBackend {
	/**
	 * @param {EXPECTED_FUNCTION | undefined} provider async method in filesystem
	 * @param {EXPECTED_FUNCTION | undefined} syncProvider sync method in filesystem
	 * @param {BaseFileSystem} providerContext call context for the provider methods
	 */
	constructor(provider, syncProvider, providerContext) {
		this._provider = provider;
		this._syncProvider = syncProvider;
		this._providerContext = providerContext;
		this._activeAsyncOperations = new Map();

		this.provide = this._provider
			? // Comment to align jsdoc
				/**
				 * @param {PathLike | PathOrFileDescriptor} path path
				 * @param {object | FileSystemCallback<EXPECTED_ANY> | undefined} options options
				 * @param {FileSystemCallback<EXPECTED_ANY>=} callback callback
				 * @returns {EXPECTED_ANY} result
				 */
				(path, options, callback) => {
					if (typeof options === "function") {
						callback =
							/** @type {FileSystemCallback<EXPECTED_ANY>} */
							(options);
						options = undefined;
					}
					if (
						typeof path !== "string" &&
						!isBuffer(path) &&
						!(path instanceof URL) &&
						typeof path !== "number"
					) {
						/** @type {EXPECTED_FUNCTION} */
						(callback)(
							new TypeError("path must be a string, Buffer, URL or number"),
						);
						return;
					}
					if (options) {
						return /** @type {EXPECTED_FUNCTION} */ (this._provider).call(
							this._providerContext,
							path,
							options,
							callback,
						);
					}
					let callbacks = this._activeAsyncOperations.get(path);
					if (callbacks) {
						callbacks.push(callback);
						return;
					}
					this._activeAsyncOperations.set(path, (callbacks = [callback]));
					try {
						/** @type {EXPECTED_FUNCTION} */
						(provider).call(
							this._providerContext,
							path,
							/**
							 * @param {Error} err error
							 * @param {EXPECTED_ANY} result result
							 */
							(err, result) => {
								this._activeAsyncOperations.delete(path);
								runCallbacks(callbacks, err, result);
							},
						);
					} catch (err) {
						// No callback will come, so later calls must not wait for one.
						if (this._activeAsyncOperations.get(path) === callbacks) {
							this._activeAsyncOperations.delete(path);
						}
						throw err;
					}
				}
			: undefined;
		this.provideSync = this._syncProvider
			? // Comment to align jsdoc
				/**
				 * @param {PathLike | PathOrFileDescriptor} path path
				 * @param {object=} options options
				 * @returns {EXPECTED_ANY} result
				 */
				(path, options) =>
					/** @type {EXPECTED_FUNCTION} */ (this._syncProvider).call(
						this._providerContext,
						path,
						options,
					)
			: undefined;
	}

	purge() {}

	purgeParent() {}
}

/*

IDLE:
	insert data: goto SYNC

SYNC:
	before provide: run ticks
	event loop tick: goto ASYNC_ACTIVE

ASYNC:
	timeout: run tick, goto ASYNC_PASSIVE

ASYNC_PASSIVE:
	before provide: run ticks

IDLE --[insert data]--> SYNC --[event loop tick]--> ASYNC_ACTIVE --[interval tick]-> ASYNC_PASSIVE
                                                          ^                             |
                                                          +---------[insert data]-------+
*/

const STORAGE_MODE_IDLE = 0;
const STORAGE_MODE_SYNC = 1;
const STORAGE_MODE_ASYNC = 2;

const MAX_EXTRA_LEVELS = 1000;
// `setTimeout` runs a longer delay at once; waking early is harmless, as
// `_runDecays` checks the time.
const MAX_TIMEOUT = 2147483647;

/**
 * @callback Provide
 * @param {PathLike | PathOrFileDescriptor} path path
 * @param {EXPECTED_ANY} options options
 * @param {FileSystemCallback<EXPECTED_ANY>} callback callback
 * @returns {void}
 */

class CacheBackend {
	/**
	 * @param {number} duration max cache duration of items
	 * @param {EXPECTED_FUNCTION | undefined} provider async method
	 * @param {EXPECTED_FUNCTION | undefined} syncProvider sync method
	 * @param {BaseFileSystem} providerContext call context for the provider methods
	 */
	constructor(duration, provider, syncProvider, providerContext) {
		this._duration = duration;
		this._provider = provider;
		this._syncProvider = syncProvider;
		this._providerContext = providerContext;
		/** @type {Map<string, FileSystemCallback<EXPECTED_ANY>[]>} */
		this._activeAsyncOperations = new Map();
		/** @type {Map<string, { err: Error | null, result?: EXPECTED_ANY, level: Set<string> }>} */
		this._data = new Map();
		/** @type {Set<string>[]} */
		this._levels = [];
		for (let i = 0; i < 10; i++) this._levels.push(new Set());
		if (duration !== Infinity) {
			// One level per 500ms past 5s, capped: a huge finite duration used
			// to mean "never expire" would otherwise allocate millions of sets.
			const extraLevels = Math.min(
				Math.ceil((duration - 5000) / 500),
				MAX_EXTRA_LEVELS,
			);
			for (let i = 0; i < extraLevels; i++) {
				this._levels.push(new Set());
			}
		}
		this._currentLevel = 0;
		this._tickInterval = Math.floor(duration / this._levels.length);
		/** @type {STORAGE_MODE_IDLE | STORAGE_MODE_SYNC | STORAGE_MODE_ASYNC} */
		this._mode = STORAGE_MODE_IDLE;

		/** @type {NodeJS.Timeout | undefined} */
		this._timeout = undefined;
		/** @type {number | undefined} */
		this._nextDecay = undefined;
		/**
		 * Values computed from cached results, see `util/derivedCache`
		 * @type {Map<string, EXPECTED_ANY>}
		 */
		this._derived = new Map();
		/** @type {number} */
		this.version = 0;

		// Only one of the two tsconfigs reports an error here
		// eslint-disable-next-line jsdoc/ts-ban-ts-comment, no-warning-comments
		// @ts-ignore
		this.provide = provider ? this.provide.bind(this) : undefined;
		// Only one of the two tsconfigs reports an error here
		// eslint-disable-next-line jsdoc/ts-ban-ts-comment, no-warning-comments
		// @ts-ignore
		this.provideSync = syncProvider ? this.provideSync.bind(this) : undefined;
	}

	/**
	 * @param {PathLike | PathOrFileDescriptor} path path
	 * @param {EXPECTED_ANY} options options
	 * @param {FileSystemCallback<EXPECTED_ANY>} callback callback
	 * @returns {void}
	 */
	provide(path, options, callback) {
		if (typeof options === "function") {
			callback = options;
			options = undefined;
		}
		if (
			typeof path !== "string" &&
			!isBuffer(path) &&
			!(path instanceof URL) &&
			typeof path !== "number"
		) {
			callback(new TypeError("path must be a string, Buffer, URL or number"));
			return;
		}
		const strPath = typeof path !== "string" ? path.toString() : path;
		if (options) {
			return /** @type {EXPECTED_FUNCTION} */ (this._provider).call(
				this._providerContext,
				path,
				options,
				callback,
			);
		}

		// When in sync mode we can move to async mode
		if (this._mode === STORAGE_MODE_SYNC) {
			this._enterAsyncMode();
		}

		// Check in cache
		const cacheEntry = this._data.get(strPath);
		if (cacheEntry !== undefined) {
			if (cacheEntry.err) {
				return scheduleDispatch(callback, cacheEntry.err, undefined);
			}
			return scheduleDispatch(callback, null, cacheEntry.result);
		}

		// Check if there is already the same operation running
		let callbacks = this._activeAsyncOperations.get(strPath);
		if (callbacks !== undefined) {
			callbacks.push(callback);
			return;
		}
		this._activeAsyncOperations.set(strPath, (callbacks = [callback]));

		// Run the operation
		try {
			/** @type {EXPECTED_FUNCTION} */
			(this._provider).call(
				this._providerContext,
				path,
				/**
				 * @param {Error | null} err error
				 * @param {EXPECTED_ANY=} result result
				 */
				(err, result) => {
					// a purge or a sync call since then leaves nothing to store
					if (this._activeAsyncOperations.get(strPath) === callbacks) {
						this._activeAsyncOperations.delete(strPath);
						this._storeResult(strPath, err, result);

						// Enter async mode if not yet done
						this._enterAsyncMode();
					}

					runCallbacks(
						/** @type {FileSystemCallback<EXPECTED_ANY>[]} */ (callbacks),
						err,
						result,
					);
				},
			);
		} catch (err) {
			// No callback will come, so later calls must not wait for one.
			if (this._activeAsyncOperations.get(strPath) === callbacks) {
				this._activeAsyncOperations.delete(strPath);
			}
			throw err;
		}
	}

	/**
	 * @param {PathLike | PathOrFileDescriptor} path path
	 * @param {EXPECTED_ANY} options options
	 * @returns {EXPECTED_ANY} result
	 */
	provideSync(path, options) {
		if (
			typeof path !== "string" &&
			!isBuffer(path) &&
			!(path instanceof URL) &&
			typeof path !== "number"
		) {
			throw new TypeError("path must be a string");
		}
		const strPath = typeof path !== "string" ? path.toString() : path;
		if (options) {
			return /** @type {EXPECTED_FUNCTION} */ (this._syncProvider).call(
				this._providerContext,
				path,
				options,
			);
		}

		// In sync mode we may have to decay some cache items
		if (this._mode === STORAGE_MODE_SYNC) {
			this._runDecays();
		}

		// Check in cache
		const cacheEntry = this._data.get(strPath);
		if (cacheEntry !== undefined) {
			if (cacheEntry.err) throw cacheEntry.err;
			return cacheEntry.result;
		}

		// Get all active async operations
		// This sync operation will also complete them
		const callbacks = this._activeAsyncOperations.get(strPath);
		this._activeAsyncOperations.delete(strPath);

		// Run the operation
		// When in idle mode, we will enter sync mode
		let result;
		try {
			result = /** @type {EXPECTED_FUNCTION} */ (this._syncProvider).call(
				this._providerContext,
				path,
			);
		} catch (err) {
			this._storeResult(strPath, /** @type {Error} */ (err), undefined);
			this._enterSyncModeWhenIdle();
			if (callbacks) {
				runCallbacksFromSync(callbacks, /** @type {Error} */ (err), undefined);
			}
			throw err;
		}
		this._storeResult(strPath, null, result);
		this._enterSyncModeWhenIdle();
		if (callbacks) {
			runCallbacksFromSync(callbacks, null, result);
		}
		return result;
	}

	/**
	 * @param {string} key key
	 * @returns {EXPECTED_ANY} derived value
	 */
	getDerived(key) {
		// A hit replaces calls that would have dropped the expired items
		if (this._mode === STORAGE_MODE_SYNC) this._runDecays();
		return this._derived.get(key);
	}

	/**
	 * @param {string} key key
	 * @param {EXPECTED_ANY} value value computed from cached results
	 * @param {number} version `version` before those results were read
	 */
	setDerived(key, value, version) {
		if (version === this.version) this._derived.set(key, value);
	}

	_dropDerived() {
		this.version++;
		if (this._derived.size > 0) this._derived.clear();
	}

	/**
	 * @param {(string | Buffer | URL | number | (string | URL | Buffer | number)[] | Set<string | URL | Buffer | number>)=} what what to purge
	 * @param {{ exact?: boolean }=} options options; `exact: true` removes only entries whose key matches `what` exactly instead of any entry whose key starts with `what`
	 */
	purge(what, options) {
		this._dropDerived();
		// WHY: what is still being read may be older than the change purged, so its
		// result isn't stored, and later calls don't wait for it.
		this._activeAsyncOperations.clear();
		if (what === undefined || what === null) {
			if (this._mode !== STORAGE_MODE_IDLE) {
				this._data.clear();
				for (const level of this._levels) {
					level.clear();
				}
				this._enterIdleMode();
			}
			return;
		}
		const exact =
			options !== undefined && options !== null && options.exact === true;
		if (exact) {
			if (
				typeof what === "string" ||
				isBuffer(what) ||
				what instanceof URL ||
				typeof what === "number"
			) {
				const strWhat = typeof what !== "string" ? what.toString() : what;
				const data = this._data.get(strWhat);
				if (data !== undefined) {
					this._data.delete(strWhat);
					data.level.delete(strWhat);
				}
			} else {
				for (const item of what) {
					const strItem = typeof item !== "string" ? item.toString() : item;
					const data = this._data.get(strItem);
					if (data !== undefined) {
						this._data.delete(strItem);
						data.level.delete(strItem);
					}
				}
			}
			if (this._data.size === 0) {
				this._enterIdleMode();
			}
			return;
		}
		if (
			typeof what === "string" ||
			isBuffer(what) ||
			what instanceof URL ||
			typeof what === "number"
		) {
			const strWhat = typeof what !== "string" ? what.toString() : what;
			if (strWhat === "") {
				// empty string is a prefix of every key — short-circuit the O(n) scan
				if (this._mode !== STORAGE_MODE_IDLE) {
					this._data.clear();
					for (const level of this._levels) {
						level.clear();
					}
					this._enterIdleMode();
				}
				return;
			}
			const { length } = strWhat;
			const lastCode = strWhat.charCodeAt(length - 1);
			for (const [key, data] of this._data) {
				// keys share a long root with `strWhat`, so `startsWith` compares all
				// of it; its last character tells most of them apart at once
				if (
					key.length >= length &&
					key.charCodeAt(length - 1) === lastCode &&
					key.startsWith(strWhat)
				) {
					this._data.delete(key);
					data.level.delete(key);
				}
			}
			if (this._data.size === 0) {
				this._enterIdleMode();
			}
		} else {
			const prefixes = sortedPrefixes(what);
			if (prefixes.length > 0 && prefixes[0] === "") {
				this.purge("");
				return;
			}
			for (const [key, data] of this._data) {
				if (hasPrefix(prefixes, key)) {
					this._data.delete(key);
					data.level.delete(key);
				}
			}
			if (this._data.size === 0) {
				this._enterIdleMode();
			}
		}
	}

	/**
	 * @param {(string | Buffer | URL | number | (string | URL | Buffer | number)[] | Set<string | URL | Buffer | number>)=} what what to purge
	 * @param {{ exact?: boolean }=} options options; `exact: true` removes only the parents' own entries
	 */
	purgeParent(what, options) {
		// the root is listed as `/`, and an empty prefix stands for every path
		const root = options !== undefined && options.exact === true ? "/" : "";
		if (what === undefined || what === null) {
			this.purge();
		} else if (
			typeof what === "string" ||
			isBuffer(what) ||
			what instanceof URL ||
			typeof what === "number"
		) {
			const strWhat = typeof what !== "string" ? what.toString() : what;
			this.purge(dirname(strWhat) || root, options);
		} else {
			const set = new Set();
			for (const item of what) {
				const strItem = typeof item !== "string" ? item.toString() : item;
				set.add(dirname(strItem) || root);
			}
			this.purge(set, options);
		}
	}

	/**
	 * @param {string} path path
	 * @param {Error | null} err error
	 * @param {EXPECTED_ANY} result result
	 */
	_storeResult(path, err, result) {
		if (this._data.has(path)) return;
		const level = this._levels[this._currentLevel];
		this._data.set(path, { err, result, level });
		level.add(path);
	}

	_decayLevel() {
		const nextLevel = (this._currentLevel + 1) % this._levels.length;
		const decay = this._levels[nextLevel];
		this._currentLevel = nextLevel;
		if (decay.size > 0) this._dropDerived();
		for (const item of decay) {
			this._data.delete(item);
		}
		decay.clear();
		if (this._data.size === 0) {
			this._enterIdleMode();
		} else {
			/** @type {number} */
			(this._nextDecay) += this._tickInterval;
		}
	}

	_runDecays() {
		while (
			/** @type {number} */ (this._nextDecay) <= Date.now() &&
			this._mode !== STORAGE_MODE_IDLE
		) {
			this._decayLevel();
		}
	}

	_enterAsyncMode() {
		let timeout = 0;
		switch (this._mode) {
			case STORAGE_MODE_ASYNC:
				return;
			case STORAGE_MODE_IDLE:
				this._nextDecay = Date.now() + this._tickInterval;
				timeout = this._tickInterval;
				break;
			case STORAGE_MODE_SYNC:
				this._runDecays();
				// _runDecays may change the mode
				if (
					/** @type {STORAGE_MODE_IDLE | STORAGE_MODE_SYNC | STORAGE_MODE_ASYNC} */
					(this._mode) === STORAGE_MODE_IDLE
				) {
					return;
				}
				timeout = Math.max(
					0,
					/** @type {number} */ (this._nextDecay) - Date.now(),
				);
				break;
		}
		this._mode = STORAGE_MODE_ASYNC;
		// When duration is Infinity, cache entries never expire, so there
		// is no need to schedule a decay timer.
		if (this._duration === Infinity) {
			return;
		}
		const ref = setTimeout(
			() => {
				this._mode = STORAGE_MODE_SYNC;
				this._runDecays();
			},
			Math.min(timeout, MAX_TIMEOUT),
		);
		if (ref.unref) ref.unref();
		this._timeout = ref;
	}

	_enterSyncModeWhenIdle() {
		if (this._mode === STORAGE_MODE_IDLE) {
			this._mode = STORAGE_MODE_SYNC;
			this._nextDecay = Date.now() + this._tickInterval;
		}
	}

	_enterIdleMode() {
		this._mode = STORAGE_MODE_IDLE;
		this._nextDecay = undefined;
		if (this._timeout) clearTimeout(this._timeout);
	}
}

/**
 * @template {EXPECTED_FUNCTION} Provider
 * @template {EXPECTED_FUNCTION} AsyncProvider
 * @template FileSystem
 * @param {number} duration duration in ms files are cached
 * @param {Provider | undefined} provider provider
 * @param {AsyncProvider | undefined} syncProvider sync provider
 * @param {BaseFileSystem} providerContext provider context
 * @returns {OperationMergerBackend | CacheBackend} backend
 */
const createBackend = (duration, provider, syncProvider, providerContext) => {
	if (duration > 0) {
		return new CacheBackend(duration, provider, syncProvider, providerContext);
	}
	return new OperationMergerBackend(provider, syncProvider, providerContext);
};

/** @type {NodeJS.ErrnoException} */
const MISSING = Object.assign(new Error("not in its directory listing"), {
	code: "ENOENT",
});

/** @typedef {{ exact: Set<string>, folded: Set<string> | undefined }} Listing */

/** @typedef {{ result: string[] }} ListingEntry */

/**
 * Keyed by cache entry, not by array: a file system may return one array again
 * with other names in it, while each read is stored as a new entry.
 * @type {WeakMap<ListingEntry, Listing>}
 */
const listings = new WeakMap();

/**
 * Upper case last: it joins the letters lower case keeps apart, as both small sigmas.
 * @param {string} name file name
 * @returns {string} name with the case and Unicode form a file system may ignore removed
 */
const fold = (name) =>
	name.normalize("NFC").toLowerCase().toUpperCase().normalize("NFC");

/**
 * Tells whether a directory listing may hold the file, so a miss skips lstat.
 * @param {ListingEntry} entry cache entry of the directory listing
 * @param {string} name file name
 * @returns {boolean} false only when no entry can be the file
 */
const mayHold = (entry, name) => {
	let listing = listings.get(entry);
	if (listing === undefined) {
		listing = { exact: new Set(entry.result), folded: undefined };
		listings.set(entry, listing);
	}
	if (listing.exact.has(name)) return true;
	// WHY: case-insensitive or normalization-insensitive file systems (macOS,
	// Windows, case-folding directories) find `a.JS` for `a.js`, so a name matching
	// an entry apart from case or Unicode form still asks lstat.
	if (listing.folded === undefined) {
		listing.folded = new Set();
		for (const item of listing.exact) listing.folded.add(fold(item));
	}
	return listing.folded.has(fold(name));
};

/** @typedef {(path: string, callback: (err: NodeJS.ErrnoException | null, stats?: IStats) => void) => void} ListedLStat */

module.exports = class CachedInputFileSystem {
	/**
	 * @param {BaseFileSystem} fileSystem file system
	 * @param {number} duration duration in ms files are cached
	 */
	constructor(fileSystem, duration) {
		this.fileSystem = fileSystem;

		this._lstatBackend = createBackend(
			duration,
			this.fileSystem.lstat,
			this.fileSystem.lstatSync,
			this.fileSystem,
		);
		const lstat = this._lstatBackend.provide;
		this.lstat = /** @type {FileSystem["lstat"]} */ (lstat);
		const lstatSync = this._lstatBackend.provideSync;
		this.lstatSync = /** @type {SyncFileSystem["lstatSync"]} */ (lstatSync);

		this._statBackend = createBackend(
			duration,
			this.fileSystem.stat,
			this.fileSystem.statSync,
			this.fileSystem,
		);
		const stat = this._statBackend.provide;
		this.stat = /** @type {FileSystem["stat"]} */ (stat);
		const statSync = this._statBackend.provideSync;
		this.statSync = /** @type {SyncFileSystem["statSync"]} */ (statSync);

		this._readdirBackend = createBackend(
			duration,
			this.fileSystem.readdir,
			this.fileSystem.readdirSync,
			this.fileSystem,
		);
		const readdir = this._readdirBackend.provide;
		this.readdir = /** @type {FileSystem["readdir"]} */ (readdir);
		const readdirSync = this._readdirBackend.provideSync;
		this.readdirSync = /** @type {SyncFileSystem["readdirSync"]} */ (
			readdirSync
		);

		// WHY: most probed files are missing extensions in a few directories; one
		// listing per directory answers them without an lstat each. The answer is
		// cached too, so only a file's first lookup reads the listing.
		const askLstat = /** @type {NonNullable<typeof lstat>} */ (lstat);
		const list = /** @type {NonNullable<typeof readdir>} */ (readdir);
		const readdirCache = /** @type {Map<string, ListingEntry>} */ (
			/** @type {CacheBackend} */ (this._readdirBackend)._data
		);
		/**
		 * @param {string} path path
		 * @param {FileSystemCallback<EXPECTED_ANY>} callback callback
		 * @returns {void}
		 */
		const readListed = (path, callback) => {
			const separator = path.lastIndexOf("/");
			if (separator < 0 || path.includes("\\")) {
				askLstat(path, undefined, callback);
				return;
			}
			const name = path.slice(separator + 1);
			const directory = separator === 0 ? "/" : path.slice(0, separator);
			list(directory, undefined, (err, entries) => {
				// gone when a purge came while the directory was read
				const entry = readdirCache.get(directory);
				if (
					err
						? /** @type {NodeJS.ErrnoException} */ (err).code === "ENOENT" ||
							/** @type {NodeJS.ErrnoException} */ (err).code === "ENOTDIR"
						: entries !== undefined &&
							entry !== undefined &&
							entry.result === entries &&
							name !== "" &&
							typeof entries[0] !== "object" &&
							!mayHold(entry, name)
				) {
					return callback(err || MISSING);
				}
				askLstat(path, undefined, callback);
			});
		};
		this._lstatListedBackend = createBackend(
			duration,
			duration > 0 && lstat && readdir ? readListed : undefined,
			undefined,
			this.fileSystem,
		);
		/**
		 * `lstat` that may answer a missing file from its directory's cached listing.
		 * @type {ListedLStat | undefined}
		 */
		this.lstatListed = /** @type {ListedLStat | undefined} */ (
			this._lstatListedBackend.provide
		);

		this._readFileBackend = createBackend(
			duration,
			this.fileSystem.readFile,
			this.fileSystem.readFileSync,
			this.fileSystem,
		);
		const readFile = this._readFileBackend.provide;
		this.readFile = /** @type {FileSystem["readFile"]} */ (readFile);
		const readFileSync = this._readFileBackend.provideSync;
		this.readFileSync = /** @type {SyncFileSystem["readFileSync"]} */ (
			readFileSync
		);

		this._readJsonBackend = createBackend(
			duration,
			// prettier-ignore
			this.fileSystem.readJson ||
				(this.readFile &&
					(
						/**
						 * @param {string} path path
						 * @param {FileSystemCallback<EXPECTED_ANY>} callback callback
						 */
						(path, callback) => {
							this.readFile(path, (err, buffer) => {
								if (err) return callback(err);
								if (!buffer || buffer.length === 0)
									{return callback(new Error("No file content"));}
								let data;
								try {
									data = JSON.parse(buffer.toString("utf8"));
								} catch (err_) {
									return callback(/** @type {Error} */ (err_));
								}
								callback(null, data);
							});
						})
				),
			// prettier-ignore
			this.fileSystem.readJsonSync ||
				(this.readFileSync &&
					(
						/**
						 * @param {string} path path
						 * @returns {EXPECTED_ANY} result
						 */
						(path) => {
							const buffer = this.readFileSync(path);
							const data = JSON.parse(buffer.toString("utf8"));
							return data;
						}
				 )),
			this.fileSystem,
		);
		const readJson = this._readJsonBackend.provide;
		this.readJson = /** @type {FileSystem["readJson"]} */ (readJson);
		const readJsonSync = this._readJsonBackend.provideSync;
		this.readJsonSync = /** @type {SyncFileSystem["readJsonSync"]} */ (
			readJsonSync
		);
		if (this._readJsonBackend instanceof CacheBackend) {
			setDerivedCache(this.readJson, this._readJsonBackend);
			setDerivedCache(this.readJsonSync, this._readJsonBackend);
		}

		this._readlinkBackend = createBackend(
			duration,
			this.fileSystem.readlink,
			this.fileSystem.readlinkSync,
			this.fileSystem,
		);
		const readlink = this._readlinkBackend.provide;
		this.readlink = /** @type {FileSystem["readlink"]} */ (readlink);
		const readlinkSync = this._readlinkBackend.provideSync;
		this.readlinkSync = /** @type {SyncFileSystem["readlinkSync"]} */ (
			readlinkSync
		);
		if (this._readlinkBackend instanceof CacheBackend) {
			setDerivedCache(this.readlink, this._readlinkBackend);
			setDerivedCache(this.readlinkSync, this._readlinkBackend);
		}

		this._realpathBackend = createBackend(
			duration,
			this.fileSystem.realpath,
			this.fileSystem.realpathSync,
			this.fileSystem,
		);
		const realpath = this._realpathBackend.provide;
		this.realpath = /** @type {FileSystem["realpath"]} */ (realpath);
		const realpathSync = this._realpathBackend.provideSync;
		this.realpathSync = /** @type {SyncFileSystem["realpathSync"]} */ (
			realpathSync
		);
	}

	/**
	 * @param {(string | Buffer | URL | number | (string | URL | Buffer | number)[] | Set<string | URL | Buffer | number>)=} what what to purge
	 * @param {{ exact?: boolean, readdirPrefix?: boolean }=} options options; `exact: true` removes only cache entries whose key matches `what` exactly instead of any entry whose key starts with `what`; with `exact: true`, `readdirPrefix: true` still removes every `readdir` entry whose key starts with `what`, so the listings of directories below a changed directory are dropped while their file stats are kept
	 */
	purge(what, options) {
		this._statBackend.purge(what, options);
		this._lstatBackend.purge(what, options);
		// Derived from the other caches, so it costs no file system call to refill.
		this._lstatListedBackend.purge();
		if (options !== undefined && options !== null && options.exact === true) {
			if (options.readdirPrefix === true) {
				this._readdirBackend.purge(what);
			} else {
				this._readdirBackend.purge(what, options);
			}
			// WHY: `lstatListed` answers a missing file from its parent's listing, so
			// a path purged exactly must not leave that listing behind: a file created
			// there would stay missing.
			this._readdirBackend.purgeParent(what, options);
		} else {
			this._readdirBackend.purgeParent(what);
		}
		this._readFileBackend.purge(what, options);
		this._readlinkBackend.purge(what, options);
		this._readJsonBackend.purge(what, options);
		this._realpathBackend.purge(what, options);
	}
};
