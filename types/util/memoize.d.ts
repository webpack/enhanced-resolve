export = memoize;
declare namespace memoize {
	export { FunctionReturning };
}
type FunctionReturning<T> = () => T;
/**
 * @template T
 * @typedef {() => T} FunctionReturning
 */
/**
 * @template T
 * @param {FunctionReturning<T>} fn memorized function
 * @returns {FunctionReturning<T>} new function
 */
declare const memoize: <T>(fn: FunctionReturning<T>) => FunctionReturning<T>;
