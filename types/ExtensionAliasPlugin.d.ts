export = ExtensionAliasPlugin;
/** @import Resolver from "./Resolver.js" */
/** @import { ExtensionAliasOption, ResolveRequest, ResolveStepHook } from "./ResolverFactory.js" */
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
import type {
	ExtensionAliasOption,
	ResolveStepHook,
} from "./ResolverFactory.js";
