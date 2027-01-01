declare const _exports: ResolveFunctionAsync & {
	readonly sync: ResolveFunction;
	readonly promise: ResolveFunctionPromise;
	create: typeof create & {
		readonly sync: typeof createSync;
		readonly promise: typeof createPromise;
	};
	readonly ResolverFactory: typeof import("./ResolverFactory");
	readonly CachedInputFileSystem: {
		new (
			fileSystem: import("./CachedInputFileSystem").BaseFileSystem,
			duration: number,
		): {
			fileSystem: import("./CachedInputFileSystem").BaseFileSystem;
			_lstatBackend:
				| {
						_duration: number;
						_provider: Function | undefined;
						_syncProvider: Function | undefined;
						_providerContext: import("./CachedInputFileSystem").BaseFileSystem;
						_activeAsyncOperations: Map<
							string,
							import("./CachedInputFileSystem").FileSystemCallback<
								import("./CachedInputFileSystem").EXPECTED_ANY
							>[]
						>;
						_data: Map<
							string,
							{
								err: Error | null;
								result?: import("./CachedInputFileSystem").EXPECTED_ANY;
								level: Set<string>;
							}
						>;
						_release: (() => void) | undefined;
						_levels: Set<string>[];
						_currentLevel: number;
						_tickInterval: number;
						_mode: 0 | 1 | 2;
						_timeout: NodeJS.Timeout | undefined;
						_nextDecay: number | undefined;
						_derived: Map<
							string,
							import("./CachedInputFileSystem").EXPECTED_ANY
						>;
						version: number;
						provide(
							path:
								| import("./Resolver").PathLike
								| import("./Resolver").PathOrFileDescriptor,
							options: import("./CachedInputFileSystem").EXPECTED_ANY,
							callback: import("./CachedInputFileSystem").FileSystemCallback<
								import("./CachedInputFileSystem").EXPECTED_ANY
							>,
						): void;
						provideSync(
							path:
								| import("./Resolver").PathLike
								| import("./Resolver").PathOrFileDescriptor,
							options: import("./CachedInputFileSystem").EXPECTED_ANY,
						): import("./CachedInputFileSystem").EXPECTED_ANY;
						getDerived(
							key: string,
						): import("./CachedInputFileSystem").EXPECTED_ANY;
						setDerived(
							key: string,
							value: import("./CachedInputFileSystem").EXPECTED_ANY,
							version: number,
						): void;
						_dropDerived(): void;
						purge(
							what?:
								| (
										| string
										| Buffer
										| URL
										| number
										| (string | URL | Buffer | number)[]
										| Set<string | URL | Buffer | number>
								  )
								| undefined,
							options?:
								| {
										exact?: boolean;
								  }
								| undefined,
						): void;
						purgeParent(
							what?:
								| (
										| string
										| Buffer
										| URL
										| number
										| (string | URL | Buffer | number)[]
										| Set<string | URL | Buffer | number>
								  )
								| undefined,
						): void;
						_storeResult(
							path: string,
							err: Error | null,
							result: import("./CachedInputFileSystem").EXPECTED_ANY,
						): void;
						_decayLevel(): void;
						_runDecays(): void;
						_enterAsyncMode(): void;
						_enterSyncModeWhenIdle(): void;
						_enterIdleMode(): void;
				  }
				| {
						_provider: Function | undefined;
						_syncProvider: Function | undefined;
						_providerContext: import("./CachedInputFileSystem").BaseFileSystem;
						_activeAsyncOperations: Map<any, any>;
						provide:
							| ((
									path:
										| import("./Resolver").PathLike
										| import("./Resolver").PathOrFileDescriptor,
									options:
										| object
										| import("./CachedInputFileSystem").FileSystemCallback<
												import("./CachedInputFileSystem").EXPECTED_ANY
										  >
										| undefined,
									callback?:
										| import("./CachedInputFileSystem").FileSystemCallback<
												import("./CachedInputFileSystem").EXPECTED_ANY
										  >
										| undefined,
							  ) => import("./CachedInputFileSystem").EXPECTED_ANY)
							| undefined;
						provideSync:
							| ((
									path:
										| import("./Resolver").PathLike
										| import("./Resolver").PathOrFileDescriptor,
									options?: object | undefined,
							  ) => import("./CachedInputFileSystem").EXPECTED_ANY)
							| undefined;
						purge(): void;
						purgeParent(): void;
				  };
			lstat: import("./Resolver").LStat | undefined;
			lstatSync: import("./Resolver").LStatSync | undefined;
			_statBackend:
				| {
						_duration: number;
						_provider: Function | undefined;
						_syncProvider: Function | undefined;
						_providerContext: import("./CachedInputFileSystem").BaseFileSystem;
						_activeAsyncOperations: Map<
							string,
							import("./CachedInputFileSystem").FileSystemCallback<
								import("./CachedInputFileSystem").EXPECTED_ANY
							>[]
						>;
						_data: Map<
							string,
							{
								err: Error | null;
								result?: import("./CachedInputFileSystem").EXPECTED_ANY;
								level: Set<string>;
							}
						>;
						_release: (() => void) | undefined;
						_levels: Set<string>[];
						_currentLevel: number;
						_tickInterval: number;
						_mode: 0 | 1 | 2;
						_timeout: NodeJS.Timeout | undefined;
						_nextDecay: number | undefined;
						_derived: Map<
							string,
							import("./CachedInputFileSystem").EXPECTED_ANY
						>;
						version: number;
						provide(
							path:
								| import("./Resolver").PathLike
								| import("./Resolver").PathOrFileDescriptor,
							options: import("./CachedInputFileSystem").EXPECTED_ANY,
							callback: import("./CachedInputFileSystem").FileSystemCallback<
								import("./CachedInputFileSystem").EXPECTED_ANY
							>,
						): void;
						provideSync(
							path:
								| import("./Resolver").PathLike
								| import("./Resolver").PathOrFileDescriptor,
							options: import("./CachedInputFileSystem").EXPECTED_ANY,
						): import("./CachedInputFileSystem").EXPECTED_ANY;
						getDerived(
							key: string,
						): import("./CachedInputFileSystem").EXPECTED_ANY;
						setDerived(
							key: string,
							value: import("./CachedInputFileSystem").EXPECTED_ANY,
							version: number,
						): void;
						_dropDerived(): void;
						purge(
							what?:
								| (
										| string
										| Buffer
										| URL
										| number
										| (string | URL | Buffer | number)[]
										| Set<string | URL | Buffer | number>
								  )
								| undefined,
							options?:
								| {
										exact?: boolean;
								  }
								| undefined,
						): void;
						purgeParent(
							what?:
								| (
										| string
										| Buffer
										| URL
										| number
										| (string | URL | Buffer | number)[]
										| Set<string | URL | Buffer | number>
								  )
								| undefined,
						): void;
						_storeResult(
							path: string,
							err: Error | null,
							result: import("./CachedInputFileSystem").EXPECTED_ANY,
						): void;
						_decayLevel(): void;
						_runDecays(): void;
						_enterAsyncMode(): void;
						_enterSyncModeWhenIdle(): void;
						_enterIdleMode(): void;
				  }
				| {
						_provider: Function | undefined;
						_syncProvider: Function | undefined;
						_providerContext: import("./CachedInputFileSystem").BaseFileSystem;
						_activeAsyncOperations: Map<any, any>;
						provide:
							| ((
									path:
										| import("./Resolver").PathLike
										| import("./Resolver").PathOrFileDescriptor,
									options:
										| object
										| import("./CachedInputFileSystem").FileSystemCallback<
												import("./CachedInputFileSystem").EXPECTED_ANY
										  >
										| undefined,
									callback?:
										| import("./CachedInputFileSystem").FileSystemCallback<
												import("./CachedInputFileSystem").EXPECTED_ANY
										  >
										| undefined,
							  ) => import("./CachedInputFileSystem").EXPECTED_ANY)
							| undefined;
						provideSync:
							| ((
									path:
										| import("./Resolver").PathLike
										| import("./Resolver").PathOrFileDescriptor,
									options?: object | undefined,
							  ) => import("./CachedInputFileSystem").EXPECTED_ANY)
							| undefined;
						purge(): void;
						purgeParent(): void;
				  };
			stat: import("./Resolver").Stat;
			statSync: import("./Resolver").StatSync;
			_readdirBackend:
				| {
						_duration: number;
						_provider: Function | undefined;
						_syncProvider: Function | undefined;
						_providerContext: import("./CachedInputFileSystem").BaseFileSystem;
						_activeAsyncOperations: Map<
							string,
							import("./CachedInputFileSystem").FileSystemCallback<
								import("./CachedInputFileSystem").EXPECTED_ANY
							>[]
						>;
						_data: Map<
							string,
							{
								err: Error | null;
								result?: import("./CachedInputFileSystem").EXPECTED_ANY;
								level: Set<string>;
							}
						>;
						_release: (() => void) | undefined;
						_levels: Set<string>[];
						_currentLevel: number;
						_tickInterval: number;
						_mode: 0 | 1 | 2;
						_timeout: NodeJS.Timeout | undefined;
						_nextDecay: number | undefined;
						_derived: Map<
							string,
							import("./CachedInputFileSystem").EXPECTED_ANY
						>;
						version: number;
						provide(
							path:
								| import("./Resolver").PathLike
								| import("./Resolver").PathOrFileDescriptor,
							options: import("./CachedInputFileSystem").EXPECTED_ANY,
							callback: import("./CachedInputFileSystem").FileSystemCallback<
								import("./CachedInputFileSystem").EXPECTED_ANY
							>,
						): void;
						provideSync(
							path:
								| import("./Resolver").PathLike
								| import("./Resolver").PathOrFileDescriptor,
							options: import("./CachedInputFileSystem").EXPECTED_ANY,
						): import("./CachedInputFileSystem").EXPECTED_ANY;
						getDerived(
							key: string,
						): import("./CachedInputFileSystem").EXPECTED_ANY;
						setDerived(
							key: string,
							value: import("./CachedInputFileSystem").EXPECTED_ANY,
							version: number,
						): void;
						_dropDerived(): void;
						purge(
							what?:
								| (
										| string
										| Buffer
										| URL
										| number
										| (string | URL | Buffer | number)[]
										| Set<string | URL | Buffer | number>
								  )
								| undefined,
							options?:
								| {
										exact?: boolean;
								  }
								| undefined,
						): void;
						purgeParent(
							what?:
								| (
										| string
										| Buffer
										| URL
										| number
										| (string | URL | Buffer | number)[]
										| Set<string | URL | Buffer | number>
								  )
								| undefined,
						): void;
						_storeResult(
							path: string,
							err: Error | null,
							result: import("./CachedInputFileSystem").EXPECTED_ANY,
						): void;
						_decayLevel(): void;
						_runDecays(): void;
						_enterAsyncMode(): void;
						_enterSyncModeWhenIdle(): void;
						_enterIdleMode(): void;
				  }
				| {
						_provider: Function | undefined;
						_syncProvider: Function | undefined;
						_providerContext: import("./CachedInputFileSystem").BaseFileSystem;
						_activeAsyncOperations: Map<any, any>;
						provide:
							| ((
									path:
										| import("./Resolver").PathLike
										| import("./Resolver").PathOrFileDescriptor,
									options:
										| object
										| import("./CachedInputFileSystem").FileSystemCallback<
												import("./CachedInputFileSystem").EXPECTED_ANY
										  >
										| undefined,
									callback?:
										| import("./CachedInputFileSystem").FileSystemCallback<
												import("./CachedInputFileSystem").EXPECTED_ANY
										  >
										| undefined,
							  ) => import("./CachedInputFileSystem").EXPECTED_ANY)
							| undefined;
						provideSync:
							| ((
									path:
										| import("./Resolver").PathLike
										| import("./Resolver").PathOrFileDescriptor,
									options?: object | undefined,
							  ) => import("./CachedInputFileSystem").EXPECTED_ANY)
							| undefined;
						purge(): void;
						purgeParent(): void;
				  };
			readdir: import("./Resolver").Readdir;
			readdirSync: import("./Resolver").ReaddirSync;
			_readFileBackend:
				| {
						_duration: number;
						_provider: Function | undefined;
						_syncProvider: Function | undefined;
						_providerContext: import("./CachedInputFileSystem").BaseFileSystem;
						_activeAsyncOperations: Map<
							string,
							import("./CachedInputFileSystem").FileSystemCallback<
								import("./CachedInputFileSystem").EXPECTED_ANY
							>[]
						>;
						_data: Map<
							string,
							{
								err: Error | null;
								result?: import("./CachedInputFileSystem").EXPECTED_ANY;
								level: Set<string>;
							}
						>;
						_release: (() => void) | undefined;
						_levels: Set<string>[];
						_currentLevel: number;
						_tickInterval: number;
						_mode: 0 | 1 | 2;
						_timeout: NodeJS.Timeout | undefined;
						_nextDecay: number | undefined;
						_derived: Map<
							string,
							import("./CachedInputFileSystem").EXPECTED_ANY
						>;
						version: number;
						provide(
							path:
								| import("./Resolver").PathLike
								| import("./Resolver").PathOrFileDescriptor,
							options: import("./CachedInputFileSystem").EXPECTED_ANY,
							callback: import("./CachedInputFileSystem").FileSystemCallback<
								import("./CachedInputFileSystem").EXPECTED_ANY
							>,
						): void;
						provideSync(
							path:
								| import("./Resolver").PathLike
								| import("./Resolver").PathOrFileDescriptor,
							options: import("./CachedInputFileSystem").EXPECTED_ANY,
						): import("./CachedInputFileSystem").EXPECTED_ANY;
						getDerived(
							key: string,
						): import("./CachedInputFileSystem").EXPECTED_ANY;
						setDerived(
							key: string,
							value: import("./CachedInputFileSystem").EXPECTED_ANY,
							version: number,
						): void;
						_dropDerived(): void;
						purge(
							what?:
								| (
										| string
										| Buffer
										| URL
										| number
										| (string | URL | Buffer | number)[]
										| Set<string | URL | Buffer | number>
								  )
								| undefined,
							options?:
								| {
										exact?: boolean;
								  }
								| undefined,
						): void;
						purgeParent(
							what?:
								| (
										| string
										| Buffer
										| URL
										| number
										| (string | URL | Buffer | number)[]
										| Set<string | URL | Buffer | number>
								  )
								| undefined,
						): void;
						_storeResult(
							path: string,
							err: Error | null,
							result: import("./CachedInputFileSystem").EXPECTED_ANY,
						): void;
						_decayLevel(): void;
						_runDecays(): void;
						_enterAsyncMode(): void;
						_enterSyncModeWhenIdle(): void;
						_enterIdleMode(): void;
				  }
				| {
						_provider: Function | undefined;
						_syncProvider: Function | undefined;
						_providerContext: import("./CachedInputFileSystem").BaseFileSystem;
						_activeAsyncOperations: Map<any, any>;
						provide:
							| ((
									path:
										| import("./Resolver").PathLike
										| import("./Resolver").PathOrFileDescriptor,
									options:
										| object
										| import("./CachedInputFileSystem").FileSystemCallback<
												import("./CachedInputFileSystem").EXPECTED_ANY
										  >
										| undefined,
									callback?:
										| import("./CachedInputFileSystem").FileSystemCallback<
												import("./CachedInputFileSystem").EXPECTED_ANY
										  >
										| undefined,
							  ) => import("./CachedInputFileSystem").EXPECTED_ANY)
							| undefined;
						provideSync:
							| ((
									path:
										| import("./Resolver").PathLike
										| import("./Resolver").PathOrFileDescriptor,
									options?: object | undefined,
							  ) => import("./CachedInputFileSystem").EXPECTED_ANY)
							| undefined;
						purge(): void;
						purgeParent(): void;
				  };
			readFile: import("./Resolver").ReadFile;
			readFileSync: import("./Resolver").ReadFileSync;
			_readJsonBackend:
				| {
						_duration: number;
						_provider: Function | undefined;
						_syncProvider: Function | undefined;
						_providerContext: import("./CachedInputFileSystem").BaseFileSystem;
						_activeAsyncOperations: Map<
							string,
							import("./CachedInputFileSystem").FileSystemCallback<
								import("./CachedInputFileSystem").EXPECTED_ANY
							>[]
						>;
						_data: Map<
							string,
							{
								err: Error | null;
								result?: import("./CachedInputFileSystem").EXPECTED_ANY;
								level: Set<string>;
							}
						>;
						_release: (() => void) | undefined;
						_levels: Set<string>[];
						_currentLevel: number;
						_tickInterval: number;
						_mode: 0 | 1 | 2;
						_timeout: NodeJS.Timeout | undefined;
						_nextDecay: number | undefined;
						_derived: Map<
							string,
							import("./CachedInputFileSystem").EXPECTED_ANY
						>;
						version: number;
						provide(
							path:
								| import("./Resolver").PathLike
								| import("./Resolver").PathOrFileDescriptor,
							options: import("./CachedInputFileSystem").EXPECTED_ANY,
							callback: import("./CachedInputFileSystem").FileSystemCallback<
								import("./CachedInputFileSystem").EXPECTED_ANY
							>,
						): void;
						provideSync(
							path:
								| import("./Resolver").PathLike
								| import("./Resolver").PathOrFileDescriptor,
							options: import("./CachedInputFileSystem").EXPECTED_ANY,
						): import("./CachedInputFileSystem").EXPECTED_ANY;
						getDerived(
							key: string,
						): import("./CachedInputFileSystem").EXPECTED_ANY;
						setDerived(
							key: string,
							value: import("./CachedInputFileSystem").EXPECTED_ANY,
							version: number,
						): void;
						_dropDerived(): void;
						purge(
							what?:
								| (
										| string
										| Buffer
										| URL
										| number
										| (string | URL | Buffer | number)[]
										| Set<string | URL | Buffer | number>
								  )
								| undefined,
							options?:
								| {
										exact?: boolean;
								  }
								| undefined,
						): void;
						purgeParent(
							what?:
								| (
										| string
										| Buffer
										| URL
										| number
										| (string | URL | Buffer | number)[]
										| Set<string | URL | Buffer | number>
								  )
								| undefined,
						): void;
						_storeResult(
							path: string,
							err: Error | null,
							result: import("./CachedInputFileSystem").EXPECTED_ANY,
						): void;
						_decayLevel(): void;
						_runDecays(): void;
						_enterAsyncMode(): void;
						_enterSyncModeWhenIdle(): void;
						_enterIdleMode(): void;
				  }
				| {
						_provider: Function | undefined;
						_syncProvider: Function | undefined;
						_providerContext: import("./CachedInputFileSystem").BaseFileSystem;
						_activeAsyncOperations: Map<any, any>;
						provide:
							| ((
									path:
										| import("./Resolver").PathLike
										| import("./Resolver").PathOrFileDescriptor,
									options:
										| object
										| import("./CachedInputFileSystem").FileSystemCallback<
												import("./CachedInputFileSystem").EXPECTED_ANY
										  >
										| undefined,
									callback?:
										| import("./CachedInputFileSystem").FileSystemCallback<
												import("./CachedInputFileSystem").EXPECTED_ANY
										  >
										| undefined,
							  ) => import("./CachedInputFileSystem").EXPECTED_ANY)
							| undefined;
						provideSync:
							| ((
									path:
										| import("./Resolver").PathLike
										| import("./Resolver").PathOrFileDescriptor,
									options?: object | undefined,
							  ) => import("./CachedInputFileSystem").EXPECTED_ANY)
							| undefined;
						purge(): void;
						purgeParent(): void;
				  };
			readJson: import("./Resolver").ReadJson | undefined;
			readJsonSync: import("./Resolver").ReadJsonSync | undefined;
			_readlinkBackend:
				| {
						_duration: number;
						_provider: Function | undefined;
						_syncProvider: Function | undefined;
						_providerContext: import("./CachedInputFileSystem").BaseFileSystem;
						_activeAsyncOperations: Map<
							string,
							import("./CachedInputFileSystem").FileSystemCallback<
								import("./CachedInputFileSystem").EXPECTED_ANY
							>[]
						>;
						_data: Map<
							string,
							{
								err: Error | null;
								result?: import("./CachedInputFileSystem").EXPECTED_ANY;
								level: Set<string>;
							}
						>;
						_release: (() => void) | undefined;
						_levels: Set<string>[];
						_currentLevel: number;
						_tickInterval: number;
						_mode: 0 | 1 | 2;
						_timeout: NodeJS.Timeout | undefined;
						_nextDecay: number | undefined;
						_derived: Map<
							string,
							import("./CachedInputFileSystem").EXPECTED_ANY
						>;
						version: number;
						provide(
							path:
								| import("./Resolver").PathLike
								| import("./Resolver").PathOrFileDescriptor,
							options: import("./CachedInputFileSystem").EXPECTED_ANY,
							callback: import("./CachedInputFileSystem").FileSystemCallback<
								import("./CachedInputFileSystem").EXPECTED_ANY
							>,
						): void;
						provideSync(
							path:
								| import("./Resolver").PathLike
								| import("./Resolver").PathOrFileDescriptor,
							options: import("./CachedInputFileSystem").EXPECTED_ANY,
						): import("./CachedInputFileSystem").EXPECTED_ANY;
						getDerived(
							key: string,
						): import("./CachedInputFileSystem").EXPECTED_ANY;
						setDerived(
							key: string,
							value: import("./CachedInputFileSystem").EXPECTED_ANY,
							version: number,
						): void;
						_dropDerived(): void;
						purge(
							what?:
								| (
										| string
										| Buffer
										| URL
										| number
										| (string | URL | Buffer | number)[]
										| Set<string | URL | Buffer | number>
								  )
								| undefined,
							options?:
								| {
										exact?: boolean;
								  }
								| undefined,
						): void;
						purgeParent(
							what?:
								| (
										| string
										| Buffer
										| URL
										| number
										| (string | URL | Buffer | number)[]
										| Set<string | URL | Buffer | number>
								  )
								| undefined,
						): void;
						_storeResult(
							path: string,
							err: Error | null,
							result: import("./CachedInputFileSystem").EXPECTED_ANY,
						): void;
						_decayLevel(): void;
						_runDecays(): void;
						_enterAsyncMode(): void;
						_enterSyncModeWhenIdle(): void;
						_enterIdleMode(): void;
				  }
				| {
						_provider: Function | undefined;
						_syncProvider: Function | undefined;
						_providerContext: import("./CachedInputFileSystem").BaseFileSystem;
						_activeAsyncOperations: Map<any, any>;
						provide:
							| ((
									path:
										| import("./Resolver").PathLike
										| import("./Resolver").PathOrFileDescriptor,
									options:
										| object
										| import("./CachedInputFileSystem").FileSystemCallback<
												import("./CachedInputFileSystem").EXPECTED_ANY
										  >
										| undefined,
									callback?:
										| import("./CachedInputFileSystem").FileSystemCallback<
												import("./CachedInputFileSystem").EXPECTED_ANY
										  >
										| undefined,
							  ) => import("./CachedInputFileSystem").EXPECTED_ANY)
							| undefined;
						provideSync:
							| ((
									path:
										| import("./Resolver").PathLike
										| import("./Resolver").PathOrFileDescriptor,
									options?: object | undefined,
							  ) => import("./CachedInputFileSystem").EXPECTED_ANY)
							| undefined;
						purge(): void;
						purgeParent(): void;
				  };
			readlink: import("./Resolver").Readlink;
			readlinkSync: import("./Resolver").ReadlinkSync;
			_realpathBackend:
				| {
						_duration: number;
						_provider: Function | undefined;
						_syncProvider: Function | undefined;
						_providerContext: import("./CachedInputFileSystem").BaseFileSystem;
						_activeAsyncOperations: Map<
							string,
							import("./CachedInputFileSystem").FileSystemCallback<
								import("./CachedInputFileSystem").EXPECTED_ANY
							>[]
						>;
						_data: Map<
							string,
							{
								err: Error | null;
								result?: import("./CachedInputFileSystem").EXPECTED_ANY;
								level: Set<string>;
							}
						>;
						_release: (() => void) | undefined;
						_levels: Set<string>[];
						_currentLevel: number;
						_tickInterval: number;
						_mode: 0 | 1 | 2;
						_timeout: NodeJS.Timeout | undefined;
						_nextDecay: number | undefined;
						_derived: Map<
							string,
							import("./CachedInputFileSystem").EXPECTED_ANY
						>;
						version: number;
						provide(
							path:
								| import("./Resolver").PathLike
								| import("./Resolver").PathOrFileDescriptor,
							options: import("./CachedInputFileSystem").EXPECTED_ANY,
							callback: import("./CachedInputFileSystem").FileSystemCallback<
								import("./CachedInputFileSystem").EXPECTED_ANY
							>,
						): void;
						provideSync(
							path:
								| import("./Resolver").PathLike
								| import("./Resolver").PathOrFileDescriptor,
							options: import("./CachedInputFileSystem").EXPECTED_ANY,
						): import("./CachedInputFileSystem").EXPECTED_ANY;
						getDerived(
							key: string,
						): import("./CachedInputFileSystem").EXPECTED_ANY;
						setDerived(
							key: string,
							value: import("./CachedInputFileSystem").EXPECTED_ANY,
							version: number,
						): void;
						_dropDerived(): void;
						purge(
							what?:
								| (
										| string
										| Buffer
										| URL
										| number
										| (string | URL | Buffer | number)[]
										| Set<string | URL | Buffer | number>
								  )
								| undefined,
							options?:
								| {
										exact?: boolean;
								  }
								| undefined,
						): void;
						purgeParent(
							what?:
								| (
										| string
										| Buffer
										| URL
										| number
										| (string | URL | Buffer | number)[]
										| Set<string | URL | Buffer | number>
								  )
								| undefined,
						): void;
						_storeResult(
							path: string,
							err: Error | null,
							result: import("./CachedInputFileSystem").EXPECTED_ANY,
						): void;
						_decayLevel(): void;
						_runDecays(): void;
						_enterAsyncMode(): void;
						_enterSyncModeWhenIdle(): void;
						_enterIdleMode(): void;
				  }
				| {
						_provider: Function | undefined;
						_syncProvider: Function | undefined;
						_providerContext: import("./CachedInputFileSystem").BaseFileSystem;
						_activeAsyncOperations: Map<any, any>;
						provide:
							| ((
									path:
										| import("./Resolver").PathLike
										| import("./Resolver").PathOrFileDescriptor,
									options:
										| object
										| import("./CachedInputFileSystem").FileSystemCallback<
												import("./CachedInputFileSystem").EXPECTED_ANY
										  >
										| undefined,
									callback?:
										| import("./CachedInputFileSystem").FileSystemCallback<
												import("./CachedInputFileSystem").EXPECTED_ANY
										  >
										| undefined,
							  ) => import("./CachedInputFileSystem").EXPECTED_ANY)
							| undefined;
						provideSync:
							| ((
									path:
										| import("./Resolver").PathLike
										| import("./Resolver").PathOrFileDescriptor,
									options?: object | undefined,
							  ) => import("./CachedInputFileSystem").EXPECTED_ANY)
							| undefined;
						purge(): void;
						purgeParent(): void;
				  };
			realpath: import("./Resolver").RealPath | undefined;
			realpathSync: import("./Resolver").RealPathSync | undefined;
			purge(
				what?:
					| (
							| string
							| Buffer
							| URL
							| number
							| (string | URL | Buffer | number)[]
							| Set<string | URL | Buffer | number>
					  )
					| undefined,
				options?:
					| {
							exact?: boolean;
							readdirPrefix?: boolean;
					  }
					| undefined,
			): void;
		};
	};
	readonly CloneBasenamePlugin: {
		new (
			source: string | import("./Resolver").ResolveStepHook,
			target: string | import("./Resolver").ResolveStepHook,
		): import("./CloneBasenamePlugin");
	};
	readonly LogInfoPlugin: {
		new (
			source: string | import("./Resolver").ResolveStepHook,
		): import("./LogInfoPlugin");
	};
	/** @returns {typeof import("./TsconfigPathsPlugin")} the plugin */
	readonly TsconfigPathsPlugin: typeof import("./TsconfigPathsPlugin");
	readonly forEachBail: <T, Z>(
		array: T[],
		iterator: import("./forEachBail").Iterator<T, Z>,
		callback: (err?: null | Error, result?: null | Z, i?: number) => void,
	) => void;
};
export = _exports;
declare namespace _exports {
	export {
		CachedInputFileSystem,
		BaseFileSystem,
		CloneBasenamePlugin,
		LogInfoPlugin,
		PnpApi,
		Resolver,
		Context,
		FileSystem,
		ResolveCallback,
		ResolveContext,
		ResolveRequest,
		SyncFileSystem,
		Plugin,
		ResolveOptions,
		TsconfigPathsPlugin,
		UnsafeCache,
		ResolveFunctionAsync,
		ResolveFunction,
		ResolveFunctionPromise,
		ResolveOptionsOptionalFS,
	};
}
type CachedInputFileSystem = import("./CachedInputFileSystem");
type BaseFileSystem = import("./CachedInputFileSystem").BaseFileSystem;
type CloneBasenamePlugin = import("./CloneBasenamePlugin");
type LogInfoPlugin = import("./LogInfoPlugin");
type PnpApi = import("./PnpPlugin").PnpApiImpl;
type Resolver = import("./Resolver");
type Context = import("./Resolver").Context;
type FileSystem = import("./Resolver").FileSystem;
type ResolveCallback = import("./Resolver").ResolveCallback;
type ResolveContext = import("./Resolver").ResolveContext;
type ResolveRequest = import("./Resolver").ResolveRequest;
type SyncFileSystem = import("./Resolver").SyncFileSystem;
type Plugin = import("./ResolverFactory").Plugin;
type ResolveOptions = import("./ResolverFactory").UserResolveOptions;
type TsconfigPathsPlugin = import("./TsconfigPathsPlugin");
type UnsafeCache = import("./UnsafeCachePlugin").Cache;
type ResolveFunctionAsync = {
	(
		context: Context,
		parent: string | URL,
		specifier: string | URL,
		resolveContext: ResolveContext,
		callback: ResolveCallback,
	): void;
	(
		context: Context,
		parent: string | URL,
		specifier: string | URL,
		callback: ResolveCallback,
	): void;
	(
		parent: string | URL,
		specifier: string | URL,
		resolveContext: ResolveContext,
		callback: ResolveCallback,
	): void;
	(
		parent: string | URL,
		specifier: string | URL,
		callback: ResolveCallback,
	): void;
};
type ResolveFunction = {
	(
		context: Context,
		parent: string | URL,
		specifier: string | URL,
		resolveContext?: ResolveContext,
	): string | false;
	(
		parent: string | URL,
		specifier: string | URL,
		resolveContext?: ResolveContext,
	): string | false;
};
type ResolveFunctionPromise = {
	(
		context: Context,
		parent: string | URL,
		specifier: string | URL,
		resolveContext?: ResolveContext,
	): Promise<string | false>;
	(
		parent: string | URL,
		specifier: string | URL,
		resolveContext?: ResolveContext,
	): Promise<string | false>;
};
type ResolveOptionsOptionalFS = Omit<ResolveOptions, "fileSystem"> &
	Partial<Pick<ResolveOptions, "fileSystem">>;
/** @typedef {Omit<ResolveOptions, "fileSystem"> & Partial<Pick<ResolveOptions, "fileSystem">>} ResolveOptionsOptionalFS */
/**
 * @param {ResolveOptionsOptionalFS} options Resolver options
 * @returns {ResolveFunctionAsync} Resolver function
 */
declare function create(
	options: ResolveOptionsOptionalFS,
): ResolveFunctionAsync;
/**
 * @param {ResolveOptionsOptionalFS} options Resolver options
 * @returns {ResolveFunction} Resolver function
 */
declare function createSync(options: ResolveOptionsOptionalFS): ResolveFunction;
/**
 * @param {ResolveOptionsOptionalFS} options Resolver options
 * @returns {ResolveFunctionPromise} Resolver function
 */
declare function createPromise(
	options: ResolveOptionsOptionalFS,
): ResolveFunctionPromise;
