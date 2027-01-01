"use strict";

// Generates `types/` from the JSDoc in `lib/`.
//
// For a file with `module.exports = value` and typedefs, TypeScript 7 writes
// `export = value` next to `export type`. Older versions reject that (TS2309),
// so the types are exported from a namespace merged with the value instead.
// TODO remove this script when TypeScript 6 and older don't need to be supported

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
