/**
 * Which directories a tsconfig.json applies to.
 */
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
	 * matches the directories it includes
	 */
	include: RegExp;
	/**
	 * matches the directories it excludes
	 */
	exclude: RegExp | null;
};
/**
 * Find the directories a config includes. The resolver knows the directory a
 * request comes from and not the file, so only patterns that take every file of
 * a directory count: "src" does, "src/*.test.ts" and `files` don't.
 * @param {Resolver} resolver resolver instance
 * @param {string} configDir directory of the config
 * @param {{ files?: unknown, include?: unknown, exclude?: unknown, compilerOptions?: { outDir?: unknown, declarationDir?: unknown } }} config the config
 * @returns {TsconfigFiles | null} the directories, `null` when it includes none
 */
export function compileTsconfigFiles(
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
): TsconfigFiles | null;
/**
 * @param {TsconfigFiles} files the directories of a config
 * @param {string} context path the directory of the config was reached by, which may be a symlink
 * @param {string} directory `context` or a directory in it
 * @returns {boolean} whether the config includes the directory
 */
export function includesDirectory(
	files: TsconfigFiles,
	context: string,
	directory: string,
): boolean;
import type Resolver from "../Resolver.js";
