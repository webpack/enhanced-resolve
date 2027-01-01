export = ResultPlugin;
/** @import { default as Resolver, ResolveStepHook } from "./Resolver.js" */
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
import type { default as Resolver, ResolveStepHook } from "./Resolver.js";
