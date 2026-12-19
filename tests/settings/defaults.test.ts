import { describe, expect, it } from "vitest";
import { SETTINGS_ITEMS } from "../../src/settings/defaults";

describe("SETTINGS_ITEMS", () => {
  it("has exactly 11 items", () => {
    expect(Object.keys(SETTINGS_ITEMS).length).toBe(11);
  });

  it("has all expected keys", () => {
    const expected = [
      "bulletMarker",
      "followMarker",
      "promptMarker",
      "secondaryColor",
      "writeLineNumbers",
      "capitalize",
      "colorDiffs",
      "nativeBackground",
      "maxExpandedLines",
      "horizontalPadding",
      "verticalPadding",
    ];
    expect(Object.keys(SETTINGS_ITEMS)).toEqual(expected);
  });

  it("every item's default passes its own validation", () => {
    for (const item of Object.values(SETTINGS_ITEMS)) {
      expect(item.validate(item.default).valid, item.id).toBe(true);
    }
  });

  it("exposes the expected data for every item", () => {
    const expected = {
      bulletMarker: {
        label: "Bullet marker",
        description: "Bullet character for tool status lines",
        values: ["●", "▪", "▸", "›", "(empty)"],
        default: "●",
      },
      followMarker: {
        label: "Follow marker",
        description: "Character for follow-up line prefixes",
        values: ["└", "⎿", "├", "─", ">", "(empty)"],
        default: "└",
      },
      promptMarker: {
        label: "Prompt marker",
        description: "Prompt character for user messages",
        values: ["❯", "›", "→", ">", "(empty)"],
        default: "",
      },
      secondaryColor: {
        label: "Secondary color",
        description:
          'Theme color for expanded output, notices and truncation (e.g., "dim", "muted")',
        values: [
          "muted",
          "dim",
          "accent",
          "text",
          "warning",
          "error",
          "success",
        ],
        default: "muted",
      },
      writeLineNumbers: {
        label: "Write line numbers",
        description: "Prefix dim line numbers to Write's expanded content",
        values: ["On", "Off"],
        default: true,
      },
      capitalize: {
        label: "Capitalize tools",
        description:
          'Show tool names with first letter capitalized (e.g., "Read" vs "read")',
        values: ["On", "Off"],
        default: true,
      },
      colorDiffs: {
        label: "Color diffs",
        description:
          "Color diff numbers (added green, removed red) in summary for Edit",
        values: ["On", "Off"],
        default: false,
      },
      nativeBackground: {
        label: "Native background",
        description: "Use Pi's native background box around tool results",
        values: ["On", "Off"],
        default: false,
      },
      maxExpandedLines: {
        label: "Max expanded lines",
        description: "Max lines to show in expanded tool output",
        values: ["10", "20", "40", "80", "unlimited"],
        default: 40,
      },
      horizontalPadding: {
        label: "Horizontal padding",
        description: "Horizontal padding for the box",
        values: ["0", "1", "2", "3"],
        default: 0,
      },
      verticalPadding: {
        label: "Vertical padding",
        description: "Vertical padding for the box",
        values: ["0", "1", "2", "3"],
        default: 0,
      },
    };

    for (const [id, data] of Object.entries(expected)) {
      const item = SETTINGS_ITEMS[id];
      expect(item.label, id).toBe(data.label);
      expect(item.description, id).toBe(data.description);
      expect(item.values, id).toEqual(data.values);
      expect(item.default, id).toBe(data.default);
    }
  });
});
