export = forEachBail;
/** @import { Iterator } from "./types.js" */
/**
 * @template T
 * @template Z
 * @param {T[]} array array
 * @param {Iterator<T, Z>} iterator iterator
 * @param {(err?: null | Error, result?: null | Z, i?: number) => void} callback callback after all items are iterated
 * @returns {void}
 */
declare function forEachBail<T, Z>(
	array: T[],
	iterator: Iterator<T, Z>,
	callback: (err?: null | Error, result?: null | Z, i?: number) => void,
): void;
import type { Iterator } from "./types.js";
