export = fileURLToPath;
/**
 * Converts a `file:` URL to a path as `url.fileURLToPath()` does.
 * @param {string | URL} fileUrl `file:` URL to convert
 * @param {{ windows?: boolean }=} options whether to return a Windows path
 * @returns {string} absolute path
 */
declare const fileURLToPath: (
	fileUrl: string | URL,
	options?:
		| {
				windows?: boolean;
		  }
		| undefined,
) => string;
