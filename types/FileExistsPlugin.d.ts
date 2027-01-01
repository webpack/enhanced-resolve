export = FileExistsPlugin;
/** @import Resolver from "./Resolver.js" */
/** @import { IStats, ResolveStepHook } from "./types.js" */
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
import type { ResolveStepHook } from "./types.js";
