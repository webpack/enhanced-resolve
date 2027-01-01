export = UseFilePlugin;
/** @import { default as Resolver, ResolveRequest, ResolveStepHook } from "./Resolver.js" */
declare class UseFilePlugin {
	source: string | ResolveStepHook;
	filename: string;
	target: string | ResolveStepHook;
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {string} filename filename
	 * @param {string | ResolveStepHook} target target
	 */
	constructor(
		source: string | ResolveStepHook,
		filename: string,
		target: string | ResolveStepHook,
	);
	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver: Resolver): void;
}
import type { default as Resolver, ResolveStepHook } from "./Resolver.js";
