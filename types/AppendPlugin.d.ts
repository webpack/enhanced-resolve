export = AppendPlugin;
/** @import Resolver from "./Resolver.js" */
/** @import { ResolveRequest, ResolveStepHook } from "./ResolverFactory.js" */
declare class AppendPlugin {
	source: string | ResolveStepHook;
	appending: string;
	target: string | ResolveStepHook;
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {string} appending appending
	 * @param {string | ResolveStepHook} target target
	 */
	constructor(
		source: string | ResolveStepHook,
		appending: string,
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
