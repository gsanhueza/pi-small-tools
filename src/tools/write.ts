import { type WriteToolInput } from "@earendil-works/pi-coding-agent";
import type { ToolRenderContext } from "../context";
import type { IPainter } from "../utils/painter";
import type { SmallToolsSettings } from "../settings/interfaces/settings";
import { DefaultTool } from "./default";

/** pi types write's details as `undefined` (no structured details). */
export class WriteTool extends DefaultTool<WriteToolInput, undefined> {
  protected override get knownKeys(): string[] {
    return ["path", "file"];
  }

  protected override argParts(
    args: WriteToolInput,
    _exclude: string[] = [],
  ): string[] {
    return super.argParts(args, ["content"]);
  }

  protected override followUpPartial(
    painter: IPainter,
    settings: SmallToolsSettings,
    ctx: ToolRenderContext<WriteToolInput, undefined>,
  ): string {
    const { content, path } = ctx.context.args;
    const lineCount = this.countLines(content ?? "");

    const text = `Writing ${this.boldLineCount(painter, lineCount)}`;
    const target = `to ${painter.bold(path)}`;

    return (
      this.followUpPrefix(painter, settings) +
      (path ? `${text} ${target}...` : `${text}...`)
    );
  }

  protected override followUpSuccess(
    painter: IPainter,
    settings: SmallToolsSettings,
    ctx: ToolRenderContext<WriteToolInput, undefined>,
  ): string {
    const output = this.getContentOutput(ctx);
    const lineCount = this.countLines(output);
    const { path } = ctx.context.args;

    return (
      this.followUpPrefix(painter, settings) +
      `Wrote ${this.boldLineCount(painter, lineCount)} to ${painter.bold(path)}`
    );
  }

  protected override followUpError(
    painter: IPainter,
    settings: SmallToolsSettings,
    ctx: ToolRenderContext<WriteToolInput, undefined>,
  ): string {
    // Write errors are a single text block (same as pi's formatWriteResult).
    // output is args.content (the file content), not the error message.
    const errorText = ctx.result.content
      .filter((c) => c.type === "text")
      .map((c) => c.text)
      .join("\n");

    return (
      this.followUpPrefix(painter, settings) +
      painter.fg("error", errorText || this.noOutputSentinel)
    );
  }

  protected override getContentOutput(
    ctx: ToolRenderContext<WriteToolInput, undefined>,
  ): string {
    const response = ctx.context.args.content ?? "";
    if (response.endsWith("\n")) return response.slice(0, -1);

    return response;
  }

  protected override paintLines(
    painter: IPainter,
    settings: SmallToolsSettings,
    lines: string[],
    ctx: ToolRenderContext<WriteToolInput, undefined>,
  ): string[] {
    const painted = this.paintCodeLines(painter, settings, lines, ctx);
    if (!settings.writeLineNumbers || lines[0] === this.noOutputSentinel) {
      return painted;
    }

    // Right-aligned dim line numbers, padded to the digit width of the total
    // count so 9 and 10 lines render with the same column width.
    const total = painted.length;
    const digitWidth = String(total).length;
    return painted.map((line, i) => {
      const number = String(i + 1).padStart(digitWidth);
      return `${painter.fg("dim", `${number} `)}${line}`;
    });
  }
}
