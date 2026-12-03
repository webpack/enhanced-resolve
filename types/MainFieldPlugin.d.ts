export = MainFieldPlugin;
declare class MainFieldPlugin {
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {MainFieldOptions} options options
	 * @param {string | ResolveStepHook} target target
	 */
	constructor(
		source: string | Resolver.ResolveStepHook,
		options: MainFieldOptions,
		target: string | Resolver.ResolveStepHook,
	);
	source: string | Resolver.ResolveStepHook;
	options: MainFieldOptions;
	target: string | Resolver.ResolveStepHook;
	/** @type {WeakMap<JsonObject, string | typeof NO_MAIN>} */
	_mainModuleCache: WeakMap<Resolver.JsonObject, string | typeof NO_MAIN>;
	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver: Resolver): void;
}
declare namespace MainFieldPlugin {
	export { MainFieldOptions };
}
import type Resolver from "./Resolver.js";
declare const NO_MAIN: unique symbol;
type MainFieldOptions = {
	name: string | string[];
	forceRelative: boolean;
};
