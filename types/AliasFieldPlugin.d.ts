export = AliasFieldPlugin;
declare class AliasFieldPlugin {
	source: string | ResolveStepHook;
	field: string | string[];
	target: string | ResolveStepHook;
	/** @type {WeakMap<import("./Resolver").JsonObject, { [k: string]: JsonPrimitive } | typeof NO_FIELD_OBJECT>} */
	_fieldDataCache: WeakMap<
		import("./Resolver").JsonObject,
		| {
				[k: string]: JsonPrimitive;
		  }
		| typeof NO_FIELD_OBJECT
	>;
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {string | string[]} field field
	 * @param {string | ResolveStepHook} target target
	 */
	constructor(
		source: string | ResolveStepHook,
		field: string | string[],
		target: string | ResolveStepHook,
	);
	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver: Resolver): void;
}
import type Resolver from "./Resolver.js";
import type { JsonPrimitive, ResolveStepHook } from "./Resolver.js";
/** @import Resolver, { JsonPrimitive, ResolveRequest, ResolveStepHook } from "./Resolver.js" */
declare const NO_FIELD_OBJECT: unique symbol;
