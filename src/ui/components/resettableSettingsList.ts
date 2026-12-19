import type { Component, TUI } from "@earendil-works/pi-tui";
import {
  SettingsList,
  truncateToWidth,
  type SettingItem,
  type SettingsListTheme,
} from "@earendil-works/pi-tui";

/**
 * SettingsList with an `r` shortcut ("return to default" for the selected row).
 */
export class ResettableSettingsList extends SettingsList {
  private readonly tui: TUI;

  constructor(
    items: SettingItem[],
    maxVisible: number,
    theme: SettingsListTheme,
    onChange: (id: string, newValue: string) => void,
    onCancel: () => void,
    private readonly onReset: (id: string) => void,
    tui: TUI,
  ) {
    super(items, maxVisible, theme, onChange, onCancel);
    this.tui = tui;
  }

  override handleInput(data: string): void {
    if (this.hasOpenSubmenu()) {
      super.handleInput(data);
      return;
    }

    if (data === "r") {
      const item = this.getSelectedItem();
      if (item) {
        this.onReset(item.id);
        this.tui.requestRender();
        return;
      }
    }
    super.handleInput(data);
  }

  override render(width: number): readonly string[] {
    const lines = super.render(width);
    const last = lines[lines.length - 1];
    if (last === undefined) return lines;

    if (last.includes("Esc to cancel")) {
      return [
        ...lines.slice(0, -1),
        truncateToWidth(
          this.internals.theme.hint(
            "  Enter/Space to change · r reset to default · Esc to cancel",
          ),
          width,
        ),
      ];
    }
    return lines;
  }

  // shortcut: pi-tui's SettingsList keeps these fields private with no public
  // mutators, so we cast to mutate them directly — pinned peer version only;
  // a rename upstream breaks this silently. Upgrade when pi-tui exposes setters.
  private get internals(): {
    items: SettingItem[];
    filteredItems: SettingItem[];
    selectedIndex: number;
    submenuComponent: Component | null;
    submenuItemIndex: number | null;
    theme: SettingsListTheme;
  } {
    return this as unknown as {
      items: SettingItem[];
      filteredItems: SettingItem[];
      selectedIndex: number;
      submenuComponent: Component | null;
      submenuItemIndex: number | null;
      theme: SettingsListTheme;
    };
  }

  private hasOpenSubmenu(): boolean {
    return this.internals.submenuComponent != null;
  }

  private getSelectedItem(): SettingItem | undefined {
    return this["getDisplayItems"]()[this.internals.selectedIndex];
  }
}
