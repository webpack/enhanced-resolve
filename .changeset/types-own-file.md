---
"enhanced-resolve": patch
---

Moved shared types to `types/types.d.ts`, so that every TypeScript version accepts the published declarations. Types exported by `enhanced-resolve` are unchanged; deep imports such as `enhanced-resolve/types/Resolver` have to use `enhanced-resolve/types/types`.
