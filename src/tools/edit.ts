import type {
  EditToolInput,
  EditToolDetails,
} from "@earendil-works/pi-coding-agent";
import type { ToolRenderContext } from "../context";
import type { SmallToolsSettings } from "../settings/interfaces/settings";
import { pluralize } from "../utils/formatters";
import type { IPainter } from "../utils/painter";
import { DefaultTool } from "./default";

export class EditTool extends DefaultTool<EditToolInput, EditToolDetails> {
  protected override get knownKeys(): string[] {
    return ["path", "file"];
  }

  /**
   * Classify a diff line as an addition or removal, ignoring the +++/---
   * file headers. Shared by the stats count and the line painting.
   * @param line - Diff line to classify.
   * @param sign - Sign to test for: "+" or "-".
   * @returns True when the line is an addition/removal of that sign.
   */
  private isDiffLine(line: string, sign: "+" | "-"): boolean {
    return line.startsWith(sign) && !line.startsWith(sign.repeat(3));
  }

  private diffStats(diff: string): { added: number; removed: number } {
    let added = 0;
    let removed = 0;

    for (const line of diff.split("\n")) {
      if (this.isDiffLine(line, "+")) added++;
      else if (this.isDiffLine(line, "-")) removed++;
    }

    return { added, removed };
  }

  protected override followUpSuccess(
    painter: IPainter,
    settings: SmallToolsSettings,
    ctx: ToolRenderContext<EditToolInput, EditToolDetails>,
  ): string {
    const diff = this.getContentOutput(ctx);
    let text = "";

    const { added, removed } = this.diffStats(diff);
    const parts: string[] = [];

    if (added > 0) {
      const countStr = settings?.colorDiffs
        ? painter.fg("success", painter.bold(String(added)))
        : painter.bold(String(added));

      parts.push(`Added ${countStr} ${pluralize("line", added)}`);
    }
    if (removed > 0) {
      const label = parts.length > 0 ? "removed" : "Removed";
      const countStr = settings?.colorDiffs
        ? painter.fg("error", painter.bold(String(removed)))
        : painter.bold(String(removed));

      parts.push(`${label} ${countStr} ${pluralize("line", removed)}`);
    }
    text = parts.length > 0 ? parts.join(", ") : "No changes";
    return this.followUpPrefix(painter, settings) + text;
  }

  protected override getContentOutput(
    ctx: ToolRenderContext<EditToolInput, EditToolDetails>,
  ): string {
    // details.diff is typed from EditToolDetails but the field may be absent at runtime
    const diff = ctx.result?.details?.diff;
    return typeof diff === "string" ? diff : super.getContentOutput(ctx);
  }

  protected override paintLines(
    painter: IPainter,
    settings: SmallToolsSettings,
    lines: string[],
    _ctx: ToolRenderContext<EditToolInput, EditToolDetails>,
  ): string[] {
    const paintOne = (line: string): string => {
      if (this.isDiffLine(line, "+")) return painter.fg("success", line);
      if (this.isDiffLine(line, "-")) return painter.fg("error", line);
      return painter.fg(settings.secondaryColor, line);
    };

    return lines.map(paintOne);
  }
}
