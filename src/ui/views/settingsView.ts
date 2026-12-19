import type { SmallToolsSettings } from "../../settings/interfaces/settings";
import {
  getSettingsListTheme,
  type Theme,
} from "@earendil-works/pi-coding-agent";
import type { ExtensionUIContext } from "@earendil-works/pi-coding-agent";
import type { TUI } from "@earendil-works/pi-tui";

import { SETTINGS_ITEMS } from "../../settings/defaults";
import type { SettingsService } from "../../settings/settings";
import { ResettableSettingsList } from "../components/resettableSettingsList";
import { Prompt } from "../components/prompt";

interface SettingsViewOptions {
  tui: TUI;
  settings: SettingsService;
  theme: Theme;
  done: () => void;
  onError: (message: string) => void;
}

/**
 * Interactive settings menu for `smallTools` fields.
 *
 * Uses a `ResettableSettingsList` for `r` (reset) shortcuts.
 * Enter/Space cycles values for booleans; opens an input for numbers/strings.
 *
 * Reads from `SettingsService` for the current config and writes
 * via `setPartial`; write errors are notified and leave the dialog open.
 */
export class SettingsView {
  private currentConfig: SmallToolsSettings | null = null;

  /**
   * Opens the editor in a modal `ui.custom` dialog and resolves when the
   * user closes it (Esc).
   */
  static async show(
    ui: ExtensionUIContext,
    settings: SettingsService,
  ): Promise<SmallToolsSettings> {
    await ui.custom<void>((tui, theme, _keybindings, done) => {
      const view = new SettingsView({
        tui,
        settings,
        theme,
        done,
        onError: (message) => ui.notify(message, "error"),
      });
      return view;
    });
    return settings.resolve();
  }

  constructor(private readonly options: SettingsViewOptions) {
    void this.initialize();
  }

  private list: ResettableSettingsList | null = null;

  private async initialize(): Promise<void> {
    this.currentConfig = await this.options.settings.resolve();

    this.list = this.buildSettingsList(this.currentConfig);
    this.options.tui.requestRender();
  }

  private buildSettingsList(
    config: SmallToolsSettings,
  ): ResettableSettingsList {
    const items = Object.values(SETTINGS_ITEMS).map((item) => ({
      id: item.id,
      label: item.label,
      description: item.description,
      currentValue: item.format(config),
      ...(item.values ? { values: item.values } : {}),
      submenu: !item.values
        ? (currentValue: string, done: (value?: string) => void) => {
            const prompt = new Prompt(
              `${item.label} (current: ${currentValue})`,
              (value: string) => done(value),
              () => done(),
            );
            return prompt;
          }
        : undefined,
    }));

    const onChangeFn = async (id: string, newValue: string): Promise<void> => {
      const settingItem = SETTINGS_ITEMS[id];
      if (!settingItem) return;
      const result = settingItem.setConfig(newValue);
      if (!result.valid) {
        this.options.onError("Invalid value.");
        return;
      }
      try {
        await this.options.settings.setPartial(result.config!);
        this.currentConfig = await this.options.settings.resolve();
        this.list?.updateValue(id, settingItem.format(this.currentConfig!));
        this.options.tui.requestRender();
      } catch (error) {
        this.options.onError(
          `Failed to save setting: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    };

    const onResetFn = async (id: string): Promise<void> => {
      const settingItem = SETTINGS_ITEMS[id];
      if (!settingItem) return;
      try {
        await this.options.settings.deleteSetting(id);
        this.currentConfig = await this.options.settings.resolve();
        this.list?.updateValue(id, settingItem.format(this.currentConfig!));
        this.options.tui.requestRender();
      } catch (error) {
        this.options.onError(
          `Failed to reset setting: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    };

    return new ResettableSettingsList(
      items,
      Math.min(items.length + 2, 15),
      getSettingsListTheme(),
      onChangeFn,
      () => this.options.done(),
      onResetFn,
      this.options.tui,
    );
  }

  render(width: number): readonly string[] {
    return this.list?.render(width) ?? ["Loading..."];
  }

  handleInput(data: string): void {
    this.list?.handleInput(data);
  }

  invalidate(): void {
    this.list?.invalidate();
  }
}
