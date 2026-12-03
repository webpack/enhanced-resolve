export = RootsPlugin;
/** @import Resolver, { ResolveRequest, ResolveStepHook } from "./Resolver.js" */
declare class RootsPlugin {
	/**
	 * @param {string | ResolveStepHook} source source hook
	 * @param {Set<string>} roots roots
	 * @param {string | ResolveStepHook} target target hook
	 */
	constructor(
		source: string | Resolver.ResolveStepHook,
		roots: Set<string>,
		target: string | Resolver.ResolveStepHook,
	);
	roots: string[];
	source: string | Resolver.ResolveStepHook;
	target: string | Resolver.ResolveStepHook;
	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver: Resolver): void;
}
import type Resolver from "./Resolver.js";
