export = ConditionalPlugin;
/** @import Resolver from "./Resolver.js" */
/** @import { ResolveRequest, ResolveStepHook } from "./ResolverFactory.js" */
declare class ConditionalPlugin {
	source: string | ResolveStepHook;
	test: Partial<ResolveRequest>;
	message: string | null;
	allowAlternatives: boolean;
	target: string | ResolveStepHook;
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {Partial<ResolveRequest>} test compare object
	 * @param {string | null} message log message
	 * @param {boolean} allowAlternatives when false, do not continue with the current step when "test" matches
	 * @param {string | ResolveStepHook} target target
	 */
	constructor(
		source: string | ResolveStepHook,
		test: Partial<ResolveRequest>,
		message: string | null,
		allowAlternatives: boolean,
		target: string | ResolveStepHook,
	);
	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver: Resolver): void;
}
import type Resolver from "./Resolver.js";
import type { ResolveRequest, ResolveStepHook } from "./ResolverFactory.js";
