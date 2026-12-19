import type {
  ReadToolDetails,
  ReadToolInput,
} from "@earendil-works/pi-coding-agent";
import type { IPainter } from "../utils/painter";
import type { ToolRenderContext } from "../context";
import type { SmallToolsSettings } from "../settings/interfaces/settings";
import { DefaultTool } from "./default";

export class ReadTool extends DefaultTool<ReadToolInput, ReadToolDetails> {
  protected override get knownKeys(): string[] {
    return ["path", "file"];
  }

  protected override get verb(): string {
    return "Read";
  }

  protected override get trailingNoticeRegexes(): RegExp[] {
    /** Matches: `[N more lines in file. Use offset=X to continue.]` — pi 1.10
     * leaves details undefined in this user-limit case, so wording is the only
     * carrier. Truncation notices are handled by the details-gated structural
     * path (detailsIndicateNotice) and need no regex. */
    const moreLinesRe =
      /(?:\n\n|^)\[\d+ more lines in file\. Use offset=\d+ to continue\.\]/;

    return [moreLinesRe];
  }

  /**
   * pi's warning shown when the model has no image input: the collapsed view
   * shows it instead of the line summary, the expanded view appends it.
   */
  private imageWarning(
    painter: IPainter,
    ctx: ToolRenderContext<ReadToolInput, ReadToolDetails>,
  ): string {
    const model = ctx.result.details?.imageUnsupportedByModel;
    return model
      ? painter.fg("warning", `[${model} does not support images]`)
      : "";
  }

  protected override followUpSuccess(
    painter: IPainter,
    settings: SmallToolsSettings,
    ctx: ToolRenderContext<ReadToolInput, ReadToolDetails>,
  ): string {
    const warning = this.imageWarning(painter, ctx);
    if (warning && !ctx.options.expanded)
      return this.followUpPrefix(painter, settings) + warning;

    // When the first line alone exceeds the limit, the whole output is the
    // notice and the generic extraction empties it: show the hint instead of
    // the "(no output)" sentinel (expanded view renders it in the body).
    if (
      !ctx.options.expanded &&
      ctx.result.details?.truncation?.firstLineExceedsLimit
    ) {
      return (
        this.followUpPrefix(painter, settings) +
        painter.fg("warning", this.getContentOutput(ctx))
      );
    }

    const base = super.followUpSuccess(painter, settings, ctx);
    return warning ? `${base}\n${warning}` : base;
  }

  /**
   * Read joins the selected lines with `\n`, so when a trailing notice was
   * stripped a trailing empty element is a genuine blank line that was read
   * (e.g. offset=1 limit=9 on a file whose line 9 is blank) and must be kept.
   * Without a notice the trailing newline is just a terminator, so the base
   * pop applies.
   * @returns True to keep trailing empties when a notice was stripped.
   */
  protected override keepTrailingEmptyAfterNotice(): boolean {
    return true;
  }

  protected override generateBody(
    painter: IPainter,
    settings: SmallToolsSettings,
    ctx: ToolRenderContext<ReadToolInput, ReadToolDetails>,
  ): string {
    const body = super.generateBody(painter, settings, ctx);
    const warning = this.imageWarning(painter, ctx);
    if (!warning) return body;

    const prefix = this.followUpPrefix(painter, settings, " ");
    return `${body}\n${prefix}${warning}`;
  }

  protected override argParts(args: ReadToolInput): string[] {
    const parts = super.argParts(args, ["offset", "limit"]);

    if (args.limit != null) {
      const offset = args.offset != null ? Number(args.offset) : 1;
      const end = offset + Number(args.limit) - 1;
      parts[parts.length - 1] += `:${offset}-${end}`;
    } else if (args.offset != null) {
      parts[parts.length - 1] += `:${args.offset}`;
    }

    return parts;
  }

  protected override paintLines(
    painter: IPainter,
    settings: SmallToolsSettings,
    lines: string[],
    ctx: ToolRenderContext<ReadToolInput, ReadToolDetails>,
  ): string[] {
    return this.paintCodeLines(painter, settings, lines, ctx);
  }
}
