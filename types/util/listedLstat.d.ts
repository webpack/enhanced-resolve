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
export type StatSync = (path: string) => import("fs").Stats;
export type Readdir = (
	path: string,
	callback: (err: NodeJS.ErrnoException | null, names?: string[]) => void,
) => void;
export type Syscall = "lstat" | "stat";
export type Lookup = {
	syscall: Syscall;
	path: string;
	callback: LstatCallback;
};
export type Directory = {
	/**
	 * missing files asked for so far
	 */
	misses: number;
	/**
	 * number of misses that makes a listing worth it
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
	 * lookups the next comparison answers
	 */
	waiting: Lookup[];
};
/**
 * An `lstat` and a `stat` that answer missing files from a listing of their
 * directory. The directory's timestamps are compared after each lookup starts, so
 * an answer is never older than a real one. A `statSync` of a local directory costs
 * a small part of an async call; a slow disk is asked with `stat`, which doesn't
 * block. Lookups of one tick share the comparison.
 * @param {FileSystem} fileSystem file system
 * @returns {{ lstat: Lstat, stat: Lstat, release: () => void } | undefined} the functions and one that drops the listings, `undefined` when listings can't be trusted
 */
export function createListedLstat(fileSystem: FileSystem):
	| {
			lstat: Lstat;
			stat: Lstat;
			release: () => void;
	  }
	| undefined;
import type { IStats } from "../Resolver.js";
import type { FileSystem } from "../Resolver.js";
