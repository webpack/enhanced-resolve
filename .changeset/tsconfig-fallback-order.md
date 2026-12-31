---
"enhanced-resolve": patch
---

Apply tsconfig references to everything they include: files outside of the config's directory, a `baseUrl` without `paths`, and single files with `cacheWithContext: true`.
