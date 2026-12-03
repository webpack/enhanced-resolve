/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/

"use strict";

/** @import { ResolveRequest } from "../Resolver.js" */

/**
 * @typedef {object} StackNode
 * @property {StackNode | undefined} parent parent
 * @property {number} depth depth
 * @property {string | undefined} name hook name
 * @property {unknown} path path
 * @property {unknown} request request
 * @property {unknown} query query
 * @property {unknown} fragment fragment
 * @property {unknown} directory directory
 * @property {unknown} module module
 */

/** @typedef {{ error: Error | undefined, hits: StackNode[] }} Failure */
/** @typedef {Record<string | symbol, unknown>} Fields */
/** @typedef {{ failures: Map<string, Failure>, hits: StackNode[], untracked: number, nextId: number, objectIds: WeakMap<Fields, number>, symbolIds: Map<symbol, number> }} FailedRequests */

// One state per top-level resolve, keyed by the root entry of its stack
/** @type {WeakMap<StackNode, FailedRequests>} */
const byRoot = new WeakMap();

/**
 * @param {StackNode} entry any entry of a resolve's stack
 * @returns {StackNode} root entry
 */
const getRoot = (entry) => {
	let root = entry;
	while (root.parent !== undefined) root = root.parent;
	return root;
};

/**
 * @param {StackNode} entry any entry of a resolve's stack
 * @returns {FailedRequests} state of that resolve
 */
const getFailedRequests = (entry) => {
	const root = getRoot(entry);
	let state = byRoot.get(root);
	if (state === undefined) {
		state = {
			failures: new Map(),
			hits: [],
			untracked: 0,
			nextId: 0,
			objectIds: new WeakMap(),
			symbolIds: new Map(),
		};
		byRoot.set(root, state);
	}
	return state;
};

/**
 * @param {FailedRequests} state state
 * @param {symbol} symbol symbol
 * @returns {number} id
 */
const symbolId = (state, symbol) => {
	let id = state.symbolIds.get(symbol);
	if (id === undefined) {
		id = state.nextId++;
		state.symbolIds.set(symbol, id);
	}
	return id;
};

/**
 * @param {FailedRequests} state state
 * @param {unknown} value value
 * @returns {string} part of a key
 */
const valueKey = (state, value) => {
	if (typeof value === "symbol") return `symbol:${symbolId(state, value)}`;
	// JSON keeps a `\0` in a string from reading as a separator
	if (typeof value === "string") return JSON.stringify(value);
	if (value === null || typeof value !== "object") {
		return `${typeof value}:${String(value)}`;
	}
	// Same object, same input: description file data, context, markers
	const object = /** @type {Fields} */ (value);
	let id = state.objectIds.get(object);
	if (id === undefined) {
		id = state.nextId++;
		state.objectIds.set(object, id);
	}
	return `object:${id}`;
};

/**
 * Every own field of the request, so two keys are equal only for equal input.
 * @param {FailedRequests} state state
 * @param {string | undefined} hookName target hook
 * @param {ResolveRequest} request request
 * @returns {string} key
 */
const getRequestKey = (state, hookName, request) => {
	const fields = /** @type {Fields} */ (/** @type {unknown} */ (request));
	let key = String(hookName);
	for (const name of Object.keys(request)) {
		key += `\0${name}\0${valueKey(state, fields[name])}`;
	}
	for (const symbol of Object.getOwnPropertySymbols(request)) {
		key += `\0@${symbolId(state, symbol)}\0${valueKey(state, fields[symbol])}`;
	}
	return key;
};

/**
 * Record a recursion error, if the resolve tracks failed sub-resolves.
 * @param {StackNode} entry the entry that repeated
 * @param {boolean} tooDeep whether the depth limit, not a repeat, stopped it
 * @returns {void}
 */
const noteRecursion = (entry, tooDeep) => {
	const state = byRoot.get(getRoot(entry));
	if (state === undefined) return;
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
	// A depth limit or a legacy pre-seeded entry depends on the whole stack
	if (tooDeep || node === undefined) {
		state.untracked++;
	} else {
		state.hits.push(node);
	}
};

/**
 * A failure is the same for a new caller when every entry outside the failed
 * sub-resolve that it ran into is also an ancestor of that caller.
 * @param {Failure} failure failure
 * @param {StackNode} tip stack of the new caller
 * @returns {boolean} whether the failure applies
 */
const appliesTo = (failure, tip) => {
	for (const hit of failure.hits) {
		/** @type {StackNode | undefined} */
		let node = tip;
		while (node !== undefined && node.depth > hit.depth) node = node.parent;
		if (node !== hit) return false;
	}
	return true;
};

module.exports.appliesTo = appliesTo;
module.exports.getFailedRequests = getFailedRequests;
module.exports.getRequestKey = getRequestKey;
module.exports.noteRecursion = noteRecursion;
