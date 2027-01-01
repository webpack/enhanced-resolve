/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/

"use strict";

const DescriptionFileUtils = require("./DescriptionFileUtils");
const realPath = require("./util/realPath");

/** @import { default as Resolver, JsonObject, ResolveRequest, ResolveStepHook, WriteOnlySet } from "./Resolver.js" */

/** @typedef {{ name: string | string[], forceRelative: boolean }} MainFieldOptions */

const alreadyTriedMainField = Symbol("alreadyTriedMainField");
const mainFieldParents = Symbol("mainFieldParents");

/** @typedef {{ root: string, data: JsonObject, next: MainFieldParent | undefined }} MainFieldParent */
/** @typedef {ResolveRequest & { [alreadyTriedMainField]?: string, [mainFieldParents]?: MainFieldParent }} MainFieldRequest */

/**
 * Parents whose main field led to a package nested in them with the same
 * description file. It is a loop only if they are the same real directory.
 * @param {MainFieldParent | undefined} parent packages whose main field led here
 * @param {string} root description file root
 * @param {JsonObject} data description file data
 * @returns {string[]} roots of the parents that may be this package again
 */
const getLoopCandidates = (parent, root, data) => {
	/** @type {string[]} */
	const candidates = [];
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
				candidates.push(parent.root);
			}
		}
	}
	return candidates;
};

/**
 * @param {Resolver} resolver resolver
 * @param {string} root description file root
 * @param {string[]} candidates roots from `getLoopCandidates`
 * @param {WriteOnlySet<string> | undefined} fileDependencies records each path read
 * @param {(isLoop: boolean) => void} callback callback
 * @returns {void}
 */
const isMainFieldLoop = (
	resolver,
	root,
	candidates,
	fileDependencies,
	callback,
) => {
	realPath(resolver, root, fileDependencies, (realRoot) => {
		// The OS fails a path with too many links with ELOOP
		if (realRoot === undefined) return callback(true);
		let i = 0;
		const next = () => {
			if (i === candidates.length) return callback(false);
			realPath(resolver, candidates[i++], fileDependencies, (realParent) => {
				if (realParent === realRoot) return callback(true);
				next();
			});
		};
		next();
	});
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
				const parents = /** @type {MainFieldRequest} */ (request)[
					mainFieldParents
				];
				const use = /** @type {string} */ (mainModule);
				const doResolve = () => {
					const filename = resolver.basename(
						/** @type {string} */ (request.descriptionFilePath),
					);
					/** @type {MainFieldRequest} */
					const obj = {
						...request,
						request: use,
						module: false,
						directory: use.endsWith("/"),
						[alreadyTriedMainField]: request.descriptionFilePath,
						[mainFieldParents]: {
							root: /** @type {string} */ (request.path),
							data: descFileData,
							next: parents,
						},
					};
					resolver.doResolve(
						target,
						obj,
						resolveContext.log
							? `use ${use} from ${this.options.name} in ${filename}`
							: null,
						resolveContext,
						callback,
					);
				};
				const candidates =
					parents === undefined
						? []
						: getLoopCandidates(parents, request.path, descFileData);
				if (candidates.length === 0) return doResolve();
				isMainFieldLoop(
					resolver,
					request.path,
					candidates,
					resolveContext.fileDependencies,
					(isLoop) => (isLoop ? callback() : doResolve()),
				);
			});
	}
};
