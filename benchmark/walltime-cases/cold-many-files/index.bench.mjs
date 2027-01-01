/*
 * cold-many-files
 *
 * What the first build of a large project asks the file system: 5,000 modules
 * in 100 directories, resolved without an extension and then read, 100 at a
 * time as webpack does. Every iteration starts with an empty cache, so the time
 * is mostly that of file system calls, which `simulation` mode leaves out.
 */

import fs from "fs";
import os from "os";
import path from "path";
import gracefulFs from "graceful-fs";
import enhanced from "../../../lib/index.js";

const { ResolverFactory, CachedInputFileSystem } = enhanced;

const DIRECTORIES = 100;
const FILES_PER_DIRECTORY = 50;
// webpack's default `parallelism`
const PARALLELISM = 100;
// webpack's duration without `watch`
const CACHE_DURATION = 60000;

/**
 * Generated, as it is too large to commit.
 * @returns {{ root: string, requests: string[], files: string[] }} project
 */
function createProject() {
	const root = fs.realpathSync(
		fs.mkdtempSync(path.join(os.tmpdir(), "enhanced-resolve-benchmark-")),
	);
	process.on("exit", () => {
		fs.rmSync(root, { recursive: true, force: true });
	});
	fs.writeFileSync(path.join(root, "package.json"), '{"name":"project"}');
	const content = "export const value = 1;\n".repeat(40);
	const requests = [];
	const files = [];
	for (let i = 0; i < DIRECTORIES; i++) {
		const directory = path.join(root, `directory-${i}`);
		fs.mkdirSync(directory);
		for (let j = 0; j < FILES_PER_DIRECTORY; j++) {
			const file = path.join(directory, `module-${j}.js`);
			fs.writeFileSync(file, content);
			files.push(file);
			requests.push(`./directory-${i}/module-${j}`);
		}
	}
	return { root, requests, files };
}

/**
 * @template T
 * @param {T[]} items items
 * @param {(item: T, callback: (err?: Error | null) => void) => void} fn handles an item
 * @returns {Promise<void>} resolves when all are handled, `PARALLELISM` at a time
 */
const forEach = (items, fn) =>
	new Promise((resolve, reject) => {
		let next = 0;
		let done = 0;
		const start = () => {
			if (next === items.length) return;
			fn(items[next++], (err) => {
				if (err) return reject(err);
				if (++done === items.length) return resolve();
				start();
			});
		};
		for (let i = 0; i < PARALLELISM; i++) start();
	});

/**
 * @param {import("tinybench").Bench} bench bench
 */
export default function register(bench) {
	const { root, requests, files } = createProject();
	// Garbage of the previous iteration isn't part of this one
	const options = { beforeEach: () => global.gc?.() };

	bench.add(
		"cold-many-files: resolve 5000 modules",
		async () => {
			const resolver = ResolverFactory.createResolver({
				fileSystem: new CachedInputFileSystem(gracefulFs, CACHE_DURATION),
				extensions: [".ts", ".tsx", ".mjs", ".js", ".json"],
			});
			await forEach(requests, (request, callback) => {
				resolver.resolve({}, root, request, {}, callback);
			});
		},
		options,
	);

	bench.add(
		"cold-many-files: read 5000 modules",
		async () => {
			const fileSystem = new CachedInputFileSystem(gracefulFs, CACHE_DURATION);
			await forEach(files, (file, callback) => {
				fileSystem.readFile(file, callback);
			});
		},
		options,
	);
}
