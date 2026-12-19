import type {
  AgentToolResult,
  ToolRenderResultOptions,
} from "@earendil-works/pi-coding-agent";
import type { PiToolRenderContext, ToolRenderContext } from "../../src/context";
// ── Shared shapes ─────────────────────────────────────────────────────

const defaultResult: AgentToolResult<unknown> = {
  content: [{ type: "text", text: "hello world" }],
  details: {},
  isError: false,
};

const defaultPiContext: Omit<PiToolRenderContext, "args"> = {
  state: {},
  invalidate: () => {},
  isError: false,
};

// ── Shared factories ──────────────────────────────────────────────────

/**
 * Build rendering options with defaults.
 */
export function makeSharedOptions(
  overrides: Partial<ToolRenderResultOptions> = {},
): ToolRenderResultOptions {
  return { expanded: false, isPartial: false, ...overrides };
}

/**
 * Build a pi context with defaults and tool-specific overrides.
 * @typeParam TArgs - Type of tool arguments.
 */
export function makeSharedPiContext<TArgs>(
  overrides: Partial<PiToolRenderContext<TArgs>> = {},
): PiToolRenderContext<TArgs> {
  return {
    args: {} as TArgs,
    ...defaultPiContext,
    ...overrides,
  } as PiToolRenderContext<TArgs>;
}

/**
 * Build a tool result with defaults and tool-specific overrides.
 * @typeParam TOutput - Type of tool output.
 */
export function makeSharedResult<TOutput>(
  overrides: Partial<AgentToolResult<unknown>> = {},
): AgentToolResult<TOutput> {
  return {
    ...defaultResult,
    ...overrides,
  } as AgentToolResult<TOutput>;
}

/**
 * Build a fully typed tool render context for a tool.
 * @typeParam TArgs - Tool arguments type.
 * @typeParam TOutput - Tool output type.
 */
export function makeContext<TArgs, TOutput>(overrides: {
  toolName?: string;
  result?: Partial<AgentToolResult<unknown>>;
  options?: Partial<ToolRenderResultOptions>;
  context?: Partial<PiToolRenderContext<TArgs>>;
}): ToolRenderContext<TArgs, TOutput> {
  return {
    toolName: overrides.toolName ?? "unknown",
    result: {
      ...defaultResult,
      ...overrides.result,
    } as AgentToolResult<TOutput>,
    options: { ...makeSharedOptions(), ...overrides.options },
    context: {
      ...defaultPiContext,
      ...overrides.context,
    } as PiToolRenderContext<TArgs>,
  };
}
