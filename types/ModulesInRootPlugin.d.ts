export = ModulesInRootPlugin;
/** @import Resolver from "./Resolver.js" */
/** @import { ResolveRequest, ResolveStepHook } from "./ResolverFactory.js" */
declare class ModulesInRootPlugin {
	source: string | ResolveStepHook;
	path: string;
	target: string | ResolveStepHook;
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {string} path path
	 * @param {string | ResolveStepHook} target target
	 */
	constructor(
		source: string | ResolveStepHook,
		path: string,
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
