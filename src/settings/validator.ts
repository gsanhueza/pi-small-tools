import type { SmallToolsSettings } from "./interfaces/settings";
import { SETTINGS_ITEMS } from "./defaults";

/**
 * Validates the full smallTools config by delegating to each `SettingsItem`.
 *
 * Invalid values are replaced with their defaults. Returns the corrected
 * config and a list of warning messages for the user.
 */
export class SettingsValidator {
  /**
   * Validates a complete smallTools config object.
   * @param config - The raw settings to validate.
   * @returns The corrected config and any warning messages.
   */
  static validate(config: SmallToolsSettings): {
    config: SmallToolsSettings;
    warnings: string[];
  } {
    const corrected = { ...config };
    const warnings: string[] = [];

    for (const item of Object.values(SETTINGS_ITEMS)) {
      const rawValue = config[item.id];
      const result = item.validate(rawValue);
      if (!result.valid && result.errors) {
        warnings.push(...result.errors);
      }
      (corrected as Record<string, unknown>)[item.id] = result.corrected;
    }

    return { config: corrected as SmallToolsSettings, warnings };
  }
}
