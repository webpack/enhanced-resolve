export = FileExistsPlugin;
/** @import Resolver, { IStats, ResolveStepHook } from "./Resolver.js" */
declare class FileExistsPlugin {
	source: string | ResolveStepHook;
	target: string | ResolveStepHook;
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {string | ResolveStepHook} target target
	 */
	constructor(
		source: string | ResolveStepHook,
		target: string | ResolveStepHook,
	);
	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver: Resolver): void;
}
import type Resolver from "./Resolver.js";
import type { ResolveStepHook } from "./Resolver.js";
