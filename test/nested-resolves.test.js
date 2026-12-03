"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { CachedInputFileSystem, ResolverFactory } = require("../");
const { describe, it } = require("./_runner");

const fixtures = path.join(__dirname, "fixtures");
const expected = path.join(fixtures, "a.js");

/**
 * Start each resolve from the callback of the one before.
 * @param {import("../").Resolver} resolver resolver
 * @param {number} count number of resolves
 * @param {(err?: Error | null) => void} callback callback
 */
const resolveChained = (resolver, count, callback) => {
	const next = (i) => {
		if (i === count) return callback();
		resolver.resolve({}, fixtures, "./a.js", {}, (err, result) => {
			if (err) return callback(err);
			if (result !== expected) return callback(new Error(`got ${result}`));
			next(i + 1);
		});
	};
	next(0);
};

describe("nested resolves", () => {
	it("should not overflow the stack with chained sync resolves", (t, done) => {
		const resolver = ResolverFactory.createResolver({
			fileSystem: new CachedInputFileSystem(fs, 4000),
			useSyncFileSystemCalls: true,
		});
		resolveChained(resolver, 20000, done);
	});

	it("should not overflow the stack with chained unsafe cache hits", (t, done) => {
		const resolver = ResolverFactory.createResolver({
			fileSystem: new CachedInputFileSystem(fs, 4000),
			unsafeCache: true,
			descriptionFiles: [],
		});
		resolver.resolve({}, fixtures, "./a.js", {}, (err) => {
			if (err) return done(err);
			resolveChained(resolver, 20000, done);
		});
	});

	it("should not overflow the stack with chained deep resolves", (t, done) => {
		/** @type {Record<string, string>} */
		const alias = {};
		for (let i = 0; i < 40; i++) alias[`a${i}`] = `a${i + 1}`;
		alias.a40 = "./a.js";
		const resolver = ResolverFactory.createResolver({
			fileSystem: new CachedInputFileSystem(fs, 4000),
			useSyncFileSystemCalls: true,
			alias,
		});
		const next = (i) => {
			if (i === 200) return done();
			resolver.resolve({}, fixtures, "a0", {}, (err, result) => {
				if (err) return done(err);
				assert.strictEqual(result, expected);
				next(i + 1);
			});
		};
		next(0);
	});

	it("should keep a sync resolve synchronous", () => {
		const resolver = ResolverFactory.createResolver({
			fileSystem: new CachedInputFileSystem(fs, 4000),
			useSyncFileSystemCalls: true,
		});
		let calls = 0;
		resolver.resolve({}, fixtures, "./a.js", {}, (err, result) => {
			assert.ifError(err);
			assert.strictEqual(result, expected);
			// A few nested resolves stay synchronous too
			resolver.resolve({}, fixtures, "./b.js", {}, (err) => {
				assert.ifError(err);
				calls++;
			});
		});
		assert.strictEqual(calls, 1);
	});

	it("should resolve sync from deep inside chained resolves", (t, done) => {
		const resolver = ResolverFactory.createResolver({
			fileSystem: new CachedInputFileSystem(fs, 4000),
			useSyncFileSystemCalls: true,
		});
		const next = (i) => {
			if (i === 100) return done();
			resolver.resolve({}, fixtures, "./a.js", {}, (err) => {
				if (err) return done(err);
				assert.strictEqual(
					resolver.resolveSync(fixtures, "./b.js"),
					path.join(fixtures, "b.js"),
				);
				next(i + 1);
			});
		};
		next(0);
	});
});
