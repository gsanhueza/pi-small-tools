import type { CodemodeToolDetails } from "@earendil-works/pi-coding-agent";
import type { ToolRenderContext } from "../context";
import { SmallToolsSettings } from "../settings/interfaces/settings";
import { pluralize } from "../utils/formatters";
import { highlight } from "../utils/highlight";
import type { IPainter } from "../utils/painter";
import { DefaultTool } from "./default";

/**
 * Input for codemode (not a built-in pi tool definition).
 */
export type CodemodeToolInput = { code: string };

/** pi's codemode result header, stripped before display (pi's renderer does the same). */
const HEADER_RE = /^Script (completed|failed)\nWall time [^\n]+\nOutput:\n$/;

/** Fallback shape for the full-output notice when details are absent. */
const TRAILING_NOTICE_RE =
  /\n\n\[(?:Full output: [^\n]*|Could not save the full output: [^\n]*)\]$/;

/**
 * pi wraps all `console.*` lines of a script in one `<console_output>` block
 * (extensions/codemode/execute.ts `formatOutput`). When that block is the
 * entire output, our `=== Output ===` header duplicates it, so unwrap it.
 * shortcut: matches pi's wrapper wording; replace when pi exposes console
 * output as structured data.
 */
const CONSOLE_BLOCK_RE = /^<console_output>\n([\s\S]*)\n<\/console_output>$/;

/** Represents a parsed error section from codemode. */
interface ErrorSection {
  trace: string;
}

export class CodemodeTool extends DefaultTool<
  CodemodeToolInput,
  CodemodeToolDetails
> {
  protected override argSummary(
    _painter: IPainter,
    _args: CodemodeToolInput,
  ): string {
    // Intentionally avoid showing the code in the summary
    return "";
  }

  protected override followUpPartial(
    painter: IPainter,
    settings: SmallToolsSettings,
    ctx: ToolRenderContext<CodemodeToolInput, CodemodeToolDetails>,
  ): string {
    const { code } = ctx.context.args;
    const lineCount = (code ?? "").split("\n").length;

    return (
      this.followUpPrefix(painter, settings) +
      `Scripting ${this.boldLineCount(painter, lineCount)}...`
    );
  }

  protected override followUpSuccess(
    painter: IPainter,
    settings: SmallToolsSettings,
    ctx: ToolRenderContext<CodemodeToolInput, CodemodeToolDetails>,
  ): string {
    const { codeLines, outputLines } = this.countResultLines(ctx);
    const parts: string[] = [];
    if (codeLines > 0) {
      parts.push(`Scripted ${this.boldLineCount(painter, codeLines)}`);
    }
    if (outputLines > 0) {
      const verb = parts.length > 0 ? "returned" : "Returned";
      parts.push(`${verb} ${this.boldLineCount(painter, outputLines)}`);
    }
    if (parts.length === 0) {
      return this.followUpPrefix(painter, settings) + this.noOutputSentinel;
    }

    let text = parts.join(", ");
    const callCount = ctx.result.details?.calls?.length ?? 0;
    if (callCount > 0) {
      text += ` (${callCount} ${pluralize("call", callCount)})`;
    }

    return this.followUpPrefix(painter, settings) + text;
  }

  protected override followUpError(
    painter: IPainter,
    settings: SmallToolsSettings,
    ctx: ToolRenderContext<CodemodeToolInput, CodemodeToolDetails>,
  ): string {
    const { codeLines, outputLines } = this.countResultLines(ctx);
    const parts: string[] = [];
    if (codeLines > 0) {
      parts.push(`Scripted ${this.boldLineCount(painter, codeLines)}`);
    }
    if (outputLines > 0) {
      const verb = parts.length > 0 ? "returned" : "Returned";
      parts.push(`${verb} ${this.boldLineCount(painter, outputLines)}`);
    }
    let errorText = parts.length > 0 ? parts.join(", ") : this.noOutputSentinel;

    const firstErrorLine = this.getFirstErrorLine(ctx);
    if (firstErrorLine) errorText += ` (${firstErrorLine})`;

    return (
      this.followUpPrefix(painter, settings) + painter.fg("error", errorText)
    );
  }

  // --- Body rendering ---

  /**
   * Generate the full expanded body for codemode: highlighted code, then pi's
   * output text as-is (header stripped, no section re-rendering). Truncation
   * is handled by the shared `assembleBody`.
   */
  protected override generateBody(
    painter: IPainter,
    settings: SmallToolsSettings,
    ctx: ToolRenderContext<CodemodeToolInput, CodemodeToolDetails>,
  ): string {
    const { code } = ctx.context.args;
    const { text: outputText } = this.getOutputText(ctx);

    const allLines = [
      ...super.paintLines(painter, settings, ["=== Code ==="], ctx),
      ...this.paintLines(painter, settings, this.splitLines(code), ctx),
      painter.reset(),
      ...super.paintLines(painter, settings, ["=== Output ==="], ctx),
      ...super.paintLines(painter, settings, this.splitLines(outputText), ctx),
    ];

    return this.assembleBody(painter, settings, ctx, allLines);
  }

  protected override getFullOutputFooter(
    ctx: ToolRenderContext<CodemodeToolInput, CodemodeToolDetails>,
  ): string {
    // pi writes the full output to a temp file when it truncates
    return ctx.result.details?.fullOutputPath
      ? `Full output: ${ctx.result.details.fullOutputPath}`
      : "";
  }

  /**
   * Partial body source: the code argument. Only used while streaming (pi's
   * updates carry `content: []`); finished results route through
   * `getOutputText` instead, so this never shadows them.
   */
  protected override getContentOutput(
    ctx: ToolRenderContext<CodemodeToolInput, CodemodeToolDetails>,
  ): string {
    return ctx.context.args.code ?? "";
  }

  // --- Counting ---

  /**
   * Count the lines shown in the collapsed summary: the script's code lines
   * and the output lines, reported separately. pi's truncation wrapper
   * (preamble + trailing notice) is excluded: it describes the truncation,
   * it is not output.
   */
  private countResultLines(
    ctx: ToolRenderContext<CodemodeToolInput, CodemodeToolDetails>,
  ): { codeLines: number; outputLines: number } {
    const { text } = this.getOutputText(ctx);
    const outputLines = this.splitLines(
      this.stripTruncationWrapper(text, ctx.result.details),
    ).length;
    const codeLines = this.splitLines(ctx.context.args.code ?? "").length;
    return { codeLines, outputLines };
  }

  /**
   * Remove pi's output-truncation wrapper: the leading
   * `Warning: truncated output …` preamble and the trailing
   * `[Full output: …]` / `[Could not save the full output: …]` notice.
   * The expanded body keeps them (useful context); only counts drop them.
   * shortcut: preamble shape regex; replace when pi exposes truncation
   * metadata in CodemodeToolDetails.
   * @param text - Codemode output text.
   * @param details - Codemode tool details, when present.
   * @returns Text without the wrapper.
   */
  private stripTruncationWrapper(
    text: string,
    details: CodemodeToolDetails | undefined,
  ): string {
    const stripped = text.replace(
      /^Warning: truncated output \(original token count: \d+\)\nTotal output lines: \d+\n\n/,
      "",
    );
    const withoutNotice = this.stripTrailingNotice(stripped, details);
    return withoutNotice === stripped
      ? stripped.replace(TRAILING_NOTICE_RE, "")
      : withoutNotice;
  }

  /**
   * Strip pi's trailing `[Full output: …]` bracket, marker-probed against
   * `details.fullOutputPath` so legit output ending in `[...]` is untouched.
   * Also probes the fixed `Could not save the full output: ` prefix for the
   * save-failure variant, which leaves `fullOutputPath` undefined. Details
   * without a matching block (regex fallback already applied) return as-is.
   * @param text - Codemode output text, preamble already stripped.
   * @param details - Codemode tool details, when present.
   * @returns Text without the trailing notice, or the input unchanged.
   */
  private stripTrailingNotice(
    text: string,
    details: CodemodeToolDetails | undefined,
  ): string {
    if (!text.endsWith("]")) return text;
    const start = text.lastIndexOf("\n\n[");
    if (start === -1) return text;
    const block = text.slice(start + 2);
    const path = details?.fullOutputPath;
    if (path !== undefined)
      return block.includes(path) ? text.slice(0, start) : text;
    return block.startsWith("[Could not save the full output: ")
      ? text.slice(0, start)
      : text;
  }

  // --- Helpers ---

  /**
   * Get pi's output text with the display-only chrome stripped: pi's
   * "Script completed/failed" header removed, and a lone
   * `<console_output>` wrapper unwrapped (it duplicates our
   * `=== Output ===` header; mixed output keeps it as a section boundary).
   * shortcut: matches pi's wrapper wording; replace when pi exposes console
   * output as structured data.
   */
  private getOutputText(
    ctx: ToolRenderContext<CodemodeToolInput, CodemodeToolDetails>,
  ): { text: string } {
    const textItems = ctx.result.content.filter((item) => item.type === "text");
    const texts = textItems.map((item) => item.text);

    let text =
      texts.length > 0 && HEADER_RE.test(texts[0])
        ? texts.slice(1).join("\n")
        : texts.join("\n");
    const consoleOnly = CONSOLE_BLOCK_RE.exec(text);
    if (consoleOnly) text = consoleOnly[1];
    return { text };
  }
  /**
   * Get the first line of the most relevant error: details-first (first nested
   * call error), then the "Script error:" section, then the raw output.
   */
  private getFirstErrorLine(
    ctx: ToolRenderContext<CodemodeToolInput, CodemodeToolDetails>,
  ): string {
    const callError = ctx.result.details?.calls?.find(
      (call) => call.error,
    )?.error;
    if (callError) return this.splitLines(callError)[0] ?? "";

    const errorSection = this.getErrorSection(ctx);
    if (errorSection) return this.splitLines(errorSection.trace)[0] ?? "";

    const { text } = this.getOutputText(ctx);
    return this.splitLines(text)[0] ?? "";
  }

  /**
   * Parse an error output section from pi's codemode error format.
   * Only used when details carry no error info (details-absent fallback).
   */
  private parseErrorSection(text: string): ErrorSection | null {
    if (!text.startsWith("Script error:")) return null;
    const lines = text.split("\n");
    // Exclude the trailing "Tool calls:" line from the trace
    const traceLines = lines.slice(1, -1);
    // Skip leading blank lines
    while (traceLines.length > 0 && traceLines[0] === "") {
      traceLines.shift();
    }
    // Strip "Error: " prefix from first trace line
    if (traceLines.length > 0 && traceLines[0].startsWith("Error: ")) {
      traceLines[0] = traceLines[0].slice(7);
    }
    const trace = traceLines.join("\n");
    return { trace };
  }

  /**
   * Extract the error section from the result content.
   * Error is appended at the end (or second-to-last if image note follows).
   */
  private getErrorSection(
    ctx: ToolRenderContext<CodemodeToolInput, CodemodeToolDetails>,
  ): ErrorSection | null {
    const { content } = ctx.result;
    if (content.length <= 1) return null;

    // Check last text item first (error section), then second-to-last
    // Skip image items at the end (image note)
    const textItems = content.filter((item) => item.type === "text");
    if (textItems.length === 0) return null;

    // Check from the end backwards
    for (let i = textItems.length - 1; i >= 0; i--) {
      const parsed = this.parseErrorSection(textItems[i].text);
      if (parsed) return parsed;
    }

    return null;
  }

  protected override paintLines(
    _painter: IPainter,
    _settings: SmallToolsSettings,
    lines: string[],
    _ctx: ToolRenderContext<CodemodeToolInput, CodemodeToolDetails>,
  ): string[] {
    const body = lines.join("\n");
    return highlight(body, "javascript").split("\n");
  }
}
