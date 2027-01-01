/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/

"use strict";

const { PathType, getType } = require("./path");

/** @import Resolver from "../Resolver.js" */
/** @import { WriteOnlySet } from "../ResolverFactory.js" */

// Like the OS limit on symlinks followed while resolving one path (ELOOP)
const MAX_SYMLINK_HOPS = 40;
const POSIX_ROOT_REGEXP = /^\/+/;
const WIN_ROOT_REGEXP = /^(?:[a-zA-Z]:)?[\\/]+/;

/**
 * Resolve every symlink in an absolute path one segment at a time, so a `..`
 * leaves the real directory. Node's JS `fs.realpath` can loop on such links.
 * @param {Resolver} resolver resolver
 * @param {string} path absolute path
 * @param {WriteOnlySet<string> | undefined} fileDependencies records each path read
 * @param {(realPath: string | undefined) => void} callback `undefined` on a loop
 * @returns {void}
 */
const realPath = (resolver, path, fileDependencies, callback) => {
	// A backslash is a plain file name character on POSIX
	const isPosix = getType(path) === PathType.AbsolutePosix;
	const rootRegExp = isPosix ? POSIX_ROOT_REGEXP : WIN_ROOT_REGEXP;
	const separator = isPosix ? /\/+/ : /[\\/]+/;
	const [root] = /** @type {RegExpExecArray} */ (rootRegExp.exec(path));
	let current = root;
	let queue = path.slice(root.length).split(separator);
	let hops = 0;
	const next = () => {
		const part = queue.shift();
		if (part === undefined) return callback(current);
		if (part === "" || part === ".") return next();
		if (part === "..") {
			current = resolver.join(current, "..");
			return next();
		}
		// `./` keeps a POSIX name like `C:` from reading as a Windows drive
		const candidate = resolver.join(current, isPosix ? `./${part}` : part);
		if (fileDependencies) fileDependencies.add(candidate);
		resolver.fileSystem.readlink(candidate, (err, target) => {
			if (err || !target) {
				current = candidate;
				return next();
			}
			if (++hops > MAX_SYMLINK_HOPS) return callback(undefined);
			const link = target.toString();
			const linkRoot = rootRegExp.exec(link);
			let rest = link;
			if (linkRoot !== null) {
				[current] = linkRoot;
				rest = link.slice(current.length);
			}
			queue = [...rest.split(separator), ...queue];
			next();
		});
	};
	next();
};

module.exports = realPath;
