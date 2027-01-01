export = MainFieldPlugin;
declare class MainFieldPlugin {
	source: string | ResolveStepHook;
	options: MainFieldOptions;
	target: string | ResolveStepHook;
	/** @type {WeakMap<JsonObject, string | typeof NO_MAIN>} */
	_mainModuleCache: WeakMap<JsonObject, string | typeof NO_MAIN>;
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {MainFieldOptions} options options
	 * @param {string | ResolveStepHook} target target
	 */
	constructor(
		source: string | ResolveStepHook,
		options: MainFieldOptions,
		target: string | ResolveStepHook,
	);
	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver: Resolver): void;
}
import type Resolver from "./Resolver.js";
import type { JsonObject } from "./util/fs.js";
import type { MainFieldOptions, ResolveStepHook } from "./ResolverFactory.js";
declare const NO_MAIN: unique symbol;
