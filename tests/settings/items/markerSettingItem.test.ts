import { describe, expect, it } from "vitest";
import { MarkerSettingItem } from "../../../src/settings/items/markerSettingItem";
import type { SmallToolsSettings } from "../../../src/settings/interfaces/settings";

const item = new MarkerSettingItem({
  id: "bulletMarker",
  label: "Bullet marker",
  description: "desc",
  values: ["●", "▪", "(empty)"],
  defaultValue: "●",
});

describe("MarkerSettingItem", () => {
  it("uses the given default", () => {
    expect(item.default).toBe("●");
  });

  it("converts (empty) to '' in setConfig", () => {
    expect(item.setConfig("(empty)")).toEqual({
      valid: true,
      config: { bulletMarker: "" },
    });
  });

  it("passes through normal values in setConfig", () => {
    expect(item.setConfig("▪")).toEqual({
      valid: true,
      config: { bulletMarker: "▪" },
    });
  });

  it("formats config value correctly", () => {
    expect(item.format({ bulletMarker: "▪" } as SmallToolsSettings)).toBe("▪");
  });

  it("formats empty string as (empty)", () => {
    expect(item.format({ bulletMarker: "" } as SmallToolsSettings)).toBe(
      "(empty)",
    );
  });

  it("falls back to default when key is missing", () => {
    expect(item.format({} as SmallToolsSettings)).toBe("●");
  });

  it("supports an empty default", () => {
    const prompt = new MarkerSettingItem({
      id: "promptMarker",
      label: "Prompt marker",
      description: "desc",
      values: ["❯", "(empty)"],
      defaultValue: "",
    });
    expect(prompt.format({} as SmallToolsSettings)).toBe("(empty)");
  });
});
