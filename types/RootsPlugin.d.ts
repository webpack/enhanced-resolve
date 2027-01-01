export = RootsPlugin;
import type Resolver from "./Resolver.js";
import type { ResolveStepHook } from "./ResolverFactory.js";
/** @import Resolver from "./Resolver.js" */
/** @import { ResolveRequest, ResolveStepHook } from "./ResolverFactory.js" */
declare class RootsPlugin {
	roots: string[];
	source: string | ResolveStepHook;
	target: string | ResolveStepHook;
	/**
	 * @param {string | ResolveStepHook} source source hook
	 * @param {Set<string>} roots roots
	 * @param {string | ResolveStepHook} target target hook
	 */
	constructor(
		source: string | ResolveStepHook,
		roots: Set<string>,
		target: string | ResolveStepHook,
	);
	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver: Resolver): void;
}
