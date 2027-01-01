/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/

"use strict";

const {
	getDerivedCache,
	setDerivedCache,
	setSyncCall,
} = require("./util/derivedCache");

/** @import { FileSystem, StringCallback, SyncFileSystem, ObjectEncodingOptions, PathOrFileDescriptor } from "./Resolver.js" */

// eslint-disable-next-line jsdoc/reject-function-type
/** @typedef {Function} SyncOrAsyncFunction */
// eslint-disable-next-line jsdoc/reject-any-type
/** @typedef {any} ResultOfSyncOrAsyncFunction */

/**
 * Every option `readFileSync` accepts, as `readFile` passes it through.
 * @typedef {(ObjectEncodingOptions & { flag?: string | undefined }) | BufferEncoding | null} ReadFileSyncOptions
 */

/**
 * Reads a file synchronously with whatever options came in. Each branch
 * hands `options` to the `readFileSync` overload of its kind, so a file
 * system typed with only those overloads (as Node's own are) fits.
 * @param {SyncFileSystem} fs file system
 * @param {PathOrFileDescriptor} path path
 * @param {ReadFileSyncOptions=} options options
 * @returns {string | Buffer} file content
 */
const readFileSyncWith = (fs, path, options) =>
	// eslint-disable-next-line unicorn/no-unnecessary-nested-ternary -- each branch narrows `options` for its overload
	options === undefined || options === null
		? fs.readFileSync(path, options)
		: typeof options === "string"
			? fs.readFileSync(path, options)
			: fs.readFileSync(path, options);

class SyncAsyncFileSystemDecorator {
	/**
	 * @param {SyncFileSystem} fs file system implementation
	 */
	constructor(fs) {
		this.fs = fs;

		this.lstat = undefined;
		this.lstatSync = undefined;
		const { lstatSync } = fs;
		if (lstatSync) {
			this.lstat =
				/** @type {FileSystem["lstat"]} */
				(
					(arg, options, callback) => {
						let result;
						try {
							result = /** @type {SyncOrAsyncFunction | undefined} */ (callback)
								? lstatSync.call(fs, arg, options)
								: lstatSync.call(fs, arg);
						} catch (err) {
							return (callback || options)(
								/** @type {NodeJS.ErrnoException | null} */
								(err),
							);
						}

						(callback || options)(
							null,
							/** @type {ResultOfSyncOrAsyncFunction} */
							(result),
						);
					}
				);
			this.lstatSync =
				/** @type {SyncFileSystem["lstatSync"]} */
				((arg, options) => lstatSync.call(fs, arg, options));
		}

		this.stat =
			/** @type {FileSystem["stat"]} */
			(
				(arg, options, callback) => {
					let result;
					try {
						result = /** @type {SyncOrAsyncFunction | undefined} */ (callback)
							? fs.statSync(arg, options)
							: fs.statSync(arg);
					} catch (err) {
						return (callback || options)(
							/** @type {NodeJS.ErrnoException | null} */
							(err),
						);
					}

					(callback || options)(
						null,
						/** @type {ResultOfSyncOrAsyncFunction} */
						(result),
					);
				}
			);
		this.statSync =
			/** @type {SyncFileSystem["statSync"]} */
			((arg, options) => fs.statSync(arg, options));

		this.readdir =
			/** @type {FileSystem["readdir"]} */
			(
				(arg, options, callback) => {
					let result;
					try {
						result = /** @type {SyncOrAsyncFunction | undefined} */ (callback)
							? fs.readdirSync(
									arg,
									/** @type {Exclude<Parameters<FileSystem["readdir"]>[1], (err: NodeJS.ErrnoException | null, files: string[]) => void>} */
									(options),
								)
							: fs.readdirSync(arg);
					} catch (err) {
						return (callback || options)(
							/** @type {NodeJS.ErrnoException | null} */
							(err),
							[],
						);
					}

					(callback || options)(
						null,
						/** @type {ResultOfSyncOrAsyncFunction} */
						(result),
					);
				}
			);
		this.readdirSync =
			/** @type {SyncFileSystem["readdirSync"]} */
			(
				(arg, options) =>
					fs.readdirSync(
						arg,
						/** @type {Parameters<SyncFileSystem["readdirSync"]>[1]} */ (
							options
						),
					)
			);

		this.readFile =
			/** @type {FileSystem["readFile"]} */
			(
				(arg, options, callback) => {
					let result;
					try {
						result = /** @type {SyncOrAsyncFunction | undefined} */ (callback)
							? readFileSyncWith(fs, arg, options)
							: fs.readFileSync(arg);
					} catch (err) {
						return (callback || options)(
							/** @type {NodeJS.ErrnoException | null} */
							(err),
						);
					}

					(callback || options)(
						null,
						/** @type {ResultOfSyncOrAsyncFunction} */
						(result),
					);
				}
			);
		this.readFileSync =
			/** @type {SyncFileSystem["readFileSync"]} */
			((arg, options) => readFileSyncWith(fs, arg, options));

		this.readlink =
			/** @type {FileSystem["readlink"]} */
			(
				(arg, options, callback) => {
					let result;
					try {
						result = /** @type {SyncOrAsyncFunction | undefined} */ (callback)
							? fs.readlinkSync(
									arg,
									/** @type {Exclude<Parameters<FileSystem["readlink"]>[1], StringCallback>} */
									(options),
								)
							: fs.readlinkSync(arg);
					} catch (err) {
						return (callback || options)(
							/** @type {NodeJS.ErrnoException | null} */
							(err),
						);
					}

					(callback || options)(
						null,
						/** @type {ResultOfSyncOrAsyncFunction} */
						(result),
					);
				}
			);
		setSyncCall(this.readlink, fs);
		this.readlinkSync =
			/** @type {SyncFileSystem["readlinkSync"]} */
			(
				(arg, options) =>
					fs.readlinkSync(
						arg,
						/** @type {Parameters<SyncFileSystem["readlinkSync"]>[1]} */ (
							options
						),
					)
			);

		this.readJson = undefined;
		this.readJsonSync = undefined;
		const { readJsonSync } = fs;
		if (readJsonSync) {
			this.readJson =
				/** @type {FileSystem["readJson"]} */
				(
					(arg, callback) => {
						let result;
						try {
							result = readJsonSync.call(fs, arg);
						} catch (err) {
							return callback(
								/** @type {NodeJS.ErrnoException | Error | null} */ (err),
							);
						}

						callback(null, result);
					}
				);
			setDerivedCache(this.readJson, getDerivedCache(readJsonSync));
			this.readJsonSync =
				/** @type {SyncFileSystem["readJsonSync"]} */
				((arg) => readJsonSync.call(fs, arg));
		}

		this.realpath = undefined;
		this.realpathSync = undefined;
		const { realpathSync } = fs;
		if (realpathSync) {
			this.realpath =
				/** @type {FileSystem["realpath"]} */
				(
					(arg, options, callback) => {
						let result;
						try {
							result = /** @type {SyncOrAsyncFunction | undefined} */ (callback)
								? realpathSync.call(
										fs,
										arg,
										/** @type {Exclude<Parameters<NonNullable<FileSystem["realpath"]>>[1], StringCallback>} */
										(options),
									)
								: realpathSync.call(fs, arg);
						} catch (err) {
							return (callback || options)(
								/** @type {NodeJS.ErrnoException | null} */
								(err),
							);
						}

						(callback || options)(
							null,
							/** @type {ResultOfSyncOrAsyncFunction} */
							(result),
						);
					}
				);
			this.realpathSync =
				/** @type {SyncFileSystem["realpathSync"]} */
				(
					(arg, options) =>
						realpathSync.call(
							fs,
							arg,
							/** @type {Parameters<NonNullable<SyncFileSystem["realpathSync"]>>[1]} */
							(options),
						)
				);
		}
	}
}

module.exports = SyncAsyncFileSystemDecorator;
