import type { SmallToolsSettings } from "../interfaces/settings";
import { SettingsItem, type ValidationResult } from "../base";

/** Construction options for a {@link NumberSettingItem}. */
interface NumberSettingItemOptions {
  id: keyof SmallToolsSettings & string;
  label: string;
  description: string;
  values: string[];
  defaultValue: number;
}

/**
 * Non-negative integer setting with a fixed list of choices: the canonical
 * numeric kind (padding).
 */
export class NumberSettingItem extends SettingsItem<number> {
  readonly id: keyof SmallToolsSettings & string;
  readonly label: string;
  readonly description: string;
  readonly values: string[];

  constructor(options: NumberSettingItemOptions) {
    super(options.defaultValue);
    this.id = options.id;
    this.label = options.label;
    this.description = options.description;
    this.values = options.values;
  }

  format(config: SmallToolsSettings): string {
    return String(config[this.id] ?? this.default);
  }

  protected check(value: unknown): boolean {
    return typeof value === "number" && Number.isInteger(value) && value >= 0;
  }

  setConfig(value: string): ValidationResult {
    const number = Number(value);
    const result = this.validate(number);
    if (!result.valid) return { valid: false };
    return { valid: true, config: { [this.id]: number } };
  }
}
