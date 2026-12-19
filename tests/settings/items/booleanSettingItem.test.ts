import { describe, expect, it } from "vitest";
import { BooleanSettingItem } from "../../../src/settings/items/booleanSettingItem";
import type { SmallToolsSettings } from "../../../src/settings/interfaces/settings";

const item = new BooleanSettingItem({
  id: "colorDiffs",
  label: "Color diffs",
  description: "desc",
  defaultValue: false,
});

describe("BooleanSettingItem", () => {
  it("uses the given default", () => {
    expect(item.default).toBe(false);
    expect(
      new BooleanSettingItem({
        id: "capitalize",
        label: "l",
        description: "d",
        defaultValue: true,
      }).default,
    ).toBe(true);
  });

  it("converts On/Off in setConfig", () => {
    expect(item.setConfig("On")).toEqual({
      valid: true,
      config: { colorDiffs: true },
    });
    expect(item.setConfig("Off")).toEqual({
      valid: true,
      config: { colorDiffs: false },
    });
  });

  it("formats config value correctly", () => {
    expect(item.format({ colorDiffs: true } as SmallToolsSettings)).toBe("On");
    expect(item.format({ colorDiffs: false } as SmallToolsSettings)).toBe(
      "Off",
    );
  });

  it("falls back to default when key is missing", () => {
    expect(item.format({} as SmallToolsSettings)).toBe("Off");
  });

  it("validates booleans only", () => {
    expect(item.validate(true).valid).toBe(true);
    expect(item.validate("On").valid).toBe(false);
  });
});
