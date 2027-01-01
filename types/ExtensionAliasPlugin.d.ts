export = ExtensionAliasPlugin;
declare namespace ExtensionAliasPlugin {
	export { ExtensionAliasOption };
}
/** @import { default as Resolver, ResolveRequest, ResolveStepHook } from "./Resolver.js" */
/** @typedef {{ alias: string | string[], extension: string }} ExtensionAliasOption */
declare class ExtensionAliasPlugin {
	source: string | ResolveStepHook;
	options: ExtensionAliasOption;
	target: string | ResolveStepHook;
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {ExtensionAliasOption} options options
	 * @param {string | ResolveStepHook} target target
	 */
	constructor(
		source: string | ResolveStepHook,
		options: ExtensionAliasOption,
		target: string | ResolveStepHook,
	);
	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver: Resolver): void;
}
import type { default as Resolver, ResolveStepHook } from "./Resolver.js";
type ExtensionAliasOption = {
	alias: string | string[];
	extension: string;
};
