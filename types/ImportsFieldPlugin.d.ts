export = ImportsFieldPlugin;
declare class ImportsFieldPlugin {
	source: string | ResolveStepHook;
	targetFile: string | ResolveStepHook;
	targetPackage: string | ResolveStepHook;
	subpathsTarget: SubpathsTarget | undefined;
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
	 * @param {SubpathsTarget=} subpathsTarget where a directory goes that is not imported itself but has imported subpaths, such a request fails without it
	 */
	constructor(
		source: string | ResolveStepHook,
		conditionNames: Set<string>,
		fieldNamePath: string | string[],
		targetFile: string | ResolveStepHook,
		targetPackage: string | ResolveStepHook,
		subpathsTarget?: SubpathsTarget | undefined,
	);
	/**
	 * Resolves a request that is not imported itself to the subpaths imported
	 * below it, or calls back with the reason when there are none.
	 * @param {Resolver} resolver the resolver
	 * @param {ResolveRequest} request request
	 * @param {ResolveContext} resolveContext resolve context
	 * @param {Error | null} reason why the request itself does not resolve
	 * @param {(err?: null | Error, result?: null | ResolveRequest) => void} callback callback
	 * @returns {void}
	 */
	_resolveSubpaths(
		resolver: Resolver,
		request: ResolveRequest,
		resolveContext: ResolveContext,
		reason: Error | null,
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
