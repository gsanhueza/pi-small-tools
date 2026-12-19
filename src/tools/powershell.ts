import type { SmallToolsSettings } from "../settings/interfaces/settings";
import { BashTool } from "./bash";

/**
 * PowerShell rendering is identical to bash in pi: the tool types are
 * aliases of the bash ones, both go through the same execution path, and
 * pi shares one renderer between them ("differ only in the prompt they
 * display"). So this only overrides the display-name casing.
 */
export class PowerShellTool extends BashTool {
  /** Preserve the correct casing — base `capitalize` turns "PowerShell" → "Powershell". */
  protected override displayName(
    toolName: string,
    settings: SmallToolsSettings,
  ): string {
    return settings.capitalize ? "PowerShell" : toolName;
  }
}
