export type LstatCallback = (
	err: NodeJS.ErrnoException | null,
	stats?: IStats,
) => void;
export type Lstat = (
	path: string,
	options:
		| {
				bigint?: boolean;
		  }
		| LstatCallback,
	callback?: LstatCallback,
) => void;
export type Stat = (
	path: string,
	callback: (
		err: NodeJS.ErrnoException | null,
		stats?: import("fs").Stats,
	) => void,
) => void;
export type Readdir = (
	path: string,
	callback: (err: NodeJS.ErrnoException | null, names?: string[]) => void,
) => void;
export type Lookup = {
	path: string;
	name: string;
	callback: LstatCallback;
};
export type Directory = {
	/**
	 * files asked for so far
	 */
	lookups: number;
	/**
	 * number of lookups that makes a listing worth it
	 */
	listAt: number;
	/**
	 * time before which it isn't listed
	 */
	retryAt: number;
	/**
	 * whether it is being listed
	 */
	loading: boolean;
	/**
	 * its stats from before it was listed
	 */
	stats: import("fs").Stats | undefined;
	/**
	 * folded names of its entries
	 */
	names: Set<string> | undefined;
	/**
	 * whether its stats are being compared
	 */
	checking: boolean;
	/**
	 * lookups the next comparison answers
	 */
	waiting: Lookup[];
};
/**
 * An `lstat` that answers missing files from a listing of their directory. The
 * directory's timestamps are compared after each lookup starts, so an answer is
 * never older than the one of a real `lstat`. Misses that follow each other, as
 * the extensions of one request, share a comparison.
 * @param {FileSystem} fileSystem file system
 * @returns {{ lstat: Lstat, release: () => void } | undefined} the function and one that drops the listings, `undefined` when listings can't be trusted
 */
export function createListedLstat(fileSystem: FileSystem):
	| {
			lstat: Lstat;
			release: () => void;
	  }
	| undefined;
import type { IStats } from "../Resolver.js";
import type { FileSystem } from "../Resolver.js";
