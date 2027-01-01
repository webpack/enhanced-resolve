export = LogInfoPlugin;
/** @import Resolver from "./Resolver.js" */
/** @import { ResolveStepHook } from "./ResolverFactory.js" */
declare class LogInfoPlugin {
	source: string | ResolveStepHook;
	/**
	 * @param {string | ResolveStepHook} source source
	 */
	constructor(source: string | ResolveStepHook);
	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver: Resolver): void;
}
import type Resolver from "./Resolver.js";
import type { ResolveStepHook } from "./ResolverFactory.js";
