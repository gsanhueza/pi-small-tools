import { describe, expect, it } from "vitest";
import { NumberSettingItem } from "../../../src/settings/items/numberSettingItem";
import type { SmallToolsSettings } from "../../../src/settings/interfaces/settings";

const item = new NumberSettingItem({
  id: "horizontalPadding",
  label: "Horizontal padding",
  description: "desc",
  values: ["0", "1"],
  defaultValue: 0,
});

describe("NumberSettingItem", () => {
  it("uses the given default", () => {
    expect(item.default).toBe(0);
  });

  it("converts numeric strings in setConfig", () => {
    expect(item.setConfig("4")).toEqual({
      valid: true,
      config: { horizontalPadding: 4 },
    });
  });

  it("rejects non-numeric and negative values", () => {
    expect(item.setConfig("abc")).toEqual({ valid: false });
    expect(item.setConfig("-1")).toEqual({ valid: false });
  });

  it("formats config value correctly", () => {
    expect(item.format({ horizontalPadding: 4 } as SmallToolsSettings)).toBe(
      "4",
    );
  });

  it("falls back to default when key is missing", () => {
    expect(item.format({} as SmallToolsSettings)).toBe("0");
  });
});
