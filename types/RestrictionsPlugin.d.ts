export = RestrictionsPlugin;
declare class RestrictionsPlugin {
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {Set<string | RegExp>} restrictions restrictions
	 */
	constructor(
		source: string | Resolver.ResolveStepHook,
		restrictions: Set<string | RegExp>,
	);
	source: string | Resolver.ResolveStepHook;
	restrictions: Set<string | RegExp>;
	/** @type {Restriction[]} */
	_restrictions: Restriction[];
	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver: Resolver): void;
}
declare namespace RestrictionsPlugin {
	export { PathRestriction, RegExpRestriction, Restriction };
}
import type Resolver from "./Resolver.js";
type PathRestriction = {
	/**
	 * type of the restriction
	 */
	type: "path";
	/**
	 * normalized path the request has to be inside of
	 */
	rule: string;
};
type RegExpRestriction = {
	/**
	 * type of the restriction
	 */
	type: "regexp";
	/**
	 * pattern the request has to match
	 */
	rule: RegExp;
};
type Restriction = PathRestriction | RegExpRestriction;
