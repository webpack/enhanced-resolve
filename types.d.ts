/*
 * The entry point of the type declarations. The declarations in `types/` are
 * generated from `lib/`; this file adds the public types to the exported value.
 */

import CachedInputFileSystemClass = require("./types/CachedInputFileSystem");
import CloneBasenamePluginClass = require("./types/CloneBasenamePlugin");
import LogInfoPluginClass = require("./types/LogInfoPlugin");
import ResolverClass = require("./types/Resolver");
import TsconfigPathsPluginClass = require("./types/TsconfigPathsPlugin");
import resolve = require("./types/index");
import * as factory from "./types/ResolverFactory";
import * as types from "./types/types";

declare const _exports: typeof resolve;
declare namespace _exports {
	export type BaseFileSystem = types.BaseFileSystem;
	export type CachedInputFileSystem = CachedInputFileSystemClass;
	export type CloneBasenamePlugin = CloneBasenamePluginClass;
	export type Context = types.Context;
	export type FileSystem = types.FileSystem;
	export type LogInfoPlugin = LogInfoPluginClass;
	export type Plugin = factory.Plugin;
	export type PnpApi = types.PnpApiImpl;
	export type ResolveCallback = types.ResolveCallback;
	export type ResolveContext = types.ResolveContext;
	export type ResolveFunction = types.ResolveFunction;
	export type ResolveFunctionAsync = types.ResolveFunctionAsync;
	export type ResolveFunctionPromise = types.ResolveFunctionPromise;
	export type ResolveOptions = factory.UserResolveOptions;
	export type ResolveOptionsOptionalFS = types.ResolveOptionsOptionalFS;
	export type ResolveRequest = types.ResolveRequest;
	export type Resolver = ResolverClass;
	export type SyncFileSystem = types.SyncFileSystem;
	export type TsconfigPathsPlugin = TsconfigPathsPluginClass;
	export type UnsafeCache = types.Cache;
}

export = _exports;
