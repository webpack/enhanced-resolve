export { addFailure };
export { findFailedRequests };
export { findFailure };
export { getFailedRequests };
export { noteRecursion };
import type { ResolveRequest } from "../ResolverFactory.js";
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
 * @param {StackNode} entry any entry of a resolve's stack
 * @returns {FailedRequests} state of that resolve
 */
declare const getFailedRequests: (entry: StackNode) => FailedRequests;
/**
 * @param {StackNode} entry any entry of a resolve's stack
 * @returns {FailedRequests | undefined} state of that resolve, if it has one
 */
declare const findFailedRequests: (
	entry: StackNode,
) => FailedRequests | undefined;
/**
 * @param {FailedRequests} state state
 * @param {string | undefined} hookName target hook
 * @param {ResolveRequest} request request
 * @param {StackNode} tip stack of the caller
 * @returns {Failure | undefined} a failure of the same request that applies here
 */
declare const findFailure: (
	state: FailedRequests,
	hookName: string | undefined,
	request: ResolveRequest,
	tip: StackNode,
) => Failure | undefined;
/**
 * @param {FailedRequests} state state
 * @param {string | undefined} hookName target hook
 * @param {Failure} failure failure
 * @returns {void}
 */
declare const addFailure: (
	state: FailedRequests,
	hookName: string | undefined,
	failure: Failure,
) => void;
/**
 * Record a recursion error, if the resolve tracks failed sub-resolves.
 * @param {StackNode} entry the entry that repeated
 * @param {boolean} tooDeep whether the depth limit, not a repeat, stopped it
 * @returns {void}
 */
declare const noteRecursion: (entry: StackNode, tooDeep: boolean) => void;
