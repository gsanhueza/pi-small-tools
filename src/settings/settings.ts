import { SettingsManager, getAgentDir } from "@earendil-works/pi-coding-agent";
import { join } from "node:path";
import { SettingsReader } from "./reader";
import { SettingsStore } from "./store";
import { SettingsValidator } from "./validator";
import { SettingsWriter } from "./writer";
import { SmallToolsSettings } from "./interfaces/settings";

/**
 * Thin orchestrator composing a {@link SettingsReader} and a {@link SettingsWriter}.
 * Caches resolved settings and invalidates on write.
 */
export class SettingsService {
  private cachedSettings: SmallToolsSettings | null = null;
  private warnings: string[] = [];

  constructor(
    private readonly reader: SettingsReader,
    private readonly writer: SettingsWriter,
  ) {}

  /**
   * Creates a fully wired SettingsService with default collaborators.
   */
  static create(): SettingsService {
    const sm = SettingsManager.create(process.cwd());
    const globalStore = new SettingsStore(join(getAgentDir(), "settings.json"));
    const projectStore = new SettingsStore(
      join(process.cwd(), ".pi", "settings.json"),
    );
    const reader = new SettingsReader(sm);
    const writer = new SettingsWriter(sm, globalStore, projectStore);

    return new SettingsService(reader, writer);
  }

  /**
   * Resolves the full smallTools settings object with defaults applied.
   * Validates and stores warnings for manual edits.
   * Returns a cached copy if available (fresh after last write).
   */
  async resolve(): Promise<SmallToolsSettings> {
    if (!this.cachedSettings) {
      const { config, warnings } = SettingsValidator.validate(
        await this.reader.resolve(),
      );
      // Use the validator's corrected config, not the raw one — warnings
      // claim invalid values were defaulted, so the cache must agree.
      this.cachedSettings = config;
      this.warnings = warnings;
    }
    return this.cachedSettings;
  }

  /**
   * Returns validation warnings from the last resolve.
   * @returns List of warning messages.
   */
  getWarnings(): string[] {
    return this.warnings;
  }

  /**
   * Persists a partial smallTools config and reloads.
   * @param partial - Partial settings to merge.
   */
  async setPartial(partial: Record<string, unknown>): Promise<void> {
    await this.writer.setPartial(partial);
    this.cachedSettings = null;
  }

  /**
   * Deletes one smallTools key and reloads.
   * @param key - Setting key to delete.
   */
  async deleteSetting(key: string): Promise<void> {
    await this.writer.deleteSetting(key);
    this.cachedSettings = null;
  }
}
