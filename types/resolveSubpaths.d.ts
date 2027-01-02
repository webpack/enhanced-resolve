export declare var resolveSubpaths: (
	resolver: Resolver,
	request: ResolveRequest,
	resolveContext: ResolveContext,
	{ target, extensionAlias }: SubpathsTarget,
	mappings: SubpathMapping[],
	callback: (err?: null | Error, result?: null | ResolveRequest) => void,
) => void;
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
