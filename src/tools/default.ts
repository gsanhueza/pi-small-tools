/**
 * Base tool: provides the default rendering when no specialized class exists.
 *
 * Subclasses override `followUp*` methods to customize the message text.
 * The `render()` method is the only one that instantiates `Text`.
 */

import type { ThemeColor } from "@earendil-works/pi-coding-agent";
import { getLanguageFromPath } from "@earendil-works/pi-coding-agent";
import { Text } from "@earendil-works/pi-tui";
import { capitalize, pluralize } from "../utils/formatters";
import { highlight } from "../utils/highlight";
import type { IPainter } from "../utils/painter";
import type { SmallToolsSettings } from "../settings/interfaces/settings";
import type { ToolRenderContext } from "../context";

/** Fallback input for tools without a specific schema (DefaultTool). */
type DefaultToolInput = Record<string, unknown>;

/** Fallback output for tools without a specific shape (DefaultTool). */
type DefaultToolOutput = unknown;

export class DefaultTool<
  TArgs = DefaultToolInput,
  TOutput = DefaultToolOutput,
> {
  protected readonly noOutputSentinel = "(no output)";

  /**
   * Keys whose values are rendered as bare strings instead of key=value pairs.
   * @returns Array of key names to render as bare values.
   */
  protected get knownKeys(): string[] {
    return [];
  }

  protected get verb(): string {
    return "";
  }
  protected get label(): string {
    return "line";
  }

  /**
   * Sentinel string that marks the "not found" output.
   * Override in subclasses to strip it from line counts.
   * @returns The not-found sentinel, default empty string.
   */
  protected get notFoundSentinel(): string {
    return "";
  }

  /**
   * Whether a trailing empty line kept after stripping a notice is genuine
   * content (the tool joins read lines with `\n`) rather than a terminator.
   * Override in subclasses whose output keeps real trailing blank lines.
   * @returns True to count trailing empties when a notice was stripped.
   */
  protected keepTrailingEmptyAfterNotice(): boolean {
    return false;
  }

  /**
   * Regexes for trailing notices to strip before counting/rendering.
   * Fallback only, for results pi throws or leaves details undefined (bash
   * statuses, read more-lines). Do not add wording regexes for tools whose
   * details imply the notice — the details-gated structural path covers them.
   * Only used when `detailsIndicateNotice` is false (details absent or silent).
   * @returns Array of regexes, checked in order.
   */
  protected get trailingNoticeRegexes(): RegExp[] {
    return [];
  }

  /**
   * Whether the tool's structured details guarantee a trailing notice in the output.
   * When true, the notice is extracted generically as the trailing bracket block,
   * without relying on notice wording. Every pi tool sets `details.truncation`
   * only when `truncation.truncated`, so checking its presence covers them all;
   * override for tool-specific notice flags (limit reached, lines truncated).
   * @param details - Tool result details, when present.
   * @returns True if details guarantee a trailing notice.
   */
  protected detailsIndicateNotice(details: TOutput | undefined): boolean {
    return (
      (details as { truncation?: unknown } | undefined)?.truncation !==
      undefined
    );
  }

  /**
   * Render a tool result into a single Text block.
   * @param painter - Theme painter for styling.
   * @param settings - Small-tools settings.
   * @param ctx - Rendering context with result, options, and pi data.
   * @returns Rendered Text block.
   */
  render(
    painter: IPainter,
    settings: SmallToolsSettings,
    ctx: ToolRenderContext<TArgs, TOutput>,
  ): Text {
    return new Text(
      this.toString(painter, settings, ctx),
      settings.horizontalPadding,
      settings.verticalPadding,
    );
  }

  // ── Entry point ─────────────────────────────────────────────────────

  /**
   * Build the rendered string for a tool result.
   * Delegates to the appropriate bullet + follow-up methods based on
   * state (expanded/collapsed) and outcome (success/error/partial).
   * @param painter - Theme painter for styling.
   * @param settings - Small-tools settings.
   * @param ctx - Rendering context with result, options, and pi data.
   * @returns Rendered string.
   */
  toString(
    painter: IPainter,
    settings: SmallToolsSettings,
    ctx: ToolRenderContext<TArgs, TOutput>,
  ): string {
    const isError = ctx.result?.isError || ctx.context.isError;
    const isPartial = ctx.options.isPartial;
    const colorKey = isPartial ? "dim" : isError ? "error" : "success";

    const bullet = this.bulletLine(painter, settings, ctx, colorKey);
    const followUp = this.toFollowUp(painter, settings, ctx, colorKey);

    let result = bullet;
    if (followUp) result += "\n" + followUp;

    if (ctx.options.expanded) {
      const body = this.toBody(painter, settings, ctx);
      result += body ? `\n${body}` : "";
    }

    return result;
  }

  /** @internal */
  private toFollowUp(
    painter: IPainter,
    settings: SmallToolsSettings,
    ctx: ToolRenderContext<TArgs, TOutput>,
    colorKey: "success" | "error" | "dim",
  ): string {
    switch (colorKey) {
      case "success":
        return this.followUpSuccess(painter, settings, ctx);
      case "error":
        return this.followUpError(painter, settings, ctx);
      default:
        // implicit partial
        return this.followUpPartial(painter, settings, ctx);
    }
  }

  /** @internal */
  private toBody(
    painter: IPainter,
    settings: SmallToolsSettings,
    ctx: ToolRenderContext<TArgs, TOutput>,
  ) {
    return ctx.options.isPartial
      ? this.generatePartialBody(painter, settings, ctx)
      : this.generateBody(painter, settings, ctx);
  }

  // ── Bullet methods ───────────────────────────────────────────────────

  /**
   * Build the bullet line: ● ToolName (summary).
   * @param painter - Theme painter for styling.
   * @param settings - Small-tools settings.
   * @param ctx - Rendering context (for toolName, args).
   * @param colorKey - Theme color key for the bullet.
   * @returns Formatted bullet line string (no trailing newline).
   */
  private bulletLine(
    painter: IPainter,
    settings: SmallToolsSettings,
    ctx: ToolRenderContext<TArgs, TOutput>,
    colorKey: ThemeColor,
  ): string {
    const { toolName } = ctx;
    const args = ctx.context.args;
    let text = painter.fg(colorKey, `${settings.bulletMarker} `);

    text += painter.bold(this.displayName(toolName, settings));

    const summary = this.argSummary(painter, args);
    return summary ? `${text} ${summary}` : text;
  }

  /**
   * Build argument parts for the "(...)" summary.
   * @param args - Tool arguments to render.
   * @param exclude - Keys to skip.
   * @returns Array of formatted argument parts.
   */
  protected argParts(args: TArgs, exclude: string[] = []): string[] {
    const parts: string[] = [];

    for (const [key, value] of Object.entries(
      args as Record<string, unknown>,
    )) {
      // Only primitives render; objects/arrays/undefined would print "[object Object]"
      const renderable =
        typeof value === "string" ||
        typeof value === "number" ||
        typeof value === "boolean";
      if (exclude.includes(key) || !renderable) continue;

      if (this.knownKeys.includes(key)) {
        parts.push(String(value).trim());
      } else {
        parts.push(`${key}="${String(value).trim()}"`);
      }
    }

    return parts;
  }

  /**
   * Build the "(...)" summary from tool arguments.
   * @param painter - Theme painter for styling.
   * @param args - Tool arguments.
   * @returns Formatted summary string.
   */
  protected argSummary(painter: IPainter, args: TArgs): string {
    const text = this.argParts(args).join(", ");
    const summary = text ? `(${text})` : "";
    return `${painter.reset()}${summary}`;
  }

  /**
   * Convert tool names (`read`, `mcp__server__tool`) to display labels
   * (`Read`, `server/tool`), capitalizing the first letter if configured.
   * @param toolName - Tool name to convert.
   * @param settings - Small-tools settings (for capitalization).
   * @returns Display name for the tool.
   */
  protected displayName(
    toolName: string,
    settings: SmallToolsSettings,
  ): string {
    let name = toolName;
    if (toolName.startsWith("mcp__")) {
      name = toolName.slice(5).replace(/__/g, "/");
    }

    return settings.capitalize ? capitalize(name) : name;
  }

  // ── Follow-up methods  ──────────────────────────

  /**
   * Collapsed success follow-up: "N lines" summary.
   * Override in subclasses for custom messages.
   */
  protected followUpSuccess(
    painter: IPainter,
    settings: SmallToolsSettings,
    ctx: ToolRenderContext<TArgs, TOutput>,
  ): string {
    const output = this.getContentOutput(ctx);
    const lineCount = this.countLines(output, ctx.result?.details);

    if (lineCount === 0) {
      return (
        this.followUpPrefix(painter, settings) +
        (this.notFoundSentinel || this.noOutputSentinel)
      );
    }
    const boldCount = painter.bold(String(lineCount));
    const text = `${boldCount} ${pluralize(this.label, lineCount)}`;

    return (
      this.followUpPrefix(painter, settings) +
      (this.verb ? `${this.verb} ${text}` : text)
    );
  }

  /**
   * Collapsed error follow-up: error text.
   * Override in subclasses for custom error formatting.
   */
  protected followUpError(
    painter: IPainter,
    settings: SmallToolsSettings,
    ctx: ToolRenderContext<TArgs, TOutput>,
  ): string {
    const output = this.getContentOutput(ctx);
    const firstLine = output ? this.splitLines(output)[0] : "";
    const text = firstLine || this.notFoundSentinel || this.noOutputSentinel;

    return this.followUpPrefix(painter, settings) + painter.fg("error", text);
  }

  /**
   * Collapsed partial follow-up: empty by default.
   * Override in subclasses for custom partial messages (e.g., "Writing...").
   */
  protected followUpPartial(
    _painter: IPainter,
    _settings: SmallToolsSettings,
    _ctx: ToolRenderContext<TArgs, TOutput>,
  ): string {
    return "";
  }

  /**
   * Build the prefix before follow-up content.
   * @param char - Character to add to the content, defaults to `└`
   * @returns Follow-up prefix string (includes trailing space).
   */
  protected followUpPrefix(
    painter: IPainter,
    settings: SmallToolsSettings,
    char?: string,
  ): string {
    const marker = char || settings.followMarker;
    return `${painter.reset()}  ${marker} `;
  }

  // ── Body methods  ──────────────────────────

  /**
   * Generate body content for partial (in-progress) tool calls. pi's updates
   * never carry result content (its only update publisher sends
   * `content: []`), so the body renders from `getContentOutput`, which partial
   * tools override to read `ctx.context.args`. Returns empty when there is
   * nothing to show yet.
   * @param painter - Theme painter.
   * @param settings - Small-tools settings.
   * @param ctx - Rendering context.
   * @returns Body string with blank-line prefix and indented lines, or empty.
   */
  protected generatePartialBody(
    painter: IPainter,
    settings: SmallToolsSettings,
    ctx: ToolRenderContext<TArgs, TOutput>,
  ): string {
    const body = this.getContentOutput(ctx);
    if (!body) return "";
    return this.assembleBody(
      painter,
      settings,
      ctx,
      this.paintLines(painter, settings, this.splitLines(body), ctx),
    );
  }

  /**
   * Generate the body content for expanded views.
   * @param painter - Theme painter for styling.
   * @param settings - Small-tools settings.
   * @param ctx - Rendering context.
   * @returns Body string with blank-line prefix and indented lines.
   */
  protected generateBody(
    painter: IPainter,
    settings: SmallToolsSettings,
    ctx: ToolRenderContext<TArgs, TOutput>,
  ): string {
    const body = this.getContentOutput(ctx);
    const { readable, notice } = this.extractTrailingNotice(
      body,
      ctx.result?.details,
    );

    if (!(readable || notice) || readable === this.noOutputSentinel) {
      const prefix = this.followUpPrefix(painter, settings, " ");
      const paintedSentinel = this.paintLines(
        painter,
        settings,
        [this.noOutputSentinel],
        ctx,
      )[0];
      return `${prefix}\n${prefix}${paintedSentinel}`;
    }

    const lines = this.splitLines(readable);

    let result = this.assembleBody(
      painter,
      settings,
      ctx,
      this.paintLines(painter, settings, lines, ctx),
    );
    if (notice) {
      const prefix = this.followUpPrefix(painter, settings, " ");
      result += `\n${prefix}\n${prefix}${painter.fg(settings.secondaryColor, notice)}`;
    }
    return result;
  }

  /**
   * Assemble a body from already-painted lines: cap to maxExpandedLines,
   * prefix each line, and append the truncation message plus the
   * full-output footer when lines were cut. Subclasses that mix painted
   * content (e.g. highlighted code plus dim output) paint first and pass
   * the painted lines here.
   * @param painter - Theme painter for styling.
   * @param settings - Small-tools settings.
   * @param ctx - Rendering context.
   * @param painted - Painted body lines.
   * @returns Assembled body string.
   */
  protected assembleBody(
    painter: IPainter,
    settings: SmallToolsSettings,
    ctx: ToolRenderContext<TArgs, TOutput>,
    painted: string[],
  ): string {
    const { maxExpandedLines: cap } = settings;
    const shown = cap === 0 ? painted : painted.slice(0, cap);

    let text = this.prefixLines(painter, settings, shown);

    if (cap > 0 && painted.length > cap) {
      const remaining = painted.length - cap;
      const message = `... ${remaining} more ${pluralize("line", remaining)}`;
      const prefix = this.followUpPrefix(painter, settings, " ");
      text += `\n${prefix}\n${prefix}${painter.fg(settings.secondaryColor, message)}`;

      const footer = this.getFullOutputFooter(ctx);
      if (footer) {
        text += `\n${prefix}${painter.fg("dim", footer)}`;
      }
    }
    return text;
  }

  /**
   * Prefix each painted line with the body indent, one line per output line.
   * @param painter - Theme painter for styling.
   * @param settings - Small-tools settings.
   * @param painted - Painted lines to prefix.
   * @returns Prefixed body string starting with the bare prefix line.
   */
  private prefixLines(
    painter: IPainter,
    settings: SmallToolsSettings,
    painted: string[],
  ): string {
    const prefix = this.followUpPrefix(painter, settings, " ");
    let text = prefix;
    for (const line of painted) {
      text += `\n${prefix}${line}`;
    }
    return text;
  }

  /**
   * Footer shown after the truncation message when output was cut, e.g. pi's
   * temp file holding the full output. Empty by default; override in subclasses
   * whose details carry `fullOutputPath`.
   * @param ctx - Rendering context.
   * @returns Footer text, or empty for none.
   */
  protected getFullOutputFooter(
    _ctx: ToolRenderContext<TArgs, TOutput>,
  ): string {
    return "";
  }

  /**
   * Paints body content, applying custom transformations.
   * Override in subclasses for custom processing (e.g. language highlighting).
   * @param painter - Theme painter.
   * @param lines - Lines to paint.
   * @param ctx - Rendering context.
   * @returns Painted lines.
   */
  protected paintLines(
    painter: IPainter,
    settings: SmallToolsSettings,
    lines: string[],
    _ctx: ToolRenderContext<TArgs, TOutput>,
  ): string[] {
    return this.dimLines(painter, settings, lines);
  }

  /**
   * Highlight lines when the tool args carry a `path` with a known language;
   * otherwise fall back to the default dim painting. Shared by the
   * file-content tools (read, write).
   * @param painter - Theme painter for styling.
   * @param lines - Lines to paint.
   * @param ctx - Rendering context (for args.path).
   * @returns Highlighted or dim-painted lines.
   */
  protected paintCodeLines(
    painter: IPainter,
    settings: SmallToolsSettings,
    lines: string[],
    ctx: ToolRenderContext<TArgs, TOutput>,
  ): string[] {
    const path = (ctx.context.args as { path?: string }).path;
    const lang = path ? getLanguageFromPath(path) : undefined;
    if (!lang) return this.dimLines(painter, settings, lines);
    return highlight(lines.join("\n"), lang).split("\n");
  }

  /**
   * Dim-paint each line (the default body painting).
   * @param painter - Theme painter for styling.
   * @param lines - Lines to paint.
   * @returns Dim-painted lines.
   */
  private dimLines(
    painter: IPainter,
    settings: SmallToolsSettings,
    lines: string[],
  ): string[] {
    return lines.map((line) => painter.fg(settings.secondaryColor, line));
  }

  /**
   * Split output into lines, stripping a trailing empty element
   * caused by a final newline (which is a terminator, not a line).
   * @param output - Tool output text.
   * @returns Array of lines.
   */
  protected splitLines(output: string): string[] {
    const lines = output.split(/\r?\n/);
    // Pop all trailing empty elements from final newline(s)
    while (lines.length > 0 && !lines[lines.length - 1]) lines.pop();
    return lines;
  }

  /**
   * Count lines in output, stripping trailing notices and not-found sentinels.
   * @param output - Tool output text.
   * @param details - Tool result details, when present (enables details-based notice detection).
   * @returns Line count (excluding trailing notices, empty lines, and sentinels).
   */
  protected countLines(output: string, details?: TOutput): number {
    const { readable, notice } = this.extractTrailingNotice(output, details);
    if (readable === this.noOutputSentinel || !readable) return 0;

    // Strip not-found sentinel lines (may appear anywhere in output)
    const clean = this.stripNotFoundSentinel(readable);
    if (!clean) return 0;

    // Without a notice the trailing newline is a terminator; with one, a
    // trailing empty element may be genuine content (tools opt in).
    const lines =
      notice && this.keepTrailingEmptyAfterNotice()
        ? clean.split(/\r?\n/)
        : this.splitLines(clean);
    return lines.length;
  }

  /**
   * Remove lines matching the not-found sentinel from output.
   * @param text - Output text possibly containing the sentinel.
   * @returns Text with sentinel lines removed.
   */
  protected stripNotFoundSentinel(text: string): string {
    if (!this.notFoundSentinel) return text;
    return text
      .split(/\r?\n/)
      .filter((line) => line.trim() !== this.notFoundSentinel)
      .join("\n");
  }

  // ── Utilities ───────────────────────────────────────────────────────

  /**
   * Format a bold line count: "**N** lines".
   * @param painter - Theme painter for styling.
   * @param count - Number of lines.
   * @returns Formatted count text.
   */
  protected boldLineCount(painter: IPainter, count: number): string {
    return `${painter.bold(String(count))} ${pluralize("line", count)}`;
  }

  /**
   * Hook: get the output string for collapsed/success rendering.
   * Override when output comes from a different source.
   * @param ctx - Rendering context (for result.content).
   * @returns Output string.
   */
  protected getContentOutput(ctx: ToolRenderContext<TArgs, TOutput>): string {
    const blocks = ctx.result?.content?.filter?.(
      (b) => b?.type === "text" && "text" in b,
    );

    return blocks.map((block) => block.text).join("\n");
  }

  /**
   * Extracts a trailing notice from the output and returns the readable portion.
   * When details guarantee a notice, extracts the trailing bracket block generically
   * (pi composes all its notices as one trailing `[...]` block). Otherwise falls back
   * to the wording regexes for thrown or details-less results — never for tools
   * whose details imply the notice.
   * @param body - The full output text.
   * @param details - Tool result details, when present.
   * @returns Object with `readable` (everything before the notice) and `notice` (the trailing notice).
   */
  protected extractTrailingNotice(
    body: string,
    details?: TOutput,
  ): {
    readable: string;
    notice: string;
  } {
    const response = {
      readable: body,
      notice: "",
    };

    if (this.detailsIndicateNotice(details)) {
      // pi joins all notices into one trailing bracket block
      const match = body.match(/(?:\n\n|^)\[[^\]]*\]\s*$/);
      if (match && match.index !== undefined) {
        return {
          readable: body.slice(0, match.index),
          notice: body.slice(match.index).replace(/^\n\n/, "").trim(),
        };
      }
      // Details say a notice exists but the text has none; nothing to strip.
      return response;
    }

    for (const re of this.trailingNoticeRegexes) {
      const match = body.match(re);
      if (match) {
        const noticeBegin = match.index!;

        response.readable = noticeBegin === 0 ? "" : body.slice(0, noticeBegin);
        // Strip the leading \n\n separator from the notice text
        response.notice = body.slice(noticeBegin).replace(/^\n\n/, "");
      }
    }

    return response;
  }
}
