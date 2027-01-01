export = SymlinkPlugin;
/** @import { DerivedCache } from "./util/derivedCache.js" */
/** @import { ResolveRequest, ResolveStepHook } from "./ResolverFactory.js" */
/** @import Resolver from "./Resolver.js" */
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
import type { ResolveStepHook } from "./ResolverFactory.js";
import type Resolver from "./Resolver.js";
