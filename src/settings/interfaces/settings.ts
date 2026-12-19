/**
 * Settings key used in settings.json.
 */
export const SMALL_TOOLS_KEY = "smallTools";

/**
 * Settings for the small-tools extension.
 */
export interface SmallToolsSettings {
  /** Max lines to show in expanded tool output (0 = unlimited). */
  maxExpandedLines: number;
  /** Color diff numbers (added green, removed red) in EditTool summary. */
  colorDiffs: boolean;
  /** Use Pi's native background box around tool results. */
  nativeBackground: boolean;
  /** Bullet character for tool status lines. */
  bulletMarker: string;
  /** Character for follow-up line prefixes. */
  followMarker: string;
  /** Prompt marker character; empty string means disabled. */
  promptMarker: string;
  /** Default horizontal padding. */
  horizontalPadding: number;
  /** Default vertical padding. */
  verticalPadding: number;
  /** Capitalize tool name in the bullet line. */
  capitalize: boolean;
  /** Theme color for expanded output (body, notices, truncation). */
  secondaryColor: string;
  /** Prefix dim line numbers to Write's expanded content. */
  writeLineNumbers: boolean;

  /** Allows dynamic key access (e.g., from settings.json). */
  [key: string]: string | number | boolean;
}
