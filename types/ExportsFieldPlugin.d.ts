export = ExportsFieldPlugin;
declare class ExportsFieldPlugin {
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {Set<string>} conditionNames condition names
	 * @param {string | string[]} fieldNamePath name path
	 * @param {string | ResolveStepHook} target target
	 * @param {boolean=} restrictions whether `restrictions` are configured (enables exports-target fallback when a target is filtered out)
	 */
	constructor(
		source: string | Resolver.ResolveStepHook,
		conditionNames: Set<string>,
		fieldNamePath: string | string[],
		target: string | Resolver.ResolveStepHook,
		restrictions?: boolean | undefined,
	);
	source: string | Resolver.ResolveStepHook;
	target: string | Resolver.ResolveStepHook;
	conditionNames: Set<string>;
	fieldName: string | string[];
	restrictions: boolean;
	/** @type {WeakMap<JsonObject, FieldProcessor | null>} */
	_fieldProcessorCache: WeakMap<Resolver.JsonObject, FieldProcessor | null>;
	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver: Resolver): void;
}
import type Resolver from "./Resolver.js";
import type { FieldProcessor } from "./util/entrypoints.js";
