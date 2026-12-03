export = PnpPlugin;
declare class PnpPlugin {
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {PnpApiImpl} pnpApi pnpApi
	 * @param {string | ResolveStepHook} target target
	 * @param {string | ResolveStepHook} alternateTarget alternateTarget
	 */
	constructor(
		source: string | Resolver.ResolveStepHook,
		pnpApi: PnpApiImpl,
		target: string | Resolver.ResolveStepHook,
		alternateTarget: string | Resolver.ResolveStepHook,
	);
	source: string | Resolver.ResolveStepHook;
	pnpApi: PnpApiImpl;
	target: string | Resolver.ResolveStepHook;
	alternateTarget: string | Resolver.ResolveStepHook;
	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver: Resolver): void;
}
declare namespace PnpPlugin {
	export { PnpApiImpl };
}
import type Resolver from "./Resolver.js";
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
