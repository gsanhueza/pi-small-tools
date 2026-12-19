import { describe, expect, it } from "vitest";
import { SettingsValidator } from "../../src/settings/validator";
import type { SmallToolsSettings } from "../../src/settings/interfaces/settings";

describe("SettingsValidator", () => {
  it("returns the config unchanged when all values are valid", () => {
    const config = {
      bulletMarker: "●",
      capitalize: true,
      colorDiffs: false,
      nativeBackground: false,
      maxExpandedLines: 40,
      horizontalPadding: 0,
      verticalPadding: 0,
      followMarker: "└",
      promptMarker: "❯",
      secondaryColor: "dim",
      writeLineNumbers: true,
    } as SmallToolsSettings;
    const result = SettingsValidator.validate(config);
    expect(result.warnings).toEqual([]);
    expect(result.config).toEqual(config);
  });

  it("corrects invalid boolean values", () => {
    const config = {
      capitalize: "yes" as unknown as boolean,
      colorDiffs: 1 as unknown as boolean,
    } as SmallToolsSettings;
    const result = SettingsValidator.validate(config);
    expect(result.warnings).toContainEqual(
      expect.stringContaining("capitalize"),
    );
    expect(result.config.capitalize).toBe(true);
    expect(result.config.colorDiffs).toBe(false);
  });

  it("corrects invalid number values", () => {
    const config = {
      maxExpandedLines: -5 as unknown as number,
      horizontalPadding: "abc" as unknown as number,
    } as SmallToolsSettings;
    const result = SettingsValidator.validate(config);
    expect(result.config.maxExpandedLines).toBe(40);
    expect(result.config.horizontalPadding).toBe(0);
  });

  it("corrects invalid string values", () => {
    const config = {
      bulletMarker: 42 as unknown as string,
      followMarker: null as unknown as string,
    } as SmallToolsSettings;
    const result = SettingsValidator.validate(config);
    expect(result.config.bulletMarker).toBe("●");
    expect(result.config.followMarker).toBe("└");
  });

  it("corrects missing keys to defaults", () => {
    const config = {} as SmallToolsSettings;
    const result = SettingsValidator.validate(config);
    expect(result.config.bulletMarker).toBe("●");
    expect(result.config.capitalize).toBe(true);
    expect(result.config.maxExpandedLines).toBe(40);
  });
});
