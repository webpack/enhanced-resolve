export = AliasPlugin;
declare namespace AliasPlugin {
	export { Alias, AliasOption };
}
/**
 * When `alias` is given as an array, the targets are tried in priority
 * order and the first matching one wins. Tried-and-failed higher-priority
 * targets are recorded on `resolveContext.missingDependencies` (via the
 * downstream `FileExistsPlugin`) so that a consumer's watcher can
 * invalidate the resolve once one of them appears. The winning target is
 * recorded on `resolveContext.fileDependencies`; its removal triggers
 * re-resolution, at which point the fallback target is returned.
 *
 * Callers that cache successful resolves (e.g. webpack's `unsafeCache`)
 * are responsible for invalidating those entries when the tracked
 * dependencies change -- otherwise a stale path may survive across
 * rebuilds even though this plugin itself would return the correct
 * fallback on a fresh resolve.
 */
declare class AliasPlugin {
	source: string | ResolveStepHook;
	options: AliasOption[];
	target: string | ResolveStepHook;
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {AliasOption | AliasOption[]} options options
	 * @param {string | ResolveStepHook} target target
	 */
	constructor(
		source: string | ResolveStepHook,
		options: AliasOption | AliasOption[],
		target: string | ResolveStepHook,
	);
	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver: Resolver): void;
}
import type Resolver from "./Resolver.js";
import type { ResolveStepHook } from "./Resolver.js";
type Alias = string | string[] | false;
type AliasOption = {
	alias: Alias;
	name: string;
	onlyModule?: boolean;
};
