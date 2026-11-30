---
"enhanced-resolve": patch
---

Reuse the `TsconfigPathsPlugin` paths map while the tsconfig file is unchanged in the file system cache, instead of rebuilding it for every resolve.
