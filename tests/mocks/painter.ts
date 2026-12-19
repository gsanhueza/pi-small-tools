import type { ThemeColor } from "@earendil-works/pi-coding-agent";
import type { IPainter } from "../../src/utils/painter";

/**
 * A Painter that returns text unchanged — no ANSI codes, no styling.
 * Bypasses Theme entirely so tests can assert on plain strings.
 */
export class MockPainter implements IPainter {
  fg(_name: ThemeColor, text: string): string {
    return text;
  }

  bold(text: string): string {
    return text;
  }

  italic(text: string): string {
    return text;
  }

  underline(text: string): string {
    return text;
  }

  inverse(text: string): string {
    return text;
  }

  reset(): string {
    return "";
  }
}

/**
 * A Painter that simulates colors with pseudo-HTML tags.
 */
export class MockColorPainter implements IPainter {
  fg(name: ThemeColor, text: string): string {
    return `<${name}>${text}</${name}>`;
  }

  bold(text: string): string {
    return `<b>${text}</b>`;
  }

  reset(): string {
    return `<reset>`;
  }
}
