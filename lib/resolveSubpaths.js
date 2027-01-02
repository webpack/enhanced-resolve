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
 * Applies extension aliases to the targets, like a file request does.
 * @param {SubpathMapping[]} mappings mappings
 * @param {ExtensionAliasOption[]} extensionAlias extension aliases
 * @returns {SubpathMapping[]} mappings to the files the aliases lead to
 */
function applyExtensionAlias(mappings, extensionAlias) {
	/** @type {SubpathMapping[]} */
	const result = [];
	for (const mapping of mappings) {
		const { key, targets } = mapping;
		const [target] = targets;
		if (target === undefined) {
			result.push(mapping);
			continue;
		}
		let hasAlias = false;
		for (const { extension, alias } of extensionAlias) {
			const aliases = Array.isArray(alias) ? alias : [alias];
			if (target.endsWith(extension)) {
				const base = target.slice(0, -extension.length);
				result.push({ key, targets: aliases.map((alias) => base + alias) });
				hasAlias = true;
				break;
			}
			// The extension is part of what `*` stands for
			if (key.includes("*") && target.endsWith("*")) {
				const base = target
					.replace(/\*/g, () => `*${extension}`)
					.slice(0, -extension.length);
				result.push({
					key: key.replace("*", () => `*${extension}`),
					targets: aliases.map((alias) => base + alias),
				});
			}
		}
		if (!hasAlias) result.push(mapping);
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
module.exports.resolveSubpaths = function resolveSubpaths(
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
			relativePath: ".",
			subpathMappings: applyExtensionAlias(mappings, extensionAlias),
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
