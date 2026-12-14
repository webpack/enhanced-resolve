"use strict";

const assert = require("assert");
const requireFresh = require("./_requireFresh");
const { describe, it } = require("./_runner");

/** @typedef {typeof import("../lib/util/nodeApi")} NodeApi */

/**
 * Loads `lib/util/nodeApi` as a browser does: with no `process` global.
 * @returns {NodeApi} the module
 */
const loadInBrowser = () => {
	const descriptor =
		/** @type {PropertyDescriptor} */
		(Object.getOwnPropertyDescriptor(global, "process"));
	Object.defineProperty(global, "process", {
		value: undefined,
		configurable: true,
		writable: true,
	});
	try {
		return /** @type {NodeApi} */ (requireFresh("../lib/util/nodeApi"));
	} finally {
		Object.defineProperty(global, "process", descriptor);
	}
};

/**
 * Runs `fn` while `global[name]` is `value`, then restores it.
 * @param {"queueMicrotask" | "setTimeout"} name the global
 * @param {unknown} value the stand-in
 * @param {() => void} fn the code to run
 */
const withGlobal = (name, value, fn) => {
	const descriptor = Object.getOwnPropertyDescriptor(global, name);
	Object.defineProperty(global, name, {
		value,
		configurable: true,
		writable: true,
	});
	try {
		fn();
	} finally {
		if (descriptor) {
			Object.defineProperty(global, name, descriptor);
		} else {
			delete (/** @type {Record<string, unknown>} */ (global)[name]);
		}
	}
};

describe("nodeApi", () => {
	const nodeApi = /** @type {NodeApi} */ (require("../lib/util/nodeApi"));

	it("reads the Node.js API", () => {
		assert.strictEqual(nodeApi.HAS_NODE_API, true);
		assert.strictEqual(nodeApi.nextTick, process.nextTick);
		assert.strictEqual(nodeApi.getCwd(), process.cwd());
	});

	it("reads process.versions.pnp at call time", () => {
		const { versions } = process;
		assert.strictEqual(nodeApi.isPnp(), Boolean(Reflect.get(versions, "pnp")));
		const descriptor = Object.getOwnPropertyDescriptor(versions, "pnp");
		Object.defineProperty(versions, "pnp", {
			value: "3.0.0",
			configurable: true,
		});
		try {
			assert.strictEqual(nodeApi.isPnp(), true);
		} finally {
			if (descriptor) {
				Object.defineProperty(versions, "pnp", descriptor);
			} else {
				Reflect.deleteProperty(versions, "pnp");
			}
		}
	});

	it("rethrows through process.nextTick, read at call time", () => {
		const { nextTick } = process;
		/** @type {(() => void)[]} */
		const scheduled = [];
		process.nextTick = /** @type {typeof nextTick} */ (
			/** @type {unknown} */ (
				(/** @type {() => void} */ callback) => scheduled.push(callback)
			)
		);
		try {
			nodeApi.rethrowLater(new Error("later"));
		} finally {
			process.nextTick = nextTick;
		}
		assert.strictEqual(scheduled.length, 1);
		assert.throws(scheduled[0], /later/);
	});

	describe("in a browser", () => {
		it("has no Node.js API and no working directory", () => {
			const browserApi = loadInBrowser();
			assert.strictEqual(browserApi.HAS_NODE_API, false);
			assert.strictEqual(browserApi.getCwd(), undefined);
			assert.strictEqual(browserApi.isPnp(), false);
		});

		it("runs nextTick callbacks with their arguments as microtasks, in order", async () => {
			const { nextTick } = loadInBrowser();
			/** @type {string[]} */
			const calls = [];
			nextTick((a, b) => calls.push(`${a}${b}`), "a", "b");
			nextTick((letter) => calls.push(letter), "c");
			assert.deepStrictEqual(calls, []);
			await Promise.resolve();
			assert.deepStrictEqual(calls, ["ab", "c"]);
		});

		it("falls back to a promise without queueMicrotask", async () => {
			/** @type {NodeApi["nextTick"]} */
			let nextTick = () => {};
			withGlobal("queueMicrotask", undefined, () => {
				({ nextTick } = loadInBrowser());
			});
			/** @type {string[]} */
			const calls = [];
			nextTick((a) => calls.push(a), "a");
			assert.deepStrictEqual(calls, []);
			await Promise.resolve();
			assert.deepStrictEqual(calls, ["a"]);
		});

		it("rethrows in a microtask, else in a timer", () => {
			const { rethrowLater } = loadInBrowser();
			/** @type {(() => void)[]} */
			const scheduled = [];
			const schedule = (/** @type {() => void} */ callback) => {
				scheduled.push(callback);
			};
			withGlobal("queueMicrotask", schedule, () => {
				rethrowLater(new Error("microtask"));
			});
			withGlobal("queueMicrotask", undefined, () => {
				withGlobal("setTimeout", schedule, () => {
					rethrowLater(new Error("timer"));
				});
			});
			assert.strictEqual(scheduled.length, 2);
			assert.throws(scheduled[0], /microtask/);
			assert.throws(scheduled[1], /timer/);
		});
	});
});
