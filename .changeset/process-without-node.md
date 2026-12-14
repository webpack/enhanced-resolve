---
"enhanced-resolve": patch
---

Replace the Node.js `process` built-in with own helpers, so a browser bundle needs no stand-in for it, and report a missing working directory for the `tsconfig` option instead of throwing a `TypeError` in a browser.
