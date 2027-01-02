export = ExportsFieldPlugin;
/** @import Resolver from "./Resolver.js" */
/** @import { JsonObject } from "./util/fs.js" */
/** @import { ResolveContext, ResolveRequest, ResolveStepHook } from "./ResolverFactory.js" */
/** @import { ExportsField, FieldProcessor } from "./util/entrypoints.js" */
declare class ExportsFieldPlugin {
	source: string | ResolveStepHook;
	target: string | ResolveStepHook;
	conditionNames: Set<string>;
	fieldName: string | string[];
	restrictions: boolean;
	contextTarget: string | ResolveStepHook | undefined;
	/** @type {WeakMap<JsonObject, FieldProcessor | null>} */
	_fieldProcessorCache: WeakMap<JsonObject, FieldProcessor | null>;
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {Set<string>} conditionNames condition names
	 * @param {string | string[]} fieldNamePath name path
	 * @param {string | ResolveStepHook} target target
	 * @param {boolean=} restrictions whether `restrictions` are configured (enables exports-target fallback when a target is filtered out)
	 * @param {(string | ResolveStepHook)=} contextTarget target for a directory that is not exported itself but has exported subpaths, such a request fails without it
	 */
	constructor(
		source: string | ResolveStepHook,
		conditionNames: Set<string>,
		fieldNamePath: string | string[],
		target: string | ResolveStepHook,
		restrictions?: boolean | undefined,
		contextTarget?: (string | ResolveStepHook) | undefined,
	);
	/**
	 * Resolves a request that is not exported itself to the subpaths exported
	 * below it, or fails when there are none or `contextTarget` is not set.
	 * @param {Resolver} resolver the resolver
	 * @param {ResolveRequest} request request
	 * @param {ResolveContext} resolveContext resolve context
	 * @param {Error} error why the request itself is not exported
	 * @param {(err?: null | Error, result?: null | ResolveRequest) => void} callback callback
	 * @returns {void}
	 */
	_resolveSubpaths(
		resolver: Resolver,
		request: ResolveRequest,
		resolveContext: ResolveContext,
		error: Error,
		callback: (err?: null | Error, result?: null | ResolveRequest) => void,
	): void;
	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver: Resolver): void;
}
import type Resolver from "./Resolver.js";
import type { JsonObject } from "./util/fs.js";
import type {
	ResolveContext,
	ResolveRequest,
	ResolveStepHook,
} from "./ResolverFactory.js";
import type { FieldProcessor } from "./util/entrypoints.js";
