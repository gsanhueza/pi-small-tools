import { describe, expect, it, beforeEach } from "vitest";
import type { IPainter } from "../../src/utils/painter";
import { MockPainter } from "../mocks/painter";
import type { CodemodeToolDetails } from "@earendil-works/pi-coding-agent";
import { makeContext, makeSharedOptions } from "../mocks/context";
import { mockSettings, truncatedSettings } from "../mocks/settings";
import { CodemodeTool, type CodemodeToolInput } from "../../src/tools/codemode";

const painter: IPainter = new MockPainter();
let tool: CodemodeTool;

beforeEach(() => {
  tool = new CodemodeTool();
});

/**
 * Build a pi-style result: header + content items.
 * @param items - Text items after pi's header.
 * @param details - Tool result details (defaults to empty).
 */
const piResult = (items: string[], details: Record<string, unknown> = {}) =>
  ({
    content: [
      {
        type: "text" as const,
        text: "Script completed\nWall time 0.1s\nOutput:\n",
      },
      ...items.map((t) => ({ type: "text" as const, text: t })),
    ],
    details,
  }) satisfies {
    content: Array<{ type: "text"; text: string }>;
    details: Record<string, unknown>;
  };

// ── Top-level shared contexts ─────────────────────────────────────────

const successCtx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
  toolName: "codemode",
  result: piResult(["line1\nline2\nline3\nline4\nline5"]),
  context: { args: { code: "x" } },
});

const errorCtx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
  toolName: "codemode",
  result: {
    content: [
      { type: "text", text: "error" },
      {
        type: "text",
        text: "Script error:\nError: something went wrong\nat foo.ts:10:5\n\nTool calls made before the failure: read (ok), write (error)",
      },
    ],
    details: {},
    isError: true,
  },
  context: { args: { code: "x" } },
});

const partialCtx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
  toolName: "codemode",
  result: { content: [], details: {} },
  options: makeSharedOptions({ isPartial: true }),
  context: { args: { code: "line1\nline2\nline3" } },
});

// ── Test definitions ──────────────────────────────────────────────────

describe("follow-up rendering: collapsed", () => {
  it("renders success", () => {
    const lines = tool.toString(painter, mockSettings, successCtx).split("\n");
    expect(lines[0]).toBe("● Codemode");
    expect(lines[1]).toBe("  └ Scripted 1 line, returned 5 lines");
  });

  it("renders error", () => {
    const lines = tool.toString(painter, mockSettings, errorCtx).split("\n");
    expect(lines[0]).toBe("● Codemode");
    expect(lines[1]).toBe(
      "  └ Scripted 1 line, returned 6 lines (something went wrong)",
    );
  });

  it("renders partial", () => {
    const lines = tool.toString(painter, mockSettings, partialCtx).split("\n");
    expect(lines[0]).toBe("● Codemode");
    expect(lines[1]).toBe("  └ Scripting 3 lines...");
  });

  describe("nested calls from details", () => {
    it("appends call count to success summary", () => {
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: piResult(["done"], {
          calls: [
            { id: "c/1", name: "read", args: "{}", status: "ok" },
            { id: "c/2", name: "write", args: "{}", status: "ok" },
          ],
        }),
        context: { args: { code: "x" } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[1]).toBe("  └ Scripted 1 line, returned 1 line (2 calls)");
    });

    it("uses singular for one call", () => {
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: piResult(["done"], {
          calls: [{ id: "c/1", name: "read", args: "{}", status: "ok" }],
        }),
        context: { args: { code: "x" } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[1]).toBe("  └ Scripted 1 line, returned 1 line (1 call)");
    });

    it("error: prefers first call error from details", () => {
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: {
          content: [
            { type: "text", text: "error" },
            {
              type: "text",
              text: "Script error:\nError: from text\n\nTool calls: read (error)",
            },
          ],
          details: {
            calls: [
              {
                id: "c/1",
                name: "read",
                args: "{}",
                status: "error",
                error: "Permission denied\nat fs.ts:1",
              },
            ],
          },
          isError: true,
        },
        context: { args: { code: "x" }, isError: true },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[1]).toBe(
        "  └ Scripted 1 line, returned 5 lines (Permission denied)",
      );
    });

    it("error: falls back to text section when calls have no error", () => {
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: {
          content: [
            { type: "text", text: "error" },
            {
              type: "text",
              text: "Script error:\nError: from text\n\nTool calls: read (error)",
            },
          ],
          details: {
            calls: [{ id: "c/1", name: "read", args: "{}", status: "ok" }],
          },
          isError: true,
        },
        context: { args: { code: "x" }, isError: true },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[1]).toBe(
        "  └ Scripted 1 line, returned 5 lines (from text)",
      );
    });
  });

  describe("edge cases", () => {
    it("renders 0 lines (no output sections)", () => {
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: { content: [{ type: "text", text: "done" }], details: {} },
        context: { args: { code: "x" } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Codemode");
      expect(lines[1]).toBe("  └ Scripted 1 line, returned 1 line");
    });

    it("renders 1 line from raw output", () => {
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: piResult(["processed line"]),
        context: { args: { code: "x" } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Codemode");
      expect(lines[1]).toBe("  └ Scripted 1 line, returned 1 line");
    });

    it("renders n lines from raw output", () => {
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: piResult(["line1\nline2\nline3"]),
        context: { args: { code: "x" } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Codemode");
      expect(lines[1]).toBe("  └ Scripted 1 line, returned 3 lines");
    });

    it("renders 1 line from console output (wrapper excluded)", () => {
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: piResult([
          "<console_output>\nconsole.log('hi')\n</console_output>",
        ]),
        context: { args: { code: "x" } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Codemode");
      expect(lines[1]).toBe("  └ Scripted 1 line, returned 1 line");
    });

    it("renders n lines from console output (wrapper excluded)", () => {
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: piResult([
          "<console_output>\nline1\nline2\nline3\n</console_output>",
        ]),
        context: { args: { code: "x" } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Codemode");
      expect(lines[1]).toBe("  └ Scripted 1 line, returned 3 lines");
    });

    it("renders multiple text sections", () => {
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: piResult([
          "==> text 1/2 <==\nfirst output",
          "==> text 2/2 <==\nsecond output",
        ]),
        context: { args: { code: "x" } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Codemode");
      expect(lines[1]).toBe("  └ Scripted 1 line, returned 4 lines");
    });

    it("renders 0 lines (partial, null code)", () => {
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: { content: [], details: {} },
        options: makeSharedOptions({ isPartial: true }),
        context: {
          args: { code: null as unknown as string },
        },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Codemode");
      expect(lines[1]).toBe("  └ Scripting 1 line...");
    });

    it("renders 1 line (partial)", () => {
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: { content: [], details: {} },
        options: makeSharedOptions({ isPartial: true }),
        context: { args: { code: "single" } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Codemode");
      expect(lines[1]).toBe("  └ Scripting 1 line...");
    });

    it("error: collapsed shows first trace line", () => {
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: {
          content: [
            { type: "text", text: "error" },
            {
              type: "text",
              text: "Script error:\nError: console error\n\nTool calls made before the failure: read (ok)",
            },
          ],
          details: {},
          isError: true,
        },
        context: {
          args: { code: "x" },
          isError: true,
        },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Codemode");
      expect(lines[1]).toBe(
        "  └ Scripted 1 line, returned 5 lines (console error)",
      );
    });

    it("error: collapsed shows raw error (no second block)", () => {
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: {
          content: [{ type: "text", text: "raw error" }],
          details: {},
          isError: true,
        },
        context: {
          args: { code: "x" },
          isError: true,
        },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Codemode");
      expect(lines[1]).toBe("  └ Scripted 1 line, returned 1 line (raw error)");
    });

    it("hides code from summary", () => {
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: { content: [], details: {} },
        context: { args: { code: "const x = 42" } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");

      expect(lines[0]).not.toContain("const x = 42");
      expect(lines[0]).toBe("● Codemode");
      expect(lines[1]).toBe("  └ Scripted 1 line");
    });

    it("renders partial with empty code (early return)", () => {
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: { content: [], details: {} },
        options: makeSharedOptions({ isPartial: true, expanded: true }),
        context: { args: { code: "" } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Codemode");
      expect(lines[1]).toBe("  └ Scripting 1 line...");
    });

    it("error: falls back to getContentOutput when content[1] is not text", () => {
      // Exercises getErrorSection returning null (content[1].type !== "text")
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: {
          content: [
            { type: "text", text: "header" },
            { type: "image" as const, data: "abc", mimeType: "image/png" },
          ],
          details: {},
          isError: true,
        },
        context: {
          args: { code: "x" },
          isError: true,
        },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Codemode");
      expect(lines[1]).toBe("  └ Scripted 1 line, returned 1 line (header)");
    });

    it("error: strips leading blank lines from trace", () => {
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: {
          content: [
            { type: "text", text: "header" },
            {
              type: "text",
              text: "Script error:\n\nError: some error\n\nTool calls: read (ok)",
            },
          ],
          details: {},
          isError: true,
        },
        context: {
          args: { code: "x" },
          isError: true,
        },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Codemode");
      expect(lines[1]).toBe(
        "  └ Scripted 1 line, returned 6 lines (some error)",
      );
    });

    it("error: parseErrorSection with no calls line", () => {
      // "Script error:" with no trailing newline → calls defaults to ""
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: {
          content: [
            { type: "text", text: "header" },
            { type: "text", text: "Script error:" },
          ],
          details: {},
          isError: true,
        },
        context: {
          args: { code: "x" },
          isError: true,
        },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Codemode");
      expect(lines[1]).toBe("  └ Scripted 1 line, returned 2 lines");
    });

    it("success: output-only summary uses capital 'Returned' (no 'Scripted')", () => {
      // No code in args → only outputLines count → capital verb
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: piResult(["line1\nline2"]),
        context: { args: {} as CodemodeToolInput },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[1]).toBe("  └ Returned 2 lines");
    });

    it("error: output-only summary uses capital 'Returned' (no 'Scripted')", () => {
      // Error results with no code in args → only outputLines count
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: { ...piResult(["line1\nline2"]), isError: true },
        context: { args: {} as CodemodeToolInput },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[1]).toBe("  └ Returned 2 lines (line1)");
    });

    it("error: falls back to sentinel when nothing counted", () => {
      // Error with empty output and no code → (no output) sentinel
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: { ...piResult([""]), isError: true },
        context: { args: { code: "" } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[1]).toBe("  └ (no output)");
    });

    it("partial + expanded with null code renders no body", () => {
      // getContentOutput falls back to "" for null code → no body section
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: { content: [], details: {} },
        options: makeSharedOptions({ isPartial: true, expanded: true }),
        context: {
          args: { code: null as unknown as string },
        },
      });
      const output = tool.toString(painter, mockSettings, ctx);
      expect(output.split("\n")).toHaveLength(2);
      expect(output).not.toContain("=== Code ===");
    });

    it("error: empty call error falls through to raw output", () => {
      // details.calls[].error is "" → falsy → getErrorSection null → raw output
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: {
          content: [
            { type: "text", text: "raw error" },
            { type: "image" as const, data: "abc", mimeType: "image/png" },
            { type: "image" as const, data: "def", mimeType: "image/png" },
          ],
          details: {
            calls: [
              {
                id: "c/1",
                name: "read",
                args: "{}",
                status: "error",
                error: "",
              },
            ],
          },
          isError: true,
        },
        context: {
          args: { code: "x" },
          isError: true,
        },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Codemode");
      expect(lines[1]).toBe("  └ Scripted 1 line, returned 1 line (raw error)");
    });

    it("error: content with only images yields empty output and error text", () => {
      // No text items → getErrorSection returns null (textItems.length === 0),
      // and getFirstErrorLine's final ?? "" fallback fires.
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: {
          content: [
            { type: "image" as const, data: "abc", mimeType: "image/png" },
            { type: "image" as const, data: "def", mimeType: "image/png" },
          ],
          details: {},
          isError: true,
        },
        context: {
          args: { code: "x" },
          isError: true,
        },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Codemode");
      expect(lines[1]).toBe("  └ Scripted 1 line");
    });

    it("error: call error of only newlines yields no parenthetical", () => {
      // splitLines("\n") trims to [] → [0] ?? "" hits the ?? branch
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: {
          content: [{ type: "text", text: "raw error" }],
          details: {
            calls: [
              {
                id: "c/1",
                name: "read",
                args: "{}",
                status: "error",
                error: "\n",
              },
            ],
          },
          isError: true,
        },
        context: {
          args: { code: "x" },
          isError: true,
        },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Codemode");
      expect(lines[1]).toBe("  └ Scripted 1 line, returned 1 line");
    });

    it("error: parsed error section with empty trace yields no parenthetical", () => {
      // "Script error:" + blank + calls line → traceLines empty → trace ""
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: {
          content: [
            { type: "text", text: "header" },
            { type: "text", text: "Script error:\n\nTool calls: read (ok)" },
          ],
          details: {},
          isError: true,
        },
        context: {
          args: { code: "x" },
          isError: true,
        },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Codemode");
      expect(lines[1]).toBe("  └ Scripted 1 line, returned 4 lines");
    });
  });
});

describe("follow-up rendering: expanded", () => {
  it("renders success", () => {
    const ctx = {
      ...successCtx,
      options: { ...successCtx.options, expanded: true },
    };
    const lines = tool.toString(painter, mockSettings, ctx).split("\n");
    expect(lines[0]).toBe("● Codemode");
    expect(lines[1]).toBe("  └ Scripted 1 line, returned 5 lines");
    expect(lines[2]).toBe("    ");
    expect(lines[3]).toBe("    === Code ===");
    expect(lines[4]).toBe("    x");
    expect(lines[5]).toBe("    ");
    expect(lines[6]).toBe("    === Output ===");
    expect(lines[7]).toBe("    line1");
    expect(lines[8]).toBe("    line2");
    expect(lines[9]).toBe("    line3");
    expect(lines[10]).toBe("    line4");
    expect(lines[11]).toBe("    line5");
  });

  it("renders error", () => {
    const ctx = {
      ...errorCtx,
      options: { ...errorCtx.options, expanded: true },
    };
    const lines = tool.toString(painter, mockSettings, ctx).split("\n");
    expect(lines[0]).toBe("● Codemode");
    expect(lines[1]).toBe(
      "  └ Scripted 1 line, returned 6 lines (something went wrong)",
    );
    expect(lines[2]).toBe("    ");
    expect(lines[3]).toBe("    === Code ===");
    expect(lines[4]).toBe("    x");
    expect(lines[5]).toBe("    ");
    expect(lines[6]).toBe("    === Output ===");
    expect(lines[7]).toBe("    error");
    expect(lines[8]).toBe("    Script error:");
    expect(lines[9]).toBe("    Error: something went wrong");
    expect(lines[10]).toBe("    at foo.ts:10:5");
    expect(lines[11]).toBe("    ");
    expect(lines[12]).toBe(
      "    Tool calls made before the failure: read (ok), write (error)",
    );
  });

  it("renders partial", () => {
    const ctx = {
      ...partialCtx,
      options: { ...partialCtx.options, expanded: true },
    };
    const lines = tool.toString(painter, mockSettings, ctx).split("\n");
    expect(lines[0]).toBe("● Codemode");
    expect(lines[1]).toBe("  └ Scripting 3 lines...");
    expect(lines[2]).toBe("    ");
    expect(lines[3]).toBe("    line1");
    expect(lines[4]).toBe("    line2");
    expect(lines[5]).toBe("    line3");
  });

  describe("edge cases", () => {
    it("renders beyond maxExpandedLines", () => {
      const smallSettings = truncatedSettings(2);
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: piResult(["line1\nline2\nline3\nline4"]),
        context: {
          args: { code: "const a = 1\nconst b = 2\nconst c = 3" },
        },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, smallSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Codemode");
      expect(lines[1]).toBe("  └ Scripted 3 lines, returned 4 lines");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    === Code ===");
      expect(lines[4]).toBe("    const a = 1");
      expect(lines[5]).toBe("    ");
      expect(lines[6]).toBe("    ... 8 more lines");
    });

    it("shows fullOutputPath footer when truncated", () => {
      const smallSettings = truncatedSettings(2);
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: piResult(["line1\nline2\nline3\nline4"], {
          fullOutputPath: "/tmp/codemode-out.txt",
        }),
        context: {
          args: { code: "const a = 1\nconst b = 2\nconst c = 3" },
        },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, smallSettings, ctx).split("\n");
      expect(lines[6]).toBe("    ... 8 more lines");
      expect(lines[7]).toBe("    Full output: /tmp/codemode-out.txt");
    });

    it("omits fullOutputPath footer when not truncated", () => {
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: piResult(["line1"], {
          fullOutputPath: "/tmp/codemode-out.txt",
        }),
        context: { args: { code: "x" } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines.at(-1)).toBe("    line1");
      expect(lines.join("\n")).not.toContain("Full output:");
    });

    it("renders expanded with maxExpandedLines: 0 (no truncation)", () => {
      const unlimitedSettings = truncatedSettings(0);
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: piResult(["out1\nout2"]),
        context: { args: { code: "const a = 1\nconst b = 2" } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, unlimitedSettings, ctx).split("\n");
      expect(lines.at(-1)).toBe("    out2");
      expect(lines.join("\n")).not.toContain("more lines");
    });

    it("renders collapsed with maxExpandedLines: 0 (no truncation)", () => {
      const unlimitedSettings = truncatedSettings(0);
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: piResult(["line1\nline2\nline3\nline4\nline5"]),
        context: { args: { code: "x" } },
      });
      const lines = tool.toString(painter, unlimitedSettings, ctx).split("\n");
      expect(lines[1]).toBe("  └ Scripted 1 line, returned 5 lines");
    });

    it("renders collapsed success with absent code key", () => {
      // args without `code` (undefined, not null) → "" fallback in countCodeLines
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: { content: [], details: {} },
        context: { args: {} as CodemodeToolInput },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Codemode");
      expect(lines[1]).toBe("  └ (no output)");
    });

    it("renders partial with maxExpandedLines: 0 (no truncation)", () => {
      const unlimitedSettings = truncatedSettings(0);
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: { content: [], details: {} },
        options: makeSharedOptions({ isPartial: true, expanded: true }),
        context: { args: { code: "line1\nline2\nline3" } },
      });
      const lines = tool.toString(painter, unlimitedSettings, ctx).split("\n");
      expect(lines[1]).toBe("  └ Scripting 3 lines...");
      expect(lines.at(-1)).toBe("    line3");
    });

    it("renders expanded partial with highlighted code lines", () => {
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: { content: [], details: {} },
        options: makeSharedOptions({ isPartial: true, expanded: true }),
        context: {
          args: { code: "const a = 1\nconst b = 2" },
        },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Codemode");
      expect(lines[1]).toBe("  └ Scripting 2 lines...");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    const a = 1");
      expect(lines[4]).toBe("    const b = 2");
    });

    it("renders expanded body with code and output sections", () => {
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: piResult(["processed line"]),
        context: { args: { code: "x" } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Codemode");
      expect(lines[1]).toBe("  └ Scripted 1 line, returned 1 line");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    === Code ===");
      expect(lines[4]).toBe("    x");
      expect(lines[5]).toBe("    ");
      expect(lines[6]).toBe("    === Output ===");
      expect(lines[7]).toBe("    processed line");
    });

    it("renders expanded body with marked text sections as-is", () => {
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: piResult([
          "==> text 1/2 <==\nfirst",
          "==> text 2/2 <==\nsecond",
        ]),
        context: { args: { code: "x" } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Codemode");
      expect(lines[1]).toBe("  └ Scripted 1 line, returned 4 lines");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    === Code ===");
      expect(lines[4]).toBe("    x");
      expect(lines[5]).toBe("    ");
      expect(lines[6]).toBe("    === Output ===");
      expect(lines[7]).toBe("    ==> text 1/2 <==");
      expect(lines[8]).toBe("    first");
      expect(lines[9]).toBe("    ==> text 2/2 <==");
      expect(lines[10]).toBe("    second");
    });

    it("unwraps a lone console_output block (no wrapper lines)", () => {
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: piResult([
          "<console_output>\nconsole.log('hi')\n</console_output>",
        ]),
        context: { args: { code: "x" } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Codemode");
      expect(lines[1]).toBe("  └ Scripted 1 line, returned 1 line");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    === Code ===");
      expect(lines[4]).toBe("    x");
      expect(lines[5]).toBe("    ");
      expect(lines[6]).toBe("    === Output ===");
      expect(lines[7]).toBe("    console.log('hi')");
      expect(lines).toHaveLength(8);
    });

    it("renders expanded body with mixed sections as-is", () => {
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: piResult([
          "==> text 1/3 <==\nfirst output",
          "<console_output>\nconsole.log('hi')\n</console_output>",
          "==> text 2/3 <==\nsecond output",
        ]),
        context: { args: { code: "x" } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Codemode");
      expect(lines[1]).toBe("  └ Scripted 1 line, returned 7 lines");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    === Code ===");
      expect(lines[4]).toBe("    x");
      expect(lines[5]).toBe("    ");
      expect(lines[6]).toBe("    === Output ===");
      expect(lines[7]).toBe("    ==> text 1/3 <==");
      expect(lines[8]).toBe("    first output");
      expect(lines[9]).toBe("    <console_output>");
      expect(lines[10]).toBe("    console.log('hi')");
      expect(lines[11]).toBe("    </console_output>");
      expect(lines[12]).toBe("    ==> text 2/3 <==");
      expect(lines[13]).toBe("    second output");
    });

    it("renders expanded body with console-wrapped only output unwrapped", () => {
      // Script that both text()s and console.logs: pi's joinAdjacentText may
      // merge them into one item ending with the console block — kept as-is.
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: piResult([
          "==> text 1/2 <==\nfirst output\n<console_output>\nconsole.log('hi')\n</console_output>",
        ]),
        context: { args: { code: "x" } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Codemode");
      expect(lines[1]).toBe("  └ Scripted 1 line, returned 5 lines");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    === Code ===");
      expect(lines[4]).toBe("    x");
      expect(lines[5]).toBe("    ");
      expect(lines[6]).toBe("    === Output ===");
      expect(lines[7]).toBe("    ==> text 1/2 <==");
      expect(lines[8]).toBe("    first output");
      expect(lines[9]).toBe("    <console_output>");
      expect(lines[10]).toBe("    console.log('hi')");
      expect(lines[11]).toBe("    </console_output>");
    });

    it("error: expanded shows stack trace", () => {
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: {
          content: [
            { type: "text", text: "error" },
            {
              type: "text",
              text: "Script error:\nError: console error\n\nTool calls made before the failure: read (ok)",
            },
          ],
          details: {},
          isError: true,
        },
        context: { args: { code: "x" } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Codemode");
      expect(lines[1]).toBe(
        "  └ Scripted 1 line, returned 5 lines (console error)",
      );
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    === Code ===");
      expect(lines[4]).toBe("    x");
      expect(lines[5]).toBe("    ");
      expect(lines[6]).toBe("    === Output ===");
      expect(lines[7]).toBe("    error");
      expect(lines[8]).toBe("    Script error:");
      expect(lines[9]).toBe("    Error: console error");
      expect(lines[10]).toBe("    ");
      expect(lines[11]).toBe(
        "    Tool calls made before the failure: read (ok)",
      );
    });

    it("error: expanded fallback when no error section", () => {
      const smallSettings = truncatedSettings(2);
      const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
        toolName: "codemode",
        result: {
          content: [
            { type: "text", text: "Script failed\nWall time 0.1s\nOutput:\n" },
            { type: "text", text: "line1\nline2\nline3\nline4" },
          ],
          details: {},
          isError: true,
        },
        context: {
          args: { code: "const a = 1\nconst b = 2\nconst c = 3" },
        },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, smallSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Codemode");
      expect(lines[1]).toBe("  └ Scripted 3 lines, returned 4 lines (line1)");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    === Code ===");
      expect(lines[4]).toBe("    const a = 1");
      expect(lines[5]).toBe("    ");
      expect(lines[6]).toBe("    ... 8 more lines");
    });
  });
});

describe("truncation wrapper", () => {
  const wrapped = (notice: string, details: Record<string, unknown> = {}) =>
    makeContext<CodemodeToolInput, CodemodeToolDetails>({
      toolName: "codemode",
      result: piResult(
        [
          `Warning: truncated output (original token count: 50000)\nTotal output lines: 25000\n\nhead…24000 tokens truncated…tail\n\n${notice}`,
        ],
        details,
      ),
      context: { args: { code: "x" } },
    });

  it("excludes the wrapper from the collapsed count", () => {
    const lines = tool
      .toString(
        painter,
        mockSettings,
        wrapped(
          "[Full output: /tmp/pi-codemode-xyz.txt (read with offset/limit)]",
          { fullOutputPath: "/tmp/pi-codemode-xyz.txt" },
        ),
      )
      .split("\n");
    // code (1) + stripped output (1)
    expect(lines[1]).toBe("  └ Scripted 1 line, returned 1 line");
  });

  it("excludes the wrapper when the spill failed", () => {
    const lines = tool
      .toString(
        painter,
        mockSettings,
        wrapped("[Could not save the full output: disk full]"),
      )
      .split("\n");
    expect(lines[1]).toBe("  └ Scripted 1 line, returned 1 line");
  });

  it("keeps the wrapper in the expanded body", () => {
    const ctx = {
      ...wrapped(
        "[Full output: /tmp/pi-codemode-xyz.txt (read with offset/limit)]",
      ),
      options: makeSharedOptions({ expanded: true }),
    };
    const output = tool.toString(painter, mockSettings, ctx);
    expect(output).toContain("Warning: truncated output");
  });

  it("excludes the trailing notice when fullOutputPath matches (structured)", () => {
    const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
      toolName: "codemode",
      result: piResult(["head\n\n[Full output: /tmp/pi-codemode-xyz.txt]"], {
        fullOutputPath: "/tmp/pi-codemode-xyz.txt",
      }),
      context: { args: { code: "x" } },
    });
    // code (1) + stripped output (1)
    expect(tool.toString(painter, mockSettings, ctx).split("\n")[1]).toBe(
      "  └ Scripted 1 line, returned 1 line",
    );
  });

  it("keeps legit output ending in [...] when fullOutputPath does not match", () => {
    const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
      toolName: "codemode",
      result: piResult(["value is [1, 2, 3]"], {
        fullOutputPath: "/tmp/pi-codemode-xyz.txt",
      }),
      context: { args: { code: "x" } },
    });
    // code (1) + output (1, bracket kept)
    expect(tool.toString(painter, mockSettings, ctx).split("\n")[1]).toBe(
      "  └ Scripted 1 line, returned 1 line",
    );
  });

  it("keeps a trailing bracketed block when the path marker does not match", () => {
    // Ends with "\n\n[...]" but the block lacks fullOutputPath → kept as output
    const ctx = makeContext<CodemodeToolInput, CodemodeToolDetails>({
      toolName: "codemode",
      result: piResult(["out\n\n[kept]"], {
        fullOutputPath: "/tmp/pi-codemode-xyz.txt",
      }),
      context: { args: { code: "x" } },
    });
    // code (1) + output (3: "out", "", "[kept]")
    expect(tool.toString(painter, mockSettings, ctx).split("\n")[1]).toBe(
      "  └ Scripted 1 line, returned 3 lines",
    );
  });
});
