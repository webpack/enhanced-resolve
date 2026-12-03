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
	export { MainFieldOptions, MainFieldParent, MainFieldRequest };
}
import type Resolver from "./Resolver.js";
declare const NO_MAIN: unique symbol;
type MainFieldOptions = {
	name: string | string[];
	forceRelative: boolean;
};
type MainFieldParent = {
	root: string;
	data: Resolver.JsonObject;
	next: MainFieldParent | undefined;
};
type MainFieldRequest = Resolver.ResolveRequest & {
	[alreadyTriedMainField]?: string;
	[mainFieldParents]?: MainFieldParent;
};
/** @import Resolver, { JsonObject, ResolveRequest, ResolveStepHook, WriteOnlySet } from "./Resolver.js" */
/** @typedef {{ name: string | string[], forceRelative: boolean }} MainFieldOptions */
declare const alreadyTriedMainField: unique symbol;
declare const mainFieldParents: unique symbol;
