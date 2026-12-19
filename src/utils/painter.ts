import type { Theme, ThemeColor } from "@earendil-works/pi-coding-agent";

/**
 * Interface for color/style text manipulation.
 *
 * Implemented by `Painter` (real) and `MockPainter` (tests). Use this type
 * in test code so mocks are structurally compatible without casts.
 */
export interface IPainter {
  /** Apply a named theme color to `text`. */
  fg(name: string, text: string): string;
  /** Apply bold styling. */
  bold(text: string): string;
  /** Return the ANSI reset sequence for clearing foreground styles. */
  reset(): string;
}

/**
 * Painter: wraps a Theme and provides semantic color/style methods.
 */
export class Painter implements IPainter {
  constructor(private readonly theme: Partial<Theme> = {}) {}

  /**
   * Apply a named theme color to `text`.
   * @param name - Theme color name.
   * @param text - Text to colorize.
   * @returns Colorized text string.
   */
  fg(name: string, text: string): string {
    return this.theme.fg?.(name as ThemeColor, text) ?? text;
  }

  /**
   * Apply bold styling (delegates to `theme.bold`).
   * @param text - Text to bold.
   * @returns Bold text string.
   */
  bold(text: string): string {
    return this.theme.bold?.(text) ?? text;
  }

  /**
   * Return the ANSI reset sequence that clears foreground styles.
   * @returns ANSI reset string (`\x1b[39m`).
   */
  reset(): string {
    return "\x1b[39m";
  }
}
