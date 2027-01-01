export = TryNextPlugin;
/** @import Resolver from "./Resolver.js" */
/** @import { ResolveStepHook } from "./ResolverFactory.js" */
declare class TryNextPlugin {
	source: string | ResolveStepHook;
	message: string;
	target: string | ResolveStepHook;
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {string} message message
	 * @param {string | ResolveStepHook} target target
	 */
	constructor(
		source: string | ResolveStepHook,
		message: string,
		target: string | ResolveStepHook,
	);
	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver: Resolver): void;
}
import type Resolver from "./Resolver.js";
import type { ResolveStepHook } from "./ResolverFactory.js";
