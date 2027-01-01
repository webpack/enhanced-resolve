export = ModulesInHierarchicalDirectoriesPlugin;
/** @import Resolver from "./Resolver.js" */
/** @import { ResolveStepHook } from "./ResolverFactory.js" */
declare class ModulesInHierarchicalDirectoriesPlugin {
	source: string | ResolveStepHook;
	directories: string[];
	target: string | ResolveStepHook;
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {string | string[]} directories directories
	 * @param {string | ResolveStepHook} target target
	 */
	constructor(
		source: string | ResolveStepHook,
		directories: string | string[],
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
