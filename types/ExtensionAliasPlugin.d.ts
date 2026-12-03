export = ExtensionAliasPlugin;
declare class ExtensionAliasPlugin {
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {ExtensionAliasOption} options options
	 * @param {string | ResolveStepHook} target target
	 */
	constructor(
		source: string | Resolver.ResolveStepHook,
		options: ExtensionAliasOption,
		target: string | Resolver.ResolveStepHook,
	);
	source: string | Resolver.ResolveStepHook;
	options: ExtensionAliasOption;
	target: string | Resolver.ResolveStepHook;
	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver: Resolver): void;
}
declare namespace ExtensionAliasPlugin {
	export { ExtensionAliasOption };
}
import type Resolver from "./Resolver.js";
type ExtensionAliasOption = {
	alias: string | string[];
	extension: string;
};
