export = LogInfoPlugin;
/** @import Resolver, { ResolveStepHook } from "./Resolver.js" */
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
import type { ResolveStepHook } from "./Resolver.js";
