export = AliasPlugin;
declare class AliasPlugin {
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {AliasOption | AliasOption[]} options options
	 * @param {string | ResolveStepHook} target target
	 */
	constructor(
		source: string | Resolver.ResolveStepHook,
		options: AliasOption | AliasOption[],
		target: string | Resolver.ResolveStepHook,
	);
	source: string | Resolver.ResolveStepHook;
	options: AliasOption[];
	target: string | Resolver.ResolveStepHook;
	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver: Resolver): void;
}
declare namespace AliasPlugin {
	export { Alias, AliasOption };
}
import type Resolver from "./Resolver.js";
type Alias = string | string[] | false;
type AliasOption = {
	alias: Alias;
	name: string;
	onlyModule?: boolean;
};
