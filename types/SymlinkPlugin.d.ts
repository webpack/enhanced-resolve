export = SymlinkPlugin;
/** @import { DerivedCache } from "./util/derivedCache.js" */
/** @import { default as Resolver, ResolveRequest, ResolveStepHook } from "./Resolver.js" */
declare class SymlinkPlugin {
	source: string | ResolveStepHook;
	target: string | ResolveStepHook;
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {string | ResolveStepHook} target target
	 */
	constructor(
		source: string | ResolveStepHook,
		target: string | ResolveStepHook,
	);
	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver: Resolver): void;
}
import type { default as Resolver, ResolveStepHook } from "./Resolver.js";
