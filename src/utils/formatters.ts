/**
 * Splits a string on newline and returns a list of non-empty lines.
 * @param s - Input string.
 * @returns List of non-empty lines.
 */
const nonEmptyLines = (s: string): string[] => {
  return s.split("\n").filter((l: string) => l.trim());
};

/**
 * Last non-empty line — the freshest output while streaming.
 * @param s - Input string.
 * @returns Last non-empty line, or empty string.
 */
export const lastLine = (s: string): string => {
  return nonEmptyLines(s).pop() ?? "";
};

/**
 * Capitalize the first character of a string.
 * @param s - Input string.
 * @returns String with first character uppercased.
 */
export const capitalize = (s: string): string => {
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/**
 * Pluralize a word based on count.
 * @param text - Singular form of the word.
 * @param count - Number of items.
 * @param suffix - Plural suffix (default: "s").
 * @returns Singular or plural form.
 */
export const pluralize = (
  text: string,
  count: number,
  suffix: string = "s",
): string => {
  return count === 1 ? text : `${text}${suffix}`;
};
