/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Alexander Akait @alexander-akait
*/

"use strict";

/** @import Resolver from "./Resolver.js" */
/** @import { ExtensionAliasOption, ResolveContext, ResolveRequest, ResolveStepHook } from "./ResolverFactory.js" */
/** @import { SubpathMapping } from "./util/entrypoints.js" */

/**
 * @typedef {object} SubpathsTarget
 * @property {string | ResolveStepHook} target hook that receives the result
 * @property {ExtensionAliasOption[]} extensionAlias extension aliases that apply to the targets of the field
 */

/**
 * @param {string[]} targets targets of a subpath
 * @param {ExtensionAliasOption[]} extensionAlias extension aliases
 * @returns {string[]} targets with their extensions replaced by the aliases
 */
function applyExtensionAlias(targets, extensionAlias) {
	/** @type {string[]} */
	const result = [];
	for (const target of targets) {
		const item = extensionAlias.find(({ extension }) =>
			target.endsWith(extension),
		);
		if (!item) {
			result.push(target);
			continue;
		}
		const base = target.slice(0, -item.extension.length);
		const aliases = Array.isArray(item.alias) ? item.alias : [item.alias];
		for (const alias of aliases) result.push(base + alias);
	}
	return result;
}

/**
 * Resolves a directory to the root of its package and the subpaths the
 * package maps below that directory.
 * @param {Resolver} resolver the resolver
 * @param {ResolveRequest} request request
 * @param {ResolveContext} resolveContext resolve context
 * @param {SubpathsTarget} subpathsTarget where the result goes
 * @param {SubpathMapping[]} mappings subpaths below the directory
 * @param {(err?: null | Error, result?: null | ResolveRequest) => void} callback callback
 * @returns {void}
 */
module.exports = function resolveSubpaths(
	resolver,
	request,
	resolveContext,
	{ target, extensionAlias },
	mappings,
	callback,
) {
	resolver.doResolve(
		resolver.ensureHook(target),
		{
			...request,
			request: undefined,
			path: /** @type {string} */ (request.descriptionFileRoot),
			subpathMappings: mappings.map(({ key, targets }) => ({
				key,
				targets: applyExtensionAlias(targets, extensionAlias),
			})),
		},
		`using subpaths mapped below ${request.request}`,
		resolveContext,
		(err, result) => {
			if (err) return callback(err);
			// A filtered out result must not continue with the next step
			if (result === undefined) return callback(null, null);
			callback(null, result);
		},
	);
};
