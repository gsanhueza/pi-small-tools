import type { SmallToolsSettings } from "../interfaces/settings";
import { SettingsItem, type ValidationResult } from "../base";

/** Construction options for a {@link BooleanSettingItem}. */
interface BooleanSettingItemOptions {
  id: keyof SmallToolsSettings & string;
  label: string;
  description: string;
  defaultValue: boolean;
}

/**
 * On/Off boolean setting: the canonical boolean kind.
 */
export class BooleanSettingItem extends SettingsItem<boolean> {
  readonly values = ["On", "Off"];

  readonly id: keyof SmallToolsSettings & string;
  readonly label: string;
  readonly description: string;

  constructor(options: BooleanSettingItemOptions) {
    super(options.defaultValue);
    this.id = options.id;
    this.label = options.label;
    this.description = options.description;
  }

  format(config: SmallToolsSettings): string {
    return (config[this.id] ?? this.default) ? "On" : "Off";
  }

  protected check(value: unknown): boolean {
    return typeof value === "boolean";
  }

  setConfig(value: string): ValidationResult {
    return { valid: true, config: { [this.id]: value === "On" } };
  }
}
