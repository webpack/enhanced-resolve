export = ExportsFieldPlugin;
/** @import Resolver from "./Resolver.js" */
/** @import { JsonObject } from "./util/fs.js" */
/** @import { ResolveRequest, ResolveStepHook } from "./ResolverFactory.js" */
/** @import { ExportsField, FieldProcessor } from "./util/entrypoints.js" */
declare class ExportsFieldPlugin {
	source: string | ResolveStepHook;
	target: string | ResolveStepHook;
	conditionNames: Set<string>;
	fieldName: string | string[];
	restrictions: boolean;
	/** @type {WeakMap<JsonObject, FieldProcessor | null>} */
	_fieldProcessorCache: WeakMap<JsonObject, FieldProcessor | null>;
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {Set<string>} conditionNames condition names
	 * @param {string | string[]} fieldNamePath name path
	 * @param {string | ResolveStepHook} target target
	 * @param {boolean=} restrictions whether `restrictions` are configured (enables exports-target fallback when a target is filtered out)
	 */
	constructor(
		source: string | ResolveStepHook,
		conditionNames: Set<string>,
		fieldNamePath: string | string[],
		target: string | ResolveStepHook,
		restrictions?: boolean | undefined,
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
import type { FieldProcessor } from "./util/entrypoints.js";
