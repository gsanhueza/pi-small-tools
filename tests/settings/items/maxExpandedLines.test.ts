import { describe, expect, it } from "vitest";
import {
  MAX_EXPANDED_LINES_DEFAULT,
  MaxExpandedLinesSettingsItem,
} from "../../../src/settings/items/maxExpandedLines";
import type { SmallToolsSettings } from "../../../src/settings/interfaces/settings";

const item = new MaxExpandedLinesSettingsItem();

describe("MaxExpandedLinesSettingsItem", () => {
  it("exports the default constant", () => {
    expect(MAX_EXPANDED_LINES_DEFAULT).toBe(40);
  });

  it("defaults to 40", () => {
    expect(item.default).toBe(40);
  });

  it("converts unlimited to 0 in setConfig", () => {
    expect(item.setConfig("unlimited")).toEqual({
      valid: true,
      config: { maxExpandedLines: 0 },
    });
  });

  it("converts numeric strings in setConfig", () => {
    expect(item.setConfig("80")).toEqual({
      valid: true,
      config: { maxExpandedLines: 80 },
    });
  });

  it("formats config value correctly", () => {
    const config = { maxExpandedLines: 80 } as SmallToolsSettings;
    expect(item.format(config)).toBe("80");
  });

  it("shows unlimited when value is 0", () => {
    const config = { maxExpandedLines: 0 } as SmallToolsSettings;
    expect(item.format(config)).toBe("unlimited");
  });

  it("falls back to default when key is missing", () => {
    const config = {} as SmallToolsSettings;
    expect(item.format(config)).toBe("40");
  });
});
