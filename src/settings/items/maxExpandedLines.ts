import type { SmallToolsSettings } from "../interfaces/settings";
import { type ValidationResult } from "../base";
import { NumberSettingItem } from "./numberSettingItem";

/** Default max lines to show in expanded tool output. */
export const MAX_EXPANDED_LINES_DEFAULT = 40;

/**
 * Max-expanded-lines setting: a numeric kind with an extra "unlimited" (0)
 * choice, so it overrides the display and parse of that one value.
 */
export class MaxExpandedLinesSettingsItem extends NumberSettingItem {
  constructor() {
    super({
      id: "maxExpandedLines",
      label: "Max expanded lines",
      description: "Max lines to show in expanded tool output",
      values: ["10", "20", "40", "80", "unlimited"],
      defaultValue: MAX_EXPANDED_LINES_DEFAULT,
    });
  }

  override format(config: SmallToolsSettings): string {
    const value = config[this.id] ?? this.default;
    return value === 0 ? "unlimited" : String(value);
  }

  override setConfig(value: string): ValidationResult {
    if (value === "unlimited") {
      return { valid: true, config: { [this.id]: 0 } };
    }
    return super.setConfig(value);
  }
}
