export = ResultPlugin;
/** @import Resolver, { ResolveStepHook } from "./Resolver.js" */
declare class ResultPlugin {
	source: ResolveStepHook;
	/**
	 * @param {ResolveStepHook} source source
	 */
	constructor(source: ResolveStepHook);
	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver: Resolver): void;
}
import type Resolver from "./Resolver.js";
import type { ResolveStepHook } from "./Resolver.js";
