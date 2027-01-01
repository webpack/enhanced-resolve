export = PnpPlugin;
/** @import Resolver from "./Resolver.js" */
/** @import { PnpApiImpl, ResolveRequest, ResolveStepHook } from "./ResolverFactory.js" */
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
import type { PnpApiImpl, ResolveStepHook } from "./ResolverFactory.js";
