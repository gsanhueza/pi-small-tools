import { describe, expect, it } from "vitest";
import { Painter } from "../../src/utils/painter";
import type { ThemeColor } from "@earendil-works/pi-coding-agent";

// Minimal theme mock for Painter instance tests
const mockTheme = {
  fg: (_name: ThemeColor, text: string) => text,
  bold: (text: string) => text,
};

describe("Painter.fg", () => {
  it("delegates to theme.fg", () => {
    const painter = new Painter(mockTheme);
    expect(painter.fg("text", "hello")).toBe("hello");
  });

  it("returns text unchanged when theme.fg is missing", () => {
    const painter = new Painter({});
    expect(painter.fg("text", "hello")).toBe("hello");
  });
});

describe("Painter.bold", () => {
  it("delegates to theme.bold", () => {
    const painter = new Painter(mockTheme);
    expect(painter.bold("hello")).toBe("hello");
  });

  it("returns text unchanged when theme.bold is missing", () => {
    const painter = new Painter({});
    expect(painter.bold("hello")).toBe("hello");
  });
});

describe("Painter.reset", () => {
  it("returns the ANSI reset sequence", () => {
    const painter = new Painter(mockTheme);
    expect(painter.reset()).toBe("\x1b[39m");
  });
});
