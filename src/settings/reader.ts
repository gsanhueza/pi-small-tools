import { SettingsManager } from "@earendil-works/pi-coding-agent";
import { SMALL_TOOLS_KEY, SmallToolsSettings } from "./interfaces/settings";
import { SETTINGS_ITEMS } from "./defaults";

/**
 * Read-only settings resolver.
 *
 * Resolves each setting from merged settings, falling back to the
 * built-in default when the key is absent.
 */
export class SettingsReader {
  constructor(private readonly settingsManager: SettingsManager) {}

  /**
   * Resolves the full smallTools settings object with defaults applied.
   */
  async resolve(): Promise<SmallToolsSettings> {
    const settings = this.settingsManager.getSettings();
    const raw = (settings as Record<string, unknown>)[SMALL_TOOLS_KEY] ?? {};
    const resolved: Record<string, unknown> = {};

    for (const [key, item] of Object.entries(SETTINGS_ITEMS)) {
      resolved[key] = (raw as Record<string, unknown>)[key] ?? item.default;
    }

    return resolved as SmallToolsSettings;
  }
}
