export = ResultPlugin;
/** @import Resolver from "./Resolver.js" */
/** @import { ResolveStepHook } from "./ResolverFactory.js" */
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
import type { ResolveStepHook } from "./ResolverFactory.js";
