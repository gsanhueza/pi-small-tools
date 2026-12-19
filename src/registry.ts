/**
 * Tool registry: maps tool names to their rendering instances.
 *
 * Add a new tool here and create a corresponding class in tools/.
 * Unregistered tools fall back to DefaultTool.
 */

import { DefaultTool } from "./tools/default";
import { BashTool } from "./tools/bash";
import { CodemodeTool } from "./tools/codemode";
import { EditTool } from "./tools/edit";
import { FindTool } from "./tools/find";
import { GrepTool } from "./tools/grep";
import { LsTool } from "./tools/ls";
import { PowerShellTool } from "./tools/powershell";
import { ReadTool } from "./tools/read";
import { WriteTool } from "./tools/write";

const TOOL_INSTANCES: Record<
  string,
  DefaultTool<Record<string, unknown>, unknown>
> = {
  read: new ReadTool(),
  edit: new EditTool(),
  write: new WriteTool(),
  bash: new BashTool(),
  powershell: new PowerShellTool(),
  codemode: new CodemodeTool(),
  find: new FindTool(),
  grep: new GrepTool(),
  ls: new LsTool(),
  default: new DefaultTool(),
};

/**
 * Look up a tool instance by name; falls back to DefaultTool.
 * @param name - Tool name to look up.
 * @returns The tool rendering instance.
 */
export const retrieveTool = (name: string): DefaultTool => {
  return TOOL_INSTANCES[name] ?? TOOL_INSTANCES["default"];
};
