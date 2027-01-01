---
"enhanced-resolve": minor
---

Moved shared types, so that every TypeScript version accepts the published declarations. Types exported by `enhanced-resolve` are unchanged; deep imports such as `enhanced-resolve/types/Resolver` have to use the new place, mostly `enhanced-resolve/types/ResolverFactory` and `enhanced-resolve/types/util/fs`. The internal types `FunctionReturning`, `GetPathsResult`, `Iterator`, `MainFieldRequest` and `StripJsonCommentsOptions` are no longer exported.
