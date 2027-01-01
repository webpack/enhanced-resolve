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
import * as fs from "./types/util/fs";

declare const _exports: typeof resolve;
declare namespace _exports {
	export type BaseFileSystem = fs.BaseFileSystem;
	export type CachedInputFileSystem = CachedInputFileSystemClass;
	export type CloneBasenamePlugin = CloneBasenamePluginClass;
	export type Context = factory.Context;
	export type FileSystem = fs.FileSystem;
	export type LogInfoPlugin = LogInfoPluginClass;
	export type Plugin = factory.Plugin;
	export type PnpApi = factory.PnpApiImpl;
	export type ResolveCallback = factory.ResolveCallback;
	export type ResolveContext = factory.ResolveContext;
	export type ResolveFunction = factory.ResolveFunction;
	export type ResolveFunctionAsync = factory.ResolveFunctionAsync;
	export type ResolveFunctionPromise = factory.ResolveFunctionPromise;
	export type ResolveOptions = factory.UserResolveOptions;
	export type ResolveOptionsOptionalFS = factory.ResolveOptionsOptionalFS;
	export type ResolveRequest = factory.ResolveRequest;
	export type Resolver = ResolverClass;
	export type SyncFileSystem = fs.SyncFileSystem;
	export type TsconfigPathsPlugin = TsconfigPathsPluginClass;
	export type UnsafeCache = factory.Cache;
}

export = _exports;
