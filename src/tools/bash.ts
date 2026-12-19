import type {
  BashToolDetails,
  BashToolInput,
} from "@earendil-works/pi-coding-agent";
import type { ToolRenderContext } from "../context";
import { SmallToolsSettings } from "../settings/interfaces/settings";
import { lastLine } from "../utils/formatters";
import type { IPainter } from "../utils/painter";
import { DefaultTool } from "./default";

/**
 * Leading position of a status line: after a blank line, optionally preceded
 * by a truncation notice (`\n\n[notice]\n\nCommand …`), or at the very start
 * (pi's appendStatus omits the separator on empty output).
 */
const STATUS_PREFIX = String.raw`(?:\n\n(?:\[[^\]]*\]\n\n)?|^)`;

const ABORTED_RE = new RegExp(STATUS_PREFIX + String.raw`Command aborted$`);
const TIMED_OUT_RE = new RegExp(
  STATUS_PREFIX + String.raw`Command timed out[^\n]*$`,
);
const NO_EXIT_CODE_RE = new RegExp(
  STATUS_PREFIX + String.raw`Command terminated without an exit code$`,
);
const EXIT_CODE_RE = new RegExp(
  STATUS_PREFIX + String.raw`Command exited with code \d+$`,
);

export class BashTool extends DefaultTool<BashToolInput, BashToolDetails> {
  protected override get knownKeys(): string[] {
    return ["command"];
  }

  /**
   * Fallback for thrown errors (abort/timeout/no exit code: no details, no
   * structuredContent) and the expanded body view; one regex per status.
   * shortcut: the regexes match pi's status wording; replace when pi attaches
   * details to thrown bash errors.
   * @returns Regexes matching the trailing status block.
   */
  protected override get trailingNoticeRegexes(): RegExp[] {
    return [ABORTED_RE, TIMED_OUT_RE, NO_EXIT_CODE_RE, EXIT_CODE_RE];
  }

  /**
   * Footer naming the full-output file, unless the trailing notice already
   * names it (pi drops the inline notice when it renders its own footer; we
   * keep the notice since it carries the line range too).
   * @param ctx - Rendering context.
   * @returns Footer text, empty when absent or redundant with the notice.
   */
  protected override getFullOutputFooter(
    ctx: ToolRenderContext<BashToolInput, BashToolDetails>,
  ): string {
    const path = ctx.result.details?.fullOutputPath;
    if (!path) return "";
    const { notice } = this.extractTrailingNotice(
      this.getContentOutput(ctx),
      ctx.result.details,
    );
    return notice.includes(path) ? "" : `Full output: ${path}`;
  }

  protected override followUpError(
    painter: IPainter,
    settings: SmallToolsSettings,
    ctx: ToolRenderContext<BashToolInput, BashToolDetails>,
  ): string {
    const content = this.getContentOutput(ctx);
    const { readable, reason } = this.extractErrorParts(ctx, content);

    const lineCount = this.countLines(readable);
    let errorText =
      lineCount > 0
        ? this.boldLineCount(painter, lineCount)
        : this.noOutputSentinel;

    errorText += reason ? ` (${lastLine(reason)})` : "";

    return (
      this.followUpPrefix(painter, settings) + painter.fg("error", errorText)
    );
  }

  /**
   * Structured phase: cut the deterministic `Command exited with code N` status
   * by position using `structuredContent.exit_code`, lifting a preceding
   * truncation bracket via the details-gated path. Regex fallback for thrown
   * errors, which have no structured carrier.
   * @param ctx - Rendering context (carries structuredContent and details).
   * @param content - Full tool output text.
   * @returns Readable text and the reason (truncation notice + status).
   */
  private extractErrorParts(
    ctx: ToolRenderContext<BashToolInput, BashToolDetails>,
    content: string,
  ): { readable: string; reason: string } {
    const exitCode = (
      ctx.result?.structuredContent as { exit_code?: number } | undefined
    )?.exit_code;
    const status = `Command exited with code ${exitCode}`;

    if (exitCode !== undefined && content.endsWith(status)) {
      const { readable, notice } = this.extractTrailingNotice(
        content.slice(0, content.length - status.length).replace(/\n\n$/, ""),
        ctx.result.details,
      );
      // Reassemble: truncation bracket (if any) + status, so the status
      // remains the reason's last line.
      return {
        readable,
        reason: notice ? `${notice}\n\n${status}` : status,
      };
    }

    const { readable, notice } = this.extractTrailingNotice(content);
    if (notice) return { readable, reason: notice };
    // Blocked/thrown errors (e.g. permission-cancel): pi delivers the message
    // as the entire output, with no trailing status to strip.
    return { readable, reason: readable };
  }
}
