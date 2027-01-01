"use strict";

// Generates `types/` from the JSDoc in `lib/`.
//
// TypeScript 7 writes two things that are invalid in declaration files:
// - `import type Default, { Named } from "…"`
// - `export = value` next to `export type`
// They are rewritten here to the equivalent valid form: two imports, and types
// exported from a namespace that is merged with the exported value.

const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const typesDir = path.join(root, "types");

/**
 * @param {string} code generated declarations
 * @returns {string} valid declarations
 */
const fixDeclarations = (code) => {
	code = code.replace(
		/^import type (\w+), (\{[^}]*\}) from (.+)$/gm,
		"import type $1 from $3\nimport type $2 from $3",
	);

	const assignment = /^export = (\w+);$/m.exec(code);
	if (assignment === null) return code;

	/** @type {string[]} */
	const names = [];
	code = code.replace(/^export (type|interface) (\w+)/gm, (_, kind, name) => {
		names.push(name);
		return `${kind} ${name}`;
	});
	if (names.length === 0) return code;

	return code.replace(
		assignment[0],
		`${assignment[0]}\ndeclare namespace ${assignment[1]} {\n\texport { ${names.join(", ")} };\n}`,
	);
};

/**
 * @param {string} dir directory
 * @returns {void}
 */
const fixDirectory = (dir) => {
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		const file = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			fixDirectory(file);
		} else {
			fs.writeFileSync(file, fixDeclarations(fs.readFileSync(file, "utf8")));
		}
	}
};

const { status } = spawnSync(
	process.execPath,
	[
		path.join(
			path.dirname(require.resolve("typescript/package.json")),
			"bin",
			"tsc",
		),
		"-p",
		"tsconfig.types.json",
	],
	{ cwd: root, stdio: "inherit" },
);
if (status !== 0) throw new Error("TypeScript failed to generate types");

fixDirectory(typesDir);
