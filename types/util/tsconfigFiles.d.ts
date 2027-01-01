export { compileTsconfigFiles };
export { includesDirectory };
export { includesFile };
import type Resolver from "../Resolver.js";
export type TsconfigFiles = {
	/**
	 * directory of the config, without a trailing separator
	 */
	root: string;
	/**
	 * whether `root` is a Windows path
	 */
	windows: boolean;
	/**
	 * matches the directories it includes, `null` when it includes none as a whole
	 */
	include: RegExp | null;
	/**
	 * matches the files and directories it excludes
	 */
	exclude: RegExp | null;
	/**
	 * matches the files it includes, before `exclude`
	 */
	includeFile: RegExp | null;
	/**
	 * the files it lists, which `exclude` doesn't affect
	 */
	files: Set<string>;
	/**
	 * whether files of one directory can differ
	 */
	perFile: boolean;
	/**
	 * whether it includes something outside of `root`
	 */
	outside: boolean;
};
/**
 * Compile what a config includes. When only the directory of a request is known
 * and not its file, just the patterns that take every file of a directory count:
 * "src" does, "src/*.test.ts" and `files` don't.
 * @param {Resolver} resolver resolver instance
 * @param {string} configDir directory of the config
 * @param {{ files?: unknown, include?: unknown, exclude?: unknown, compilerOptions?: { outDir?: unknown, declarationDir?: unknown } }} config the config
 * @returns {TsconfigFiles} what it includes
 */
declare const compileTsconfigFiles: (
	resolver: Resolver,
	configDir: string,
	config: {
		files?: unknown;
		include?: unknown;
		exclude?: unknown;
		compilerOptions?: {
			outDir?: unknown;
			declarationDir?: unknown;
		};
	},
) => TsconfigFiles;
/**
 * @param {TsconfigFiles} files what a config includes
 * @param {string} directory a directory
 * @returns {boolean} whether the config includes the directory
 */
declare const includesDirectory: (
	{ windows, include, exclude }: TsconfigFiles,
	directory: string,
) => boolean;
/**
 * @param {TsconfigFiles} files what a config includes
 * @param {string} file a file
 * @returns {boolean} whether the config includes the file
 */
declare const includesFile: (
	{ windows, files, includeFile, exclude }: TsconfigFiles,
	file: string,
) => boolean;
