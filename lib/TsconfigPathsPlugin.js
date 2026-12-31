/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Natsu @xiaoxiaojx
*/

"use strict";

const { aliasResolveHandler, compileAliasOptions } = require("./AliasUtils");
const { modulesInDirectoriesHandler } = require("./ModulesUtils");
const { readJson } = require("./util/fs");
const { getCwd } = require("./util/nodeApi");
const {
	PATH_CACHE_LIMIT,
	PathType,
	getType,
	isSubPath,
} = require("./util/path");
const {
	compileTsconfigFiles,
	includesDirectory,
	includesFile,
} = require("./util/tsconfigFiles");

/** @import Resolver, { JsonObject, ResolveRequest, ResolveContext, ResolveContextYield, ResolveStepHook, Context, FileSystem, TsconfigPathsData, TsconfigPathsMap, TsconfigProject, TsconfigProjects } from "./Resolver.js" */
/** @import { AliasOption, CompiledAliasOptions } from "./AliasUtils.js" */
/** @import { TsconfigOptions } from "./ResolverFactory.js" */

// Sentinel stored in `_contextSelectionCache` for `requestPath`s whose
// scan returned `null` ("no context matched"). Using a non-null marker
// lets the cache-hit path be a single `Map.get()` — we distinguish
// "cached null" from "not cached yet" without a second `has` lookup.
const NULL_CONTEXT = Symbol("NULL_CONTEXT");

/**
 * Per-`TsconfigPathsMap` memoization of `_selectPathsDataForContext`.
 *
 * Real-world builds resolve hundreds of requests per source file (every
 * import in the file), and webpack-style resolvers walk the same
 * `requestPath` (= source-file directory) for each one. Without this
 * cache every resolve re-scans the full `contextList` even though the
 * answer is invariant for a given `(map, requestPath)` pair.
 *
 * The outer key is the `TsconfigPathsMap` itself — rebuilt on every
 * tsconfig change — so a `WeakMap` lets the inner map be collected
 * automatically once the map goes away. The inner Map is keyed by
 * `requestPath` (string); a `Symbol` sentinel stands in for "no
 * matching context" so `Map.get` alone distinguishes the three states
 * (cached data / cached null / not cached).
 * @type {WeakMap<TsconfigPathsMap, Map<string, TsconfigPathsData | typeof NULL_CONTEXT>>}
 */
const _contextSelectionCache = new WeakMap();

/**
 * @typedef {object} TsconfigCompilerOptions
 * @property {string=} baseUrl Base URL for resolving paths
 * @property {{ [key: string]: string[] }=} paths TypeScript paths mapping
 * @property {string=} outDir Directory of the emitted files
 * @property {string=} declarationDir Directory of the emitted declarations
 * @property {string=} pathsBasePath directory of the config file that declares `paths`, used when there is no `baseUrl`
 */

/**
 * @typedef {object} TsconfigReference
 * @property {string} path Path to the referenced project
 */

/**
 * @typedef {object} Tsconfig
 * @property {TsconfigCompilerOptions=} compilerOptions Compiler options
 * @property {string | string[]=} extends Extended configuration paths
 * @property {TsconfigReference[]=} references Project references
 * @property {string[]=} files Files of the project
 * @property {string[]=} include Patterns of the files of the project
 * @property {string[]=} exclude Patterns of the files left out of `include`
 */

/**
 * A referenced project, with the projects it references itself.
 * @typedef {object} ReferencedProject
 * @property {string} context directory of its config file
 * @property {boolean} isDefault whether its config file is the tsconfig.json of the directory
 * @property {Tsconfig=} config its config, `undefined` when it can't be loaded
 * @property {TsconfigPathsData=} data its paths data, `undefined` without `paths` and `baseUrl`
 * @property {ReferencedProject[]} references the projects it references
 */

const DEFAULT_CONFIG_FILE = "tsconfig.json";

const FILES_KEYS = /** @type {("files" | "include" | "exclude")[]} */ ([
	"files",
	"include",
	"exclude",
]);

const OUTPUT_KEYS = /** @type {("outDir" | "declarationDir")[]} */ ([
	"outDir",
	"declarationDir",
]);

const READ_JSON_OPTIONS = { stripComments: true };

const BACKSLASH_RE = /\\/g;
const SEPARATOR_RE = /[/\\]/;
const TRAILING_SEPARATORS_RE = /[/\\]+$/;

/** @type {WeakMap<Resolver, Resolver>} */
const extendsResolvers = new WeakMap();

// Stored for a referenced tsconfig.json or directory that could not be read.
const READ_FAILED = Symbol("READ_FAILED");

/**
 * @typedef {object} BuildInputs
 * @property {Map<string, unknown>} files what each tsconfig.json read parsed to
 * @property {Map<string, string | typeof READ_FAILED>} realPaths real path of each reference directory
 * @property {Map<string, boolean>} isFile whether each extensionless `extends` path is a file
 * @property {Set<string>} withoutPaths directories of the references whose tsconfig.json has a `baseUrl` and no `paths`
 * @property {boolean} cacheable false when an input cannot be checked again
 */

/**
 * What a paths map is built from, by the `fileDependencies` set of the build.
 * A cached map is reused while every input is the same.
 * @type {WeakMap<Set<string>, BuildInputs>}
 */
const inputsByBuild = new WeakMap();

/**
 * @template T
 * @param {BuildInputs} inputs inputs of a build
 * @param {Map<string, T>} map one kind of input
 * @param {string} key path
 * @param {T} value what the build saw
 */
const recordInput = (inputs, map, key, value) => {
	// Seen twice with different results: the map mixes both versions
	if (map.has(key) && map.get(key) !== value) inputs.cacheable = false;
	map.set(key, value);
};

/**
 * @param {Set<string>} fileDependencies file dependencies of a build
 * @param {string} path path of a tsconfig.json
 * @param {unknown} parsed what it parsed to, or `READ_FAILED`
 */
const recordParsedFile = (fileDependencies, path, parsed) => {
	const inputs = inputsByBuild.get(fileDependencies);
	if (inputs !== undefined) recordInput(inputs, inputs.files, path, parsed);
};

// Trailing `/*` or `\*` segment of a tsconfig `paths` mapping (e.g.
// `./src/*` → `./src`). Hoisted so we don't allocate a fresh regex per
// path entry on every tsconfig load — and so the same regex object can be
// reused for the matching `test` + `replace` pair below.
const WILDCARD_TAIL_RE = /[/\\]\*$/;

/**
 * @param {string} pattern Path pattern
 * @returns {number} Length of the prefix
 */
function getPrefixLength(pattern) {
	const prefixLength = pattern.indexOf("*");
	if (prefixLength === -1) {
		return pattern.length;
	}
	return prefixLength;
}

/**
 * Sort path patterns.
 * If a module name can be matched with multiple patterns then pattern with the longest prefix will be picked.
 * @param {string[]} arr Array of path patterns
 * @returns {string[]} Array of path patterns sorted by longest prefix
 */
function sortByLongestPrefix(arr) {
	return [...arr].sort((a, b) => getPrefixLength(b) - getPrefixLength(a));
}

/**
 * @param {unknown} value value
 * @returns {value is Record<string, unknown>} whether `value` is a plain object
 */
const isObject = (value) =>
	typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * @param {unknown} value value
 * @returns {boolean} whether `value` is an array of strings
 */
const isStringArray = (value) =>
	Array.isArray(value) && value.every((item) => typeof item === "string");

/**
 * @param {unknown} value value
 * @returns {boolean} whether `value` is valid `compilerOptions`
 */
const isValidCompilerOptions = (value) => {
	if (!isObject(value)) return false;
	const { baseUrl, paths } = value;
	if (baseUrl !== undefined && typeof baseUrl !== "string") return false;
	if (paths === undefined) return true;
	if (!isObject(paths)) return false;
	for (const key of Object.keys(paths)) {
		if (!isStringArray(paths[key])) return false;
	}
	return true;
};

/**
 * Drops the values whose type tsc would reject, so a broken tsconfig.json
 * fails like a missing setting instead of throwing.
 * @param {unknown} parsed parsed tsconfig.json
 * @returns {Tsconfig} the config with valid values only
 */
function normalizeTsconfig(parsed) {
	if (!isObject(parsed)) return {};
	const { extends: extendsValue, compilerOptions, references } = parsed;
	const validExtends =
		extendsValue === undefined ||
		typeof extendsValue === "string" ||
		isStringArray(extendsValue);
	const validReferences =
		references === undefined ||
		(Array.isArray(references) &&
			references.every((ref) => isObject(ref) && typeof ref.path === "string"));
	const validCompilerOptions =
		compilerOptions === undefined || isValidCompilerOptions(compilerOptions);
	if (validExtends && validReferences && validCompilerOptions) {
		return /** @type {Tsconfig} */ (parsed);
	}
	/** @type {Record<string, unknown>} */
	const config = { ...parsed };
	// Invalid values are deleted, not set to `undefined`, which would
	// override a value inherited through `extends`
	if (!validExtends) {
		if (Array.isArray(extendsValue)) {
			config.extends = extendsValue.filter((item) => typeof item === "string");
		} else {
			delete config.extends;
		}
	}
	if (!validReferences) {
		if (Array.isArray(references)) {
			config.references = references.filter(
				(ref) => isObject(ref) && typeof ref.path === "string",
			);
		} else {
			delete config.references;
		}
	}
	if (!validCompilerOptions) {
		if (isObject(compilerOptions)) {
			/** @type {Record<string, unknown>} */
			const options = { ...compilerOptions };
			if (typeof options.baseUrl !== "string") delete options.baseUrl;
			const { paths } = options;
			if (isObject(paths)) {
				/** @type {Record<string, string[]>} */
				// No prototype, so a "__proto__" pattern stays an own key
				const validPaths = Object.create(null);
				for (const key of Object.keys(paths)) {
					const mappings = paths[key];
					if (Array.isArray(mappings)) {
						validPaths[key] = mappings.filter(
							(item) => typeof item === "string",
						);
					}
				}
				options.paths = validPaths;
			} else {
				delete options.paths;
			}
			config.compilerOptions = options;
		} else {
			delete config.compilerOptions;
		}
	}
	return /** @type {Tsconfig} */ (config);
}

/**
 * Merge two tsconfig objects
 * @param {Tsconfig | null} base base config
 * @param {Tsconfig | null} config config to merge
 * @returns {Tsconfig} merged config
 */
function mergeTsconfigs(base, config) {
	base = base || {};
	config = config || {};

	return {
		...base,
		...config,
		compilerOptions: {
			.../** @type {TsconfigCompilerOptions} */ (base.compilerOptions),
			.../** @type {TsconfigCompilerOptions} */ (config.compilerOptions),
		},
	};
}

/**
 * Substitute ${configDir} template variable in path
 * @param {string} pathValue the path value
 * @param {string} configDir the config directory
 * @returns {string} the path with substituted template
 */
function substituteConfigDir(pathValue, configDir) {
	// eslint-disable-next-line no-template-curly-in-string
	if (!pathValue.includes("${configDir}")) return pathValue;
	return pathValue.replace(/\$\{configDir\}/g, configDir);
}

/**
 * Convert tsconfig paths to resolver options
 * @param {string} configDir Config file directory
 * @param {{ [key: string]: string[] }} paths TypeScript paths mapping
 * @param {Resolver} resolver resolver instance
 * @param {string=} baseUrl Base URL for resolving paths (relative to configDir)
 * @param {string=} pathsBasePath directory of the config file that declares `paths` (defaults to configDir)
 * @returns {TsconfigPathsData} the resolver options
 */
function tsconfigPathsToResolveOptions(
	configDir,
	paths,
	resolver,
	baseUrl,
	pathsBasePath = configDir,
) {
	// Substitute ${configDir} in baseUrl
	if (baseUrl) baseUrl = substituteConfigDir(baseUrl, configDir);

	// Calculate absolute base URL. Without baseUrl, tsc resolves `paths`
	// relative to the config file that declares them. An empty baseUrl is
	// still a baseUrl: the directory of the config file.
	const absoluteBaseUrl =
		baseUrl === undefined ? pathsBasePath : resolver.join(configDir, baseUrl);

	/** @type {string[]} */
	const sortedKeys = sortByLongestPrefix(Object.keys(paths));
	/** @type {AliasOption[]} */
	const alias = [];
	/** @type {string[]} */
	const modules = [];
	/** @type {string[] | undefined} */
	let patterns;

	for (const pattern of sortedKeys) {
		const mappings = paths[pattern];
		// Substitute ${configDir} in path mappings
		const absolutePaths = mappings.map((mapping) => {
			const substituted = substituteConfigDir(mapping, configDir);
			return resolver.join(absoluteBaseUrl, substituted);
		});

		if (absolutePaths.length > 0) {
			if (pattern === "*") {
				// Pull `dir/*` entries directly into `modules` with their
				// trailing wildcard stripped. Anything else, as `dir/*/index`,
				// needs the whole patterns. The
				// previous `.map(...).filter(Boolean)` form allocated two
				// throwaway arrays plus a spread iterator per `*` mapping.
				for (let j = 0; j < absolutePaths.length; j++) {
					const dir = absolutePaths[j];
					if (WILDCARD_TAIL_RE.test(dir)) {
						modules.push(dir.replace(WILDCARD_TAIL_RE, ""));
					} else {
						patterns = absolutePaths;
					}
				}
			} else {
				alias.push({ name: pattern, alias: absolutePaths });
			}
		}
	}

	if (baseUrl !== undefined && !modules.includes(absoluteBaseUrl)) {
		modules.push(absoluteBaseUrl);
		if (patterns !== undefined) {
			patterns = [...patterns, resolver.join(absoluteBaseUrl, "*")];
		}
	}

	return {
		alias: compileAliasOptions(resolver, alias),
		modules,
		patterns,
	};
}

/**
 * Get the base context for the current project
 * @param {string} context the context
 * @param {Resolver} resolver resolver instance
 * @param {string=} baseUrl base URL for resolving paths
 * @returns {string} the base context
 */
function getAbsoluteBaseUrl(context, resolver, baseUrl) {
	return !baseUrl ? context : resolver.join(context, baseUrl);
}

/**
 * A directory reached through a symlink also counts under the symlink path (as
 * with `symlinks: false`). Repeated for nested symlinks; each symlink is applied
 * once per key, and the keys added are capped so that symlink cycles stay small.
 * @template T
 * @param {{ [directory: string]: T }} byDirectory values by real directory, extended in place
 * @param {[string, string | typeof READ_FAILED][]} realPaths real paths by path
 * @returns {void}
 */
function addSymlinkPaths(byDirectory, realPaths) {
	/** @type {Map<string, Set<number>>} */
	const usedLinks = new Map();
	let budget = (Object.keys(byDirectory).length + 1) * realPaths.length;
	let added = true;
	for (let pass = 0; added && pass < realPaths.length; pass++) {
		added = false;
		for (let link = 0; link < realPaths.length; link++) {
			const [dir, realDir] = realPaths[link];
			if (realDir === READ_FAILED || realDir === dir) continue;
			for (const key of Object.keys(byDirectory)) {
				const rest = key.slice(realDir.length);
				const used = usedLinks.get(key);
				if (
					key.startsWith(realDir) &&
					(rest === "" || rest[0] === "/" || rest[0] === "\\") &&
					byDirectory[dir + rest] === undefined &&
					(used === undefined || !used.has(link)) &&
					budget-- > 0
				) {
					byDirectory[dir + rest] = byDirectory[key];
					usedLinks.set(dir + rest, new Set(used).add(link));
					added = true;
				}
			}
		}
	}
}

/**
 * @param {string} requestPath a directory
 * @param {string[]} contextList directories of the configs
 * @returns {string | null} the innermost directory that contains it
 */
function findContext(requestPath, contextList) {
	let longestMatchContext = null;
	let longestMatchLength = 0;
	for (let i = 0; i < contextList.length; i++) {
		const context = contextList[i];
		if (context === requestPath) return context;
		// Cheap integer-compare gate first: a context can only beat the
		// current longest match if its own length is strictly greater.
		// Skipping `isSubPath` (a `startsWith` + char-code probe) when the
		// length already disqualifies the candidate avoids the per-resolve
		// scan over every shorter context.
		if (
			context.length > longestMatchLength &&
			isSubPath(context, requestPath)
		) {
			longestMatchContext = context;
			longestMatchLength = context.length;
		}
	}
	return longestMatchContext;
}

/**
 * @param {[string, string | typeof READ_FAILED][]} realPaths real paths by path
 * @returns {[string, string][]} the symlinked directories with their real paths
 */
function collectLinks(realPaths) {
	return /** @type {[string, string][]} */ (
		realPaths.filter(([dir, real]) => real !== READ_FAILED && real !== dir)
	);
}

/**
 * The symlink may be a parent directory, which has other directories too.
 * @param {Resolver} resolver the resolver
 * @param {string} dir a symlinked directory
 * @param {string} real its real path
 * @returns {[string, string] | undefined} the parent and its real path if it is symlinked
 */
function getLinkedParent(resolver, dir, real) {
	const parent = resolver.dirname(dir);
	const realParent = resolver.dirname(real);
	return parent !== realParent &&
		dir.slice(parent.length) === real.slice(realParent.length)
		? [parent, realParent]
		: undefined;
}

/**
 * @param {string} context directory of the main config
 * @param {[string, string | typeof READ_FAILED][]} realPaths real paths by path
 * @returns {string} its real path when known
 */
function getRealContext(context, realPaths) {
	const link = collectLinks(realPaths).find(([dir]) => dir === context);
	return link === undefined ? context : link[1];
}

/**
 * @param {string} directory a directory
 * @param {string} file a file
 * @returns {boolean} whether the file is directly in the directory
 */
function isInDirectory(directory, file) {
	return (
		isSubPath(directory, file) &&
		!SEPARATOR_RE.test(
			file.slice(directory.replace(TRAILING_SEPARATORS_RE, "").length + 1),
		)
	);
}

/**
 * A cheap check that avoids compiling the patterns of common setups.
 * @param {ReferencedProject} project a project
 * @returns {boolean} whether it may include something outside of its directory
 */
function mayIncludeOutside({ context, config }) {
	for (const key of /** @type {("files" | "include")[]} */ ([
		"files",
		"include",
	])) {
		const patterns = config && config[key];
		if (!Array.isArray(patterns)) continue;
		for (const pattern of patterns) {
			if (
				typeof pattern === "string" &&
				(pattern.includes("..") ||
					(getType(pattern) !== PathType.Normal &&
						!pattern.startsWith("./") &&
						pattern !== context &&
						!isSubPath(context, pattern)))
			) {
				return true;
			}
		}
	}
	return false;
}

/**
 * Collect the configs that are chosen by the files they include: references
 * that name a config file, since several can share a directory, and configs that
 * include something outside of their directory.
 * @param {Resolver} resolver resolver instance
 * @param {ReferencedProject} main the main project, with its references
 * @param {[string, string | typeof READ_FAILED][]} realPaths real paths by path
 * @returns {TsconfigProjects | undefined} the configs, `undefined` without any
 */
function collectProjects(resolver, main, realPaths) {
	/** @type {{ [context: string]: TsconfigProject[] }} */
	const byContext = {};
	/** @type {TsconfigProject[]} */
	const outside = [];
	// A set also iterates what is added on the way
	const projects = new Set([main]);
	let needed = false;
	for (const project of projects) {
		for (const reference of project.references) projects.add(reference);
		if (
			project !== main &&
			project.data !== undefined &&
			(!project.isDefault || mayIncludeOutside(project))
		) {
			needed = true;
		}
	}
	if (!needed) return undefined;

	let perFile = false;
	// References have real paths, so the main config joins the ones beside it
	const mainContext = getRealContext(main.context, realPaths);
	for (const project of projects) {
		const { context, config, data, isDefault } = project;
		if (config === undefined) continue;
		const files = compileTsconfigFiles(resolver, context, config);
		const key = project === main ? mainContext : context;
		const list = (byContext[key] = byContext[key] || []);
		if (files.perFile) perFile = true;
		if (isDefault) {
			// Its data applies to its directory anyway
			list.unshift({ files, data: undefined });
		} else {
			list.push({ files, data });
		}
		if (files.outside && project !== main && data !== undefined) {
			outside.push({ files, data });
		}
	}

	addSymlinkPaths(byContext, realPaths);
	return {
		byDirectory: Object.keys(byContext)
			.sort((a, b) => b.length - a.length)
			.map((context) => ({ context, projects: byContext[context] })),
		outside,
		links: collectLinks(realPaths),
		perFile,
	};
}

/**
 * @param {TsconfigProjects} projects the configs
 * @param {string} directory directory of the request
 * @param {string | null} context the directory whose data applies anyway
 * @param {string | undefined} file file of the request when known
 * @returns {TsconfigProject | undefined} the config that includes the file, or the directory without a file
 */
function findProject(projects, directory, context, file) {
	for (const { context: configDir, projects: list } of projects.byDirectory) {
		// A config of an inner directory comes first
		if (context !== null && configDir.length < context.length) break;
		if (configDir !== directory && !isSubPath(configDir, directory)) continue;
		// `configDir` can be a symlink to the root
		const { length } = configDir.replace(TRAILING_SEPARATORS_RE, "");
		const found = list.find(({ files }) =>
			file === undefined
				? includesDirectory(files, files.root + directory.slice(length))
				: includesFile(files, files.root + file.slice(length)),
		);
		if (found !== undefined) return found;
	}
	if (projects.outside.length === 0) return undefined;
	const path = file === undefined ? directory : file;
	const paths = [path];
	for (const [link, real] of projects.links) {
		if (link === path || isSubPath(link, path)) {
			paths.push(real + path.slice(link.length));
		}
	}
	return projects.outside.find(({ files }) =>
		paths.some((path) =>
			file === undefined
				? includesDirectory(files, path)
				: includesFile(files, path),
		),
	);
}

/**
 * @param {TsconfigPathsData | undefined} data paths data
 * @param {string} request a module request
 * @returns {boolean} whether an alias of the data or of its fallbacks matches
 */
function hasMatchingAlias(data, request) {
	for (; data !== undefined; data = data.fallback) {
		for (const item of data.alias.all) {
			if (
				item.wildcardPrefix === null
					? request === item.name || request.startsWith(item.nameWithSlash)
					: request.startsWith(item.wildcardPrefix) &&
						request.endsWith(/** @type {string} */ (item.wildcardSuffix))
			) {
				return true;
			}
		}
	}
	return false;
}

/**
 * Results found before `raw-module`, which finds them again, by the `yield` of
 * the resolve.
 * @type {WeakMap<ResolveContextYield, Set<string>>}
 */
const _yieldedEarly = new WeakMap();

/**
 * @param {ResolveRequest} result result
 * @returns {string} a key for the result
 */
const getResultKey = ({ path, query, fragment }) =>
	`${path}${query}${fragment}`;

/** @type {WeakMap<TsconfigPathsData, CompiledAliasOptions>} */
const _modulesAliasCache = new WeakMap();

/** @type {WeakMap<TsconfigPathsData, CompiledAliasOptions | null>} */
const _chainAliasCache = new WeakMap();

/**
 * @param {Resolver} resolver resolver instance
 * @param {TsconfigPathsData} data paths data
 * @returns {string[]} the targets of its `*` path and `baseUrl`
 */
const getPatterns = (resolver, { modules, patterns }) =>
	patterns || modules.map((dir) => resolver.join(dir, "*"));

/**
 * The `*` path and `baseUrl` as an alias, to try them before the fallback.
 * @param {Resolver} resolver resolver instance
 * @param {TsconfigPathsData} data paths data
 * @returns {CompiledAliasOptions} an alias for every module request
 */
function getModulesAlias(resolver, data) {
	let alias = _modulesAliasCache.get(data);
	if (alias === undefined) {
		alias = compileAliasOptions(resolver, [
			{ name: "*", alias: getPatterns(resolver, data) },
		]);
		_modulesAliasCache.set(data, alias);
	}
	return alias;
}

/**
 * @param {Resolver} resolver resolver instance
 * @param {TsconfigPathsData} data paths data
 * @returns {CompiledAliasOptions | null} an alias for the `*` paths of the data and its fallbacks, null when directories are enough
 */
function getChainAlias(resolver, data) {
	let alias = _chainAliasCache.get(data);
	if (alias === undefined) {
		/** @type {string[]} */
		const targets = [];
		let needed = false;
		/** @type {TsconfigPathsData | undefined} */
		let item = data;
		for (; item !== undefined; item = item.fallback) {
			if (item.patterns !== undefined) needed = true;
			targets.push(...getPatterns(resolver, item));
		}
		alias = needed
			? compileAliasOptions(resolver, [{ name: "*", alias: targets }])
			: null;
		_chainAliasCache.set(data, alias);
	}
	return alias;
}

/**
 * @param {Resolver} resolver resolver instance
 * @param {ReferencedProject} project the main project, with its references
 * @param {{ [baseUrl: string]: TsconfigPathsData }} refs references map
 * @param {Set<string>} fileDependencies file dependencies
 * @param {[string, string | typeof READ_FAILED][]} realPaths real paths by path
 * @param {Set<string>} withoutPaths directories whose tsconfig.json has a `baseUrl` and no `paths`
 * @returns {TsconfigPathsMap} the tsconfig paths map
 */
function buildTsconfigPathsMap(
	resolver,
	project,
	refs,
	fileDependencies,
	realPaths,
	withoutPaths,
) {
	const main = /** @type {TsconfigPathsData} */ (project.data);
	const mainContext = project.context;
	const allContexts = /** @type {{ [context: string]: TsconfigPathsData }} */ ({
		[mainContext]: main,
		...refs,
	});
	// Precompute the key list once per tsconfig load. `_selectPathsDataForContext`
	// runs per resolve and otherwise would call `Object.entries(allContexts)`
	// each time, allocating a fresh [key, value][] array.
	const contextList = Object.keys(allContexts);
	// What applied to a directory whose config has only a `baseUrl` stays as the
	// fallback
	if (withoutPaths.size > 0) {
		// References have real paths, unlike the main config
		const contexts = {
			[getRealContext(mainContext, realPaths)]: main,
			...allContexts,
		};
		const list = Object.keys(contexts);
		for (const context of withoutPaths) {
			const outer = findContext(
				context,
				list.filter((item) => item !== context),
			);
			if (outer !== null && contexts[outer] !== contexts[context]) {
				contexts[context].fallback = contexts[outer];
			}
		}
	}
	return {
		main,
		mainContext,
		refs,
		allContexts,
		contextList,
		projects: collectProjects(resolver, project, realPaths),
		fileDependencies,
	};
}

module.exports = class TsconfigPathsPlugin {
	/**
	 * @param {true | string | TsconfigOptions} configFileOrOptions tsconfig file path or options object
	 * @param {boolean=} useIssuer whether results may depend on `context.issuer`, which needs caches that keep it apart
	 */
	constructor(configFileOrOptions, useIssuer = false) {
		/** @type {boolean} */
		this.useIssuer = useIssuer;
		if (
			typeof configFileOrOptions === "object" &&
			configFileOrOptions !== null
		) {
			// Options object format
			const { configFile } = configFileOrOptions;
			/** @type {boolean} */
			this.isAutoConfigFile = typeof configFile !== "string";
			/** @type {string} */
			this.configFile = this.isAutoConfigFile
				? DEFAULT_CONFIG_FILE
				: /** @type {string} */ (configFile);
			/** @type {string[] | "auto"} */
			if (Array.isArray(configFileOrOptions.references)) {
				/** @type {TsconfigReference[] | "auto"} */
				this.references = configFileOrOptions.references.map((ref) => ({
					path: ref,
				}));
			} else if (configFileOrOptions.references === "auto") {
				this.references = "auto";
			} else {
				this.references = [];
			}
			/** @type {string | undefined} */
			this.baseUrl = configFileOrOptions.baseUrl;
		} else {
			/** @type {boolean} */
			this.isAutoConfigFile = configFileOrOptions === true;
			/** @type {string} */
			this.configFile = this.isAutoConfigFile
				? DEFAULT_CONFIG_FILE
				: /** @type {string} */ (configFileOrOptions);
			/** @type {TsconfigReference[] | "auto"} */
			this.references = [];
			/** @type {string | undefined} */
			this.baseUrl = undefined;
		}
		/**
		 * Paths maps by the parsed tsconfig.json they were built from; a cached
		 * file system hands back the same object until the file changes.
		 * @type {WeakMap<JsonObject, { configPath: string, map: TsconfigPathsMap, files: [string, unknown][], realPaths: [string, string | typeof READ_FAILED][], isFile: [string, boolean][] }>}
		 */
		this._pathsMapCache = new WeakMap();
	}

	/**
	 * @param {Resolver} resolver the resolver
	 * @returns {void}
	 */
	apply(resolver) {
		const aliasTarget = resolver.ensureHook("internal-resolve");
		const moduleTarget = resolver.ensureHook("module");

		resolver
			.getHook("raw-resolve")
			.tapAsync("TsconfigPathsPlugin", (request, resolveContext, callback) => {
				this._getTsconfigPathsMap(
					resolver,
					request,
					resolveContext,
					(err, tsconfigPathsMap) => {
						if (err) return callback(err);
						if (!tsconfigPathsMap) return callback();

						const selectedData = this._selectPathsDataForContext(
							request.path,
							tsconfigPathsMap,
							request.context,
						);

						if (!selectedData) return callback();

						this._resolvePaths(
							resolver,
							aliasTarget,
							selectedData,
							request,
							resolveContext,
							callback,
						);
					},
				);
			});

		resolver
			.getHook("raw-module")
			.tapAsync("TsconfigPathsPlugin", (request, resolveContext, callback) => {
				this._getTsconfigPathsMap(
					resolver,
					request,
					resolveContext,
					(err, tsconfigPathsMap) => {
						if (err) return callback(err);
						if (!tsconfigPathsMap) return callback();

						const selectedData = this._selectPathsDataForContext(
							request.path,
							tsconfigPathsMap,
							request.context,
						);

						if (!selectedData) return callback();

						const { yield: yield_ } = resolveContext;
						const yielded = yield_ && _yieldedEarly.get(yield_);
						const context = yielded
							? {
									...resolveContext,
									yield: (/** @type {ResolveRequest} */ result) => {
										if (yielded.has(getResultKey(result))) return;
										/** @type {ResolveContextYield} */ (yield_)(result);
									},
								}
							: resolveContext;
						const chainAlias = getChainAlias(resolver, selectedData);
						if (chainAlias !== null) {
							return aliasResolveHandler(
								resolver,
								chainAlias,
								aliasTarget,
								request,
								context,
								(err, result) => {
									if (err) return callback(err);
									// Other plugins go on when no target exists
									callback(null, result || undefined);
								},
							);
						}
						let { modules, fallback } = selectedData;
						for (; fallback; { fallback } = fallback) {
							modules = [...modules, ...fallback.modules];
						}
						// The directories are absolute, so there is no ancestor to try
						modulesInDirectoriesHandler(
							resolver,
							modules,
							moduleTarget,
							request,
							context,
							callback,
						);
					},
				);
			});
	}

	/**
	 * Try the aliases of the paths data, then the ones of its fallback
	 * @param {Resolver} resolver the resolver
	 * @param {ResolveStepHook} target target
	 * @param {TsconfigPathsData} data paths data
	 * @param {ResolveRequest} request the request
	 * @param {ResolveContext} resolveContext the resolve context
	 * @param {(err?: null | Error, result?: null | ResolveRequest) => void} callback the callback
	 * @returns {void}
	 */
	_resolvePaths(resolver, target, data, request, resolveContext, callback) {
		const { alias, modules, patterns, fallback } = data;
		aliasResolveHandler(
			resolver,
			alias,
			target,
			request,
			resolveContext,
			(err, result) => {
				if (err) return callback(err);
				if (result) return callback(null, result);
				// https://github.com/webpack/webpack/issues/20944
				// Unlike resolve.alias, tsconfig paths should fall through
				// when a pattern matches but the mapped path does not exist
				// (matching TypeScript's native resolution behavior).
				if (!fallback) return callback();
				/**
				 * @param {(null | Error)=} err error
				 * @param {(null | ResolveRequest)=} result result
				 * @returns {void}
				 */
				const tryFallback = (err, result) => {
					if (err) return callback(err);
					if (result) return callback(null, result);
					this._resolvePaths(
						resolver,
						target,
						fallback,
						request,
						resolveContext,
						callback,
					);
				};
				// `raw-module`, which tries the `*` path and `baseUrl`, comes after
				// the aliases of the fallback, so try them here when one matches
				if (
					!request.module ||
					(modules.length === 0 && patterns === undefined) ||
					!hasMatchingAlias(fallback, /** @type {string} */ (request.request))
				) {
					return tryFallback();
				}
				const { yield: yield_ } = resolveContext;
				let context = resolveContext;
				if (yield_) {
					const yielded = _yieldedEarly.get(yield_) || new Set();
					_yieldedEarly.set(yield_, yielded);
					context = {
						...resolveContext,
						yield: (result) => {
							yielded.add(getResultKey(result));
							yield_(result);
						},
					};
				}
				aliasResolveHandler(
					resolver,
					getModulesAlias(resolver, data),
					target,
					request,
					context,
					tryFallback,
				);
			},
		);
	}

	/**
	 * Get TsconfigPathsMap for the request (with caching)
	 * @param {Resolver} resolver the resolver
	 * @param {ResolveRequest} request the request
	 * @param {ResolveContext} resolveContext the resolve context
	 * @param {(err: Error | null, result?: TsconfigPathsMap | null) => void} callback the callback
	 * @returns {void}
	 */
	_getTsconfigPathsMap(resolver, request, resolveContext, callback) {
		if (typeof request.tsconfigPathsMap !== "undefined") {
			const cached = request.tsconfigPathsMap;
			if (!cached) return callback(null, null);
			if (resolveContext.fileDependencies) {
				for (const fileDependency of cached.fileDependencies) {
					resolveContext.fileDependencies.add(fileDependency);
				}
			}
			return callback(null, cached);
		}

		const base = request.path || getCwd();
		if (base === undefined) {
			return callback(
				new Error(
					"The 'tsconfig' option needs a request path in an environment without a working directory",
				),
			);
		}

		if (this.isAutoConfigFile) {
			this._findTsconfigUpward(resolver, base, (err, result) => {
				if (err) {
					request.tsconfigPathsMap = null;
					return callback(err);
				}
				if (!result) {
					request.tsconfigPathsMap = null;
					return callback(null, null);
				}
				const map = /** @type {TsconfigPathsMap} */ (result);
				request.tsconfigPathsMap = map;
				if (resolveContext.fileDependencies) {
					for (const fileDependency of map.fileDependencies) {
						resolveContext.fileDependencies.add(fileDependency);
					}
				}
				callback(null, map);
			});
			return;
		}

		const absTsconfigPath = resolver.join(base, this.configFile);
		this._loadTsconfigPathsMap(resolver, absTsconfigPath, (err, result) => {
			if (err) {
				request.tsconfigPathsMap = null;
				return callback(err);
			}

			const map = /** @type {TsconfigPathsMap} */ (result);
			request.tsconfigPathsMap = map;
			if (resolveContext.fileDependencies) {
				for (const fileDependency of map.fileDependencies) {
					resolveContext.fileDependencies.add(fileDependency);
				}
			}
			callback(null, map);
		});
	}

	/**
	 * Walk up from startDir to the filesystem root looking for tsconfig.json.
	 * Like TypeScript's own `findConfigFile` / `forEachAncestorDirectory`.
	 * @param {Resolver} resolver the resolver
	 * @param {string} startDir the directory to start searching from
	 * @param {(err: Error | null, result?: TsconfigPathsMap | null) => void} callback the callback
	 * @returns {void}
	 */
	_findTsconfigUpward(resolver, startDir, callback) {
		const { fileSystem } = resolver;
		const configFileName = this.configFile;

		/**
		 * @param {string} dir current directory
		 * @returns {void}
		 */
		const check = (dir) => {
			const candidate = resolver.join(dir, configFileName);
			fileSystem.stat(candidate, (statErr) => {
				if (!statErr) {
					// Found — load it
					this._loadTsconfigPathsMap(resolver, candidate, (loadErr, result) => {
						if (loadErr) {
							// Auto mode: soft-fail silently.
							return callback(null, null);
						}
						callback(null, result);
					});
					return;
				}
				// Not found — move to parent
				const parentDir = resolver.dirname(dir);
				if (parentDir === dir) {
					// Reached filesystem root, no tsconfig.json found
					return callback(null, null);
				}
				check(parentDir);
			});
		};

		check(startDir);
	}

	/**
	 * Load tsconfig.json and build complete TsconfigPathsMap
	 * Includes main project paths and all referenced projects
	 * @param {Resolver} resolver the resolver
	 * @param {string} absTsconfigPath absolute path to tsconfig.json
	 * @param {(err: Error | null, result?: TsconfigPathsMap) => void} callback the callback
	 * @returns {void}
	 */
	_loadTsconfigPathsMap(resolver, absTsconfigPath, callback) {
		readJson(
			resolver.fileSystem,
			absTsconfigPath,
			READ_JSON_OPTIONS,
			(err, parsed) => {
				if (err) return callback(/** @type {Error} */ (err));
				// `true` and other primitives are valid JSON but can't be WeakMap keys
				const cacheKey =
					typeof parsed === "object" && parsed !== null ? parsed : undefined;
				const cached = cacheKey && this._pathsMapCache.get(cacheKey);
				const build = () => {
					this._buildTsconfigPathsMap(
						resolver,
						absTsconfigPath,
						/** @type {JsonObject} */ (parsed),
						(buildErr, map, inputs) => {
							if (buildErr) return callback(buildErr);
							if (cacheKey && inputs && inputs.cacheable) {
								// Listed once here, not on every resolve that checks them
								this._pathsMapCache.set(cacheKey, {
									configPath: absTsconfigPath,
									map: /** @type {TsconfigPathsMap} */ (map),
									files: [...inputs.files],
									realPaths: [...inputs.realPaths],
									isFile: [...inputs.isFile],
								});
							}
							callback(null, map);
						},
					);
				};
				if (!cached || cached.configPath !== absTsconfigPath) return build();
				const { map, files, realPaths, isFile } = cached;
				const { fileSystem } = resolver;
				let i = 0;
				let j = 0;
				let k = 0;
				// The other inputs of the build (`extends`, references) must be
				// unchanged too; a cached file system returns the same objects.
				const next = () => {
					if (k < isFile.length) {
						const [path, before] = isFile[k++];
						return fileSystem.stat(path, (statErr, stats) => {
							if (Boolean(!statErr && stats && stats.isFile()) !== before) {
								return build();
							}
							next();
						});
					}
					if (j < realPaths.length) {
						const [dir, before] = realPaths[j++];
						return /** @type {NonNullable<FileSystem["realpath"]>} */ (
							fileSystem.realpath
						)(dir, (realErr, realDir) => {
							if ((realErr ? READ_FAILED : String(realDir)) !== before) {
								return build();
							}
							next();
						});
					}
					if (i === files.length) return callback(null, map);
					const [path, before] = files[i++];
					readJson(fileSystem, path, READ_JSON_OPTIONS, (readErr, current) => {
						if ((readErr ? READ_FAILED : current) !== before) return build();
						next();
					});
				};
				next();
			},
		);
	}

	/**
	 * Build the TsconfigPathsMap of a tsconfig.json, with its referenced projects.
	 * Also passes the other inputs it was built from, for the cache.
	 * @param {Resolver} resolver the resolver
	 * @param {string} absTsconfigPath absolute path to tsconfig.json
	 * @param {JsonObject} parsed the parsed tsconfig.json
	 * @param {(err: Error | null, result?: TsconfigPathsMap, inputs?: BuildInputs) => void} callback the callback
	 * @returns {void}
	 */
	_buildTsconfigPathsMap(resolver, absTsconfigPath, parsed, callback) {
		/** @type {Set<string>} */
		const fileDependencies = new Set();
		/** @type {BuildInputs} */
		const inputs = {
			files: new Map(),
			realPaths: new Map(),
			isFile: new Map(),
			withoutPaths: new Set(),
			cacheable: true,
		};
		inputsByBuild.set(fileDependencies, inputs);
		/**
		 * @param {{ [baseUrl: string]: TsconfigPathsData }} refs references
		 * @param {ReferencedProject} project the main project
		 * @returns {void}
		 */
		const build = (refs, project) => {
			const realPaths = [...inputs.realPaths];
			const withoutPaths = new Set(
				[...inputs.withoutPaths].filter((context) => refs[context]),
			);
			addSymlinkPaths(refs, realPaths);
			callback(
				null,
				buildTsconfigPathsMap(
					resolver,
					project,
					refs,
					fileDependencies,
					realPaths,
					withoutPaths,
				),
				inputs,
			);
		};
		/**
		 * @param {{ [baseUrl: string]: TsconfigPathsData }} refs references
		 * @param {ReferencedProject} project the main project
		 * @returns {void}
		 */
		const done = (refs, project) => {
			inputs.files.delete(absTsconfigPath);
			const links = collectLinks([...inputs.realPaths]);
			if (links.length === 0) return build(refs, project);
			const seen = new Set(inputs.realPaths.keys());
			let pending = 1;
			const finish = () => {
				if (--pending === 0) build(refs, project);
			};
			/**
			 * @param {string} dir a directory
			 * @param {string=} expected its real path when a symlink is further up
			 * @returns {void}
			 */
			const readRealPath = (dir, expected) => {
				if (seen.has(dir)) return;
				seen.add(dir);
				pending++;
				/** @type {NonNullable<FileSystem["realpath"]>} */
				(resolver.fileSystem.realpath)(dir, (err, result) => {
					const real = err ? READ_FAILED : String(result);
					recordInput(inputs, inputs.realPaths, dir, real);
					if (real === expected) {
						const parent = getLinkedParent(resolver, dir, expected);
						if (parent) readRealPath(parent[0], parent[1]);
					}
					finish();
				});
			};
			// References have real paths, so the main config needs its own to be
			// compared with them
			readRealPath(project.context);
			for (const [dir, real] of links) {
				const parent = getLinkedParent(resolver, dir, real);
				if (parent) readRealPath(parent[0], parent[1]);
			}
			finish();
		};

		this._expandTsconfig(
			resolver,
			absTsconfigPath,
			parsed,
			fileDependencies,
			new Set([absTsconfigPath]),
			(err, config) => {
				if (err) return callback(err);

				const cfg = /** @type {Tsconfig} */ (config);
				const compilerOptions = cfg.compilerOptions || {};
				const mainContext = resolver.dirname(absTsconfigPath);

				const baseUrl =
					this.baseUrl !== undefined ? this.baseUrl : compilerOptions.baseUrl;

				const main = tsconfigPathsToResolveOptions(
					mainContext,
					compilerOptions.paths || {},
					resolver,
					baseUrl,
					compilerOptions.pathsBasePath,
				);
				/** @type {ReferencedProject} */
				const project = {
					context: mainContext,
					isDefault: true,
					config: cfg,
					data: main,
					references: [],
				};
				/** @type {{ [baseUrl: string]: TsconfigPathsData }} */
				const refs = {};

				let referencesToUse = null;
				if (this.references === "auto") {
					referencesToUse = cfg.references;
				} else if (Array.isArray(this.references)) {
					referencesToUse = this.references;
				}

				if (!Array.isArray(referencesToUse) || referencesToUse.length === 0) {
					return done(refs, project);
				}

				this._loadTsconfigReferences(
					resolver,
					mainContext,
					referencesToUse,
					fileDependencies,
					refs,
					project.references,
					(refErr) => {
						if (refErr) return callback(refErr);
						done(refs, project);
					},
				);
			},
		);
	}

	/**
	 * Select the correct TsconfigPathsData based on request.path (context-aware)
	 * Matches the behavior of tsconfig-paths-webpack-plugin
	 * @param {string | false} requestPath the request path
	 * @param {TsconfigPathsMap} tsconfigPathsMap the tsconfig paths map
	 * @param {Context=} requestContext context of the request
	 * @returns {TsconfigPathsData | null} the selected paths data
	 */
	_selectPathsDataForContext(requestPath, tsconfigPathsMap, requestContext) {
		const { main, allContexts, contextList, projects } = tsconfigPathsMap;
		if (!requestPath) {
			return main;
		}
		// The issuer says nothing about a request from another directory, such as
		// one in a package it imports
		const issuer =
			this.useIssuer &&
			projects !== undefined &&
			projects.perFile &&
			requestContext !== undefined &&
			typeof requestContext.issuer === "string" &&
			isInDirectory(requestPath, requestContext.issuer)
				? requestContext.issuer
				: undefined;
		const cacheKey = issuer === undefined ? requestPath : issuer;
		// Single-context tsconfigs (no project references) hit the loop
		// below at most once; in that case the cache lookup costs more
		// than the loop itself. Only memoize when there are 2+ contexts
		// — that's the monorepo / project-references shape where the
		// scan actually walks multiple entries per resolve and the
		// `(map, requestPath)` answer can be reused.
		/** @type {Map<string, TsconfigPathsData | typeof NULL_CONTEXT> | undefined} */
		let perMap;
		if (contextList.length >= 2 || projects !== undefined) {
			perMap = _contextSelectionCache.get(tsconfigPathsMap);
			if (perMap !== undefined) {
				const cached = perMap.get(cacheKey);
				if (cached !== undefined) {
					return cached === NULL_CONTEXT
						? null
						: /** @type {TsconfigPathsData} */ (cached);
				}
			} else {
				perMap = new Map();
				_contextSelectionCache.set(tsconfigPathsMap, perMap);
			}
		}
		const context = findContext(requestPath, contextList);
		let result = context === null ? null : allContexts[context];
		if (projects !== undefined) {
			const project =
				(issuer !== undefined &&
					findProject(projects, requestPath, context, issuer)) ||
				findProject(projects, requestPath, context, undefined);
			if (project !== undefined && project.data !== undefined) {
				result =
					result === null
						? project.data
						: { ...project.data, fallback: result };
			}
		}
		if (perMap !== undefined) {
			if (perMap.size >= PATH_CACHE_LIMIT) perMap.clear();
			perMap.set(cacheKey, result === null ? NULL_CONTEXT : result);
		}
		return result;
	}

	/**
	 * Load tsconfig from extends path
	 * @param {Resolver} resolver the resolver
	 * @param {string} configFilePath current config file path
	 * @param {string} extendedConfigValue extends value
	 * @param {Set<string>} fileDependencies the file dependencies
	 * @param {Set<string>} visitedConfigPaths config paths being loaded (for circular extends detection)
	 * @param {(err: Error | null, result?: Tsconfig) => void} callback callback
	 * @returns {void}
	 */
	_loadTsconfigFromExtends(
		resolver,
		configFilePath,
		extendedConfigValue,
		fileDependencies,
		visitedConfigPaths,
		callback,
	) {
		const currentDir = resolver.dirname(configFilePath);
		const extendedConfig = substituteConfigDir(
			extendedConfigValue,
			currentDir,
		).replace(BACKSLASH_RE, "/");

		/**
		 * @param {string} extendedConfigPath resolved config path to load
		 */
		const loadExtended = (extendedConfigPath) => {
			this._loadTsconfig(
				resolver,
				extendedConfigPath,
				fileDependencies,
				visitedConfigPaths,
				(err, config) => {
					if (err) return callback(err);

					// Copy instead of mutating: `readJson` caches the parsed object,
					// so it is shared with every other load of the same file
					const { references, ...cfg } = /** @type {Tsconfig} */ (config);
					const { compilerOptions } = cfg;

					// ${configDir} stays as is: it means the directory of the
					// root tsconfig, so it is substituted when the paths are built
					if (
						compilerOptions &&
						typeof compilerOptions.baseUrl === "string" &&
						// eslint-disable-next-line no-template-curly-in-string
						!compilerOptions.baseUrl.includes("${configDir}")
					) {
						cfg.compilerOptions = {
							...compilerOptions,
							baseUrl: getAbsoluteBaseUrl(
								resolver.dirname(extendedConfigPath),
								resolver,
								compilerOptions.baseUrl,
							),
						};
					}

					// The other paths are relative to the extended config too
					for (const key of OUTPUT_KEYS) {
						const directory = compilerOptions && compilerOptions[key];
						if (
							typeof directory === "string" &&
							// eslint-disable-next-line no-template-curly-in-string
							!directory.includes("${configDir}")
						) {
							cfg.compilerOptions = {
								...cfg.compilerOptions,
								[key]: resolver.join(
									resolver.dirname(extendedConfigPath),
									directory,
								),
							};
						}
					}
					for (const key of FILES_KEYS) {
						const patterns = cfg[key];
						if (!Array.isArray(patterns)) continue;
						cfg[key] = patterns.map((pattern) =>
							typeof pattern !== "string" ||
							// eslint-disable-next-line no-template-curly-in-string
							pattern.includes("${configDir}")
								? pattern
								: resolver.join(resolver.dirname(extendedConfigPath), pattern),
						);
					}

					callback(null, cfg);
				},
			);
		};

		/**
		 * Load the value as a file path relative to the config, like tsc does.
		 * @returns {void}
		 */
		const loadRelative = () => {
			const extendedConfigPath = resolver.join(currentDir, extendedConfig);
			if (extendedConfigPath.endsWith(".json")) {
				return loadExtended(extendedConfigPath);
			}
			resolver.fileSystem.stat(extendedConfigPath, (err, stats) => {
				const isFile = Boolean(!err && stats && stats.isFile());
				const inputs = inputsByBuild.get(fileDependencies);
				if (inputs !== undefined) {
					recordInput(inputs, inputs.isFile, extendedConfigPath, isFile);
				}
				loadExtended(
					isFile ? extendedConfigPath : `${extendedConfigPath}.json`,
				);
			});
		};

		const type = getType(extendedConfig);
		// Like tsc, a "./", "../" or absolute value names a file, with ".json" as
		// a fallback. Anything else, "." and ".." included, resolves like a
		// `require` of a config: `exports`, the `tsconfig` field, tsconfig.json.
		if (
			type === PathType.AbsolutePosix ||
			type === PathType.AbsoluteWin ||
			extendedConfig.startsWith("./") ||
			extendedConfig.startsWith("../")
		) {
			return loadRelative();
		}

		// Which file a package name selects depends on package.json files and
		// node_modules directories the cache does not check again
		const inputs = inputsByBuild.get(fileDependencies);
		if (inputs !== undefined) inputs.cacheable = false;

		let extendsResolver = extendsResolvers.get(resolver);
		if (extendsResolver === undefined) {
			// Required lazily, since ResolverFactory requires this module.
			extendsResolver = require("./ResolverFactory").createResolver({
				fileSystem: resolver.fileSystem,
				conditionNames: ["require", "types", "node"],
				extensions: [".json"],
				mainFields: ["tsconfig"],
				mainFiles: ["tsconfig"],
			});
			extendsResolvers.set(resolver, extendsResolver);
		}
		// A trailing slash keeps "." and ".." directories, as in tsc, so a
		// sibling "<dir>.json" never matches.
		extendsResolver.resolve(
			{},
			currentDir,
			type === PathType.Relative ? `${extendedConfig}/` : extendedConfig,
			{},
			(err, extendedConfigPath, request) => {
				// tsc rejects a bare file name like "tsconfig.base.json", but it has
				// always loaded from the config's directory here, so keep that.
				if (err || !request || !request.path) return loadRelative();
				// The result escapes "#" as "\0#"; the request path is the file path
				loadExtended(request.path);
			},
		);
	}

	/**
	 * Load referenced tsconfig projects. Like in tsc, a reference names a
	 * directory with a tsconfig.json, or a config file when it ends with ".json".
	 * @param {Resolver} resolver the resolver
	 * @param {string} context the context
	 * @param {TsconfigReference[]} references array of references
	 * @param {Set<string>} fileDependencies the file dependencies
	 * @param {{ [baseUrl: string]: TsconfigPathsData }} referenceMatchMap the map to populate with the tsconfig.json of each directory
	 * @param {ReferencedProject[]} projects the list to fill, in the order of the references
	 * @param {(err: Error | null) => void} callback callback
	 * @param {Map<string, ReferencedProject>=} loadedProjects projects by config path, so that each one loads once
	 * @returns {void}
	 */
	_loadTsconfigReferences(
		resolver,
		context,
		references,
		fileDependencies,
		referenceMatchMap,
		projects,
		callback,
		loadedProjects,
	) {
		if (references.length === 0) return callback(null);

		/** @type {Map<string, ReferencedProject>} */
		const loaded = loadedProjects || new Map();
		let pending = references.length;
		const finishOne = () => {
			if (--pending === 0) callback(null);
		};

		const { fileSystem } = resolver;
		/**
		 * @param {number} index place of the reference in the list
		 * @param {string} refDir directory of the referenced project
		 * @param {string} configFile name of its config file
		 * @returns {void}
		 */
		const loadReference = (index, refDir, configFile) => {
			const refConfigPath = resolver.join(refDir, configFile);

			// Keyed by the real path: two symlinks to one project load it once
			const known = loaded.get(refConfigPath);
			if (known !== undefined) {
				projects[index] = known;
				return finishOne();
			}
			/** @type {ReferencedProject} */
			const project = {
				context: resolver.dirname(refConfigPath),
				isDefault: configFile === DEFAULT_CONFIG_FILE,
				references: [],
			};
			loaded.set(refConfigPath, project);
			projects[index] = project;

			this._loadTsconfig(
				resolver,
				refConfigPath,
				fileDependencies,
				undefined,
				(err, refConfig) => {
					// Failures are swallowed to match tsconfig-paths-webpack-plugin:
					// a broken reference must not abort the main project's resolution.
					if (err) return finishOne();

					const cfg = /** @type {Tsconfig} */ (refConfig);
					project.config = cfg;
					const { paths, baseUrl, pathsBasePath } = cfg.compilerOptions || {};
					if (paths || baseUrl !== undefined) {
						project.data = tsconfigPathsToResolveOptions(
							project.context,
							paths || {},
							resolver,
							baseUrl,
							pathsBasePath,
						);
						if (project.isDefault) {
							const inputs = inputsByBuild.get(fileDependencies);
							if (!paths && inputs !== undefined) {
								inputs.withoutPaths.add(project.context);
							}
							referenceMatchMap[project.context] = project.data;
						}
					}

					if (this.references === "auto" && Array.isArray(cfg.references)) {
						this._loadTsconfigReferences(
							resolver,
							project.context,
							cfg.references,
							fileDependencies,
							referenceMatchMap,
							project.references,
							finishOne,
							loaded,
						);
					} else {
						finishOne();
					}
				},
			);
		};

		for (let index = 0; index < references.length; index++) {
			const refPath = resolver.join(
				context,
				substituteConfigDir(references[index].path, context),
			);
			let refDir = refPath;
			let configFile = DEFAULT_CONFIG_FILE;
			if (refPath.endsWith(".json")) {
				refDir = resolver.dirname(refPath);
				// Only a root directory ends with a separator
				const isRoot = resolver.dirname(refDir) === refDir;
				configFile = refPath.slice(refDir.length + (isRoot ? 0 : 1));
			}
			if (!fileSystem.realpath) {
				loadReference(index, refDir, configFile);
				continue;
			}
			fileSystem.realpath(refDir, (err, realDir) => {
				const inputs = inputsByBuild.get(fileDependencies);
				if (inputs !== undefined) {
					recordInput(
						inputs,
						inputs.realPaths,
						refDir,
						err ? READ_FAILED : String(realDir),
					);
				}
				loadReference(
					index,
					err || !realDir ? refDir : String(realDir),
					configFile,
				);
			});
		}
	}

	/**
	 * Load tsconfig.json with extends support
	 * @param {Resolver} resolver the resolver
	 * @param {string} configFilePath absolute path to tsconfig.json
	 * @param {Set<string>} fileDependencies the file dependencies
	 * @param {Set<string> | undefined} visitedConfigPaths config paths being loaded (for circular extends detection)
	 * @param {(err: Error | null, result?: Tsconfig) => void} callback callback
	 * @returns {void}
	 */
	_loadTsconfig(
		resolver,
		configFilePath,
		fileDependencies,
		visitedConfigPaths,
		callback,
	) {
		const visited = visitedConfigPaths || new Set();

		if (visited.has(configFilePath)) {
			return callback(null, /** @type {Tsconfig} */ ({}));
		}
		visited.add(configFilePath);

		readJson(
			resolver.fileSystem,
			configFilePath,
			READ_JSON_OPTIONS,
			(err, parsed) => {
				if (err) {
					recordParsedFile(fileDependencies, configFilePath, READ_FAILED);
					return callback(/** @type {Error} */ (err));
				}
				this._expandTsconfig(
					resolver,
					configFilePath,
					/** @type {JsonObject} */ (parsed),
					fileDependencies,
					visited,
					callback,
				);
			},
		);
	}

	/**
	 * Apply `extends` to a parsed tsconfig.json and record its file dependencies
	 * @param {Resolver} resolver the resolver
	 * @param {string} configFilePath absolute path to tsconfig.json
	 * @param {JsonObject} parsed the parsed tsconfig.json
	 * @param {Set<string>} fileDependencies the file dependencies
	 * @param {Set<string>} visited config paths being loaded (for circular extends detection)
	 * @param {(err: Error | null, result?: Tsconfig) => void} callback callback
	 * @returns {void}
	 */
	_expandTsconfig(
		resolver,
		configFilePath,
		parsed,
		fileDependencies,
		visited,
		callback,
	) {
		let config = normalizeTsconfig(parsed);
		fileDependencies.add(configFilePath);
		recordParsedFile(fileDependencies, configFilePath, parsed);

		// Remember where `paths` is declared, so that paths inherited
		// through `extends` resolve relative to their own config file
		if (config.compilerOptions && config.compilerOptions.paths) {
			config = {
				...config,
				compilerOptions: {
					...config.compilerOptions,
					pathsBasePath: resolver.dirname(configFilePath),
				},
			};
		}

		const extendedConfig = config.extends;
		if (!extendedConfig) return callback(null, config);

		if (!Array.isArray(extendedConfig)) {
			this._loadTsconfigFromExtends(
				resolver,
				configFilePath,
				extendedConfig,
				fileDependencies,
				visited,
				(extErr, extendedTsconfig) => {
					if (extErr) return callback(extErr);
					callback(
						null,
						mergeTsconfigs(/** @type {Tsconfig} */ (extendedTsconfig), config),
					);
				},
			);
			return;
		}

		/** @type {Tsconfig} */
		let base = {};
		let i = 0;
		const next = () => {
			if (i >= extendedConfig.length) {
				return callback(null, mergeTsconfigs(base, config));
			}
			this._loadTsconfigFromExtends(
				resolver,
				configFilePath,
				extendedConfig[i++],
				fileDependencies,
				visited,
				(extErr, extendedTsconfig) => {
					if (extErr) return callback(extErr);
					base = mergeTsconfigs(
						base,
						/** @type {Tsconfig} */ (extendedTsconfig),
					);
					next();
				},
			);
		};
		next();
	}
};
