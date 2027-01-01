/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/

"use strict";

/** @import { ResolveRequest } from "../ResolverFactory.js" */

/**
 * @typedef {object} StackNode
 * @property {StackNode | undefined} parent parent
 * @property {number} depth depth
 * @property {StackNode} root first entry of the resolve
 * @property {string | undefined} name hook name
 * @property {unknown} path path
 * @property {unknown} request request
 * @property {unknown} query query
 * @property {unknown} fragment fragment
 * @property {unknown} directory directory
 * @property {unknown} module module
 */

/** @typedef {{ request: ResolveRequest, error: Error | undefined, hits: StackNode[], depth: number, tooDeep: boolean }} Failure */
/** @typedef {Record<string | symbol, unknown>} Fields */
/** @typedef {{ failures: Map<string, Failure[]>, hits: StackNode[], untracked: number, tooDeep: number }} FailedRequests */

// One state per top-level resolve, keyed by the root entry of its stack
/** @type {WeakMap<StackNode, FailedRequests>} */
const byRoot = new WeakMap();

/**
 * @param {StackNode} entry any entry of a resolve's stack
 * @returns {FailedRequests} state of that resolve
 */
const getFailedRequests = (entry) => {
	const { root } = entry;
	let state = byRoot.get(root);
	if (state === undefined) {
		state = { failures: new Map(), hits: [], untracked: 0, tooDeep: 0 };
		byRoot.set(root, state);
	}
	return state;
};

/**
 * @param {StackNode} entry any entry of a resolve's stack
 * @returns {FailedRequests | undefined} state of that resolve, if it has one
 */
const findFailedRequests = (entry) => byRoot.get(entry.root);

/**
 * A failure is the same for a new caller when every entry outside the failed
 * sub-resolve that it ran into is also an ancestor of that caller.
 * @param {Failure} failure failure
 * @param {StackNode} tip stack of the new caller
 * @returns {boolean} whether the failure applies
 */
const appliesTo = (failure, tip) => {
	// With fewer steps left the depth limit may stop it; if it did, it needs
	// exactly as many
	if (
		failure.tooDeep ? tip.depth !== failure.depth : tip.depth > failure.depth
	) {
		return false;
	}
	for (const hit of failure.hits) {
		/** @type {StackNode | undefined} */
		let node = tip;
		while (node !== undefined && node.depth > hit.depth) node = node.parent;
		if (node !== hit) return false;
	}
	return true;
};

/**
 * @param {string | undefined} hookName target hook
 * @param {ResolveRequest} request request
 * @returns {string} key of the requests that may be equal to this one
 */
const getRequestKey = (hookName, request) =>
	`${hookName}\0${request.path}\0${request.request}`;

/**
 * Every own field must match, so equal requests are equal input.
 * @param {ResolveRequest} a request
 * @param {ResolveRequest} b request
 * @returns {boolean} whether both have the same fields and values
 */
const isSameRequest = (a, b) => {
	const fieldsA = /** @type {Fields} */ (/** @type {unknown} */ (a));
	const fieldsB = /** @type {Fields} */ (/** @type {unknown} */ (b));
	const keys = Object.keys(a);
	if (keys.length !== Object.keys(b).length) return false;
	for (const key of keys) {
		if (fieldsA[key] !== fieldsB[key] || !(key in fieldsB)) return false;
	}
	const symbols = Object.getOwnPropertySymbols(a);
	if (symbols.length !== Object.getOwnPropertySymbols(b).length) return false;
	for (const symbol of symbols) {
		if (fieldsA[symbol] !== fieldsB[symbol] || !(symbol in fieldsB)) {
			return false;
		}
	}
	return true;
};

/**
 * @param {FailedRequests} state state
 * @param {string | undefined} hookName target hook
 * @param {ResolveRequest} request request
 * @param {StackNode} tip stack of the caller
 * @returns {Failure | undefined} a failure of the same request that applies here
 */
const findFailure = (state, hookName, request, tip) => {
	const failures = state.failures.get(getRequestKey(hookName, request));
	if (failures === undefined) return;
	for (const failure of failures) {
		if (isSameRequest(failure.request, request) && appliesTo(failure, tip)) {
			return failure;
		}
	}
};

/**
 * @param {FailedRequests} state state
 * @param {string | undefined} hookName target hook
 * @param {Failure} failure failure
 * @returns {void}
 */
const addFailure = (state, hookName, failure) => {
	const key = getRequestKey(hookName, failure.request);
	const failures = state.failures.get(key);
	if (failures === undefined) state.failures.set(key, [failure]);
	else failures.push(failure);
};

/**
 * Record a recursion error, if the resolve tracks failed sub-resolves.
 * @param {StackNode} entry the entry that repeated
 * @param {boolean} tooDeep whether the depth limit, not a repeat, stopped it
 * @returns {void}
 */
const noteRecursion = (entry, tooDeep) => {
	// Created here too: a sub-resolve may fail later and must see this
	const state = getFailedRequests(entry);
	/** @type {StackNode | undefined} */
	let node = entry.parent;
	if (!tooDeep) {
		while (
			node !== undefined &&
			!(
				node.name === entry.name &&
				node.path === entry.path &&
				node.request === entry.request &&
				node.query === entry.query &&
				node.fragment === entry.fragment &&
				node.directory === entry.directory &&
				node.module === entry.module
			)
		) {
			node = node.parent;
		}
	}
	if (tooDeep) {
		state.tooDeep++;
	} else if (node === undefined) {
		// A legacy pre-seeded entry depends on the whole stack
		state.untracked++;
	} else {
		state.hits.push(node);
	}
};

module.exports.addFailure = addFailure;
module.exports.findFailedRequests = findFailedRequests;
module.exports.findFailure = findFailure;
module.exports.getFailedRequests = getFailedRequests;
module.exports.noteRecursion = noteRecursion;
