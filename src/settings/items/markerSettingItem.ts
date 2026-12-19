import type { SmallToolsSettings } from "../interfaces/settings";
import { SettingsItem, type ValidationResult } from "../base";

/** Construction options for a {@link MarkerSettingItem}. */
interface MarkerSettingItemOptions {
  id: keyof SmallToolsSettings & string;
  label: string;
  description: string;
  values: string[];
  defaultValue: string;
}

/**
 * String marker setting whose dropdown includes "(empty)" for the empty
 * string: the canonical marker kind (bullet, follow, prompt).
 */
export class MarkerSettingItem extends SettingsItem<string> {
  readonly id: keyof SmallToolsSettings & string;
  readonly label: string;
  readonly description: string;
  readonly values: string[];

  constructor(options: MarkerSettingItemOptions) {
    super(options.defaultValue);
    this.id = options.id;
    this.label = options.label;
    this.description = options.description;
    this.values = options.values;
  }

  format(config: SmallToolsSettings): string {
    const value = (config[this.id] ?? this.default) as string;
    return value === "" ? "(empty)" : value;
  }

  protected check(value: unknown): boolean {
    return typeof value === "string";
  }

  setConfig(value: string): ValidationResult {
    return {
      valid: true,
      config: { [this.id]: value === "(empty)" ? "" : value },
    };
  }
}
