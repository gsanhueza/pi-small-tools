import { SettingsManager } from "@earendil-works/pi-coding-agent";
import { SMALL_TOOLS_KEY } from "./interfaces/settings";
import type { SettingsStore } from "./store";

/**
 * Settings persistence layer.
 *
 * Owns write operations: merging partial updates into the settings file
 * and reloading Pi's in-memory settings so resolvers see changes immediately.
 * Writes to project `.pi/settings.json` if it exists, otherwise global.
 */
export class SettingsWriter {
  constructor(
    private readonly settingsManager: SettingsManager,
    private readonly globalStore: SettingsStore,
    private readonly projectStore: SettingsStore,
  ) {}

  /**
   * Persists a partial smallTools config and reloads.
   * @param partial - Partial settings to merge.
   */
  async setPartial(partial: Record<string, unknown>): Promise<void> {
    const store = await this.resolveStore();
    await store.updateKey(SMALL_TOOLS_KEY, (current) => {
      const merged =
        typeof current === "object" && current !== null
          ? { ...(current as Record<string, unknown>) }
          : {};
      return { ...merged, ...partial };
    });
    await this.settingsManager.reload();
  }

  /**
   * Deletes one smallTools key from settings and reloads.
   * @param key - Setting key to delete.
   */
  async deleteSetting(key: string): Promise<void> {
    // Delete from both stores: the reader sees the merged view, so a key set
    // only in global settings would survive a project-only delete (and vice versa).
    // Skip missing files: nothing to delete, and writing one would throw ENOENT
    // (no `.pi/` directory) or create a stray empty settings.json.
    for (const store of [this.projectStore, this.globalStore]) {
      if (!(await store.exists())) continue;
      await store.updateKey(SMALL_TOOLS_KEY, (current) => {
        const merged =
          typeof current === "object" && current !== null
            ? { ...(current as Record<string, unknown>) }
            : {};
        delete merged[key];
        return merged;
      });
    }
    await this.settingsManager.reload();
  }

  private async resolveStore(): Promise<SettingsStore> {
    return (await this.hasProjectSettings())
      ? this.projectStore
      : this.globalStore;
  }

  private async hasProjectSettings(): Promise<boolean> {
    return this.projectStore.exists();
  }
}
