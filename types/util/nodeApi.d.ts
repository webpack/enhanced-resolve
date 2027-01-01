export { HAS_NODE_API };
export { getCwd };
export { isPnp };
export { nextTick };
export { rethrowLater };
/**
 * Whether the running JavaScript runtime provides the Node.js API: Node.js, Bun, Deno or Electron.
 * Reads `process.versions.node`, so a `process` stub a bundler injects into browser code doesn't count.
 * @type {boolean}
 */
declare const HAS_NODE_API: boolean;
/**
 * Calls `fn` with `args` once the current operation completes, before any I/O.
 * Uses `process.nextTick()` with the Node.js API; elsewhere a microtask.
 * @type {<A extends unknown[]>(fn: (...args: A) => void, ...args: A) => void}
 */
declare const nextTick: <A extends unknown[]>(
	fn: (...args: A) => void,
	...args: A
) => void;
/**
 * Rethrows `error` outside the current call stack, where nothing can catch it, so the runtime reports it.
 * Reads `process.nextTick()` at call time, so a test can patch it to catch the error; elsewhere it uses a
 * microtask, else a timer, since a promise would turn the error into an unhandled rejection.
 * @param {unknown} error the error to rethrow
 * @returns {void}
 */
declare const rethrowLater: (error: unknown) => void;
/**
 * Returns the current working directory, or `undefined` in a runtime that has none, such as a browser.
 * @returns {string | undefined} the current working directory
 */
declare const getCwd: () => string | undefined;
/**
 * Whether the running Node.js resolves modules through Yarn Plug'n'Play.
 * @returns {boolean} `true` when `process.versions.pnp` is set
 */
declare const isPnp: () => boolean;
