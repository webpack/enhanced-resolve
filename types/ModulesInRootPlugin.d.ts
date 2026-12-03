export = ModulesInRootPlugin;
declare class ModulesInRootPlugin {
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {string} path path
	 * @param {string | ResolveStepHook} target target
	 */
	constructor(
		source: string | Resolver.ResolveStepHook,
		path: string,
		target: string | Resolver.ResolveStepHook,
	);
	source: string | Resolver.ResolveStepHook;
	path: string;
	target: string | Resolver.ResolveStepHook;
	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver: Resolver): void;
}
import type Resolver from "./Resolver.js";
