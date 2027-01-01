export = Resolver;
import type {
	Context,
	KnownHooks,
	ResolveCallback,
	ResolveContext,
	ResolveOptions,
	ResolveRequest,
	ResolveStepHook,
} from "./ResolverFactory.js";
import type { FileSystem } from "./util/fs.js";
import type { ParsedIdentifier } from "./util/identifier.js";
import type { PathCacheFunctions } from "./util/path.js";
/**
 * Singly-linked stack entry that also exposes a Set-like API
 * (`has`, `size`, iteration). Each `doResolve` call prepends a new
 * `StackEntry` that points at the previous tip via `.parent`, so pushing
 * is O(1) in time and memory. Recursion detection walks the linked list
 * (O(n)) but the stack is typically shallow, so this is cheaper overall
 * than cloning a `Set` per call.
 */
declare class StackEntry {
	name: string | undefined;
	path: string | false;
	request: string;
	query: string;
	fragment: string;
	directory: boolean;
	module: boolean;
	/** @type {StackEntry | undefined} */
	parent: StackEntry | undefined;
	/**
	 * Strings seeded by callers that still pass `stack: new Set([...])`.
	 * Propagated through the chain so deeper `doResolve` calls still see
	 * them during recursion checks. `undefined` in the common case so
	 * there is no extra work on the hot path.
	 * @type {Set<string> | undefined}
	 */
	preSeeded: Set<string> | undefined;
	/** @type {number} */
	depth: number;
	/**
	 * First entry of the resolve, which keys its per-resolve state
	 * @type {StackEntry}
	 */
	root: StackEntry;
	/**
	 * Bits of the hook names on the stack up to this entry
	 * @type {number}
	 */
	hookBits: number;
	/**
	 * @param {ResolveStepHook} hook hook
	 * @param {ResolveRequest} request request
	 * @param {StackEntry=} parent previous tip
	 * @param {Set<string>=} preSeeded entries pre-seeded via the legacy `Set<string>` API
	 */
	constructor(
		hook: ResolveStepHook,
		request: ResolveRequest,
		parent?: StackEntry | undefined,
		preSeeded?: Set<string> | undefined,
	);
	/**
	 * Walk the linked list looking for an entry with the same request shape.
	 * Set-compatible: callers that used `stack.has(entry)` keep working.
	 *
	 * NOTE: kept monomorphic on purpose. An earlier draft accepted a string
	 * query too (so pre-5.21 plugins keeping their own `Set<string>` of
	 * seen entries could probe the live stack with the formatted form),
	 * but adding the second shape regressed `doResolve`'s heap profile by
	 * ~1 MiB / 200 resolves on stack-churn — V8 keeps a polymorphic
	 * call-site state for `parent.has(stackEntry)` once `has` has two
	 * argument shapes. Plugins that need string membership can reach for
	 * `[...stack].find(e => e.includes(formattedString))` via the
	 * `String`-method proxies on `StackEntry` instead.
	 * @param {StackEntry} query entry to look for
	 * @returns {boolean} whether the stack already contains an equivalent entry
	 */
	has(query: StackEntry): boolean;
	/**
	 * Number of entries on the stack (oldest-to-newest length).
	 * @returns {number} size
	 */
	get size(): number;
	/**
	 * Iterate entries from oldest (root) to newest (tip), matching how a
	 * `Set` that was populated in insertion order would iterate. Pre-seeded
	 * legacy `Set<string>` entries come first so error-message output stays
	 * ordered oldest-to-newest.
	 *
	 * Yields each entry as its formatted `toString()` form. Plugins written
	 * against the pre-5.21 `Set<string>` shape — e.g.
	 * `[...resolveContext.stack].find(a => a.includes("module:"))` — keep
	 * working unchanged because each yielded value is a plain string with
	 * all of `String.prototype` available natively. Resolves that never
	 * iterate the stack pay nothing; iteration costs one `toString()`
	 * allocation per stack frame.
	 * @returns {IterableIterator<string>} iterator
	 */
	[Symbol.iterator](): IterableIterator<string>;
	/**
	 * Human-readable form used in recursion error messages, logs, and the
	 * iterator above. Not memoized: caching would require an extra slot on
	 * every `StackEntry`, which costs heap even on resolves that never look
	 * at the formatted form.
	 * @returns {string} formatted entry
	 */
	toString(): string;
}
declare class Resolver {
	/** @type {FileSystem} */
	fileSystem: FileSystem;
	/** @type {ResolveOptions} */
	options: ResolveOptions;
	/** @type {PathCacheFunctions} */
	pathCache: PathCacheFunctions;
	/** @type {KnownHooks} */
	hooks: KnownHooks;
	/**
	 * @param {ResolveStepHook} hook hook
	 * @param {ResolveRequest} request request
	 * @param {StackEntry=} parent previous tip of the stack
	 * @param {Set<string>=} preSeeded entries pre-seeded via the legacy `Set<string>` API
	 * @returns {StackEntry} stack entry
	 */
	static createStackEntry(
		hook: ResolveStepHook,
		request: ResolveRequest,
		parent?: StackEntry | undefined,
		preSeeded?: Set<string> | undefined,
	): StackEntry;
	/**
	 * @param {FileSystem} fileSystem a filesystem
	 * @param {ResolveOptions} options options
	 */
	constructor(fileSystem: FileSystem, options: ResolveOptions);
	/**
	 * @param {string | ResolveStepHook} name hook name or hook itself
	 * @returns {ResolveStepHook} the hook
	 */
	ensureHook(name: string | ResolveStepHook): ResolveStepHook;
	/**
	 * @param {string | ResolveStepHook} name hook name or hook itself
	 * @returns {ResolveStepHook} the hook
	 */
	getHook(name: string | ResolveStepHook): ResolveStepHook;
	/**
	 * @overload
	 * @param {string | URL} parent context path or a `file:` URL
	 * @param {string | URL} specifier request string or a `file:` URL
	 * @param {ResolveContext=} resolveContext resolve context
	 * @returns {string | false} result
	 */
	/**
	 * @overload
	 * @param {Context} context context information object
	 * @param {string | URL} parent context path or a `file:` URL
	 * @param {string | URL} specifier request string or a `file:` URL
	 * @param {ResolveContext=} resolveContext resolve context
	 * @returns {string | false} result
	 */
	/**
	 * @param {Context | string | URL} context context information object, or the context path (a path or a `file:` URL) when no context is provided
	 * @param {string | URL | ResolveContext=} parent context path (a path or a `file:` URL) or resolve context when no context is provided
	 * @param {string | URL | ResolveContext=} specifier request string (or a `file:` URL) or resolve context when no context is provided
	 * @param {ResolveContext=} resolveContext resolve context
	 * @returns {string | false} result
	 */
	resolveSync(
		parent: string | URL,
		specifier: string | URL,
		resolveContext?: ResolveContext | undefined,
	): string | false;
	/**
	 * @overload
	 * @param {string | URL} parent context path or a `file:` URL
	 * @param {string | URL} specifier request string or a `file:` URL
	 * @param {ResolveContext=} resolveContext resolve context
	 * @returns {string | false} result
	 */
	/**
	 * @overload
	 * @param {Context} context context information object
	 * @param {string | URL} parent context path or a `file:` URL
	 * @param {string | URL} specifier request string or a `file:` URL
	 * @param {ResolveContext=} resolveContext resolve context
	 * @returns {string | false} result
	 */
	/**
	 * @param {Context | string | URL} context context information object, or the context path (a path or a `file:` URL) when no context is provided
	 * @param {string | URL | ResolveContext=} parent context path (a path or a `file:` URL) or resolve context when no context is provided
	 * @param {string | URL | ResolveContext=} specifier request string (or a `file:` URL) or resolve context when no context is provided
	 * @param {ResolveContext=} resolveContext resolve context
	 * @returns {string | false} result
	 */
	resolveSync(
		context: Context,
		parent: string | URL,
		specifier: string | URL,
		resolveContext?: ResolveContext | undefined,
	): string | false;
	/**
	 * @overload
	 * @param {string | URL} parent context path or a `file:` URL
	 * @param {string | URL} specifier request string or a `file:` URL
	 * @param {ResolveContext=} resolveContext resolve context
	 * @returns {Promise<string | false>} result
	 */
	/**
	 * @overload
	 * @param {Context} context context information object
	 * @param {string | URL} parent context path or a `file:` URL
	 * @param {string | URL} specifier request string or a `file:` URL
	 * @param {ResolveContext=} resolveContext resolve context
	 * @returns {Promise<string | false>} result
	 */
	/**
	 * @param {Context | string | URL} context context information object, or the context path (a path or a `file:` URL) when no context is provided
	 * @param {string | URL | ResolveContext=} parent context path (a path or a `file:` URL) or resolve context when no context is provided
	 * @param {string | URL | ResolveContext=} specifier request string (or a `file:` URL) or resolve context when no context is provided
	 * @param {ResolveContext=} resolveContext resolve context
	 * @returns {Promise<string | false>} result
	 */
	resolvePromise(
		parent: string | URL,
		specifier: string | URL,
		resolveContext?: ResolveContext | undefined,
	): Promise<string | false>;
	/**
	 * @overload
	 * @param {string | URL} parent context path or a `file:` URL
	 * @param {string | URL} specifier request string or a `file:` URL
	 * @param {ResolveContext=} resolveContext resolve context
	 * @returns {Promise<string | false>} result
	 */
	/**
	 * @overload
	 * @param {Context} context context information object
	 * @param {string | URL} parent context path or a `file:` URL
	 * @param {string | URL} specifier request string or a `file:` URL
	 * @param {ResolveContext=} resolveContext resolve context
	 * @returns {Promise<string | false>} result
	 */
	/**
	 * @param {Context | string | URL} context context information object, or the context path (a path or a `file:` URL) when no context is provided
	 * @param {string | URL | ResolveContext=} parent context path (a path or a `file:` URL) or resolve context when no context is provided
	 * @param {string | URL | ResolveContext=} specifier request string (or a `file:` URL) or resolve context when no context is provided
	 * @param {ResolveContext=} resolveContext resolve context
	 * @returns {Promise<string | false>} result
	 */
	resolvePromise(
		context: Context,
		parent: string | URL,
		specifier: string | URL,
		resolveContext?: ResolveContext | undefined,
	): Promise<string | false>;
	/**
	 * @overload
	 * @param {string | URL} parent context path or a `file:` URL
	 * @param {string | URL} specifier request string or a `file:` URL
	 * @param {ResolveCallback} callback callback function
	 * @returns {void}
	 */
	/**
	 * @overload
	 * @param {string | URL} parent context path or a `file:` URL
	 * @param {string | URL} specifier request string or a `file:` URL
	 * @param {ResolveContext} resolveContext resolve context
	 * @param {ResolveCallback} callback callback function
	 * @returns {void}
	 */
	/**
	 * @overload
	 * @param {Context} context context information object
	 * @param {string | URL} parent context path or a `file:` URL
	 * @param {string | URL} specifier request string or a `file:` URL
	 * @param {ResolveCallback} callback callback function
	 * @returns {void}
	 */
	/**
	 * @overload
	 * @param {Context} context context information object
	 * @param {string | URL} parent context path or a `file:` URL
	 * @param {string | URL} specifier request string or a `file:` URL
	 * @param {ResolveContext} resolveContext resolve context
	 * @param {ResolveCallback} callback callback function
	 * @returns {void}
	 */
	/**
	 * @param {Context | string | URL} context context information object, or the context path (a path or a `file:` URL) when no context is provided
	 * @param {string | URL | ResolveContext | ResolveCallback=} parent context path (a path or a `file:` URL) or (when no context) resolve context or callback
	 * @param {string | URL | ResolveContext | ResolveCallback=} specifier request string (or a `file:` URL) or (when no context) resolve context or callback
	 * @param {ResolveContext | ResolveCallback=} resolveContext resolve context or callback when no resolve context is provided
	 * @param {ResolveCallback=} callback callback function
	 * @returns {void}
	 */
	resolve(
		parent: string | URL,
		specifier: string | URL,
		callback: ResolveCallback,
	): void;
	/**
	 * @overload
	 * @param {string | URL} parent context path or a `file:` URL
	 * @param {string | URL} specifier request string or a `file:` URL
	 * @param {ResolveCallback} callback callback function
	 * @returns {void}
	 */
	/**
	 * @overload
	 * @param {string | URL} parent context path or a `file:` URL
	 * @param {string | URL} specifier request string or a `file:` URL
	 * @param {ResolveContext} resolveContext resolve context
	 * @param {ResolveCallback} callback callback function
	 * @returns {void}
	 */
	/**
	 * @overload
	 * @param {Context} context context information object
	 * @param {string | URL} parent context path or a `file:` URL
	 * @param {string | URL} specifier request string or a `file:` URL
	 * @param {ResolveCallback} callback callback function
	 * @returns {void}
	 */
	/**
	 * @overload
	 * @param {Context} context context information object
	 * @param {string | URL} parent context path or a `file:` URL
	 * @param {string | URL} specifier request string or a `file:` URL
	 * @param {ResolveContext} resolveContext resolve context
	 * @param {ResolveCallback} callback callback function
	 * @returns {void}
	 */
	/**
	 * @param {Context | string | URL} context context information object, or the context path (a path or a `file:` URL) when no context is provided
	 * @param {string | URL | ResolveContext | ResolveCallback=} parent context path (a path or a `file:` URL) or (when no context) resolve context or callback
	 * @param {string | URL | ResolveContext | ResolveCallback=} specifier request string (or a `file:` URL) or (when no context) resolve context or callback
	 * @param {ResolveContext | ResolveCallback=} resolveContext resolve context or callback when no resolve context is provided
	 * @param {ResolveCallback=} callback callback function
	 * @returns {void}
	 */
	resolve(
		parent: string | URL,
		specifier: string | URL,
		resolveContext: ResolveContext,
		callback: ResolveCallback,
	): void;
	/**
	 * @overload
	 * @param {string | URL} parent context path or a `file:` URL
	 * @param {string | URL} specifier request string or a `file:` URL
	 * @param {ResolveCallback} callback callback function
	 * @returns {void}
	 */
	/**
	 * @overload
	 * @param {string | URL} parent context path or a `file:` URL
	 * @param {string | URL} specifier request string or a `file:` URL
	 * @param {ResolveContext} resolveContext resolve context
	 * @param {ResolveCallback} callback callback function
	 * @returns {void}
	 */
	/**
	 * @overload
	 * @param {Context} context context information object
	 * @param {string | URL} parent context path or a `file:` URL
	 * @param {string | URL} specifier request string or a `file:` URL
	 * @param {ResolveCallback} callback callback function
	 * @returns {void}
	 */
	/**
	 * @overload
	 * @param {Context} context context information object
	 * @param {string | URL} parent context path or a `file:` URL
	 * @param {string | URL} specifier request string or a `file:` URL
	 * @param {ResolveContext} resolveContext resolve context
	 * @param {ResolveCallback} callback callback function
	 * @returns {void}
	 */
	/**
	 * @param {Context | string | URL} context context information object, or the context path (a path or a `file:` URL) when no context is provided
	 * @param {string | URL | ResolveContext | ResolveCallback=} parent context path (a path or a `file:` URL) or (when no context) resolve context or callback
	 * @param {string | URL | ResolveContext | ResolveCallback=} specifier request string (or a `file:` URL) or (when no context) resolve context or callback
	 * @param {ResolveContext | ResolveCallback=} resolveContext resolve context or callback when no resolve context is provided
	 * @param {ResolveCallback=} callback callback function
	 * @returns {void}
	 */
	resolve(
		context: Context,
		parent: string | URL,
		specifier: string | URL,
		callback: ResolveCallback,
	): void;
	/**
	 * @overload
	 * @param {string | URL} parent context path or a `file:` URL
	 * @param {string | URL} specifier request string or a `file:` URL
	 * @param {ResolveCallback} callback callback function
	 * @returns {void}
	 */
	/**
	 * @overload
	 * @param {string | URL} parent context path or a `file:` URL
	 * @param {string | URL} specifier request string or a `file:` URL
	 * @param {ResolveContext} resolveContext resolve context
	 * @param {ResolveCallback} callback callback function
	 * @returns {void}
	 */
	/**
	 * @overload
	 * @param {Context} context context information object
	 * @param {string | URL} parent context path or a `file:` URL
	 * @param {string | URL} specifier request string or a `file:` URL
	 * @param {ResolveCallback} callback callback function
	 * @returns {void}
	 */
	/**
	 * @overload
	 * @param {Context} context context information object
	 * @param {string | URL} parent context path or a `file:` URL
	 * @param {string | URL} specifier request string or a `file:` URL
	 * @param {ResolveContext} resolveContext resolve context
	 * @param {ResolveCallback} callback callback function
	 * @returns {void}
	 */
	/**
	 * @param {Context | string | URL} context context information object, or the context path (a path or a `file:` URL) when no context is provided
	 * @param {string | URL | ResolveContext | ResolveCallback=} parent context path (a path or a `file:` URL) or (when no context) resolve context or callback
	 * @param {string | URL | ResolveContext | ResolveCallback=} specifier request string (or a `file:` URL) or (when no context) resolve context or callback
	 * @param {ResolveContext | ResolveCallback=} resolveContext resolve context or callback when no resolve context is provided
	 * @param {ResolveCallback=} callback callback function
	 * @returns {void}
	 */
	resolve(
		context: Context,
		parent: string | URL,
		specifier: string | URL,
		resolveContext: ResolveContext,
		callback: ResolveCallback,
	): void;
	/**
	 * @param {Context | string | URL} context context information object, or the context path (a path or a `file:` URL) when no context is provided
	 * @param {string | URL | ResolveContext | ResolveCallback=} parent context path (a path or a `file:` URL) or (when no context) resolve context or callback
	 * @param {string | URL | ResolveContext | ResolveCallback=} specifier request string (or a `file:` URL) or (when no context) resolve context or callback
	 * @param {ResolveContext | ResolveCallback=} resolveContext resolve context or callback when no resolve context is provided
	 * @param {ResolveCallback=} callback callback function
	 * @returns {void}
	 */
	_resolve(
		context: Context | string | URL,
		parent?: (string | URL | ResolveContext | ResolveCallback) | undefined,
		specifier?: (string | URL | ResolveContext | ResolveCallback) | undefined,
		resolveContext?: (ResolveContext | ResolveCallback) | undefined,
		callback?: ResolveCallback | undefined,
	): void;
	/**
	 * @param {ResolveStepHook} hook hook
	 * @param {ResolveRequest} request request
	 * @param {null | string} message string
	 * @param {ResolveContext} resolveContext resolver context
	 * @param {(err?: null | Error, result?: ResolveRequest) => void} callback callback
	 * @returns {void}
	 */
	doResolve(
		hook: ResolveStepHook,
		request: ResolveRequest,
		message: null | string,
		resolveContext: ResolveContext,
		callback: (err?: null | Error, result?: ResolveRequest) => void,
	): void;
	/**
	 * @param {string} identifier identifier
	 * @returns {ParsedIdentifier} parsed identifier
	 */
	parse(identifier: string): ParsedIdentifier;
	/**
	 * @param {string} path path
	 * @returns {boolean} true, if the path is a module
	 */
	isModule(path: string): boolean;
	/**
	 * @param {string} path path
	 * @returns {boolean} true, if the path is private
	 */
	isPrivate(path: string): boolean;
	/**
	 * @param {string} path a path
	 * @returns {boolean} true, if the path is a directory path
	 */
	isDirectory(path: string): boolean;
	/**
	 * @param {string} path path
	 * @returns {string} normalized path
	 */
	normalize(path: string): string;
	/**
	 * @param {string} path path
	 * @param {string} request request
	 * @returns {string} joined path
	 */
	join(path: string, request: string): string;
	/**
	 * @param {string} path path
	 * @returns {string} parent directory
	 */
	dirname(path: string): string;
	/**
	 * @param {string} path the path to evaluate
	 * @param {string=} suffix an extension to remove from the result
	 * @returns {string} the last portion of a path
	 */
	basename(path: string, suffix?: string | undefined): string;
}
