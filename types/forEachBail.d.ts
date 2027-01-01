export = forEachBail;
/**
 * @template T
 * @template Z
 * @param {T[]} array array
 * @param {(item: T, callback: (err?: null | Error, result?: null | Z) => void, i: number) => void} iterator iterator
 * @param {(err?: null | Error, result?: null | Z, i?: number) => void} callback callback after all items are iterated
 * @returns {void}
 */
declare function forEachBail<T, Z>(
	array: T[],
	iterator: (
		item: T,
		callback: (err?: null | Error, result?: null | Z) => void,
		i: number,
	) => void,
	callback: (err?: null | Error, result?: null | Z, i?: number) => void,
): void;
