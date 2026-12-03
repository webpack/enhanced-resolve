export = ResultPlugin;
declare class ResultPlugin {
	/**
	 * @param {ResolveStepHook} source source
	 */
	constructor(source: Resolver.ResolveStepHook);
	source: Resolver.ResolveStepHook;
	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver: Resolver): void;
}
import type Resolver from "./Resolver.js";
