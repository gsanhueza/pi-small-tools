import type {
  AgentToolResult,
  ToolRenderResultOptions,
} from "@earendil-works/pi-coding-agent";

/**
 * Minimal typed view of pi's `ToolRenderContext<TState, TArgs>`
 * (see `pi/packages/coding-agent/src/core/extensions/types.ts`).
 *
 * pi does not export this interface publicly, so we maintain our own.
 * Only the fields consumed by small-tools' rendering pipeline.
 *
 * @typeParam TArgs - Typed tool call arguments (from the tool's parameter schema).
 */
export interface PiToolRenderContext<TArgs = Record<string, unknown>> {
  /** Tool call arguments. */
  args: TArgs;
  /** Shared mutable state for this tool row (e.g. `hasResult`). */
  state: Record<string, unknown>;
  /** Invalidate this tool row for redraw. */
  invalidate: () => void;
  /** Whether the current result is an error. */
  isError: boolean;
}

/**
 * Data context passed to a tool's `render` method.
 *
 * Groups all pi-originated data (result, options, context, toolName) so
 * the signature reads: `render(painter, settings, context)`.
 *
 * @typeParam TArgs - Typed tool call arguments (from the tool's parameter schema).
 * @typeParam TOutput - Typed structured output of the tool.
 */
export interface ToolRenderContext<
  TArgs = Record<string, unknown>,
  TOutput = unknown,
> {
  /** Tool execution result to render. */
  result: AgentToolResult<TOutput>;
  /** Rendering options (expanded/collapsed, isPartial). */
  options: ToolRenderResultOptions;
  /** pi's tool render context (args, state, invalidate, etc.). */
  context: PiToolRenderContext<TArgs>;
  /** Name of the tool being rendered. */
  toolName: string;
}
