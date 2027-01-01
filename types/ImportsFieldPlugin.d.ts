export = ImportsFieldPlugin;
declare class ImportsFieldPlugin {
	source: string | ResolveStepHook;
	targetFile: string | ResolveStepHook;
	targetPackage: string | ResolveStepHook;
	conditionNames: Set<string>;
	fieldName: string | string[];
	/** @type {WeakMap<JsonObject, FieldProcessor | null>} */
	_fieldProcessorCache: WeakMap<JsonObject, FieldProcessor | null>;
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {Set<string>} conditionNames condition names
	 * @param {string | string[]} fieldNamePath name path
	 * @param {string | ResolveStepHook} targetFile target file
	 * @param {string | ResolveStepHook} targetPackage target package
	 */
	constructor(
		source: string | ResolveStepHook,
		conditionNames: Set<string>,
		fieldNamePath: string | string[],
		targetFile: string | ResolveStepHook,
		targetPackage: string | ResolveStepHook,
	);
	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver: Resolver): void;
}
import type Resolver from "./Resolver.js";
import type { JsonObject, ResolveStepHook } from "./Resolver.js";
import type { FieldProcessor } from "./util/entrypoints.js";
