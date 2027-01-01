export = SelfReferencePlugin;
declare class SelfReferencePlugin {
	source: string | ResolveStepHook;
	target: string | ResolveStepHook;
	fieldName: string | string[];
	/** @type {WeakMap<JsonObject, string | typeof NO_SELF_REF>} */
	_nameCache: WeakMap<JsonObject, string | typeof NO_SELF_REF>;
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {string | string[]} fieldNamePath name path
	 * @param {string | ResolveStepHook} target target
	 */
	constructor(
		source: string | ResolveStepHook,
		fieldNamePath: string | string[],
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
import type { ResolveStepHook } from "./ResolverFactory.js";
declare const NO_SELF_REF: unique symbol;
