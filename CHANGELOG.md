# enhanced-resolve

## 5.30.0

### Minor Changes

- Report the `request` of subpaths from `resolveToSubpaths` that lead to another package. (by [@alexander-akait](https://github.com/alexander-akait) in [#771](https://github.com/webpack/enhanced-resolve/pull/771))

## 5.29.1

### Patch Changes

- Include the exact suffix subpath when a directory already supplies a nonempty wildcard capture. (by [@alexander-akait](https://github.com/alexander-akait) in [#769](https://github.com/webpack/enhanced-resolve/pull/769))

## 5.29.0

### Minor Changes

- Add the `resolveToSubpaths` option to resolve a directory to the subpaths mapped below it. (by [@alexander-akait](https://github.com/alexander-akait) in [#767](https://github.com/webpack/enhanced-resolve/pull/767))

### Patch Changes

- Keep `$` sequences of a request literally in `exports` and `imports` pattern targets. (by [@alexander-akait](https://github.com/alexander-akait) in [#767](https://github.com/webpack/enhanced-resolve/pull/767))

## 5.28.0

### Minor Changes

- Moved shared types, so that every TypeScript version accepts the published declarations. Types exported by `enhanced-resolve` are unchanged; deep imports such as `enhanced-resolve/types/Resolver` have to use the new place, mostly `enhanced-resolve/types/ResolverFactory` and `enhanced-resolve/types/util/fs`. The internal types `FunctionReturning`, `GetPathsResult`, `Iterator`, `MainFieldRequest` and `StripJsonCommentsOptions` are no longer exported. (by [@alexander-akait](https://github.com/alexander-akait) in [#764](https://github.com/webpack/enhanced-resolve/pull/764))

### Patch Changes

- Answer missing files from one directory listing instead of an `lstat` each, while the directory is unchanged. (by [@bjohansebas](https://github.com/bjohansebas) in [#756](https://github.com/webpack/enhanced-resolve/pull/756))

- Answer `stat` of missing files from the directory listing too, and check the listing without blocking on slow disks. (by [@alexander-akait](https://github.com/alexander-akait) in [#761](https://github.com/webpack/enhanced-resolve/pull/761))

- Purge cache entries by path prefix faster, checking the length and last character before comparing the whole path. (by [@alexander-akait](https://github.com/alexander-akait) in [#754](https://github.com/webpack/enhanced-resolve/pull/754))

- Reuse cached description file and symlink lookups for files of one directory. (by [@alexander-akait](https://github.com/alexander-akait) in [#757](https://github.com/webpack/enhanced-resolve/pull/757))

- Check symlinks with lstat so files that are not links skip readlink. (by [@bjohansebas](https://github.com/bjohansebas) in [#748](https://github.com/webpack/enhanced-resolve/pull/748))

- Read and look up files with the sync file system methods in `CachedInputFileSystem` as long as the disk answers fast. (by [@alexander-akait](https://github.com/alexander-akait) in [#762](https://github.com/webpack/enhanced-resolve/pull/762))

- Apply tsconfig references to everything they include: files outside of the config's directory, a `baseUrl` without `paths`, and single files with `cacheWithContext: true`. (by [@alexander-akait](https://github.com/alexander-akait) in [#760](https://github.com/webpack/enhanced-resolve/pull/760))

- Load tsconfig references that name a config file, such as `./tsconfig.app.json`, and apply their `paths` to the directories they include and the main config does not. (by [@alexander-akait](https://github.com/alexander-akait) in [#759](https://github.com/webpack/enhanced-resolve/pull/759))

- Use tsconfig `"*"` paths whose target is not a directory, such as `./src/*/index`. (by [@alexander-akait](https://github.com/alexander-akait) in [#760](https://github.com/webpack/enhanced-resolve/pull/760))

- Apply a tsconfig loaded through a symlink to the files at its real path too. (by [@alexander-akait](https://github.com/alexander-akait) in [#760](https://github.com/webpack/enhanced-resolve/pull/760))

## 5.27.3

### Patch Changes

- Replace the Node.js `path` and `url` built-ins with own helpers, so a browser bundle needs no stand-in for them. (by [@alexander-akait](https://github.com/alexander-akait) in [#740](https://github.com/webpack/enhanced-resolve/pull/740))

- Replace the Node.js `process` built-in with own helpers, so a browser bundle needs no stand-in for it, and report a missing working directory for the `tsconfig` option instead of throwing a `TypeError` in a browser. (by [@alexander-akait](https://github.com/alexander-akait) in [#742](https://github.com/webpack/enhanced-resolve/pull/742))

- Speed up symlink resolution by reading every ancestor link at once. (by [@g4lb](https://github.com/g4lb) in [#738](https://github.com/webpack/enhanced-resolve/pull/738))

## 5.27.2

### Patch Changes

- Keep a sync call's own result when a pending async callback in the cache throws. (by [@alexander-akait](https://github.com/alexander-akait) in [#736](https://github.com/webpack/enhanced-resolve/pull/736))

- Fix CachedInputFileSystem hangs, repeated callbacks, lost `this`, slow purges. (by [@alexander-akait](https://github.com/alexander-akait) in [#725](https://github.com/webpack/enhanced-resolve/pull/725))

- Fix sync stack overflows on deep paths and a repeated PnP fallback callback. (by [@alexander-akait](https://github.com/alexander-akait) in [#735](https://github.com/webpack/enhanced-resolve/pull/735))

- Speed up alias lookups and recursion checks, and cap the path caches. (by [@alexander-akait](https://github.com/alexander-akait) in [#734](https://github.com/webpack/enhanced-resolve/pull/734))

- Fix crashes, double callbacks and wrong errors on malformed resolve inputs. (by [@alexander-akait](https://github.com/alexander-akait) in [#724](https://github.com/webpack/enhanced-resolve/pull/724))

- Stop chains of resolves started from sync callbacks overflowing the stack. (by [@alexander-akait](https://github.com/alexander-akait) in [#731](https://github.com/webpack/enhanced-resolve/pull/731))

- Stop failing alias chains with extension aliases taking exponential time. (by [@alexander-akait](https://github.com/alexander-akait) in [#732](https://github.com/webpack/enhanced-resolve/pull/732))

- Stop resolves that never finish on growing alias cycles and symlink loops. (by [@alexander-akait](https://github.com/alexander-akait) in [#729](https://github.com/webpack/enhanced-resolve/pull/729))

- Fix tsconfig paths crashes and slow rebuilds, and alias rewrites that loop. (by [@alexander-akait](https://github.com/alexander-akait) in [#727](https://github.com/webpack/enhanced-resolve/pull/727))

## 5.27.1

### Patch Changes

- Resolve a relative symlink whose target uses `..` to the right file when its parent directory is reached through other symlinks. (by [@alexander-akait](https://github.com/alexander-akait) in [#723](https://github.com/webpack/enhanced-resolve/pull/723))

- Reuse the `TsconfigPathsPlugin` paths map while the tsconfig file is unchanged in the file system cache, instead of rebuilding it for every resolve. (by [@alexander-akait](https://github.com/alexander-akait) in [#718](https://github.com/webpack/enhanced-resolve/pull/718))

## 5.27.0

### Minor Changes

- Add a `readdirPrefix` option to `CachedInputFileSystem#purge` that, with `exact: true`, still removes the cached directory listings below `what`. (by [@alexander-akait](https://github.com/alexander-akait) in [#712](https://github.com/webpack/enhanced-resolve/pull/712))

## 5.26.2

### Patch Changes

- Export the `UnsafeCache` type of the `unsafeCache` option. (by [@alexander-akait](https://github.com/alexander-akait) in [#703](https://github.com/webpack/enhanced-resolve/pull/703))

- Resolve tsconfig `extends` the way tsc does, including package `exports`. (by [@abrahamguo](https://github.com/abrahamguo) in [#709](https://github.com/webpack/enhanced-resolve/pull/709))

- Resolve `paths` inherited through `extends` (with no `baseUrl`) relative to the tsconfig that declares them, substitute `${configDir}` in an inherited `baseUrl`, treat an empty `baseUrl` as the directory of its tsconfig, like tsc, and stop extending a tsconfig from changing it for later loads that share the file system cache. (by [@alexander-akait](https://github.com/alexander-akait) in [#711](https://github.com/webpack/enhanced-resolve/pull/711))

## 5.26.1

### Patch Changes

- Accept `fs` typed by `@types/node` 26 in the file system types. (by [@alexander-akait](https://github.com/alexander-akait) in [#700](https://github.com/webpack/enhanced-resolve/pull/700))

## 5.26.0

### Minor Changes

- Add experimental support for [Node.js package maps](https://nodejs.org/api/packages.html#package-maps) through a new `packageMap` option, which takes the path of the configuration file (or a `file:` `URL`) or an already-parsed `packages` object. When it is set, a bare specifier is resolved through the importing package's `dependencies` table and the target package's location is handed to the regular pipeline, instead of walking `node_modules`; relative and absolute requests and `node:` builtins are unaffected. Because several package entries may share one `url`, the package a request resolved into is exposed as `packageId` on the result and can be passed back in as `context.packageId` to resolve from that package unambiguously. Package maps are stability 1 (experimental) in Node.js, and this option tracks that specification and may change with it. (by [@alexander-akait](https://github.com/alexander-akait) in [#667](https://github.com/webpack/enhanced-resolve/pull/667))

- Explain an `exports`/`imports` field whose conditions wrap subpaths, instead of failing with a message that points at the request. A field shaped like `{ "import": { ".": "./esm/index.js", "./*": "./esm/*.js" }, "require": "./build/bundle.js" }` is not supported by Node.js: the subpaths inside a condition are read as condition names, so they match nothing, and every request into the package failed as `"./foo" is not exported under the conditions [...]` — which reads as though the package forgot to export `./foo`. Such a failure now names the offending keys and shows the arrangement that works, with the subpaths at the top level and the conditions nested inside them. Resolution itself is unchanged: the diagnosis runs only on a request that has already failed, so nothing that resolves today starts failing, and a successful resolve does no extra work. Errors raised while processing either field also name the `package.json` they came from, which previously only appeared in the resolver log. (by [@alexander-akait](https://github.com/alexander-akait) in [#676](https://github.com/webpack/enhanced-resolve/pull/676))

- Generate the published type declarations with TypeScript instead of `webpack/tooling`, which is no longer a dependency. Every name the package exported before is still exported, and `types.d.ts` is still the entry point, but the declarations themselves now live in `types/` and are emitted by `tsc` from the JSDoc in `lib/`. Two shapes follow the sources more closely than the previous generator did: the object form of `Plugin` no longer declares `this: Resolver` on `apply` (it is called as `plugin.apply(resolver)`, so `this` is the plugin), and the entries of `ResolveContext.stack` declare `name: string | undefined` rather than an optional `name`. Class fields that the old generator dropped, such as the cache backends on `CachedInputFileSystem`, are now part of the declarations. (by [@alexander-akait](https://github.com/alexander-akait) in [#675](https://github.com/webpack/enhanced-resolve/pull/675))

### Patch Changes

- Size the ancestor path and segment arrays that `getPathsCached` keeps to what they actually hold: a `push`-built store keeps room for 17 entries while a path has a handful, and the cache holds these for the filesystem's lifetime. (by [@alexander-akait](https://github.com/alexander-akait) in [#681](https://github.com/webpack/enhanced-resolve/pull/681))

## 5.25.1

### Patch Changes

- Read a `file:` URL the way Node does when parsing a request. (by [@alexander-akait](https://github.com/alexander-akait) in [#670](https://github.com/webpack/enhanced-resolve/pull/670))

## 5.25.0

### Minor Changes

- Accept `file:` URL strings wherever an option or the context path takes a path. (by [@alexander-akait](https://github.com/alexander-akait) in [#668](https://github.com/webpack/enhanced-resolve/pull/668))

## 5.24.5

### Patch Changes

- Soft-fail when auto tsconfig discovery loads a broken config, and keep relative `extends` paths relative. (by [@xiaoxiaojx](https://github.com/xiaoxiaojx) in [#645](https://github.com/webpack/enhanced-resolve/pull/645))

## 5.24.4

### Patch Changes

- Keep the original request resolvable when `extensionAlias` lists its own extension. (by [@alexander-akait](https://github.com/alexander-akait) in [#641](https://github.com/webpack/enhanced-resolve/pull/641))

- Fix string `restrictions` boundary checks: a restriction ending with a separator no longer rejects everything inside it, restrictions are normalized before they are compared, and a Windows path now matches the way `path.win32` does, treating `/` and `\` as interchangeable and comparing case-insensitively, while `\` stays a filename character in a posix path. The same comparison backs `tsconfig` path matching. (by [@alexander-akait](https://github.com/alexander-akait) in [#643](https://github.com/webpack/enhanced-resolve/pull/643))

- Treat a UNC path (`\\server\share\…`) as a Windows path, so it normalizes, joins and walks up with `path.win32` semantics instead of being taken for a bare module request. (by [@alexander-akait](https://github.com/alexander-akait) in [#644](https://github.com/webpack/enhanced-resolve/pull/644))

## 5.24.3

### Patch Changes

- Resolve tsconfig `extends` package specifiers from ancestor node_modules directories (workspace hoisting). (by [@alexander-akait](https://github.com/alexander-akait) in [#631](https://github.com/webpack/enhanced-resolve/pull/631))

## 5.24.2

### Patch Changes

- Batch cached filesystem callbacks from one synchronous burst into a single tick. (by [@alexander-akait](https://github.com/alexander-akait) in [#623](https://github.com/webpack/enhanced-resolve/pull/623))

## 5.24.1

### Patch Changes

- Reduce hot-path allocations in the resolve pipeline. (by [@xiaoxiaojx](https://github.com/xiaoxiaojx) in [#615](https://github.com/webpack/enhanced-resolve/pull/615))

## 5.24.0

### Minor Changes

- Allow the `context` path and `request` arguments of `resolve` (and `resolveSync`/`resolvePromise`) to accept `file:` `URL` instances, converting them to filesystem paths. Plain strings stay literal paths, matching Node's `fs`. (by [@alexander-akait](https://github.com/alexander-akait) in [#607](https://github.com/webpack/enhanced-resolve/pull/607))

### Patch Changes

- Make the resolver runtime-agnostic so it works in browsers, Deno and Bun as well as Node. File contents are decoded without assuming a Node `Buffer`, and browser shims are provided for the `path`, `url` and `graceful-fs` builtins (Node, Deno and Bun keep using the native ones) so the package bundles for the browser — supply your own `fileSystem` there. (by [@alexander-akait](https://github.com/alexander-akait) in [#606](https://github.com/webpack/enhanced-resolve/pull/606))

- Rename the positional `resolve`/`resolveSync`/`resolvePromise` parameters to `parent`/`specifier` (from `path`/`request`) for ESM-aligned naming and document them in the README. Purely cosmetic — arguments are positional, so there is no behavior or API change. (by [@alexander-akait](https://github.com/alexander-akait) in [#611](https://github.com/webpack/enhanced-resolve/pull/611))

## 5.23.0

### Minor Changes

- Allow the path-like resolve options `roots`, `modules`, `alias`/`fallback` targets, `restrictions`, and `tsconfig` (the config file, `configFile`, `baseUrl`, and `references`) to accept file `URL` instances (such as `new URL("./dir/", import.meta.url)`), converting them to filesystem paths. Plain strings are still treated as literal paths, matching Node's `fs`. (by [@alexander-akait](https://github.com/alexander-akait) in [#604](https://github.com/webpack/enhanced-resolve/pull/604))

## 5.22.2

### Patch Changes

- Fall back to the next `modules` entry when a package `exports` target is filtered out by `restrictions`, instead of throwing. (by [@alexander-akait](https://github.com/alexander-akait) in [#600](https://github.com/webpack/enhanced-resolve/pull/600))

## 5.22.1

### Patch Changes

- Fix `restrictions` bypass via an in-root symlink pointing outside the root. (by [@alexander-akait](https://github.com/alexander-akait) in [#595](https://github.com/webpack/enhanced-resolve/pull/595))

## 5.22.0

### Minor Changes

- `CachedInputFileSystem#purge` accepts a second `{ exact?: boolean }` argument; `exact: true` removes only entries whose key matches `what` exactly instead of any entry whose key starts with `what`. (by [@alexander-akait](https://github.com/alexander-akait) in [#591](https://github.com/webpack/enhanced-resolve/pull/591))

## 5.21.6

### Patch Changes

- Speed up alias resolution on the hot path. (by [@alexander-akait](https://github.com/alexander-akait) in [#589](https://github.com/webpack/enhanced-resolve/pull/589))
  - `AliasPlugin` / `TsconfigPathsPlugin`: bucket compiled alias options by the first char code of `name`, so resolves skip options whose name can't possibly match the request's first char. Gated to cases with 2+ distinct first chars so degenerate single-bucket lists (e.g. long alias chains) don't pay for the `Map.get`.
  - `TsconfigPathsPlugin`: memoize `_selectPathsDataForContext(map, requestPath)` per map so the per-source-file `contextList` scan only runs once per directory. Gated to maps with 2+ contexts so single-context tsconfigs aren't penalized by the cache lookup.

  Biggest wins on alias-heavy configs (300+ entries): `huge-alias-miss` +151%, `huge-alias-list` +126%, `alias-first-char-miss` +120%.

## 5.21.5

### Patch Changes

- Don't add configDir to modules when tsconfig has no baseUrl. (by [@alexander-akait](https://github.com/alexander-akait) in [`61f36fd`](https://github.com/webpack/enhanced-resolve/commit/61f36fd0bb7130a680fe747dc5e2d6589e3c9147))

## 5.21.4

### Patch Changes

- When `tsconfig: true` is used, walk up parent directories to find `tsconfig.json`, matching TypeScript's own `findConfigFile` behavior. (by [@xiaoxiaojx](https://github.com/xiaoxiaojx) in [#585](https://github.com/webpack/enhanced-resolve/pull/585))

## 5.21.3

### Patch Changes

- TsconfigPathsPlugin now falls through to normal module resolution when a `paths` pattern matches but the mapped path does not exist, matching TypeScript's native resolution behavior. Previously, patterns like `"@*"` would block scoped npm packages (e.g. `@sentry/react`) from resolving via `node_modules`. (by [@xiaoxiaojx](https://github.com/xiaoxiaojx) in [#579](https://github.com/webpack/enhanced-resolve/pull/579))

## 5.21.2

### Patch Changes

- Fix TsconfigPathsPlugin circular project references causing stack overflow, add support for extending from unscoped npm packages, and use `stat` instead of `readFile` for existence checks in extends resolution. (by [@xiaoxiaojx](https://github.com/xiaoxiaojx) in [#575](https://github.com/webpack/enhanced-resolve/pull/575))

- perf: dedupe miss paths in `DirectoryExistsPlugin`/`FileExistsPlugin` and prune the per-resolve `TsconfigPathsPlugin` context scan. (by [@alexander-akait](https://github.com/alexander-akait) in [#574](https://github.com/webpack/enhanced-resolve/pull/574))

- perf: drop a dead Map lookup in `findMatch` and flatten `AliasFieldPlugin`'s cache check. (by [@alexander-akait](https://github.com/alexander-akait) in [#574](https://github.com/webpack/enhanced-resolve/pull/574))

- perf: hot-path tweaks in `ImportsFieldPlugin`, `AliasUtils`, and `util/entrypoints`. (by [@alexander-akait](https://github.com/alexander-akait) in [#574](https://github.com/webpack/enhanced-resolve/pull/574))

- perf: cut per-resolve allocations in `Resolver.parse`, `loadDescriptionFile`, and `TsconfigPathsPlugin._selectPathsDataForContext`. (by [@alexander-akait](https://github.com/alexander-akait) in [#574](https://github.com/webpack/enhanced-resolve/pull/574))

## 5.21.1

### Patch Changes

- Allocation-free reductions on hot-path code: hoist `/#/g`, `/\$/g` and `/\\/g` to module-level constants and gate the corresponding `.replace` calls behind `includes(…)` so paths/queries/requests without the match char skip the regex state machine entirely (the common case); share a single `EMPTY_NO_MATCH` tuple instead of allocating `[[], null]` per "no match" / "no condition matched" return; switch `directMapping`'s `for...of` over `mappingTarget` and inner results to indexed loops to avoid iterator-object allocation per call; inline `isConditionalMapping` at its two hot-path call sites and merge the duplicate `default` / `conditionNames.has(condition)` branches in `computeConditionalMapping`; replace `invalidSegmentRegEx.exec(…) !== null` with `.test(…)` (no match-array allocation); drop the dead `deprecatedInvalidSegmentRegEx.test(…) !== null` clause in `ImportsFieldPlugin` (`.test` returns boolean; `true !== null` and `false !== null` are both true, so it was `&& true`); drop the redundant `relativePath.length === 0` guard before `!startsWith("./")` in `ExportsFieldPlugin` (the empty-string case is already covered). (by [@alexander-akait](https://github.com/alexander-akait) in [#558](https://github.com/webpack/enhanced-resolve/pull/558))

- restore plugin compatibility for `[...resolveContext.stack]` iteration (by [@alexander-akait](https://github.com/alexander-akait) in [#569](https://github.com/webpack/enhanced-resolve/pull/569))

- fix `TsconfigPathsPlugin` to support `resolveSync` with `useSyncFileSystemCalls` (by [@alexander-akait](https://github.com/alexander-akait) in [#572](https://github.com/webpack/enhanced-resolve/pull/572))

## 5.21.0

### Minor Changes

- Added promise API and support to resolve without `context` and `resolveContext`. (by [@alexander-akait](https://github.com/alexander-akait) in [#520](https://github.com/webpack/enhanced-resolve/pull/520))

- Add `extensionAliasForExports` option. When `true`, `extensionAlias` also applies to paths resolved through the `package.json` `exports` field. Off by default to match Node.js; opt in for full TypeScript-resolver parity with packages that ship `.ts` sources alongside the compiled `.js` they declare in `exports`. (by [@alexander-akait](https://github.com/alexander-akait) in [#554](https://github.com/webpack/enhanced-resolve/pull/554))

### Patch Changes

- Properly handle DOS device paths (`\\?\…` and `\\.\…`). (by [@alexander-akait](https://github.com/alexander-akait) in [#551](https://github.com/webpack/enhanced-resolve/pull/551))

- Prevent fallback to parent node_modules when the `exports` field target file is not found. (by [@xiaoxiaojx](https://github.com/xiaoxiaojx) in [#495](https://github.com/webpack/enhanced-resolve/pull/495))

- Imports field spec deviation: non-relative targets (e.g. `"#a": "#b"`) no longer re-enter imports resolution, aligning with the Node.js ESM spec where `PACKAGE_IMPORTS_RESOLVE` does not recursively resolve `#` specifiers. (by [@xiaoxiaojx](https://github.com/xiaoxiaojx) in [#503](https://github.com/webpack/enhanced-resolve/pull/503))

  Previously `{ "#a": "#b", "#b": "./the.js" }` would chain-resolve `#a` to `./the.js`; now it correctly fails, matching Node.js behavior.

- Move `cachedJoin`/`cachedDirname`/`createCachedBasename` caches from module-level globals to per-Resolver instances. This prevents unbounded memory growth in long-running processes — when a Resolver is garbage collected, its join/dirname/basename caches are released with it. (by [@xiaoxiaojx](https://github.com/xiaoxiaojx) in [#507](https://github.com/webpack/enhanced-resolve/pull/507))

- Fixed when `tsconfig: true` is used (default config file) and no `tsconfig.json` exists. (by [@xiaoxiaojx](https://github.com/xiaoxiaojx) in [#502](https://github.com/webpack/enhanced-resolve/pull/502))

- Apply the `extensionAlias` option to the `imports` field to be align with typescript resolution. (by [@alexander-akait](https://github.com/alexander-akait) in [#549](https://github.com/webpack/enhanced-resolve/pull/549))

- Improved performance of the many plugins. (by [@alexander-akait](https://github.com/alexander-akait) in [#529](https://github.com/webpack/enhanced-resolve/pull/529))

- Replace the `Set<string>`-based resolver stack with a singly-linked `StackEntry` class that exposes a Set-compatible API. (by [@xiaoxiaojx](https://github.com/xiaoxiaojx) in [#526](https://github.com/webpack/enhanced-resolve/pull/526))

  Each `doResolve` call now prepends a single linked-list node instead of cloning the entire Set, making stack push O(1) in time and memory. Recursion detection walks the linked list (O(n)), but because the stack is typically shallow this is much cheaper than cloning a Set per call.

- Cache the result of `stripJsonComments` + `JSON.parse` in `readJson` using a `WeakMap` keyed by the raw file buffer. This avoids redundant comment-stripping and JSON parsing on every resolve call that reads tsconfig.json files (via `stripComments: true`), improving TsconfigPathsPlugin warm performance by ~20-35% depending on the depth of the `extends` chain. (by [@xiaoxiaojx](https://github.com/xiaoxiaojx) in [#524](https://github.com/webpack/enhanced-resolve/pull/524))

- Avoid OOM in CachedInputFileSystem when duration is Infinity. (by [@alexander-akait](https://github.com/alexander-akait) in [#527](https://github.com/webpack/enhanced-resolve/pull/527))

## 5.20.1

### Patch Changes

- Optimize `TsconfigPathsPlugin` and fix extends resolution bugs. (by [@alexander-akait](https://github.com/alexander-akait) in [#492](https://github.com/webpack/enhanced-resolve/pull/492))

- Improve resolver cache hit rate. (by [@alexander-akait](https://github.com/alexander-akait) in [#492](https://github.com/webpack/enhanced-resolve/pull/492))
