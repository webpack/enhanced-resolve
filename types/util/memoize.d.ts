export = memoize;
import type { FunctionReturning } from "../types.js";
/** @import { FunctionReturning } from "../types.js" */
/**
 * @template T
 * @param {FunctionReturning<T>} fn memorized function
 * @returns {FunctionReturning<T>} new function
 */
declare const memoize: <T>(fn: FunctionReturning<T>) => FunctionReturning<T>;
