/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Ivan Kopeykin @vankop
*/

"use strict";

const DescriptionFileUtils = require("./DescriptionFileUtils");
const forEachBail = require("./forEachBail");
const {
	explainSubpathsInConditions,
	getExportsMappings,
	processExportsField,
} = require("./util/entrypoints");
const { parseIdentifier } = require("./util/identifier");
const {
	deprecatedInvalidSegmentRegEx,
	invalidSegmentRegEx,
} = require("./util/path");

/** @import Resolver from "./Resolver.js" */
/** @import { JsonObject } from "./util/fs.js" */
/** @import { ResolveContext, ResolveRequest, ResolveStepHook } from "./ResolverFactory.js" */
/** @import { ExportsField, FieldProcessor } from "./util/entrypoints.js" */

module.exports = class ExportsFieldPlugin {
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {Set<string>} conditionNames condition names
	 * @param {string | string[]} fieldNamePath name path
	 * @param {string | ResolveStepHook} target target
	 * @param {boolean=} restrictions whether `restrictions` are configured (enables exports-target fallback when a target is filtered out)
	 * @param {(string | ResolveStepHook)=} contextTarget target for a directory that is not exported itself but has exported subpaths, such a request fails without it
	 */
	constructor(
		source,
		conditionNames,
		fieldNamePath,
		target,
		restrictions,
		contextTarget,
	) {
		this.source = source;
		this.target = target;
		this.conditionNames = conditionNames;
		this.fieldName = fieldNamePath;
		this.restrictions = Boolean(restrictions);
		this.contextTarget = contextTarget;
		// `null` is cached for description files that have no exports field,
		// so subsequent resolves against the same package.json skip the
		// `DescriptionFileUtils.getField` walk entirely.
		/** @type {WeakMap<JsonObject, FieldProcessor | null>} */
		this._fieldProcessorCache = new WeakMap();
	}

	/**
	 * Resolves a request that is not exported itself to the subpaths exported
	 * below it, or fails when there are none or `contextTarget` is not set.
	 * @param {Resolver} resolver the resolver
	 * @param {ResolveRequest} request request
	 * @param {ResolveContext} resolveContext resolve context
	 * @param {Error} error why the request itself is not exported
	 * @param {(err?: null | Error, result?: null | ResolveRequest) => void} callback callback
	 * @returns {void}
	 */
	_resolveSubpaths(resolver, request, resolveContext, error, callback) {
		if (!this.contextTarget) return callback(error);
		const exportsMappings = getExportsMappings(
			/** @type {ExportsField} */
			(
				DescriptionFileUtils.getField(
					/** @type {JsonObject} */ (request.descriptionFileData),
					this.fieldName,
				)
			),
			/** @type {string} */ (request.request),
			this.conditionNames,
		);
		if (exportsMappings.length === 0) return callback(error);
		resolver.doResolve(
			resolver.ensureHook(this.contextTarget),
			{
				...request,
				request: undefined,
				path: /** @type {string} */ (request.descriptionFileRoot),
				exportsMappings,
			},
			`using subpaths exported below ${request.request}`,
			resolveContext,
			(err, result) => {
				if (err) return callback(err);
				// A filtered out result must not continue with the next step
				if (result === undefined) return callback(null, null);
				callback(null, result);
			},
		);
	}

	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver) {
		const target = resolver.ensureHook(this.target);
		resolver
			.getHook(this.source)
			.tapAsync("ExportsFieldPlugin", (request, resolveContext, callback) => {
				// When there is no description file, abort
				if (!request.descriptionFileData) return callback();
				if (
					// When the description file is inherited from parent, abort
					// (There is no description file inside of this package)
					request.relativePath !== "." ||
					request.request === undefined
				) {
					return callback();
				}

				const { descriptionFileData } = request;
				const remainingRequest =
					request.query || request.fragment
						? (request.request === "." ? "./" : request.request) +
							request.query +
							request.fragment
						: request.request;

				/** @type {string[] | undefined} */
				let fieldPaths;
				/** @type {string | null} */
				let usedField;
				/** @type {FieldProcessor | null | undefined} */
				let fieldProcessor;

				// Only code that can throw on a malformed field stays in the try:
				// a callback called inside it would be called again by the catch
				// when it throws.
				try {
					// Look up the cached processor first. On a cache hit we
					// avoid re-walking the description file for the exports
					// field — and `null` is cached for description files that
					// have no exports field at all, so those skip the read
					// entirely. `processExportsField` can throw on a malformed
					// `exports` map (e.g. a key without a leading `.`), so
					// building the processor must stay inside this try/catch.
					fieldProcessor = this._fieldProcessorCache.get(descriptionFileData);
					if (
						fieldProcessor === undefined &&
						!this._fieldProcessorCache.has(descriptionFileData)
					) {
						const exportsField =
							/** @type {ExportsField | null | undefined} */
							(
								DescriptionFileUtils.getField(
									descriptionFileData,
									this.fieldName,
								)
							);
						fieldProcessor = exportsField
							? processExportsField(exportsField)
							: null;
						this._fieldProcessorCache.set(descriptionFileData, fieldProcessor);
					}
					if (fieldProcessor && !request.directory) {
						[fieldPaths, usedField] = fieldProcessor(
							remainingRequest,
							this.conditionNames,
						);
					}
				} catch (/** @type {unknown} */ err) {
					// Name the package.json in the error itself, not only in the
					// log: a malformed field is a mistake in someone's package,
					// and without the path there is nothing to go on. The
					// original message is kept verbatim inside this one.
					const error = new Error(
						`${/** @type {Error} */ (err).message} (see exports field in ${
							request.descriptionFilePath
						})`,
					);
					if (resolveContext.log) {
						resolveContext.log(error.message);
					}
					return callback(error);
				}

				if (!fieldProcessor) return callback();

				if (request.directory) {
					return this._resolveSubpaths(
						resolver,
						request,
						resolveContext,
						new Error(
							`Resolving to directories is not possible with the exports field (request was ${remainingRequest}/)`,
						),
						callback,
					);
				}

				const paths = /** @type {string[]} */ (fieldPaths);
				if (paths.length === 0) {
					const conditions = [...this.conditionNames];
					const conditionsStr =
						conditions.length === 1
							? `the condition "${conditions[0]}"`
							: `the conditions ${JSON.stringify(conditions)}`;
					// Nothing matched. The usual reason is that the package
					// really does not export this path, but a field whose
					// conditions wrap subpaths matches nothing either - and
					// then the message above points at the request rather than
					// at the mistake. Only this failing branch pays for the
					// check. See https://github.com/webpack/enhanced-resolve/issues/325.
					const explanation = explainSubpathsInConditions(
						/** @type {ExportsField | null | undefined} */
						(
							DescriptionFileUtils.getField(descriptionFileData, this.fieldName)
						),
						true,
					);
					return this._resolveSubpaths(
						resolver,
						request,
						resolveContext,
						new Error(
							`"${remainingRequest}" is not exported under ${conditionsStr} from package ${request.descriptionFileRoot} (see exports field in ${request.descriptionFilePath})${
								explanation ? `. In that exports field, ${explanation}` : ""
							}`,
						),
						callback,
					);
				}

				// When `restrictions` are configured, share a marker down the
				// chain so RestrictionsPlugin can tell us it filtered out an
				// otherwise-valid target — then we fall back instead of erroring.
				const restrictionsMarker = this.restrictions
					? { blocked: false }
					: undefined;

				// With `yield`, results reach the caller through it and the
				// callback gets none, so track whether a target was yielded.
				let yielded = false;
				const yieldFn = resolveContext.yield;
				const innerContext =
					typeof yieldFn === "function"
						? {
								...resolveContext,
								yield: (/** @type {ResolveRequest} */ obj) => {
									yielded = true;
									yieldFn(obj);
								},
							}
						: resolveContext;

				forEachBail(
					paths,
					/**
					 * @param {string} path path
					 * @param {(err?: null | Error, result?: null | ResolveRequest) => void} callback callback
					 * @param {number} i index
					 * @returns {void}
					 */
					(path, callback, i) => {
						const parsedIdentifier = parseIdentifier(path);

						if (!parsedIdentifier) return callback();

						const [relativePath, query, fragment] = parsedIdentifier;

						if (!relativePath.startsWith("./")) {
							if (paths.length === i) {
								return callback(
									new Error(
										`Invalid "exports" target "${path}" defined for "${usedField}" in the package config ${request.descriptionFilePath}, targets must start with "./"`,
									),
								);
							}

							return callback();
						}

						const withoutDotSlash = relativePath.slice(2);
						if (
							invalidSegmentRegEx.test(withoutDotSlash) &&
							deprecatedInvalidSegmentRegEx.test(withoutDotSlash)
						) {
							if (paths.length === i) {
								return callback(
									new Error(
										`Invalid "exports" target "${path}" defined for "${usedField}" in the package config ${request.descriptionFilePath}, targets must start with "./"`,
									),
								);
							}

							return callback();
						}

						/** @type {ResolveRequest} */
						const obj = {
							...request,
							request: undefined,
							path: resolver.join(
								/** @type {string} */ (request.descriptionFileRoot),
								relativePath,
							),
							relativePath,
							query,
							fragment,
						};
						// Attach the marker only when restrictions are configured, so
						// resolves without restrictions keep their request shape and
						// never leak the property onto the result.
						if (restrictionsMarker) {
							obj.__restrictionsMarker = restrictionsMarker;
						}

						resolver.doResolve(
							target,
							obj,
							`using exports field: ${path}`,
							innerContext,
							(err, result) => {
								if (err) return callback(err);
								// Don't allow to continue - https://github.com/webpack/enhanced-resolve/issues/400
								if (result === undefined) return callback(null, null);
								callback(null, result);
							},
						);
					},
					/**
					 * @param {(null | Error)=} err error
					 * @param {(null | ResolveRequest)=} result result
					 * @returns {void}
					 */
					(err, result) => {
						if (err) return callback(err);
						// When an exports field match was found but the target file doesn't exist,
						// return an error to prevent fallback to parent node_modules directories.
						// Per the Node.js ESM spec, a matched exports entry that fails to resolve
						// is a hard error, not a signal to continue searching up the directory tree.
						// See: https://github.com/webpack/enhanced-resolve/issues/399
						if (!result) {
							if (yielded) return callback(null, null);
							// Exception: the target existed but `restrictions` filtered it
							// out — return no result so the next `modules` entry is tried.
							if (restrictionsMarker && restrictionsMarker.blocked) {
								return callback(null, null);
							}
							return this._resolveSubpaths(
								resolver,
								request,
								resolveContext,
								new Error(
									`Package path ${remainingRequest} is exported from package ${request.descriptionFileRoot}, but no valid target file was found (see exports field in ${request.descriptionFilePath})`,
								),
								callback,
							);
						}
						// Drop the internal marker before it reaches the result.
						if (restrictionsMarker) delete result.__restrictionsMarker;
						callback(null, result);
					},
				);
			});
	}
};
