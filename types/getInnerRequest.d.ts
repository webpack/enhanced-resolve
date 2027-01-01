export = getInnerRequest;
/** @import Resolver, { ResolveRequest } from "./Resolver.js" */
/**
 * @param {Resolver} resolver resolver
 * @param {ResolveRequest} request string
 * @returns {string} inner request
 */
declare function getInnerRequest(
	resolver: Resolver,
	request: ResolveRequest,
): string;
import type Resolver from "./Resolver.js";
import type { ResolveRequest } from "./Resolver.js";
