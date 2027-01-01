export = RestrictionsPlugin;
/** @import Resolver from "./Resolver.js" */
/** @import { ResolveStepHook, Restriction } from "./ResolverFactory.js" */
declare class RestrictionsPlugin {
	source: string | ResolveStepHook;
	restrictions: Set<string | RegExp>;
	/** @type {Restriction[]} */
	_restrictions: Restriction[];
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {Set<string | RegExp>} restrictions restrictions
	 */
	constructor(
		source: string | ResolveStepHook,
		restrictions: Set<string | RegExp>,
	);
	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver: Resolver): void;
}
import type Resolver from "./Resolver.js";
import type { ResolveStepHook, Restriction } from "./ResolverFactory.js";
