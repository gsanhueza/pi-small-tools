import { describe, expect, it } from "vitest";
import type { IPainter } from "../../src/utils/painter";
import { MockColorPainter, MockPainter } from "../mocks/painter";
import { makeContext, makeSharedOptions } from "../mocks/context";
import { mockSettings, truncatedSettings } from "../mocks/settings";
import { DefaultTool } from "../../src/tools/default";
import { Text } from "@earendil-works/pi-tui";

const painter: IPainter = new MockPainter();
const colorPainter: IPainter = new MockColorPainter();
const tool = new DefaultTool();

// ── Top-level shared contexts ─────────────────────────────────────────

const successCtx = makeContext<Record<string, unknown>, unknown>({
  toolName: "default",
  result: {
    content: [{ type: "text", text: "line1\nline2\nline3\nline4\nline5" }],
    details: {},
  },
  context: { args: { path: "file.ts" } },
});

const errorCtx = makeContext<Record<string, unknown>, unknown>({
  toolName: "default",
  result: {
    content: [{ type: "text", text: "err1\nerr2\nerr3\nerr4\nerr5" }],
    details: {},
    isError: true,
  },
  context: {
    args: { path: "nonexistent.ts" },
    isError: true,
  },
});

const partialCtx = makeContext<Record<string, unknown>, unknown>({
  toolName: "default",
  result: { content: [], details: {} },
  options: makeSharedOptions({ isPartial: true }),
  context: { args: { path: "partial.ts" } },
});

// ── Test definitions ──────────────────────────────────────────────────

describe("DefaultTool.toString", () => {
  // Test definitions
  describe("bullet rendering", () => {
    it("renders MCP tool names as server/tool", () => {
      const ctx = makeContext<Record<string, unknown>, unknown>({
        toolName: "mcp__myserver__mytool",
        result: { content: [], details: {} },
        context: { args: { foo: "bar" } },
      });
      const result = tool.toString(painter, mockSettings, ctx);
      const resultLines = result.split("\n");
      expect(resultLines[0]).toBe('● Myserver/mytool (foo="bar")');
      expect(resultLines[1]).toBe("  └ (no output)");
    });

    it("renders unknown args as key=value", () => {
      const ctx = makeContext<Record<string, unknown>, unknown>({
        toolName: "default",
        result: { content: [], details: {} },
        context: { args: { unknownArg: "value" } },
      });
      const result = tool.toString(painter, mockSettings, ctx);
      const resultLines = result.split("\n");
      expect(resultLines[0]).toBe('● Default (unknownArg="value")');
      expect(resultLines[1]).toBe("  └ (no output)");
    });

    it("skips object and null args", () => {
      const ctx = makeContext<Record<string, unknown>, unknown>({
        toolName: "default",
        result: { content: [], details: {} },
        context: {
          args: { str: "yes", num: 42, obj: {}, nul: null },
        },
      });
      const result = tool.toString(painter, mockSettings, ctx);
      const resultLines = result.split("\n");
      expect(resultLines[0]).toBe('● Default (str="yes", num="42")');
      expect(resultLines[1]).toBe("  └ (no output)");
    });
  });

  describe("follow-up rendering: collapsed", () => {
    it("renders success", () => {
      const result = tool.toString(painter, mockSettings, successCtx);
      const lines = result.split("\n");
      expect(lines[0]).toBe('● Default (path="file.ts")');
      expect(lines[1]).toBe("  └ 5 lines");
    });

    it("renders error", () => {
      const result = tool.toString(painter, mockSettings, errorCtx);
      const lines = result.split("\n");
      expect(lines[0]).toBe('● Default (path="nonexistent.ts")');
      expect(lines[1]).toBe("  └ err1");
    });

    it("renders partial", () => {
      const result = tool.toString(painter, mockSettings, partialCtx);
      expect(result).toBe('● Default (path="partial.ts")');
    });

    describe("edge cases", () => {
      it("renders 0 lines", () => {
        const ctx = makeContext<Record<string, unknown>, unknown>({
          toolName: "default",
          result: {
            content: [{ type: "text", text: "" }],
            details: {},
          },
          context: { args: { path: "file.ts" } },
        });
        const result = tool.toString(painter, mockSettings, ctx);
        const lines = result.split("\n");
        expect(lines[0]).toBe('● Default (path="file.ts")');
        expect(lines[1]).toBe("  └ (no output)");
      });

      it("renders error with empty output (sentinel fallback)", () => {
        const ctx = makeContext<Record<string, unknown>, unknown>({
          toolName: "default",
          result: { content: [], details: {}, isError: true },
          context: { args: { path: "file.ts" }, isError: true },
        });
        const result = tool.toString(painter, mockSettings, ctx);
        const lines = result.split("\n");
        expect(lines[0]).toBe('● Default (path="file.ts")');
        expect(lines[1]).toBe("  └ (no output)");
      });

      it("renders 1 line", () => {
        const ctx = makeContext<Record<string, unknown>, unknown>({
          toolName: "default",
          result: {
            content: [{ type: "text", text: "line1" }],
            details: {},
          },
          context: { args: { path: "file.ts" } },
        });
        const result = tool.toString(painter, mockSettings, ctx);
        const lines = result.split("\n");
        expect(lines[0]).toBe('● Default (path="file.ts")');
        expect(lines[1]).toBe("  └ 1 line");
      });
    });
  });

  describe("follow-up rendering: expanded", () => {
    it("renders success", () => {
      const ctx = { ...successCtx };
      ctx.options.expanded = true;

      const result = tool.toString(painter, mockSettings, ctx);
      const lines = result.split("\n");
      expect(lines[0]).toBe('● Default (path="file.ts")');
      expect(lines[1]).toBe("  └ 5 lines");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    line1");
      expect(lines[4]).toBe("    line2");
      expect(lines[5]).toBe("    line3");
      expect(lines[6]).toBe("    line4");
      expect(lines[7]).toBe("    line5");
    });

    it("renders error", () => {
      const ctx = { ...errorCtx };
      ctx.options.expanded = true;

      const result = tool.toString(painter, mockSettings, ctx);
      const lines = result.split("\n");
      expect(lines[0]).toBe('● Default (path="nonexistent.ts")');
      expect(lines[1]).toBe("  └ err1");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    err1");
      expect(lines[4]).toBe("    err2");
      expect(lines[5]).toBe("    err3");
      expect(lines[6]).toBe("    err4");
      expect(lines[7]).toBe("    err5");
    });

    it("renders partial", () => {
      const ctx = { ...partialCtx };
      ctx.options.expanded = true;

      const result = tool.toString(painter, mockSettings, ctx);
      expect(result).toBe('● Default (path="partial.ts")');
    });

    describe("edge cases", () => {
      it("renders beyond maxExpandedLines", () => {
        const smallSettings = truncatedSettings(2);

        const result = tool.toString(painter, smallSettings, successCtx);
        const lines = result.split("\n");
        expect(lines[0]).toBe('● Default (path="file.ts")');
        expect(lines[1]).toBe("  └ 5 lines");
        expect(lines[2]).toBe("    ");
        expect(lines[3]).toBe("    line1");
        expect(lines[4]).toBe("    line2");
        expect(lines[5]).toBe("    ");
        expect(lines[6]).toBe("    ... 3 more lines");
      });
    });

    it("renders 0 lines", () => {
      const ctx = makeContext<Record<string, unknown>, unknown>({
        toolName: "default",
        result: {
          content: [{ type: "text", text: "" }],
          details: {},
        },
        options: { expanded: true },
        context: { args: { path: "file.ts" } },
      });
      const result = tool.toString(painter, mockSettings, ctx);
      const lines = result.split("\n");
      expect(lines[0]).toBe('● Default (path="file.ts")');
      expect(lines[1]).toBe("  └ (no output)");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    (no output)");
    });

    it("renders 1 line", () => {
      const ctx = makeContext<Record<string, unknown>, unknown>({
        toolName: "default",
        result: {
          content: [{ type: "text", text: "line1" }],
          details: {},
        },
        options: { expanded: true },
        context: { args: { path: "file.ts" } },
      });
      const result = tool.toString(painter, mockSettings, ctx);
      const lines = result.split("\n");
      expect(lines[0]).toBe('● Default (path="file.ts")');
      expect(lines[1]).toBe("  └ 1 line");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    line1");
    });
  });
});

describe("render()", () => {
  it("creates a Text block with padding", () => {
    const ctx = makeContext<Record<string, unknown>, unknown>({
      toolName: "default",
      result: { content: [{ type: "text", text: "hello" }], details: {} },
      context: { args: { foo: "bar" } },
    });
    const result = tool.render(painter, mockSettings, ctx);
    expect(result).toBeInstanceOf(Text);
  });
});

describe("argParts with knownKeys", () => {
  it("renders bare value for known keys", () => {
    // Create a subclass that overrides knownKeys
    class KnownKeysTool extends DefaultTool {
      protected override get knownKeys(): string[] {
        return ["command"];
      }
    }
    const knownTool = new KnownKeysTool();
    const ctx = makeContext<Record<string, unknown>, unknown>({
      toolName: "known",
      result: { content: [], details: {} },
      context: { args: { command: "ls", extra: "val" } },
    });
    const lines = knownTool.toString(painter, mockSettings, ctx).split("\n");
    expect(lines[0]).toBe('● Known (ls, extra="val")');
  });

  it("renders without summary when no args", () => {
    const ctx = makeContext<Record<string, unknown>, unknown>({
      toolName: "default",
      result: { content: [], details: {} },
      context: { args: {} },
    });
    const lines = tool.toString(painter, mockSettings, ctx).split("\n");
    expect(lines[0]).toBe("● Default");
  });

  it("renders without capitalize when disabled", () => {
    const noCapSettings = { ...mockSettings, capitalize: false };
    const ctx = makeContext<Record<string, unknown>, unknown>({
      toolName: "mcp__server__tool",
      result: { content: [], details: {} },
      context: { args: {} },
    });
    const lines = tool.toString(painter, noCapSettings, ctx).split("\n");
    expect(lines[0]).toBe("● server/tool");
  });

  it("skips non-primitive arg values", () => {
    const ctx = makeContext<Record<string, unknown>, unknown>({
      toolName: "default",
      result: { content: [], details: {} },
      context: {
        args: { obj: { a: 1 }, arr: [1], nil: null, undef: undefined, ok: "v" },
      },
    });
    const lines = tool.toString(painter, mockSettings, ctx).split("\n");
    expect(lines[0]).toBe('● Default (ok="v")');
  });
});

describe("countLines (base)", () => {
  it("returns 0 for noOutputSentinel via followUpSuccess", () => {
    // Reaches countLines through followUpSuccess → exercises the noOutputSentinel branch
    const ctx = makeContext<Record<string, unknown>, unknown>({
      toolName: "default",
      result: { content: [{ type: "text", text: "(no output)" }], details: {} },
      context: { args: {} },
    });
    const lines = tool.toString(painter, mockSettings, ctx).split("\n");
    expect(lines[0]).toBe("● Default");
    expect(lines[1]).toBe("  └ (no output)");
  });

  it("keeps body intact when details promise a notice but text has none", () => {
    // Exercises the details-notice path of extractTrailingNotice with no
    // trailing bracket block in the body: nothing to strip.
    class NoopNoticeTool extends DefaultTool<Record<string, unknown>, unknown> {
      protected override detailsIndicateNotice(): boolean {
        return true;
      }
    }
    const noticeTool = new NoopNoticeTool();
    const ctx = makeContext<Record<string, unknown>, unknown>({
      toolName: "default",
      result: {
        content: [{ type: "text", text: "line1\nline2" }],
        details: { anything: true },
      },
      context: { args: {} },
    });
    const lines = noticeTool.toString(painter, mockSettings, ctx).split("\n");
    expect(lines[1]).toBe("  └ 2 lines");
  });

  it("pops trailing empty lines after a stripped notice (base default)", () => {
    // Base treats a trailing newline as a terminator even when a notice was
    // stripped — ReadTool opts out via keepTrailingEmptyAfterNotice.
    class NoticeTool extends DefaultTool<Record<string, unknown>, unknown> {
      protected override get trailingNoticeRegexes(): RegExp[] {
        return [/(?:\n\n|^)\[2 more lines\.\]/];
      }
    }
    const noticeTool = new NoticeTool();
    const ctx = makeContext<Record<string, unknown>, unknown>({
      toolName: "default",
      result: {
        content: [{ type: "text", text: "line1\nline2\n\n[2 more lines.]" }],
        details: {},
      },
      context: { args: {} },
    });
    const lines = noticeTool.toString(painter, mockSettings, ctx).split("\n");
    expect(lines[1]).toBe("  └ 2 lines");
  });
});

describe("color rendering", () => {
  it("renders success", () => {
    const ctx = {
      ...successCtx,
      options: { ...successCtx.options, expanded: true },
    };
    const lines = tool.toString(colorPainter, mockSettings, ctx).split("\n");
    expect(lines[0]).toBe(
      '<success>● </success><b>Default</b> <reset>(path="file.ts")',
    );
    expect(lines[1]).toBe("<reset>  └ <b>5</b> lines");
    expect(lines[2]).toBe("<reset>    ");
    expect(lines[3]).toBe("<reset>    <muted>line1</muted>");
    expect(lines[4]).toBe("<reset>    <muted>line2</muted>");
    expect(lines[5]).toBe("<reset>    <muted>line3</muted>");
    expect(lines[6]).toBe("<reset>    <muted>line4</muted>");
    expect(lines[7]).toBe("<reset>    <muted>line5</muted>");
  });

  it("renders error", () => {
    const ctx = {
      ...errorCtx,
      options: { ...errorCtx.options, expanded: true },
    };
    const lines = tool.toString(colorPainter, mockSettings, ctx).split("\n");
    expect(lines[0]).toBe(
      '<error>● </error><b>Default</b> <reset>(path="nonexistent.ts")',
    );
    expect(lines[1]).toBe("<reset>  └ <error>err1</error>");
    expect(lines[2]).toBe("<reset>    ");
    expect(lines[3]).toBe("<reset>    <muted>err1</muted>");
    expect(lines[4]).toBe("<reset>    <muted>err2</muted>");
    expect(lines[5]).toBe("<reset>    <muted>err3</muted>");
    expect(lines[6]).toBe("<reset>    <muted>err4</muted>");
    expect(lines[7]).toBe("<reset>    <muted>err5</muted>");
  });

  it("renders partial", () => {
    const ctx = {
      ...partialCtx,
      options: { ...partialCtx.options, expanded: true },
    };
    const result = tool.toString(colorPainter, mockSettings, ctx);
    expect(result).toBe(
      '<dim>● </dim><b>Default</b> <reset>(path="partial.ts")',
    );
  });

  it("renders no output", () => {
    const ctx = makeContext<Record<string, unknown>, unknown>({
      toolName: "default",
      result: {
        content: [{ type: "text", text: "" }],
        details: {},
      },
      options: { expanded: true },
      context: { args: { path: "file.ts" } },
    });

    const result = tool.toString(colorPainter, mockSettings, ctx);
    const lines = result.split("\n");
    expect(lines[0]).toBe(
      '<success>● </success><b>Default</b> <reset>(path="file.ts")',
    );
    expect(lines[1]).toBe("<reset>  └ (no output)");
    expect(lines[2]).toBe("<reset>    ");
    expect(lines[3]).toBe("<reset>    <muted>(no output)</muted>");
  });
});
