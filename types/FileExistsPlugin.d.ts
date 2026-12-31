export = FileExistsPlugin;
declare class FileExistsPlugin {
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {string | ResolveStepHook} target target
	 */
	constructor(
		source: string | Resolver.ResolveStepHook,
		target: string | Resolver.ResolveStepHook,
	);
	source: string | Resolver.ResolveStepHook;
	target: string | Resolver.ResolveStepHook;
	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver: Resolver): void;
}
declare namespace FileExistsPlugin {
	export { Listing };
}
import type Resolver from "./Resolver.js";
type Listing = {
	exact: Set<string>;
	folded: Set<string> | undefined;
};
