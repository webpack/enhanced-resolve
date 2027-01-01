export = ExtensionAliasPlugin;
declare namespace ExtensionAliasPlugin {
	export { ExtensionAliasOption };
}
/** @import Resolver, { ResolveRequest, ResolveStepHook } from "./Resolver.js" */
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
import type Resolver from "./Resolver.js";
import type { ResolveStepHook } from "./Resolver.js";
type ExtensionAliasOption = {
	alias: string | string[];
	extension: string;
};
