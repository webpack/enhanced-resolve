export = RootsPlugin;
import type { default as Resolver, ResolveStepHook } from "./Resolver.js";
/** @import { default as Resolver, ResolveRequest, ResolveStepHook } from "./Resolver.js" */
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
