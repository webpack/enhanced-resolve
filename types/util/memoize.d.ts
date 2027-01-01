export = memoize;
/**
 * @template T
 * @param {() => T} fn memorized function
 * @returns {() => T} new function
 */
declare const memoize: <T>(fn: () => T) => () => T;
