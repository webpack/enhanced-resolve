export = stripJsonComments;
/**
 * Strip comments from JSON string
 * @param {string} jsonString JSON string with potential comments
 * @param {{ whitespace?: boolean | undefined, trailingCommas?: boolean | undefined }} options Options
 * @returns {string} JSON string without comments
 */
declare function stripJsonComments(
	jsonString: string,
	{
		whitespace,
		trailingCommas,
	}?: {
		whitespace?: boolean | undefined;
		trailingCommas?: boolean | undefined;
	},
): string;
