export = stripJsonComments;
/**
 * Strip comments from JSON string
 * @param {string} jsonString JSON string with potential comments
 * @param {{ whitespace?: boolean, trailingCommas?: boolean }} options Options
 * @returns {string} JSON string without comments
 */
declare function stripJsonComments(
	jsonString: string,
	{
		whitespace,
		trailingCommas,
	}?: {
		whitespace?: boolean;
		trailingCommas?: boolean;
	},
): string;
