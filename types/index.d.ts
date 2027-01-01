declare const _exports: ResolveFunctionAsync & {
	readonly sync: ResolveFunction;
	readonly promise: ResolveFunctionPromise;
	create: typeof create & {
		readonly sync: typeof createSync;
		readonly promise: typeof createPromise;
	};
	/** @returns {typeof import("./ResolverFactory")} ResolverFactory */
	readonly ResolverFactory: typeof import("./ResolverFactory");
	/** @returns {typeof import("./CachedInputFileSystem")} CachedInputFileSystem */
	readonly CachedInputFileSystem: typeof import("./CachedInputFileSystem");
	/** @returns {typeof import("./CloneBasenamePlugin")} CloneBasenamePlugin */
	readonly CloneBasenamePlugin: typeof import("./CloneBasenamePlugin");
	/** @returns {typeof import("./LogInfoPlugin")} LogInfoPlugin */
	readonly LogInfoPlugin: typeof import("./LogInfoPlugin");
	/** @returns {typeof import("./TsconfigPathsPlugin")} TsconfigPathsPlugin */
	readonly TsconfigPathsPlugin: typeof import("./TsconfigPathsPlugin");
	readonly forEachBail: <T, Z>(
		array: T[],
		iterator: (
			item: T,
			callback: (err?: null | Error, result?: null | Z) => void,
			i: number,
		) => void,
		callback: (err?: null | Error, result?: null | Z, i?: number) => void,
	) => void;
};
export = _exports;
import type {
	ResolveFunction,
	ResolveFunctionAsync,
	ResolveFunctionPromise,
	ResolveOptionsOptionalFS,
} from "./ResolverFactory.js";
/**
 * @param {ResolveOptionsOptionalFS} options Resolver options
 * @returns {ResolveFunctionAsync} Resolver function
 */
declare function create(
	options: ResolveOptionsOptionalFS,
): ResolveFunctionAsync;
/**
 * @param {ResolveOptionsOptionalFS} options Resolver options
 * @returns {ResolveFunction} Resolver function
 */
declare function createSync(options: ResolveOptionsOptionalFS): ResolveFunction;
/**
 * @param {ResolveOptionsOptionalFS} options Resolver options
 * @returns {ResolveFunctionPromise} Resolver function
 */
declare function createPromise(
	options: ResolveOptionsOptionalFS,
): ResolveFunctionPromise;
