"use strict";

const assert = require("assert");
const fs = require("fs");

const path = require("path");
const { CachedInputFileSystem, ResolverFactory } = require("../");
const { describe, it } = require("./_runner");

const fixtures = path.join(__dirname, "fixtures");
const nodeFileSystem = new CachedInputFileSystem(fs, 4000);

describe("recursion detection", () => {
	it("surfaces a recursion error when a plugin re-invokes doResolve on the same hook/request", (t, done) => {
		const resolver = ResolverFactory.createResolver({
			fileSystem: nodeFileSystem,
			extensions: [".js"],
			plugins: [
				{
					apply(r) {
						r.hooks.resolve.tapAsync("ForceRecursion", (req, ctx, cb) => {
							// Manually re-call doResolve on the same hook to trigger the
							// recursion guard in doResolve.
							r.doResolve(r.hooks.resolve, req, "force", ctx, cb);
						});
					},
				},
			],
		});

		resolver.resolve({}, fixtures, "./a.js", {}, (err) => {
			assert.ok(err instanceof Error);
			// The recursion error may be wrapped; either shape is acceptable.
			const msg = /** @type {Error} */ (err).message;
			assert.strictEqual(
				/Recursion in resolving|Can't resolve/.test(msg),
				true,
			);
			done();
		});
	});

	it("logs 'abort resolving because of recursion' when a log is provided", (t, done) => {
		const resolver = ResolverFactory.createResolver({
			fileSystem: nodeFileSystem,
			extensions: [".js"],
			plugins: [
				{
					apply(r) {
						r.hooks.resolve.tapAsync("ForceRecursion2", (req, ctx, cb) => {
							r.doResolve(r.hooks.resolve, req, "force", ctx, cb);
						});
					},
				},
			],
		});

		const log = [];
		resolver.resolve(
			{},
			fixtures,
			"./a.js",
			{ log: (m) => log.push(m) },
			(err) => {
				assert.ok(err instanceof Error);
				assert.strictEqual(
					log.some((l) => l.includes("abort resolving because of recursion")),
					true,
				);
				done();
			},
		);
	});

	describe("with a cycle that keeps changing the request", () => {
		// `a` -> `x/a` -> `a/a` -> `x/a/a` -> ... never repeats a stack entry
		const createResolver = (useSyncFileSystemCalls) =>
			ResolverFactory.createResolver({
				fileSystem: nodeFileSystem,
				useSyncFileSystemCalls,
				alias: { a: "x/a", x: "a" },
			});

		it("should fail with a recursion error", (t, done) => {
			createResolver(false).resolve({}, fixtures, "a", {}, (err) => {
				assert.ok(err);
				assert.ok(
					/Recursion in resolving \(more than 256/.test(err.message),
					err.message,
				);
				assert.strictEqual(
					/** @type {Error & { recursion?: boolean }} */ (err).recursion,
					true,
				);
				done();
			});
		});

		it("should fail with a recursion error sync", () => {
			assert.throws(
				() => createResolver(true).resolveSync({}, fixtures, "a"),
				/Recursion in resolving \(more than 256/,
			);
		});
	});

	describe("with deep paths", () => {
		/**
		 * @param {() => void} fn resolve call
		 */
		const assertCleanFailure = (fn) => {
			assert.throws(fn, (err) => {
				assert.ok(!(err instanceof RangeError), String(err));
				assert.ok(
					/Recursion in resolving|Can't resolve/.test(
						/** @type {Error} */ (err).message,
					),
				);
				return true;
			});
		};

		it("should not overflow the stack looking for a description file", () => {
			const resolver = ResolverFactory.createResolver({
				fileSystem: nodeFileSystem,
				useSyncFileSystemCalls: true,
			});
			const context = path.join(
				fixtures,
				...Array.from({ length: 1000 }, () => "d"),
			);
			assertCleanFailure(() => resolver.resolveSync({}, context, "./a"));
		});

		it("should not overflow the stack when roots and an alias grow the path", () => {
			// `/a/x` -> `<root>/a/x` -> `/a/<root>/a/x` -> ...
			const resolver = ResolverFactory.createResolver({
				fileSystem: nodeFileSystem,
				useSyncFileSystemCalls: true,
				extensions: [".js", ".ts", ".json"],
				alias: [{ name: "/*", alias: "/a/*" }],
				roots: [fixtures],
			});
			assertCleanFailure(() => resolver.resolveSync({}, fixtures, "/a/x"));
		});
	});
});
