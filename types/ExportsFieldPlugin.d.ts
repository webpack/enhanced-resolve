export = ExportsFieldPlugin;
/** @import Resolver from "./Resolver.js" */
/** @import { JsonObject } from "./util/fs.js" */
/** @import { ResolveContext, ResolveRequest, ResolveStepHook } from "./ResolverFactory.js" */
/** @import { SubpathsTarget } from "./resolveSubpaths.js" */
/** @import { ExportsField, FieldProcessor } from "./util/entrypoints.js" */
declare class ExportsFieldPlugin {
	source: string | ResolveStepHook;
	target: string | ResolveStepHook;
	conditionNames: Set<string>;
	fieldName: string | string[];
	restrictions: boolean;
	subpathsTarget: SubpathsTarget | undefined;
	/** @type {WeakMap<JsonObject, FieldProcessor | null>} */
	_fieldProcessorCache: WeakMap<JsonObject, FieldProcessor | null>;
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {Set<string>} conditionNames condition names
	 * @param {string | string[]} fieldNamePath name path
	 * @param {string | ResolveStepHook} target target
	 * @param {boolean=} restrictions whether `restrictions` are configured (enables exports-target fallback when a target is filtered out)
	 * @param {SubpathsTarget=} subpathsTarget where a directory goes that is not exported itself but has exported subpaths, such a request fails without it
	 */
	constructor(
		source: string | ResolveStepHook,
		conditionNames: Set<string>,
		fieldNamePath: string | string[],
		target: string | ResolveStepHook,
		restrictions?: boolean | undefined,
		subpathsTarget?: SubpathsTarget | undefined,
	);
	/**
	 * Resolves a request that is not exported itself to the subpaths exported
	 * below it, or calls back with the reason when there are none.
	 * @param {Resolver} resolver the resolver
	 * @param {ResolveRequest} request request
	 * @param {ResolveContext} resolveContext resolve context
	 * @param {Error} reason why the request itself does not resolve
	 * @param {(err?: null | Error, result?: null | ResolveRequest) => void} callback callback
	 * @returns {void}
	 */
	_resolveSubpaths(
		resolver: Resolver,
		request: ResolveRequest,
		resolveContext: ResolveContext,
		reason: Error,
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
import type { SubpathsTarget } from "./resolveSubpaths.js";
import type { FieldProcessor } from "./util/entrypoints.js";
