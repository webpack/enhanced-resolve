export = PnpPlugin;
declare namespace PnpPlugin {
	export { PnpApiImpl };
}
/** @import Resolver, { ResolveStepHook, ResolveRequest } from "./Resolver.js" */
/**
 * @typedef {object} PnpApiImpl
 * @property {(packageName: string, issuer: string, options: { considerBuiltins: boolean }) => string | null} resolveToUnqualified resolve to unqualified
 */
declare class PnpPlugin {
	source: string | ResolveStepHook;
	pnpApi: PnpApiImpl;
	target: string | ResolveStepHook;
	alternateTarget: string | ResolveStepHook;
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {PnpApiImpl} pnpApi pnpApi
	 * @param {string | ResolveStepHook} target target
	 * @param {string | ResolveStepHook} alternateTarget alternateTarget
	 */
	constructor(
		source: string | ResolveStepHook,
		pnpApi: PnpApiImpl,
		target: string | ResolveStepHook,
		alternateTarget: string | ResolveStepHook,
	);
	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver: Resolver): void;
}
import type Resolver from "./Resolver.js";
import type { ResolveStepHook } from "./Resolver.js";
type PnpApiImpl = {
	/**
	 * resolve to unqualified
	 */
	resolveToUnqualified: (
		packageName: string,
		issuer: string,
		options: {
			considerBuiltins: boolean;
		},
	) => string | null;
};
