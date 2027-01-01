export = MainFieldPlugin;
declare namespace MainFieldPlugin {
	export { MainFieldOptions, MainFieldParent, MainFieldRequest };
}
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
import type {
	JsonObject,
	ResolveRequest,
	ResolveStepHook,
} from "./Resolver.js";
type MainFieldOptions = {
	name: string | string[];
	forceRelative: boolean;
};
/** @import Resolver, { JsonObject, ResolveRequest, ResolveStepHook, WriteOnlySet } from "./Resolver.js" */
/** @typedef {{ name: string | string[], forceRelative: boolean }} MainFieldOptions */
declare const alreadyTriedMainField: unique symbol;
declare const mainFieldParents: unique symbol;
type MainFieldParent = {
	root: string;
	data: JsonObject;
	next: MainFieldParent | undefined;
};
type MainFieldRequest = ResolveRequest & {
	[alreadyTriedMainField]?: string;
	[mainFieldParents]?: MainFieldParent;
};
declare const NO_MAIN: unique symbol;
