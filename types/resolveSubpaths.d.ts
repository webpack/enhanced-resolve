export = resolveSubpaths;
/**
 * Resolves a directory to the root of its package and the subpaths the
 * package maps below that directory.
 * @param {Resolver} resolver the resolver
 * @param {ResolveRequest} request request
 * @param {ResolveContext} resolveContext resolve context
 * @param {SubpathsTarget} subpathsTarget where the result goes
 * @param {SubpathMapping[]} mappings subpaths below the directory
 * @param {(err?: null | Error, result?: null | ResolveRequest) => void} callback callback
 * @returns {void}
 */
declare function resolveSubpaths(
	resolver: Resolver,
	request: ResolveRequest,
	resolveContext: ResolveContext,
	{ target, extensionAlias }: SubpathsTarget,
	mappings: SubpathMapping[],
	callback: (err?: null | Error, result?: null | ResolveRequest) => void,
): void;
import type Resolver from "./Resolver.js";
import type {
	ExtensionAliasOption,
	ResolveContext,
	ResolveRequest,
	ResolveStepHook,
} from "./ResolverFactory.js";
import type { SubpathMapping } from "./util/entrypoints.js";
export type SubpathsTarget = {
	/**
	 * hook that receives the result
	 */
	target: string | ResolveStepHook;
	/**
	 * extension aliases that apply to the targets of the field
	 */
	extensionAlias: ExtensionAliasOption[];
};
