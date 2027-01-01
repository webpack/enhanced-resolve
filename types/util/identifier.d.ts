export { parseIdentifier };
export type ParsedIdentifier = {
	/**
	 * request
	 */
	request: string;
	/**
	 * query
	 */
	query: string;
	/**
	 * fragment
	 */
	fragment: string;
	/**
	 * is directory
	 */
	directory: boolean;
	/**
	 * is module
	 */
	module: boolean;
	/**
	 * is file
	 */
	file: boolean;
	/**
	 * is internal
	 */
	internal: boolean;
};
/**
 * @param {string} identifier identifier
 * @returns {[string, string, string] | null} parsed identifier
 */
declare function parseIdentifier(
	identifier: string,
): [string, string, string] | null;
