"use strict";

const assert = require("assert");
const {
	addFailure,
	findFailure,
	getFailedRequests,
} = require("../lib/util/failedRequests");
const { describe, it } = require("./_runner");

/** @import { StackNode } from "../lib/util/failedRequests.js" */

/**
 * @param {import("../lib/util/failedRequests").StackNode=} parent parent
 * @returns {import("../lib/util/failedRequests").StackNode} stack entry
 */
const entry = (parent) => {
	/** @type {import("../lib/util/failedRequests").StackNode} */
	const node = {
		parent,
		depth: parent ? parent.depth + 1 : 1,
		name: "resolve",
		path: "/p",
		request: "./a",
		query: "",
		fragment: "",
		directory: false,
		module: false,
		root: /** @type {StackNode} */ (/** @type {unknown} */ (undefined)),
	};
	node.root = parent ? parent.root : node;
	return node;
};

/**
 * @param {Record<string | symbol, unknown>} fields extra request fields
 * @returns {import("../lib/ResolverFactory").ResolveRequest} request
 */
const request = (fields = {}) =>
	/** @type {import("../lib/ResolverFactory").ResolveRequest} */ ({
		path: "/p",
		request: "./b",
		...fields,
	});

/**
 * @param {import("../lib/util/failedRequests").StackNode} tip caller
 * @param {import("../lib/ResolverFactory").ResolveRequest} failed failed request
 * @param {boolean=} tooDeep whether the failure hit the depth limit
 * @returns {import("../lib/util/failedRequests").FailedRequests} state
 */
const withFailure = (tip, failed, tooDeep = false) => {
	const state = getFailedRequests(tip);
	addFailure(state, "target", {
		request: failed,
		error: undefined,
		hits: [],
		depth: tip.depth,
		tooDeep,
	});
	return state;
};

describe("failedRequests", () => {
	it("should reuse a failure only for a request with the same fields", () => {
		const tip = entry(entry());
		const state = withFailure(tip, request({ a: 1 }));
		assert.ok(findFailure(state, "target", request({ a: 1 }), tip));
		assert.strictEqual(findFailure(state, "target", request(), tip), undefined);
		assert.strictEqual(
			findFailure(state, "target", request({ a: 2 }), tip),
			undefined,
		);
		assert.strictEqual(
			findFailure(state, "other", request({ a: 1 }), tip),
			undefined,
		);
	});

	it("should tell a missing field from an undefined one", () => {
		const tip = entry();
		const state = withFailure(tip, request({ a: undefined }));
		assert.strictEqual(
			findFailure(state, "target", request({ b: undefined }), tip),
			undefined,
		);
	});

	it("should compare symbol fields", () => {
		const a = Symbol("a");
		const b = Symbol("b");
		const tip = entry();
		const state = withFailure(tip, request({ [a]: 1 }));
		assert.ok(findFailure(state, "target", request({ [a]: 1 }), tip));
		assert.strictEqual(
			findFailure(state, "target", request({ [a]: 2 }), tip),
			undefined,
		);
		assert.strictEqual(
			findFailure(state, "target", request({ [b]: 1 }), tip),
			undefined,
		);
		assert.strictEqual(
			findFailure(state, "target", request({ [a]: 1, [b]: 1 }), tip),
			undefined,
		);
	});

	it("should reuse a failure only where as many steps are left", () => {
		const shallow = entry(entry());
		const state = withFailure(shallow, request());
		const sibling = entry(shallow.parent);
		const deeper = entry(sibling);
		assert.ok(findFailure(state, "target", request(), sibling));
		assert.ok(
			findFailure(
				state,
				"target",
				request(),
				/** @type {StackNode} */ (shallow.parent),
			),
		);
		assert.strictEqual(
			findFailure(state, "target", request(), deeper),
			undefined,
		);
	});

	it("should reuse a depth limit failure only at the same depth", () => {
		const tip = entry(entry());
		const state = withFailure(tip, request(), true);
		assert.ok(findFailure(state, "target", request(), entry(tip.parent)));
		assert.strictEqual(
			findFailure(
				state,
				"target",
				request(),
				/** @type {StackNode} */ (tip.parent),
			),
			undefined,
		);
		assert.strictEqual(
			findFailure(state, "target", request(), entry(tip)),
			undefined,
		);
	});
});
