export = ImportsFieldPlugin;
declare class ImportsFieldPlugin {
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {Set<string>} conditionNames condition names
	 * @param {string | string[]} fieldNamePath name path
	 * @param {string | ResolveStepHook} targetFile target file
	 * @param {string | ResolveStepHook} targetPackage target package
	 */
	constructor(
		source: string | Resolver.ResolveStepHook,
		conditionNames: Set<string>,
		fieldNamePath: string | string[],
		targetFile: string | Resolver.ResolveStepHook,
		targetPackage: string | Resolver.ResolveStepHook,
	);
	source: string | Resolver.ResolveStepHook;
	targetFile: string | Resolver.ResolveStepHook;
	targetPackage: string | Resolver.ResolveStepHook;
	conditionNames: Set<string>;
	fieldName: string | string[];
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
