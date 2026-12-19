import type { SmallToolsSettings } from "../../src/settings/interfaces/settings";
import { SETTINGS_ITEMS } from "../../src/settings/defaults";

/**
 * A settings object with known values for exact string assertions.
 * Use this in tests that verify exact output structure.
 */
export const mockSettings: SmallToolsSettings = {
  ...defaultsFromItems(),
  bulletMarker: "●",
  followMarker: "└",
  capitalize: true,
  maxExpandedLines: 40,
  colorDiffs: false,
  nativeBackground: false,
  horizontalPadding: 1,
  verticalPadding: 0,
  promptMarker: "▸",
};

/**
 * Build a SmallToolsSettings object with all default values applied.
 */
function defaultsFromItems(): SmallToolsSettings {
  const defaults = {} as Record<keyof SmallToolsSettings, unknown>;
  for (const item of Object.values(SETTINGS_ITEMS)) {
    defaults[item.id as keyof SmallToolsSettings] = item.default;
  }
  return defaults as SmallToolsSettings;
}

/**
 * Create a truncated settings object with a custom `maxExpandedLines`.
 */
export const truncatedSettings = (maxLines: number): SmallToolsSettings => {
  return { ...mockSettings, maxExpandedLines: maxLines };
};
