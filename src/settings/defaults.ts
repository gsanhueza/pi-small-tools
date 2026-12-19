import type { SettingsItem } from "./base";
import { BooleanSettingItem } from "./items/booleanSettingItem";
import { MarkerSettingItem } from "./items/markerSettingItem";
import { NumberSettingItem } from "./items/numberSettingItem";
import { MaxExpandedLinesSettingsItem } from "./items/maxExpandedLines";

/**
 * Registry of all scalar settings items for the small-tools extension.
 * Instantiated at module load time; consumed by the settings menu.
 */
export const SETTINGS_ITEMS: Record<string, SettingsItem<unknown>> = {
  bulletMarker: new MarkerSettingItem({
    id: "bulletMarker",
    label: "Bullet marker",
    description: "Bullet character for tool status lines",
    values: ["●", "▪", "▸", "›", "(empty)"],
    defaultValue: "●",
  }),
  followMarker: new MarkerSettingItem({
    id: "followMarker",
    label: "Follow marker",
    description: "Character for follow-up line prefixes",
    values: ["└", "⎿", "├", "─", ">", "(empty)"],
    defaultValue: "└",
  }),
  promptMarker: new MarkerSettingItem({
    id: "promptMarker",
    label: "Prompt marker",
    description: "Prompt character for user messages",
    values: ["❯", "›", "→", ">", "(empty)"],
    defaultValue: "",
  }),
  secondaryColor: new MarkerSettingItem({
    id: "secondaryColor",
    label: "Secondary color",
    description:
      'Theme color for expanded output, notices and truncation (e.g., "dim", "muted")',
    values: ["muted", "dim", "accent", "text", "warning", "error", "success"],
    defaultValue: "muted",
  }),
  writeLineNumbers: new BooleanSettingItem({
    id: "writeLineNumbers",
    label: "Write line numbers",
    description: "Prefix dim line numbers to Write's expanded content",
    defaultValue: true,
  }),
  capitalize: new BooleanSettingItem({
    id: "capitalize",
    label: "Capitalize tools",
    description:
      'Show tool names with first letter capitalized (e.g., "Read" vs "read")',
    defaultValue: true,
  }),
  colorDiffs: new BooleanSettingItem({
    id: "colorDiffs",
    label: "Color diffs",
    description:
      "Color diff numbers (added green, removed red) in summary for Edit",
    defaultValue: false,
  }),
  nativeBackground: new BooleanSettingItem({
    id: "nativeBackground",
    label: "Native background",
    description: "Use Pi's native background box around tool results",
    defaultValue: false,
  }),
  maxExpandedLines: new MaxExpandedLinesSettingsItem(),
  horizontalPadding: new NumberSettingItem({
    id: "horizontalPadding",
    label: "Horizontal padding",
    description: "Horizontal padding for the box",
    values: ["0", "1", "2", "3"],
    defaultValue: 0,
  }),
  verticalPadding: new NumberSettingItem({
    id: "verticalPadding",
    label: "Vertical padding",
    description: "Vertical padding for the box",
    values: ["0", "1", "2", "3"],
    defaultValue: 0,
  }),
};
