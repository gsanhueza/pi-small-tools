import { highlightCode } from "@earendil-works/pi-coding-agent";

/**
 * Highlight code using pi's built-in highlighter.
 * @param value - Code string to highlight.
 * @param language - Language name to use.
 * @returns Highlighted ANSI string, or raw text if the theme isn't initialized.
 */
export const highlight = (value: string, language: string): string => {
  try {
    return highlightCode(value, language).join("\n");
  } catch {
    // Theme not initialized (e.g. in tests or early startup).
    return value;
  }
};
