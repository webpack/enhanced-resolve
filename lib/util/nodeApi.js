/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Alexander Akait @alexander-akait
*/

"use strict";

// The parts of Node's `process` the resolver uses, for every runtime: Node.js, Bun and
// Deno get the real ones, a browser gets a microtask and no working directory.

/**
 * Whether the running JavaScript runtime provides the Node.js API: Node.js, Bun, Deno or Electron.
 * Reads `process.versions.node`, so a `process` stub a bundler injects into browser code doesn't count.
 * @type {boolean}
 */
const HAS_NODE_API =
	typeof process !== "undefined" &&
	typeof process.versions === "object" &&
	process.versions !== null &&
	typeof process.versions.node === "string";

/**
 * Calls `fn` with `args` once the current operation completes, before any I/O.
 * Uses `process.nextTick()` with the Node.js API; elsewhere a microtask.
 * @type {<A extends unknown[]>(fn: (...args: A) => void, ...args: A) => void}
 */
const nextTick = HAS_NODE_API
	? process.nextTick
	: // eslint-disable-next-line n/no-unsupported-features/node-builtins
		typeof queueMicrotask === "function"
		? // eslint-disable-next-line n/no-unsupported-features/node-builtins
			(fn, ...args) => queueMicrotask(() => fn(...args))
		: (fn, ...args) => {
				Promise.resolve().then(() => fn(...args));
			};

/**
 * Rethrows `error` outside the current call stack, where nothing can catch it, so the runtime reports it.
 * Reads `process.nextTick()` at call time, so a test can patch it to catch the error; elsewhere it uses a
 * microtask, else a timer, since a promise would turn the error into an unhandled rejection.
 * @param {unknown} error the error to rethrow
 * @returns {void}
 */
const rethrowLater = (error) => {
	const rethrow = () => {
		throw error;
	};
	if (HAS_NODE_API) {
		process.nextTick(rethrow);
		// eslint-disable-next-line n/no-unsupported-features/node-builtins
	} else if (typeof queueMicrotask === "function") {
		// eslint-disable-next-line n/no-unsupported-features/node-builtins
		queueMicrotask(rethrow);
	} else {
		setTimeout(rethrow, 0);
	}
};

/**
 * Returns the current working directory, or `undefined` in a runtime that has none, such as a browser.
 * @returns {string | undefined} the current working directory
 */
const getCwd = () =>
	HAS_NODE_API && typeof process.cwd === "function" ? process.cwd() : undefined;

/**
 * Whether the running Node.js resolves modules through Yarn Plug'n'Play.
 * @returns {boolean} `true` when `process.versions.pnp` is set
 */
const isPnp = () =>
	HAS_NODE_API &&
	Boolean(
		/** @type {NodeJS.ProcessVersions & { pnp?: string }} */ (process.versions)
			.pnp,
	);

module.exports.HAS_NODE_API = HAS_NODE_API;
module.exports.getCwd = getCwd;
module.exports.isPnp = isPnp;
module.exports.nextTick = nextTick;
module.exports.rethrowLater = rethrowLater;
