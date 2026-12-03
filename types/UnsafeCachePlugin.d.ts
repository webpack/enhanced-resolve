export = UnsafeCachePlugin;
declare class UnsafeCachePlugin {
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {(request: ResolveRequest) => boolean} filterPredicate filterPredicate
	 * @param {Cache} cache cache
	 * @param {boolean} withContext withContext
	 * @param {string | ResolveStepHook} target target
	 */
	constructor(
		source: string | Resolver.ResolveStepHook,
		filterPredicate: (request: Resolver.ResolveRequest) => boolean,
		cache: Cache,
		withContext: boolean,
		target: string | Resolver.ResolveStepHook,
	);
	source: string | Resolver.ResolveStepHook;
	filterPredicate: (request: Resolver.ResolveRequest) => boolean;
	withContext: boolean;
	cache: Cache;
	target: string | Resolver.ResolveStepHook;
	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver: Resolver): void;
}
declare namespace UnsafeCachePlugin {
	export { Cache };
}
import type Resolver from "./Resolver.js";
type Cache = {
	[k: string]: undefined | Resolver.ResolveRequest | Resolver.ResolveRequest[];
};
