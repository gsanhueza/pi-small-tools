import { describe, expect, it } from "vitest";
import { capitalize, lastLine, pluralize } from "../../src/utils/formatters";

describe("lastLine", () => {
  it("returns the last non-empty line", () => {
    expect(lastLine("hello\nworld")).toBe("world");
  });

  it("skips trailing empty lines", () => {
    expect(lastLine("hello\n\n")).toBe("hello");
  });

  it("returns empty string for all-whitespace input", () => {
    expect(lastLine("\n  \n")).toBe("");
  });

  it("returns empty string for empty input", () => {
    expect(lastLine("")).toBe("");
  });

  it("handles single line", () => {
    expect(lastLine("only")).toBe("only");
  });
});

describe("capitalize", () => {
  it("uppercases the first character", () => {
    expect(capitalize("hello")).toBe("Hello");
  });

  it("leaves already-capitalized as-is", () => {
    expect(capitalize("Hello")).toBe("Hello");
  });

  it("handles empty string", () => {
    expect(capitalize("")).toBe("");
  });

  it("handles single character", () => {
    expect(capitalize("a")).toBe("A");
  });
});

describe("pluralize", () => {
  it("returns singular when count is 1", () => {
    expect(pluralize("file", 1)).toBe("file");
  });

  it("appends default suffix when count !== 1", () => {
    expect(pluralize("file", 2)).toBe("files");
  });

  it("uses custom suffix", () => {
    expect(pluralize("box", 2, "es")).toBe("boxes");
  });

  it("returns plural for zero", () => {
    expect(pluralize("item", 0)).toBe("items");
  });
});
