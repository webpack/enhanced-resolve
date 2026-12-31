"use strict";

const assert = require("assert");
const { Volume } = require("memfs");
const resolve = require("../");
const { describe, it } = require("./_runner");

/**
 * @typedef {(file: string, ...args: unknown[]) => unknown} Method
 * @typedef {(err: NodeJS.ErrnoException | null, result?: unknown) => void} Callback
 * @typedef {(file: string, callback: Callback) => void} Override
 * @typedef {Map<string, { result: string, level: Set<string> }>} StatCache
 */

const names = ["stat", "lstat", "readlink", "readFile", "readdir"];

/**
 * @param {InstanceType<typeof Volume>} volume file system to wrap
 * @param {string[]} calls receives `<method> <path>` per call
 * @param {Record<string, Override>=} overrides methods replacing the volume's
 * @returns {Record<string, Method>} wrapper
 */
const record = (volume, calls, overrides = {}) => {
	/** @type {Record<string, Method>} */
	const wrapper = {};
	const methods = /** @type {Record<string, Method>} */ (
		/** @type {unknown} */ (volume)
	);
	for (const name of names) {
		for (const method of [name, `${name}Sync`]) {
			wrapper[method] = (file, ...args) => {
				calls.push(`${name} ${file}`);
				if (overrides[method]) {
					return overrides[method](file, /** @type {Callback} */ (args[0]));
				}
				return methods[method].call(volume, file, ...args);
			};
		}
	}
	return wrapper;
};

/**
 * @param {Record<string, Method>} wrapper recorded file system
 * @returns {import("../").CachedInputFileSystem} cached file system
 */
const cached = (wrapper) =>
	new resolve.CachedInputFileSystem(
		// @ts-expect-error for tests
		wrapper,
		4000,
	);

/**
 * @param {import("../").CachedInputFileSystem} fileSystem cached file system
 * @returns {NonNullable<import("../").CachedInputFileSystem["lstatListed"]>} its `lstatListed`
 */
const listed = (fileSystem) =>
	/** @type {NonNullable<typeof fileSystem.lstatListed>} */ (
		fileSystem.lstatListed
	);

/**
 * @param {string[]} calls recorded calls
 * @param {string} name method name
 * @returns {string[]} calls of that method
 */
const callsOf = (calls, name) =>
	calls.filter((call) => call.startsWith(`${name} `));

/**
 * @param {string} code error code
 * @returns {NodeJS.ErrnoException} error
 */
const error = (code) => Object.assign(new Error(code), { code });

describe("FileExistsPlugin with directory listings", () => {
	it("should answer missing extensions from one listing", (t, done) => {
		const calls = [];
		const fileSystem = cached(
			record(Volume.fromJSON({ "/p/f.js": "", "/p/g.css": "" }), calls),
		);
		const resolver = resolve.ResolverFactory.createResolver({
			fileSystem,
			extensions: [".ts", ".tsx", ".mjs", ".js"],
		});
		const missingDependencies = new Set();
		resolver.resolve(
			{},
			"/p",
			"./f",
			{ missingDependencies },
			(err, result) => {
				if (err) return done(err);
				assert.strictEqual(result, "/p/f.js");
				assert.deepStrictEqual(callsOf(calls, "readdir"), ["readdir /p"]);
				assert.deepStrictEqual(
					callsOf(calls, "lstat").filter((call) =>
						call.startsWith("lstat /p/"),
					),
					["lstat /p/f.js"],
				);
				for (const file of ["/p/f", "/p/f.ts", "/p/f.tsx", "/p/f.mjs"]) {
					assert.ok(missingDependencies.has(file), file);
				}
				done();
			},
		);
	});

	it("should pass over a missing directory without lstat", (t, done) => {
		const calls = [];
		const resolver = resolve.ResolverFactory.createResolver({
			fileSystem: cached(record(Volume.fromJSON({ "/p/f.js": "" }), calls)),
			alias: { x: ["/p/q/f", "/p/f"] },
			extensions: [".js"],
		});
		const missingDependencies = new Set();
		resolver.resolve({}, "/p", "x", { missingDependencies }, (err, result) => {
			if (err) return done(err);
			assert.strictEqual(result, "/p/f.js");
			assert.deepStrictEqual(
				calls.filter((call) => call.startsWith("lstat /p/q/")),
				[],
			);
			assert.ok(missingDependencies.has("/p/q/f.js"));
			done();
		});
	});

	it("should ask lstat for a name differing only in case", (t, done) => {
		const calls = [];
		const volume = Volume.fromJSON({ "/p/F.js": "" });
		const fileSystem = cached(
			record(volume, calls, {
				// A case-insensitive file system finds `F.js` for `f.js`
				lstat: (file, callback) =>
					volume.lstat(file.replace("/f.js", "/F.js"), callback),
			}),
		);
		const resolver = resolve.ResolverFactory.createResolver({
			fileSystem,
			extensions: [".js"],
		});
		resolver.resolve({}, "/p", "./f", {}, (err, result) => {
			if (err) return done(err);
			assert.strictEqual(result, "/p/f.js");
			done();
		});
	});

	it("should ask lstat for a name in another Unicode form", (t, done) => {
		const decomposed = "/p/e\u0301.js";
		const volume = Volume.fromJSON({ [decomposed]: "" });
		const fileSystem = cached(
			record(volume, [], {
				// A normalization-insensitive file system finds either form
				lstat: (file, callback) =>
					volume.lstat(file.normalize("NFD"), callback),
			}),
		);
		const resolver = resolve.ResolverFactory.createResolver({ fileSystem });
		resolver.resolve({}, "/p", "./\u00E9.js", {}, (err, result) => {
			if (err) return done(err);
			assert.strictEqual(result, "/p/\u00E9.js");
			done();
		});
	});

	it("should ask lstat when the directory can't be listed", (t, done) => {
		const calls = [];
		const fileSystem = cached(
			record(Volume.fromJSON({ "/p/f.js": "" }), calls, {
				readdir: (file, callback) => callback(error("EACCES")),
			}),
		);
		const resolver = resolve.ResolverFactory.createResolver({
			fileSystem,
			extensions: [".ts", ".js"],
		});
		resolver.resolve({}, "/p", "./f", {}, (err, result) => {
			if (err) return done(err);
			assert.strictEqual(result, "/p/f.js");
			assert.ok(calls.includes("lstat /p/f.ts"));
			done();
		});
	});

	it("should ask lstat when the listing isn't a list of names", (t, done) => {
		const calls = [];
		const fileSystem = cached(
			record(Volume.fromJSON({ "/p/f.js": "" }), calls, {
				readdir: (file, callback) => callback(null, [Buffer.from("f.js")]),
			}),
		);
		const resolver = resolve.ResolverFactory.createResolver({
			fileSystem,
			extensions: [".ts", ".js"],
		});
		resolver.resolve({}, "/p", "./f", {}, (err, result) => {
			if (err) return done(err);
			assert.strictEqual(result, "/p/f.js");
			assert.ok(calls.includes("lstat /p/f.ts"));
			done();
		});
	});

	it("should list the root directory for a file in it", (t, done) => {
		const calls = [];
		const fileSystem = cached(record(Volume.fromJSON({ "/f.js": "" }), calls));
		const resolver = resolve.ResolverFactory.createResolver({
			fileSystem,
			extensions: [".ts", ".js"],
		});
		resolver.resolve({}, "/", "./f", {}, (err, result) => {
			if (err) return done(err);
			assert.strictEqual(result, "/f.js");
			assert.ok(calls.includes("readdir /"));
			assert.ok(!calls.includes("lstat /f.ts"));
			done();
		});
	});

	it("should not list directories without a cached file system", (t, done) => {
		const calls = [];
		const resolver = resolve.ResolverFactory.createResolver({
			// @ts-expect-error for tests
			fileSystem: record(Volume.fromJSON({ "/p/f.js": "" }), calls),
			extensions: [".ts", ".js"],
		});
		resolver.resolve({}, "/p", "./f", {}, (err, result) => {
			if (err) return done(err);
			assert.strictEqual(result, "/p/f.js");
			assert.deepStrictEqual(callsOf(calls, "readdir"), []);
			done();
		});
	});

	it("should find a file created after an exact purge", (t, done) => {
		const volume = Volume.fromJSON({ "/p/g.js": "" });
		const fileSystem = cached(record(volume, []));
		const resolver = resolve.ResolverFactory.createResolver({
			fileSystem,
			extensions: [".js"],
		});
		resolver.resolve({}, "/p", "./f", {}, (err) => {
			assert.ok(err);
			volume.writeFileSync("/p/f.js", "");
			// webpack purges a path it stops watching exactly
			fileSystem.purge(["/p/f.js"], { exact: true });
			resolver.resolve({}, "/p", "./f", {}, (err, result) => {
				if (err) return done(err);
				assert.strictEqual(result, "/p/f.js");
				done();
			});
		});
	});

	it("should find a file created in the root after an exact purge", (t, done) => {
		const volume = Volume.fromJSON({ "/f.js": "" });
		const fileSystem = cached(record(volume, []));
		const resolver = resolve.ResolverFactory.createResolver({
			fileSystem,
			extensions: [".ts", ".js"],
		});
		resolver.resolve({}, "/", "./f", {}, (err, result) => {
			if (err) return done(err);
			assert.strictEqual(result, "/f.js");
			volume.writeFileSync("/f.ts", "");
			fileSystem.purge("/f.ts", { exact: true });
			resolver.resolve({}, "/", "./f", {}, (err, result) => {
				if (err) return done(err);
				assert.strictEqual(result, "/f.ts");
				done();
			});
		});
	});

	it("should find a file created after a purge with readdirPrefix", (t, done) => {
		const volume = Volume.fromJSON({ "/p/f.js": "" });
		const fileSystem = cached(record(volume, []));
		const resolver = resolve.ResolverFactory.createResolver({
			fileSystem,
			extensions: [".ts", ".js"],
		});
		resolver.resolve({}, "/p", "./f", {}, (err, result) => {
			if (err) return done(err);
			assert.strictEqual(result, "/p/f.js");
			volume.writeFileSync("/p/f.ts", "");
			fileSystem.purge(new Set(["/p/f.ts"]), {
				exact: true,
				readdirPrefix: true,
			});
			resolver.resolve({}, "/p", "./f", {}, (err, result) => {
				if (err) return done(err);
				assert.strictEqual(result, "/p/f.ts");
				done();
			});
		});
	});

	it("should ask lstat for a name with another small sigma", (t, done) => {
		const calls = [];
		const fileSystem = cached(
			record(Volume.fromJSON({ "/p/\u03C2.js": "" }), calls),
		);
		listed(fileSystem)("/p/\u03A3.js", () => {
			assert.ok(calls.includes("lstat /p/\u03A3.js"));
			done();
		});
	});

	it("should ask lstat for a path with a backslash", (t, done) => {
		const calls = [];
		const fileSystem = cached(
			record(Volume.fromJSON({ "/p/f.js": "" }), calls),
		);
		listed(fileSystem)("C:\\p\\f.js", () => {
			// Windows finds the file, others don't
			assert.deepStrictEqual(calls, ["lstat C:\\p\\f.js"]);
			done();
		});
	});

	it("should not list directories when nothing is cached", (t, done) => {
		const calls = [];
		const resolver = resolve.ResolverFactory.createResolver({
			fileSystem: new resolve.CachedInputFileSystem(
				// @ts-expect-error for tests
				record(Volume.fromJSON({ "/p/f.js": "" }), calls),
				0,
			),
			extensions: [".ts", ".js"],
		});
		resolver.resolve({}, "/p", "./f", {}, (err, result) => {
			if (err) return done(err);
			assert.strictEqual(result, "/p/f.js");
			assert.deepStrictEqual(callsOf(calls, "readdir"), []);
			done();
		});
	});

	it("should find a file created after its purge", (t, done) => {
		const volume = Volume.fromJSON({ "/p/g.js": "" });
		const fileSystem = cached(record(volume, []));
		const resolver = resolve.ResolverFactory.createResolver({
			fileSystem,
			extensions: [".js"],
		});
		resolver.resolve({}, "/p", "./f", {}, (err) => {
			assert.ok(err);
			volume.writeFileSync("/p/f.js", "");
			fileSystem.purge("/p/f.js");
			resolver.resolve({}, "/p", "./f", {}, (err, result) => {
				if (err) return done(err);
				assert.strictEqual(result, "/p/f.js");
				done();
			});
		});
	});

	it("should find a file created after its directory was listed", (t, done) => {
		const volume = Volume.fromJSON({ "/p/g.js": "" });
		const resolver = resolve.ResolverFactory.createResolver({
			fileSystem: cached(record(volume, [])),
			extensions: [".js"],
		});
		resolver.resolve({}, "/p", "./g", {}, (err) => {
			if (err) return done(err);
			// a loader writes files while webpack builds, which purges nothing
			volume.writeFileSync("/p/f.js", "");
			const fileDependencies = new Set();
			resolver.resolve({}, "/p", "./f", { fileDependencies }, (err, result) => {
				if (err) return done(err);
				assert.strictEqual(result, "/p/f.js");
				assert.ok(fileDependencies.has("/p/f.js"));
				done();
			});
		});
	});

	it("should find a file whose directory was created after a miss", (t, done) => {
		const volume = Volume.fromJSON({ "/p/g.js": "" });
		const resolver = resolve.ResolverFactory.createResolver({
			fileSystem: cached(record(volume, [])),
			extensions: [".js"],
		});
		resolver.resolve({}, "/p", "./q/g", {}, (err) => {
			assert.ok(err);
			volume.mkdirSync("/p/q");
			volume.writeFileSync("/p/q/f.js", "");
			resolver.resolve({}, "/p", "./q/f", {}, (err, result) => {
				if (err) return done(err);
				assert.strictEqual(result, "/p/q/f.js");
				done();
			});
		});
	});

	it("should yield a file created after its directory was listed", (t, done) => {
		const volume = Volume.fromJSON({ "/p/g.js": "" });
		const resolver = resolve.ResolverFactory.createResolver({
			fileSystem: cached(record(volume, [])),
			extensions: [".js"],
		});
		resolver.resolve({}, "/p", "./g", {}, (err) => {
			if (err) return done(err);
			volume.writeFileSync("/p/f.js", "");
			/** @type {(string | false)[]} */
			const paths = [];
			resolver.resolve(
				{},
				"/p",
				"./f",
				{ yield: (request) => paths.push(request.path || false) },
				(err) => {
					if (err) return done(err);
					assert.deepStrictEqual(paths, ["/p/f.js"]);
					done();
				},
			);
		});
	});

	it("should drop a cached miss with its directory's listing", (t, done) => {
		const volume = Volume.fromJSON({ "/p/g.js": "" });
		const fileSystem = cached(record(volume, []));
		const resolver = resolve.ResolverFactory.createResolver({
			fileSystem,
			alias: { x: ["/p/f", "/p/g"] },
			extensions: [".js"],
		});
		resolver.resolve({}, "/p", "x", {}, (err, result) => {
			if (err) return done(err);
			assert.strictEqual(result, "/p/g.js");
			volume.writeFileSync("/p/f.js", "");
			fileSystem.purge("/p/h.js", { exact: true });
			resolver.resolve({}, "/p", "x", {}, (err, result) => {
				if (err) return done(err);
				assert.strictEqual(result, "/p/f.js");
				done();
			});
		});
	});

	it("should not keep a listing read before a purge", (t, done) => {
		const volume = Volume.fromJSON({ "/p/both.js": "", "/p/first.js": "" });
		/** @type {(() => void) | undefined} */
		let release;
		const fileSystem = cached(
			record(volume, [], {
				readdir: (file, callback) => {
					const names = volume.readdirSync(file);
					if (release) return callback(null, names);
					release = () => callback(null, names);
				},
			}),
		);
		const resolver = resolve.ResolverFactory.createResolver({
			fileSystem,
			extensions: [".ts", ".js"],
		});
		resolver.resolve({}, "/p", "./first", {}, (err) => {
			if (err) return done(err);
			resolver.resolve({}, "/p", "./both", {}, (err, result) => {
				if (err) return done(err);
				assert.strictEqual(result, "/p/both.ts");
				done();
			});
		});
		const wait = () => {
			if (!release) return setTimeout(wait, 5);
			volume.writeFileSync("/p/both.ts", "");
			fileSystem.purge("/p/both.ts", { exact: true });
			release();
		};
		wait();
	});

	it("should ask lstat for a name equal after a second normalization", (t, done) => {
		const calls = [];
		const fileSystem = cached(
			record(Volume.fromJSON({ "/p/\u03AA\u0301.js": "" }), calls),
		);
		listed(fileSystem)("/p/\u0390.js", () => {
			assert.ok(calls.includes("lstat /p/\u0390.js"));
			done();
		});
	});

	it("should keep an entry added while the file system was asked", (t, done) => {
		const fileSystem = cached(record(Volume.fromJSON({ "/p/f.js": "" }), []));
		const { _statBackend: backend } =
			/** @type {{ _statBackend: { _data: StatCache } }} */ (
				/** @type {unknown} */ (fileSystem)
			);
		fileSystem.stat("/p/virtual.js", () => {
			assert.strictEqual(fileSystem.statSync("/p/virtual.js"), "virtual");
			done();
		});
		// webpack-virtual-modules writes to the cache like this
		backend._data.set("/p/virtual.js", { result: "virtual", level: new Set() });
	});

	for (const [
		when,
		duration,
		drop,
	] of /** @type {[string, number, (fileSystem: import("../").CachedInputFileSystem, next: () => void) => void][]} */ ([
		[
			"a purge",
			4000,
			(fileSystem, next) => {
				fileSystem.purge("/p/new.js", { exact: true });
				next();
			},
		],
		["its cache expired", 50, (fileSystem, next) => setTimeout(next, 200)],
	])) {
		it(`should read a listing array reused by the file system again after ${when}`, (t, done) => {
			const entries = ["a.js"];
			const fileSystem = new resolve.CachedInputFileSystem(
				// @ts-expect-error for tests
				record(Volume.fromJSON({ "/p/new.js": "" }), [], {
					readdir: (file, callback) => callback(null, entries),
				}),
				duration,
			);
			listed(fileSystem)("/p/new.js", (err) => {
				assert.strictEqual(err && err.code, "ENOENT");
				entries.push("new.js");
				drop(fileSystem, () => listed(fileSystem)("/p/new.js", done));
			});
		});
	}
});
