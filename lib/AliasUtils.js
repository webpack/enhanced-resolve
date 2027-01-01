/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/

"use strict";

const forEachBail = require("./forEachBail");
const {
	addFailure,
	findFailedRequests,
	findFailure,
	getFailedRequests,
} = require("./util/failedRequests");
const { PathType, getType } = require("./util/path");

/** @import Resolver from "./Resolver.js" */
/** @import { ResolveContext, ResolveRequest, ResolveStepHook } from "./ResolverFactory.js" */
/** @import { FailedRequests, StackNode } from "./util/failedRequests.js" */
/** @typedef {string | string[] | false} Alias */
/** @typedef {{ alias: Alias, name: string, onlyModule?: boolean }} AliasOption */

/**
 * @typedef {object} CompiledAliasOption
 * @property {string} name original alias name
 * @property {string} nameWithSlash name + "/" — precomputed to avoid per-resolve concat
 * @property {Alias} alias alias target(s)
 * @property {boolean} onlyModule normalized onlyModule flag
 * @property {string | null} absolutePath absolute form of `name` (with slash ending), null when not absolute
 * @property {string | null} wildcardPrefix substring before the single "*" in `name`, null when no wildcard
 * @property {string | null} wildcardSuffix substring after the single "*" in `name`, null when no wildcard
 * @property {number} firstCharCode first character code of `name` — used as a cheap screen on the hot path. `-1` indicates "matches any first char" (empty wildcard prefix).
 * @property {boolean} arrayAlias true when `alias` is an array — precomputed so the hot path skips `Array.isArray`
 */

/**
 * Bucketed view of compiled options used by `aliasResolveHandler` to avoid
 * walking the full option list on every resolve. The `all` array preserves
 * the legacy linear order (declaration order) for the fallback path. The
 * `byFirstChar` map buckets options by the first char code of their `name`
 * — each bucket preserves declaration order among its members. The
 * `hasAnyFirstChar` flag is true when at least one option matches any
 * first char (`firstCharCode === -1`), in which case resolve-time scans
 * fall back to `all` to keep declaration-order semantics across buckets.
 * The `useBuckets` flag is true only when bucketing would actually help —
 * i.e. there are at least 2 distinct first chars AND no empty-prefix
 * wildcard. When false, the resolve hot path skips the `Map.get` and
 * iterates `all` directly with the per-option first-char-code screen
 * (matching the pre-bucketing behavior). This avoids paying for `Map.get`
 * on degenerate single-bucket lists like a long chain of aliases that
 * all share one first char — the bucket lookup adds overhead without
 * narrowing the candidate set, which showed up as a transient-memory
 * regression on `pathological-deep-stack`.
 * @typedef {object} CompiledAliasOptions
 * @property {CompiledAliasOption[]} all declaration-ordered list
 * @property {Map<number, CompiledAliasOption[]>} byFirstChar bucketed by first char code
 * @property {boolean} hasAnyFirstChar true when an empty-prefix wildcard is present
 * @property {boolean} useBuckets true when the bucket fast-path should be used at resolve time
 * @property {number} onlyFirstChar first char code of every name when they all share one, otherwise -1
 */

/**
 * Drops one trailing separator from an absolute path, keeping a root such
 * as `/` or `C:\`, so `/a/` and `/a` alias the same way.
 * @template {Alias} T
 * @param {T} value alias name or target
 * @returns {T} value without the trailing separator
 */
const stripTrailingSeparator = (value) => {
	if (typeof value !== "string" || value.length < 2) return value;
	const last = value.charCodeAt(value.length - 1);
	if (last !== 47 /* / */ && last !== 92 /* \\ */) return value;
	const type = getType(value);
	// On POSIX a backslash is part of the name
	if (
		type === PathType.AbsolutePosix
			? last !== 47
			: type !== PathType.AbsoluteWin
	) {
		return value;
	}
	const stripped = value.slice(0, -1);
	return /** @type {T} */ (stripped.endsWith(":") ? value : stripped);
};

/**
 * @param {Alias} alias alias target(s)
 * @returns {Alias} alias target(s) without trailing separators
 */
const stripTrailingSeparators = (alias) =>
	Array.isArray(alias)
		? alias.map(stripTrailingSeparator)
		: stripTrailingSeparator(alias);

/** @type {CompiledAliasOption[]} */
const EMPTY_LIST = [];
const EMPTY_COMPILED_OPTIONS = /** @type {CompiledAliasOptions} */ ({
	all: EMPTY_LIST,
	byFirstChar: new Map(),
	hasAnyFirstChar: false,
	useBuckets: false,
	onlyFirstChar: -1,
});

/**
 * Precompute per-option strings used on every resolve so the hot path in
 * `aliasResolveHandler` does no string concatenation / split work per entry.
 * Called once per plugin apply — the returned structure is stable for the
 * lifetime of the resolver.
 *
 * Beyond the per-option precompute step, this also partitions the list into
 * a `byFirstChar` map so that, when no "empty-prefix" wildcards are
 * present, the resolve-time scan only walks options whose `name` starts
 * with the same char as the current request. For large alias lists (300+
 * entries) this turns an O(N) screen into O(K) where K is the bucket size
 * for the request's first char.
 * @param {Resolver} resolver resolver
 * @param {AliasOption[]} options options
 * @returns {CompiledAliasOptions} compiled options
 */
function compileAliasOptions(resolver, options) {
	if (options.length === 0) return EMPTY_COMPILED_OPTIONS;
	const all = /** @type {CompiledAliasOption[]} */ (
		Array.from({ length: options.length })
	);
	/** @type {Map<number, CompiledAliasOption[]>} */
	const byFirstChar = new Map();
	let hasAnyFirstChar = false;
	for (let i = 0; i < options.length; i++) {
		const item = options[i];
		const name = stripTrailingSeparator(item.name);
		const alias = stripTrailingSeparators(item.alias);
		/** @type {string | null} */
		let absolutePath = null;
		const type = getType(name);
		if (type === PathType.AbsolutePosix || type === PathType.AbsoluteWin) {
			absolutePath = resolver.join(name, "_").slice(0, -1);
		}
		const firstStar = name.indexOf("*");
		/** @type {string | null} */
		let wildcardPrefix = null;
		/** @type {string | null} */
		let wildcardSuffix = null;
		if (firstStar !== -1 && !name.includes("*", firstStar + 1)) {
			wildcardPrefix = name.slice(0, firstStar);
			wildcardSuffix = name.slice(firstStar + 1);
		}
		// firstCharCode: used by `aliasResolveHandler` to quickly skip aliases
		// whose name can't possibly match the current innerRequest. For a plain
		// alias (no wildcard) the first char of the name is also the first char
		// of `nameWithSlash` and of `absolutePath` (since the latter is derived
		// from name via `resolver.join(name, "_")`, which only appends). For a
		// wildcard with a non-empty prefix, the first char of that prefix is
		// also the first char of name. Only the `name === "*"` case (empty
		// wildcard prefix) can match arbitrary first chars — encode that as -1.
		let firstCharCode;
		if (wildcardPrefix !== null && wildcardPrefix.length === 0) {
			firstCharCode = -1;
		} else {
			firstCharCode = name.length > 0 ? name.charCodeAt(0) : -1;
		}
		const compiled = {
			name,
			nameWithSlash: `${name}/`,
			alias,
			onlyModule: Boolean(item.onlyModule),
			absolutePath,
			wildcardPrefix,
			wildcardSuffix,
			firstCharCode,
			arrayAlias: Array.isArray(alias),
		};
		all[i] = compiled;
		if (firstCharCode === -1) {
			hasAnyFirstChar = true;
		} else {
			let bucket = byFirstChar.get(firstCharCode);
			if (bucket === undefined) {
				bucket = [];
				byFirstChar.set(firstCharCode, bucket);
			}
			bucket.push(compiled);
		}
	}
	// Only enable the bucket fast-path when it would actually help. With
	// a single bucket (all aliases share one first char, e.g. a chain of
	// `chain-0 -> chain-1 -> …` rewrites), the resolve-time `Map.get`
	// does no discrimination — every request lands in that one bucket
	// or in nothing — and the lookup is overhead compared to walking
	// `all` with the per-option first-char-code screen. Requiring 2+
	// distinct first chars matches the cases where bucketing has
	// measurable benefit (huge-alias-* / large-alias-list / stack-churn).
	const useBuckets = !hasAnyFirstChar && byFirstChar.size >= 2;
	const onlyFirstChar =
		!hasAnyFirstChar && byFirstChar.size === 1
			? /** @type {number} */ (byFirstChar.keys().next().value)
			: -1;
	return { all, byFirstChar, hasAnyFirstChar, useBuckets, onlyFirstChar };
}

/**
 * Whether rewriting `request` with a wildcard alias would only re-match
 * the alias: the target is inside the name's pattern (`lib/*` to
 * `lib/dist/*`) and the request already has the target's form.
 * @param {CompiledAliasOption} item wildcard alias option
 * @param {string} request request
 * @param {string} alias alias target
 * @returns {boolean} true when the request is already rewritten
 */
const isRewritten = (item, request, alias) => {
	const star = alias.indexOf("*");
	// A constant target that the name also matches would re-match forever
	if (star === -1) return request === alias;
	const prefix = alias.slice(0, star);
	const suffix = alias.slice(star + 1);
	return (
		prefix.startsWith(/** @type {string} */ (item.wildcardPrefix)) &&
		suffix.endsWith(/** @type {string} */ (item.wildcardSuffix)) &&
		request.length >= prefix.length + suffix.length &&
		request.startsWith(prefix) &&
		request.endsWith(suffix)
	);
};

/**
 * Whether a file candidate is a path with an extension appended to a
 * candidate that this alias also matches.
 * @param {CompiledAliasOption} item alias option
 * @param {ResolveRequest} request request
 * @param {ResolveContext} resolveContext resolve context
 * @returns {boolean} true when the candidate can be skipped
 */
const isAppendedCandidate = (item, request, resolveContext) => {
	const { stack } = resolveContext;
	// The stack entry below this "file" step is the "raw-file" step
	const { parent } = /** @type {{ parent?: { path?: unknown } }} */ (
		stack || {}
	);
	if (!parent) return false;
	const { path: base } = parent;
	const { path } = /** @type {{ path: string }} */ (request);
	return (
		typeof base === "string" &&
		base.length < path.length &&
		path.startsWith(base) &&
		item.absolutePath !== null &&
		base.startsWith(item.absolutePath)
	);
};

/** @typedef {(err?: null | Error, result?: null | ResolveRequest) => void} InnerCallback */
/**
 * @param {Resolver} resolver resolver
 * @param {CompiledAliasOptions} options compiled options
 * @param {ResolveStepHook} target target
 * @param {ResolveRequest} request request
 * @param {ResolveContext} resolveContext resolve context
 * @param {InnerCallback} callback callback
 * @returns {void}
 */
function aliasResolveHandler(
	resolver,
	options,
	target,
	request,
	resolveContext,
	callback,
) {
	if (options.all.length === 0) return callback();
	const innerRequest = request.request || request.path;
	if (!innerRequest) return callback();

	// Precompute values used in the inner scan loop so we don't recompute
	// them per option. This is meaningful when `options` has hundreds of
	// entries (e.g. monorepos with generated alias lists) — see the
	// `huge-alias-list` / `huge-alias-miss` benchmarks.
	const innerFirstCharCode = innerRequest.charCodeAt(0);
	const hasRequestString = Boolean(request.request);

	// Dispatch through the first-char-code bucket when it actually
	// narrows the candidate set (`useBuckets` requires 2+ distinct
	// first chars and no empty-prefix wildcard). When the field has
	// only one first-char bucket — e.g. a long chain of `chain-N`
	// aliases that all start with the same char — every request lands
	// in that one bucket or nothing, so `Map.get` is overhead vs. just
	// walking `all` with the per-option char-code screen. Walking
	// `all` also matches the pre-bucketing behavior and keeps the
	// `pathological-deep-stack` allocation profile flat.
	let scan;
	if (options.useBuckets) {
		const bucket = options.byFirstChar.get(innerFirstCharCode);
		if (bucket === undefined) return callback();
		scan = bucket;
	} else {
		// No name can match a request with another first char
		if (
			options.onlyFirstChar !== -1 &&
			options.onlyFirstChar !== innerFirstCharCode
		) {
			return callback();
		}
		scan = options.all;
	}

	/**
	 * @param {CompiledAliasOption} item alias option that matches the request
	 * @param {boolean} matchRequest whether the name matches the request
	 * @param {boolean} matchWildcard whether the name is a wildcard
	 * @param {InnerCallback} callback callback
	 * @returns {void}
	 */
	const processItem = (item, matchRequest, matchWildcard, callback) => {
		const { absolutePath } = item;
		/** @type {boolean} */
		let shouldStop = false;

		/**
		 * @param {Alias} alias alias
		 * @param {(err?: null | Error, result?: null | ResolveRequest) => void} callback callback
		 * @returns {void}
		 */
		const resolveWithAlias = (alias, callback) => {
			if (alias === false) {
				/** @type {ResolveRequest} */
				const ignoreObj = {
					...request,
					path: false,
				};
				if (typeof resolveContext.yield === "function") {
					resolveContext.yield(ignoreObj);
					return callback(null, null);
				}
				return callback(null, ignoreObj);
			}

			let newRequestStr;

			if (
				matchWildcard &&
				innerRequest.startsWith(/** @type {string} */ (item.wildcardPrefix)) &&
				innerRequest.endsWith(/** @type {string} */ (item.wildcardSuffix))
			) {
				const match = innerRequest.slice(
					/** @type {string} */ (item.wildcardPrefix).length,
					innerRequest.length -
						/** @type {string} */ (item.wildcardSuffix).length,
				);
				// Like the plain alias guard below: a request that already
				// has the target's form is not rewritten again.
				const target = /** @type {string} */ (alias);
				if (!isRewritten(item, innerRequest, target)) {
					newRequestStr = target.replace("*", match);
				}
			}

			if (
				matchRequest &&
				innerRequest !== alias &&
				!innerRequest.startsWith(`${alias}/`)
			) {
				/** @type {string} */
				const remainingRequest = innerRequest.slice(item.name.length);
				newRequestStr = alias + remainingRequest;
			}

			if (
				newRequestStr !== undefined &&
				!hasRequestString &&
				// Otherwise the candidate without the extension is not tried
				!resolver.options.enforceExtension &&
				isAppendedCandidate(item, request, resolveContext)
			) {
				// The candidate without the extension is aliased too and
				// tries every extension itself.
				newRequestStr = undefined;
			}

			/** @type {string | undefined} */
			let fileBase;
			if (newRequestStr !== undefined && !hasRequestString) {
				// `path` is a file here: resolve the target from the directory of
				// the alias name, or of the file for a wildcard or relative name.
				fileBase = resolver.dirname(
					absolutePath !== null && item.wildcardPrefix === null
						? item.name
						: /** @type {string} */ (request.path),
				);
				const type = getType(newRequestStr);
				if (
					(type === PathType.Relative ||
						type === PathType.AbsolutePosix ||
						type === PathType.AbsoluteWin) &&
					resolver.join(fileBase, newRequestStr) === request.path
				) {
					// The target is this file
					newRequestStr = undefined;
				}
			}

			if (newRequestStr !== undefined) {
				shouldStop = true;
				/** @type {ResolveRequest} */
				const obj = {
					...request,
					request: newRequestStr,
					fullySpecified: false,
				};
				if (fileBase !== undefined) obj.path = fileBase;
				// Alternatives (extension aliases, extensions, array aliases)
				// often rewrite to the same request: run a failing one once
				const { stack } = resolveContext;
				const tip =
					stack !== undefined &&
					!(stack instanceof Set) &&
					!resolveContext.yield
						? stack
						: undefined;
				const failed = tip !== undefined ? findFailedRequests(tip) : undefined;
				const message = `aliased with mapping '${item.name}': '${alias}' to '${newRequestStr}'`;
				const failure =
					failed !== undefined
						? findFailure(
								failed,
								target.name,
								obj,
								/** @type {StackNode} */ (tip),
							)
						: undefined;
				if (failure !== undefined) {
					/** @type {FailedRequests} */
					(failed).hits.push(...failure.hits);
					if (resolveContext.log) {
						resolveContext.log(`${message} failed before`);
					}
					return failure.error ? callback(failure.error) : callback();
				}
				const hitsBefore = failed !== undefined ? failed.hits.length : 0;
				const untrackedBefore = failed !== undefined ? failed.untracked : 0;
				const tooDeepBefore = failed !== undefined ? failed.tooDeep : 0;
				return resolver.doResolve(
					target,
					obj,
					message,
					resolveContext,
					(err, result) => {
						if (!err && result) return callback(null, result);
						if (
							tip !== undefined &&
							(!err ||
								/** @type {Error & { recursion?: boolean }} */ (err).recursion)
						) {
							const state = getFailedRequests(tip);
							if (state.untracked === untrackedBefore) {
								// Entries this sub-resolve ran into above itself
								const { depth } = tip;
								addFailure(state, target.name, {
									request: obj,
									error: err || undefined,
									hits: state.hits
										.slice(hitsBefore)
										.filter((hit) => hit.depth <= depth),
									depth,
									tooDeep: state.tooDeep !== tooDeepBefore,
								});
							}
						}
						if (err) return callback(err);
						return callback();
					},
				);
			}
			return callback();
		};

		/**
		 * @param {(null | Error)=} err error
		 * @param {(null | ResolveRequest)=} result result
		 * @returns {void}
		 */
		const stoppingCallback = (err, result) => {
			if (err) return callback(err);

			if (result) return callback(null, result);
			// Don't allow other aliasing or raw request
			if (shouldStop) return callback(null, null);
			return callback();
		};

		if (item.arrayAlias) {
			return forEachBail(
				/** @type {string[]} */ (item.alias),
				resolveWithAlias,
				stoppingCallback,
			);
		}
		return resolveWithAlias(item.alias, stoppingCallback);
	};

	// Screen every option in a plain loop: only an option whose name can
	// match pays for a callback, and a sync miss continues the loop
	for (let i = 0; i < scan.length; i++) {
		const item = scan[i];
		const { firstCharCode } = item;
		if (firstCharCode !== -1 && firstCharCode !== innerFirstCharCode) {
			continue;
		}
		// For absolute-name aliases, accept the normalized `absolutePath`
		// as well as `nameWithSlash`, which misses native backslashes
		const { absolutePath } = item;
		const matchRequest =
			innerRequest === item.name ||
			(!item.onlyModule &&
				((hasRequestString && innerRequest.startsWith(item.nameWithSlash)) ||
					(absolutePath !== null && innerRequest.startsWith(absolutePath))));
		const matchWildcard = !item.onlyModule && item.wildcardPrefix !== null;
		if (!matchRequest && !matchWildcard) continue;
		let sync = true;
		let missed = false;
		// Only an option that rewrote nothing misses, and it does so
		// synchronously: a rewrite answers with a result or `null`
		processItem(item, matchRequest, matchWildcard, (err, result) => {
			if (sync && !err && result === undefined) {
				missed = true;
				return;
			}
			callback(err, result);
		});
		sync = false;
		if (!missed) return;
	}
	callback();
}

module.exports.aliasResolveHandler = aliasResolveHandler;
module.exports.compileAliasOptions = compileAliasOptions;
