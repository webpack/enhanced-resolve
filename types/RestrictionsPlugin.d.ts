export = RestrictionsPlugin;
declare namespace RestrictionsPlugin {
	export { PathRestriction, RegExpRestriction, Restriction };
}
/** @import Resolver, { ResolveStepHook } from "./Resolver.js" */
/**
 * @typedef {object} PathRestriction
 * @property {"path"} type type of the restriction
 * @property {string} rule normalized path the request has to be inside of
 */
/**
 * @typedef {object} RegExpRestriction
 * @property {"regexp"} type type of the restriction
 * @property {RegExp} rule pattern the request has to match
 */
/** @typedef {PathRestriction | RegExpRestriction} Restriction */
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
import type { ResolveStepHook } from "./Resolver.js";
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
