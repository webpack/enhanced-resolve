export = UnsafeCachePlugin;
declare namespace UnsafeCachePlugin {
	export { Cache };
}
declare class UnsafeCachePlugin {
	source: string | ResolveStepHook;
	filterPredicate: (request: ResolveRequest) => boolean;
	withContext: boolean;
	cache: Cache;
	target: string | ResolveStepHook;
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {(request: ResolveRequest) => boolean} filterPredicate filterPredicate
	 * @param {Cache} cache cache
	 * @param {boolean} withContext withContext
	 * @param {string | ResolveStepHook} target target
	 */
	constructor(
		source: string | ResolveStepHook,
		filterPredicate: (request: ResolveRequest) => boolean,
		cache: Cache,
		withContext: boolean,
		target: string | ResolveStepHook,
	);
	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver: Resolver): void;
}
import type Resolver from "./Resolver.js";
import type { ResolveRequest, ResolveStepHook } from "./Resolver.js";
type Cache = {
	[k: string]: undefined | ResolveRequest | ResolveRequest[];
};
