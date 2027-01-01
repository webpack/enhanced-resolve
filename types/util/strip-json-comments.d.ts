export = stripJsonComments;
import type { StripJsonCommentsOptions } from "../types.js";
/**
 * Strip comments from JSON string
 * @param {string} jsonString JSON string with potential comments
 * @param {StripJsonCommentsOptions} options Options
 * @returns {string} JSON string without comments
 */
declare function stripJsonComments(
	jsonString: string,
	{ whitespace, trailingCommas }?: StripJsonCommentsOptions,
): string;
