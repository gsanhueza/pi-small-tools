import type { SmallToolsSettings } from "./interfaces/settings";

/**
 * Validation result returned by `setConfig`.
 */
export interface ValidationResult {
  valid: boolean;
  config?: Partial<SmallToolsSettings>;
}

/**
 * Validation check result used by `validate()` — validates a raw config value
 * and returns a corrected default when invalid.
 */
export interface ValidationCheckResult {
  valid: boolean;
  corrected?: unknown;
  errors?: string[];
}

/**
 * Abstract base for all settings items.
 *
 * Each concrete subclass owns its own:
 * - `id` — unique setting identifier
 * - `label` — display name
 * - `description` — help text
 * - `values` — possible values (for dropdowns)
 * - `format(config)` — reads current value → string
 * - `setConfig(config, value)` — validates and returns partial config
 * - `default` — the default value
 *
 * - **`check(value)`** — returns `true` if the value is valid.
 *
 * The base `validate()` uses these to correct invalid values.
 */
export abstract class SettingsItem<T = unknown> {
  abstract readonly id: keyof SmallToolsSettings & string;
  abstract readonly label: string;
  abstract readonly description: string;
  readonly values?: string[];

  /**
   * Formats the current value from config into a display string.
   * Always returns a string (falls back to default when config value is absent).
   */
  abstract format(config: SmallToolsSettings): string;

  /**
   * Checks whether a raw config value is valid.
   * Override for custom validation logic.
   * @param value - The raw config value to check.
   * @returns True if the value is valid.
   */
  protected abstract check(value: unknown): boolean;

  /**
   * Validates a raw config value and returns a corrected default when invalid.
   * Uses `check()` to validate and asserts the type on success.
   * @param value - The raw config value to validate.
   * @returns A ValidationCheckResult with validity, corrections, and errors.
   */
  validate(value: unknown): ValidationCheckResult {
    if (this.check(value)) {
      return { valid: true, corrected: value as T };
    }
    return {
      valid: false,
      corrected: this.default,
      errors: [
        `Invalid ${this.id} "${value}" — defaulting to "${this.default}".`,
      ],
    };
  }

  /**
   * Validates and returns a partial config to persist.
   */
  abstract setConfig(value: string): ValidationResult;

  /**
   * Default value for this setting, set by each subclass via `super`.
   */
  readonly default: T;

  /**
   * @param defaultValue - Default value for this setting.
   */
  constructor(defaultValue: T) {
    this.default = defaultValue;
  }
}
