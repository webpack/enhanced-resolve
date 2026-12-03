export = SelfReferencePlugin;
declare class SelfReferencePlugin {
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {string | string[]} fieldNamePath name path
	 * @param {string | ResolveStepHook} target target
	 */
	constructor(
		source: string | Resolver.ResolveStepHook,
		fieldNamePath: string | string[],
		target: string | Resolver.ResolveStepHook,
	);
	source: string | Resolver.ResolveStepHook;
	target: string | Resolver.ResolveStepHook;
	fieldName: string | string[];
	/** @type {WeakMap<JsonObject, string | typeof NO_SELF_REF>} */
	_nameCache: WeakMap<Resolver.JsonObject, string | typeof NO_SELF_REF>;
	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver: Resolver): void;
}
import type Resolver from "./Resolver.js";
declare const NO_SELF_REF: unique symbol;
