import type {
  AgentToolResult,
  ExtensionAPI,
  ExtensionCommandContext,
  ExtensionContext,
  MarkdownTransformContext,
  Theme,
  ToolRenderResultOptions,
} from "@earendil-works/pi-coding-agent";
import type { ToolRenderContext } from "./context";
import { Text } from "@earendil-works/pi-tui";

import { Painter } from "./utils/painter";
import { retrieveTool } from "./registry";
import { SettingsService } from "./settings/settings";
import { SettingsView } from "./ui/views/settingsView";

export default async function (pi: ExtensionAPI): Promise<void> {
  const settingsService = SettingsService.create();
  let settings = await settingsService.resolve();

  // Validate settings on session start and show warnings
  pi.on("session_start", async (_, ctx: ExtensionContext) => {
    const warnings = settingsService.getWarnings();
    if (warnings.length > 0) {
      const message = ["[pi-small-tools]", ...warnings].join("\n");
      ctx.ui.notify(message, "warning");
    }
  });

  // Command registration
  pi.registerCommand("small-tools", {
    description: "Open the small-tools settings menu",
    handler: async (_args: string, ctx: ExtensionCommandContext) => {
      const before = settings;
      settings = await SettingsView.show(ctx.ui, settingsService);
      if (Object.keys(settings).some((k) => before[k] !== settings[k])) {
        ctx.ui.notify(
          "[pi-small-tools] Changes apply to new tool calls — run /reload to re-render earlier ones.",
          "info",
        );
      }
    },
  });

  // Prompt marker registration
  pi.registerMarkdownTransformer(
    (markdown: string, context: MarkdownTransformContext) => {
      if (!settings.promptMarker) return markdown;

      if (context.messageType !== "user" || context.isStreaming)
        return markdown;
      if (markdown.startsWith(settings.promptMarker)) return markdown;
      return `${settings.promptMarker} ${markdown}`;
    },
  );

  // Tools rendering registration
  pi.registerToolRenderer((toolName, _next) => {
    return {
      renderShell: (settings.nativeBackground as boolean)
        ? undefined
        : ("self" as const),

      renderCall(_args: any, theme: Theme, context: any) {
        // hasResult: collapse the call line once renderResult has produced
        // the summary — prevents stacking "bash (cmd)" above "bash (cmd) ok".
        if (context?.state?.hasResult) return new Text("", 0, 0);

        const painter = new Painter(theme);
        const tool = retrieveTool(toolName);

        const ctx: ToolRenderContext = {
          result: {} as AgentToolResult<unknown>,
          options: { expanded: context.expanded, isPartial: context.isPartial },
          context,
          toolName,
        };

        return tool.render(painter, settings, ctx);
      },

      renderResult(
        result: AgentToolResult<unknown>,
        options: ToolRenderResultOptions,
        theme: Theme,
        context: any,
      ) {
        // Required to avoid rendering the same line twice
        const state = context.state ?? {};
        if (!state.hasResult) {
          state.hasResult = true;
          queueMicrotask(() => context.invalidate?.());
        }

        const painter = new Painter(theme);
        const tool = retrieveTool(toolName);

        const ctx: ToolRenderContext = {
          result,
          options,
          context,
          toolName,
        };

        return tool.render(painter, settings, ctx);
      },
    };
  });
}
