export = AliasFieldPlugin;
declare class AliasFieldPlugin {
	source: string | ResolveStepHook;
	field: string | string[];
	target: string | ResolveStepHook;
	/** @type {WeakMap<JsonObject, { [k: string]: JsonPrimitive } | typeof NO_FIELD_OBJECT>} */
	_fieldDataCache: WeakMap<
		JsonObject,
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
import type { JsonObject, JsonPrimitive } from "./util/fs.js";
import type { ResolveStepHook } from "./ResolverFactory.js";
/** @import Resolver from "./Resolver.js" */
/** @import { JsonObject, JsonPrimitive } from "./util/fs.js" */
/** @import { ResolveRequest, ResolveStepHook } from "./ResolverFactory.js" */
declare const NO_FIELD_OBJECT: unique symbol;
