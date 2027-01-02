export declare var explainSubpathsInConditions: (
	field: ExportsField | ImportsField | null | undefined,
	isExports: boolean,
) => string | null;
export declare var getExportsSubpaths: (
	exportsField: ExportsField,
	request: string,
	conditionNames: Set<string>,
) => SubpathMapping[];
export declare var getImportsSubpaths: (
	importsField: ImportsField,
	request: string,
	conditionNames: Set<string>,
) => SubpathMapping[];
export declare var processExportsField: (
	exportsField: ExportsField,
) => FieldProcessor;
export declare var processImportsField: (
	importsField: ImportsField,
) => FieldProcessor;
export type DirectMapping = string | (string | ConditionalMapping)[];
export type ConditionalMapping = {
	[k: string]: MappingValue;
};
export type MappingValue = ConditionalMapping | DirectMapping | null;
export type ExportsField =
	Record<string, MappingValue> | ConditionalMapping | DirectMapping;
export type ImportsField = Record<string, MappingValue>;
export type FieldProcessor = (
	request: string,
	conditionNames: Set<string>,
) => [string[], string | null];
export type RecordMapping = Record<string, MappingValue>;
export type FieldKeyInfo = {
	/**
	 * the original key
	 */
	key: string;
	/**
	 * position of the single "*" in the key, or -1 when absent
	 */
	patternIndex: number;
	/**
	 * substring before "*" (empty when patternIndex === -1)
	 */
	wildcardPrefix: string;
	/**
	 * substring after "*" (empty when patternIndex === -1)
	 */
	wildcardSuffix: string;
	/**
	 * true when key is a legacy `./foo/`-style folder key with no "*"
	 */
	isLegacySubpath: boolean;
	/**
	 * true when key contains "*"
	 */
	isPattern: boolean;
	/**
	 * true when key ends with "/"
	 */
	isSubpathMapping: boolean;
	/**
	 * true when key has at most one "*"
	 */
	isValidPattern: boolean;
};
export type MatchTuple =
	[MappingValue, string, boolean, boolean, string] | null;
export type SubpathMapping = {
	/**
	 * subpath relative to the requested directory, with at most one `*` (e.g. `./*`)
	 */
	key: string;
	/**
	 * file paths relative to the package root, every `*` standing for the `*` of `key`; empty when the subpath is excluded or leads to another package
	 */
	targets: string[];
	/**
	 * request the subpath leads to in another package, with the same `*`, only set for such a subpath
	 */
	request?: string | undefined;
};
