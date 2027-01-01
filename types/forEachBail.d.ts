export = forEachBail;
declare namespace forEachBail {
	export { Iterator };
}
/**
 * @template T
 * @template Z
 * @callback Iterator
 * @param {T} item item
 * @param {(err?: null | Error, result?: null | Z) => void} callback callback
 * @param {number} i index
 * @returns {void}
 */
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
type Iterator<T, Z> = (
	item: T,
	callback: (err?: null | Error, result?: null | Z) => void,
	i: number,
) => void;
