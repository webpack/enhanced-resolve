declare const _exports: {
	modulesInDirectoriesHandler: typeof modulesInDirectoriesHandler;
	modulesResolveHandler: typeof modulesResolveHandler;
};
export = _exports;
declare namespace _exports {
	export { InnerCallback };
}
import type Resolver from "./Resolver.js";
import type {
	ResolveRequest,
	ResolveStepHook,
	ResolveContext,
} from "./Resolver.js";
type InnerCallback = (
	err?: null | Error,
	result?: null | ResolveRequest,
) => void;
/**
 * Looks for the request in each of `addrs`, which are absolute directories.
 * @param {Resolver} resolver resolver
 * @param {string[]} addrs directories to look in
 * @param {ResolveStepHook} target target
 * @param {ResolveRequest} request request
 * @param {ResolveContext} resolveContext resolve context
 * @param {InnerCallback} callback callback
 * @returns {void}
 */
declare function modulesInDirectoriesHandler(
	resolver: Resolver,
	addrs: string[],
	target: ResolveStepHook,
	request: ResolveRequest,
	resolveContext: ResolveContext,
	callback: InnerCallback,
): void;
/**
 * @param {Resolver} resolver resolver
 * @param {string[]} directories directories
 * @param {ResolveStepHook} target target
 * @param {ResolveRequest} request request
 * @param {ResolveContext} resolveContext resolve context
 * @param {InnerCallback} callback callback
 * @returns {void}
 */
declare function modulesResolveHandler(
	resolver: Resolver,
	directories: string[],
	target: ResolveStepHook,
	request: ResolveRequest,
	resolveContext: ResolveContext,
	callback: InnerCallback,
): void;
