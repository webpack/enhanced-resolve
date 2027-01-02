/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Ivan Kopeykin @vankop
*/

"use strict";

const DescriptionFileUtils = require("./DescriptionFileUtils");
const forEachBail = require("./forEachBail");
const { resolveSubpaths } = require("./resolveSubpaths");
const {
	explainSubpathsInConditions,
	getImportsSubpaths,
	processImportsField,
} = require("./util/entrypoints");
const { parseIdentifier } = require("./util/identifier");
const { invalidSegmentRegEx } = require("./util/path");

/** @import Resolver from "./Resolver.js" */
/** @import { JsonObject } from "./util/fs.js" */
/** @import { ResolveContext, ResolveRequest, ResolveStepHook } from "./ResolverFactory.js" */
/** @import { SubpathsTarget } from "./resolveSubpaths.js" */
/** @import { FieldProcessor, ImportsField } from "./util/entrypoints.js" */

const dotCode = ".".charCodeAt(0);

module.exports = class ImportsFieldPlugin {
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {Set<string>} conditionNames condition names
	 * @param {string | string[]} fieldNamePath name path
	 * @param {string | ResolveStepHook} targetFile target file
	 * @param {string | ResolveStepHook} targetPackage target package
	 * @param {SubpathsTarget=} subpathsTarget where a directory goes that is not imported itself but has imported subpaths, such a request fails without it
	 */
	constructor(
		source,
		conditionNames,
		fieldNamePath,
		targetFile,
		targetPackage,
		subpathsTarget,
	) {
		this.source = source;
		this.targetFile = targetFile;
		this.targetPackage = targetPackage;
		this.subpathsTarget = subpathsTarget;
		this.conditionNames = conditionNames;
		this.fieldName = fieldNamePath;
		// `null` is cached for description files that have no imports field,
		// so subsequent resolves against the same package.json skip the
		// `DescriptionFileUtils.getField` walk entirely.
		/** @type {WeakMap<JsonObject, FieldProcessor | null>} */
		this._fieldProcessorCache = new WeakMap();
	}

	/**
	 * Resolves a request that is not imported itself to the subpaths imported
	 * below it, or calls back with the reason when there are none.
	 * @param {Resolver} resolver the resolver
	 * @param {ResolveRequest} request request
	 * @param {ResolveContext} resolveContext resolve context
	 * @param {Error | null} reason why the request itself does not resolve
	 * @param {(err?: null | Error, result?: null | ResolveRequest) => void} callback callback
	 * @returns {void}
	 */
	_resolveSubpaths(resolver, request, resolveContext, reason, callback) {
		if (!this.subpathsTarget) return callback(reason, null);
		const mappings = getImportsSubpaths(
			/** @type {ImportsField} */
			(
				DescriptionFileUtils.getField(
					/** @type {JsonObject} */ (request.descriptionFileData),
					this.fieldName,
				)
			),
			/** @type {string} */ (request.request),
			this.conditionNames,
		);
		if (mappings.length === 0) return callback(reason, null);
		resolveSubpaths(
			resolver,
			request,
			resolveContext,
			this.subpathsTarget,
			mappings,
			callback,
		);
	}

	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver) {
		const targetFile = resolver.ensureHook(this.targetFile);
		const targetPackage = resolver.ensureHook(this.targetPackage);

		resolver
			.getHook(this.source)
			.tapAsync("ImportsFieldPlugin", (request, resolveContext, callback) => {
				// When there is no description file, abort
				if (!request.descriptionFileData || request.request === undefined) {
					return callback();
				}

				const { descriptionFileData } = request;
				// Skip the concat when there's nothing to append — the common
				// case has empty query/fragment, so this avoids an allocation
				// per resolve. Mirrors the pattern in ExportsFieldPlugin.
				const remainingRequest =
					request.query || request.fragment
						? request.request + request.query + request.fragment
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
					// avoid re-walking the description file for the imports
					// field — and `null` is cached for description files that
					// have no imports field at all, so those skip the read
					// entirely. `processImportsField` can throw on a
					// malformed `imports` map, so building the processor must
					// stay inside this try/catch.
					fieldProcessor = this._fieldProcessorCache.get(descriptionFileData);
					if (
						fieldProcessor === undefined &&
						!this._fieldProcessorCache.has(descriptionFileData)
					) {
						const importsField =
							/** @type {ImportsField | null | undefined} */
							(
								DescriptionFileUtils.getField(
									descriptionFileData,
									this.fieldName,
								)
							);
						fieldProcessor = importsField
							? processImportsField(importsField)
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
						`${/** @type {Error} */ (err).message} (see imports field in ${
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
							`Resolving to directories is not possible with the imports field (request was ${remainingRequest}/)`,
						),
						callback,
					);
				}

				const paths = /** @type {string[]} */ (fieldPaths);
				if (paths.length === 0) {
					// See the matching comment in ExportsFieldPlugin: only this
					// already-failing branch pays for the diagnosis.
					const explanation = explainSubpathsInConditions(
						/** @type {ImportsField | null | undefined} */
						(
							DescriptionFileUtils.getField(descriptionFileData, this.fieldName)
						),
						false,
					);
					return this._resolveSubpaths(
						resolver,
						request,
						resolveContext,
						new Error(
							`Package import ${remainingRequest} is not imported from package ${request.descriptionFileRoot} (see imports field in ${request.descriptionFilePath})${
								explanation ? `. In that imports field, ${explanation}` : ""
							}`,
						),
						callback,
					);
				}

				// With `yield`, results reach the caller through it and the
				// callback gets none, so track whether a target was yielded.
				let yielded = false;
				const yieldFn = resolveContext.yield;
				const innerContext =
					this.subpathsTarget && typeof yieldFn === "function"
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

						const [path_, query, fragment] = parsedIdentifier;

						switch (path_.charCodeAt(0)) {
							// should be relative
							case dotCode: {
								const withoutDotSlash = path_.slice(2);
								if (invalidSegmentRegEx.test(withoutDotSlash)) {
									if (paths.length === i) {
										return callback(
											new Error(
												`Invalid "imports" target "${path}" defined for "${usedField}" in the package config ${request.descriptionFilePath}, targets must start with "./"`,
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
										path_,
									),
									relativePath: path_,
									query,
									fragment,
								};

								resolver.doResolve(
									targetFile,
									obj,
									`using imports field: ${path}`,
									innerContext,
									(err, result) => {
										if (err) return callback(err);
										// Don't allow to continue - https://github.com/webpack/enhanced-resolve/issues/400
										if (result === undefined) return callback(null, null);
										callback(null, result);
									},
								);
								break;
							}

							// package resolving
							default: {
								/** @type {ResolveRequest} */
								const obj = {
									...request,
									request: path_,
									relativePath: path_,
									fullySpecified: true,
									query,
									fragment,
								};

								resolver.doResolve(
									targetPackage,
									obj,
									`using imports field: ${path}`,
									innerContext,
									(err, result) => {
										if (err) return callback(err);
										// Don't allow to continue - https://github.com/webpack/enhanced-resolve/issues/400
										if (result === undefined) return callback(null, null);
										callback(null, result);
									},
								);
							}
						}
					},
					/**
					 * @param {null | Error=} err error
					 * @param {null | ResolveRequest=} result result
					 * @returns {void}
					 */
					(err, result) => {
						if (err) return callback(err);
						if (result) return callback(null, result);
						if (yielded) return callback(null, null);
						this._resolveSubpaths(
							resolver,
							request,
							resolveContext,
							null,
							callback,
						);
					},
				);
			});
	}
};
