// eslint-disable-next-line jsdoc/ts-ban-ts-comment -- `jest` is not typed
// @ts-nocheck
/* global jest */
"use strict";

/**
 * Load a module again, so code it runs on load sees the current globals.
 * @param {string} id module path, relative to `test`
 * @returns {unknown} the fresh module
 */
module.exports = (id) => {
	let mod;
	// jest keeps its own module registry; `jest` is in module scope, not global.
	// Bun has a `jest` without `isolateModules` and uses `require.cache`
	if (
		typeof jest !== "undefined" &&
		typeof jest.isolateModules === "function"
	) {
		jest.isolateModules(() => {
			mod = require(id);
		});
		return mod;
	}
	const file = require.resolve(id);
	const cached = require.cache[file];
	delete require.cache[file];
	try {
		mod = require(id);
	} finally {
		if (cached) require.cache[file] = cached;
	}
	return mod;
};
