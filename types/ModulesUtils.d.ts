export type InnerCallback = (
	err?: null | Error,
	result?: null | Resolver.ResolveRequest,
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
export function modulesInDirectoriesHandler(
	resolver: Resolver,
	addrs: string[],
	target: Resolver.ResolveStepHook,
	request: Resolver.ResolveRequest,
	resolveContext: Resolver.ResolveContext,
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
export function modulesResolveHandler(
	resolver: Resolver,
	directories: string[],
	target: Resolver.ResolveStepHook,
	request: Resolver.ResolveRequest,
	resolveContext: Resolver.ResolveContext,
	callback: InnerCallback,
): void;
import type Resolver from "./Resolver.js";
