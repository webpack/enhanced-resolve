export type StackNode = {
	/**
	 * parent
	 */
	parent: StackNode | undefined;
	/**
	 * depth
	 */
	depth: number;
	/**
	 * first entry of the resolve
	 */
	root: StackNode;
	/**
	 * hook name
	 */
	name: string | undefined;
	/**
	 * path
	 */
	path: unknown;
	/**
	 * request
	 */
	request: unknown;
	/**
	 * query
	 */
	query: unknown;
	/**
	 * fragment
	 */
	fragment: unknown;
	/**
	 * directory
	 */
	directory: unknown;
	/**
	 * module
	 */
	module: unknown;
};
export type Failure = {
	request: ResolveRequest;
	error: Error | undefined;
	hits: StackNode[];
	depth: number;
	tooDeep: boolean;
};
export type Fields = Record<string | symbol, unknown>;
export type FailedRequests = {
	failures: Map<string, Failure[]>;
	hits: StackNode[];
	untracked: number;
	tooDeep: number;
};
/**
 * @param {FailedRequests} state state
 * @param {string | undefined} hookName target hook
 * @param {Failure} failure failure
 * @returns {void}
 */
export function addFailure(
	state: FailedRequests,
	hookName: string | undefined,
	failure: Failure,
): void;
/**
 * @param {StackNode} entry any entry of a resolve's stack
 * @returns {FailedRequests | undefined} state of that resolve, if it has one
 */
export function findFailedRequests(
	entry: StackNode,
): FailedRequests | undefined;
/**
 * @param {FailedRequests} state state
 * @param {string | undefined} hookName target hook
 * @param {ResolveRequest} request request
 * @param {StackNode} tip stack of the caller
 * @returns {Failure | undefined} a failure of the same request that applies here
 */
export function findFailure(
	state: FailedRequests,
	hookName: string | undefined,
	request: ResolveRequest,
	tip: StackNode,
): Failure | undefined;
/**
 * @param {StackNode} entry any entry of a resolve's stack
 * @returns {FailedRequests} state of that resolve
 */
export function getFailedRequests(entry: StackNode): FailedRequests;
/**
 * Record a recursion error, if the resolve tracks failed sub-resolves.
 * @param {StackNode} entry the entry that repeated
 * @param {boolean} tooDeep whether the depth limit, not a repeat, stopped it
 * @returns {void}
 */
export function noteRecursion(entry: StackNode, tooDeep: boolean): void;
import type { ResolveRequest } from "../Resolver.js";
