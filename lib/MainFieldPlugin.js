/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/

"use strict";

const DescriptionFileUtils = require("./DescriptionFileUtils");

/** @import Resolver, { JsonObject, ResolveRequest, ResolveStepHook } from "./Resolver.js" */

/** @typedef {{ name: string | string[], forceRelative: boolean }} MainFieldOptions */

const alreadyTriedMainField = Symbol("alreadyTriedMainField");
const mainFieldParents = Symbol("mainFieldParents");

/** @typedef {{ root: string, data: JsonObject, next: MainFieldParent | undefined }} MainFieldParent */
/** @typedef {ResolveRequest & { [alreadyTriedMainField]?: string, [mainFieldParents]?: MainFieldParent }} MainFieldRequest */

/**
 * A package reached through the main field of a parent directory with the
 * same description file is that package again, e.g. through `self -> .`.
 * @param {MainFieldParent | undefined} parent packages whose main field led here
 * @param {string} root description file root
 * @param {JsonObject} data description file data
 * @returns {boolean} whether following the main field again would loop
 */
const isMainFieldLoop = (parent, root, data) => {
	/** @type {string | undefined} */
	let json;
	for (; parent !== undefined; parent = parent.next) {
		if (
			root.length > parent.root.length &&
			root.startsWith(parent.root) &&
			(root[parent.root.length] === "/" || root[parent.root.length] === "\\")
		) {
			if (json === undefined) json = JSON.stringify(data);
			if (parent.data === data || JSON.stringify(parent.data) === json) {
				return true;
			}
		}
	}
	return false;
};

// Sentinel cached for description files where the main field resolves to a
// value we cannot use (missing, non-string, ".", "./"). Cheaper to store and
// check than to re-walk the description file on every resolve.
const NO_MAIN = Symbol("NoMain");

module.exports = class MainFieldPlugin {
	/**
	 * @param {string | ResolveStepHook} source source
	 * @param {MainFieldOptions} options options
	 * @param {string | ResolveStepHook} target target
	 */
	constructor(source, options, target) {
		this.source = source;
		this.options = options;
		this.target = target;
		// Cache the resolved `mainModule` per description-file content. The
		// options (`name`, `forceRelative`) are fixed for this plugin
		// instance, so caching against content alone is safe. Stores either
		// the ready-to-use request string or the `NO_MAIN` sentinel.
		/** @type {WeakMap<JsonObject, string | typeof NO_MAIN>} */
		this._mainModuleCache = new WeakMap();
	}

	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver) {
		const target = resolver.ensureHook(this.target);
		resolver
			.getHook(this.source)
			.tapAsync("MainFieldPlugin", (request, resolveContext, callback) => {
				if (
					request.path !== request.descriptionFileRoot ||
					/** @type {MainFieldRequest} */
					(request)[alreadyTriedMainField] === request.descriptionFilePath ||
					!request.descriptionFilePath
				) {
					return callback();
				}
				const descFileData = /** @type {JsonObject} */ (
					request.descriptionFileData
				);
				const parents = /** @type {MainFieldRequest} */ (request)[
					mainFieldParents
				];
				if (
					parents !== undefined &&
					isMainFieldLoop(parents, request.path, descFileData)
				) {
					return callback();
				}
				let mainModule = this._mainModuleCache.get(descFileData);
				if (mainModule === undefined) {
					let raw =
						/** @type {string | null | undefined} */
						(DescriptionFileUtils.getField(descFileData, this.options.name));
					if (!raw || typeof raw !== "string" || raw === "." || raw === "./") {
						this._mainModuleCache.set(descFileData, NO_MAIN);
						return callback();
					}
					if (this.options.forceRelative && !/^\.\.?\//.test(raw)) {
						raw = `./${raw}`;
					}
					mainModule = raw;
					this._mainModuleCache.set(descFileData, mainModule);
				} else if (mainModule === NO_MAIN) {
					return callback();
				}
				const filename = resolver.basename(request.descriptionFilePath);
				/** @type {MainFieldRequest} */
				const obj = {
					...request,
					request: mainModule,
					module: false,
					directory: mainModule.endsWith("/"),
					[alreadyTriedMainField]: request.descriptionFilePath,
					[mainFieldParents]: {
						root: request.path,
						data: descFileData,
						next: parents,
					},
				};
				return resolver.doResolve(
					target,
					obj,
					`use ${mainModule} from ${this.options.name} in ${filename}`,
					resolveContext,
					callback,
				);
			});
	}
};
