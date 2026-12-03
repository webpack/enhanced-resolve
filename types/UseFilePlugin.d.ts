export = UseFilePlugin;
declare class UseFilePlugin {
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {string} filename filename
	 * @param {string | ResolveStepHook} target target
	 */
	constructor(
		source: string | Resolver.ResolveStepHook,
		filename: string,
		target: string | Resolver.ResolveStepHook,
	);
	source: string | Resolver.ResolveStepHook;
	filename: string;
	target: string | Resolver.ResolveStepHook;
	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver: Resolver): void;
}
import type Resolver from "./Resolver.js";
