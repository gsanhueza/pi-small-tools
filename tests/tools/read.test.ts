import { describe, expect, it } from "vitest";
import type { IPainter } from "../../src/utils/painter";
import { MockColorPainter, MockPainter } from "../mocks/painter";
import type {
  ReadToolDetails,
  ReadToolInput,
} from "@earendil-works/pi-coding-agent";
import { makeContext, makeSharedOptions } from "../mocks/context";
import { mockSettings, truncatedSettings } from "../mocks/settings";
import { ReadTool } from "../../src/tools/read";

const painter: IPainter = new MockPainter();
const colorPainter: IPainter = new MockColorPainter();
const tool = new ReadTool();

/** Minimal TruncationResult matching pi's real shape for a truncated read. */
const makeTruncation = () => ({
  content: "line1\nline2",
  truncated: true,
  truncatedBy: "lines",
  totalLines: 5000,
  totalBytes: 100,
  outputLines: 2,
  outputBytes: 12,
  lastLinePartial: false,
  firstLineExceedsLimit: false,
  maxLines: 2000,
  maxBytes: 51200,
});

// ── Top-level shared contexts ─────────────────────────────────────────

const successCtx = makeContext<ReadToolInput, ReadToolDetails>({
  toolName: "read",
  result: {
    content: [{ type: "text", text: "line1\nline2\nline3\nline4\nline5" }],
    details: {},
  },
  context: { args: { path: "src/index.ts" } },
});

const errorCtx = makeContext<ReadToolInput, ReadToolDetails>({
  toolName: "read",
  result: {
    content: [{ type: "text", text: "err1\nerr2\nerr3\nerr4\nerr5" }],
    details: {},
    isError: true,
  },
  context: { args: { path: "nonexistent.ts" } },
});

const partialCtx = makeContext<ReadToolInput, ReadToolDetails>({
  toolName: "read",
  result: { content: [], details: {} },
  options: makeSharedOptions({ isPartial: true }),
  context: { args: { path: "partial.ts" } },
});

// ── Test definitions ──────────────────────────────────────────────────

describe("follow-up rendering: collapsed", () => {
  it("renders success", () => {
    const lines = tool.toString(painter, mockSettings, successCtx).split("\n");
    expect(lines[0]).toBe("● Read (src/index.ts)");
    expect(lines[1]).toBe("  └ Read 5 lines");
  });

  it("renders error", () => {
    const lines = tool.toString(painter, mockSettings, errorCtx).split("\n");
    expect(lines[0]).toBe("● Read (nonexistent.ts)");
    expect(lines[1]).toBe("  └ err1");
  });

  it("renders partial", () => {
    const result = tool.toString(painter, mockSettings, partialCtx);
    expect(result).toBe("● Read (partial.ts)");
  });

  describe("edge cases", () => {
    it("renders 0 lines", () => {
      const ctx = makeContext<ReadToolInput, ReadToolDetails>({
        toolName: "read",
        result: { content: [{ type: "text", text: "" }], details: {} },
        context: { args: { path: "file.ts" } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Read (file.ts)");
      expect(lines[1]).toBe("  └ (no output)");
    });

    it("renders 1 line", () => {
      const ctx = makeContext<ReadToolInput, ReadToolDetails>({
        toolName: "read",
        result: { content: [{ type: "text", text: "single" }], details: {} },
        context: { args: { path: "file.ts" } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Read (file.ts)");
      expect(lines[1]).toBe("  └ Read 1 line");
    });

    it("renders lines with multiple newlines", () => {
      const ctx = makeContext<ReadToolInput, ReadToolDetails>({
        toolName: "read",
        result: {
          content: [{ type: "text", text: "line1\nline2\n\n\nline5" }],
          details: {},
        },
        context: { args: { path: "file.ts" } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Read (file.ts)");
      expect(lines[1]).toBe("  └ Read 5 lines");
    });

    it("shows offset:limit range in summary", () => {
      const ctx = makeContext<ReadToolInput, ReadToolDetails>({
        toolName: "read",
        result: { content: [], details: {} },
        context: { args: { path: "file.ts", offset: 10, limit: 5 } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Read (file.ts:10-14)");
      expect(lines[1]).toBe("  └ (no output)");
    });

    it("strips trailing notice from line count", () => {
      const ctx = makeContext<ReadToolInput, ReadToolDetails>({
        toolName: "read",
        result: {
          content: [
            {
              type: "text",
              text: "line1\nline2\n\n[10 more lines in file. Use offset=3 to continue.]",
            },
          ],
          details: {},
        },
        context: { args: { path: "file.ts" } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Read (file.ts)");
      expect(lines[1]).toBe("  └ Read 2 lines");
    });

    it("only shows offset when limit is null", () => {
      const ctx = makeContext<ReadToolInput, ReadToolDetails>({
        toolName: "read",
        result: { content: [], details: {} },
        context: {
          args: {
            path: "file.ts",
            offset: 10,
            limit: null as unknown as number,
          },
        },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Read (file.ts:10)");
      expect(lines[1]).toBe("  └ (no output)");
    });

    it("defaults offset to 1 when null", () => {
      const ctx = makeContext<ReadToolInput, ReadToolDetails>({
        toolName: "read",
        result: { content: [], details: {} },
        context: {
          args: {
            path: "file.ts",
            offset: null as unknown as number,
            limit: 5,
          },
        },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Read (file.ts:1-5)");
      expect(lines[1]).toBe("  └ (no output)");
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
    expect(lines[0]).toBe("● Read (src/index.ts)");
    expect(lines[1]).toBe("  └ Read 5 lines");
    expect(lines[2]).toBe("    ");
    expect(lines[3]).toBe("    line1");
    expect(lines[4]).toBe("    line2");
    expect(lines[5]).toBe("    line3");
    expect(lines[6]).toBe("    line4");
    expect(lines[7]).toBe("    line5");
  });

  it("renders error", () => {
    const ctx = {
      ...errorCtx,
      options: { ...errorCtx.options, expanded: true },
    };
    const lines = tool.toString(painter, mockSettings, ctx).split("\n");
    expect(lines[0]).toBe("● Read (nonexistent.ts)");
    expect(lines[1]).toBe("  └ err1");
    expect(lines[2]).toBe("    ");
    expect(lines[3]).toBe("    err1");
    expect(lines[4]).toBe("    err2");
    expect(lines[5]).toBe("    err3");
    expect(lines[6]).toBe("    err4");
    expect(lines[7]).toBe("    err5");
  });

  it("renders partial", () => {
    const ctx = {
      ...partialCtx,
      options: { ...partialCtx.options, expanded: true },
    };
    const result = tool.toString(painter, mockSettings, ctx);
    expect(result).toBe("● Read (partial.ts)");
  });

  describe("edge cases", () => {
    it("renders lines with multiple newlines", () => {
      const ctx = makeContext<ReadToolInput, ReadToolDetails>({
        toolName: "read",
        result: {
          content: [{ type: "text", text: "line1\nline2\n\n\nline5" }],
          details: {},
        },
        context: { args: { path: "file.ts" } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Read (file.ts)");
      expect(lines[1]).toBe("  └ Read 5 lines");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    line1");
      expect(lines[4]).toBe("    line2");
      expect(lines[5]).toBe("    ");
      expect(lines[6]).toBe("    ");
      expect(lines[7]).toBe("    line5");
    });

    it("renders beyond maxExpandedLines", () => {
      const smallSettings = truncatedSettings(2);

      const ctx = makeContext<ReadToolInput, ReadToolDetails>({
        toolName: "read",
        result: {
          content: [{ type: "text", text: "line1\nline2\nline3\nline4" }],
          details: {},
        },
        context: { args: { path: "file.ts" } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, smallSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Read (file.ts)");
      expect(lines[1]).toBe("  └ Read 4 lines");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    line1");
      expect(lines[4]).toBe("    line2");
      expect(lines[5]).toBe("    ");
      expect(lines[6]).toBe("    ... 2 more lines");
    });

    it("renders error beyond maxExpandedLines", () => {
      const smallSettings = truncatedSettings(2);

      const ctx = makeContext<ReadToolInput, ReadToolDetails>({
        toolName: "read",
        result: {
          content: [{ type: "text", text: "err1\nerr2\nerr3\nerr4" }],
          details: {},
          isError: true,
        },
        context: { args: { path: "nonexistent.ts" } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, smallSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Read (nonexistent.ts)");
      expect(lines[1]).toBe("  └ err1");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    err1");
      expect(lines[4]).toBe("    err2");
      expect(lines[5]).toBe("    ");
      expect(lines[6]).toBe("    ... 2 more lines");
    });
  });
});

describe("argParts", () => {
  it("returns empty array when only offset/limit are present", () => {
    const ctx = makeContext<ReadToolInput, ReadToolDetails>({
      toolName: "read",
      result: { content: [], details: {} },
      context: { args: { path: "file.ts", offset: 10 } },
    });
    const lines = tool.toString(painter, mockSettings, ctx).split("\n");
    expect(lines[0]).toBe("● Read (file.ts:10)");
  });
});

describe("preprocessBody", () => {
  it("applies language highlighting for known extensions", () => {
    const ctx = makeContext<ReadToolInput, ReadToolDetails>({
      toolName: "read",
      result: {
        content: [{ type: "text", text: "line1\nline2" }],
        details: {},
      },
      context: { args: { path: "src/index.ts" } },
      options: makeSharedOptions({ expanded: true }),
    });
    const lines = tool.toString(painter, mockSettings, ctx).split("\n");
    expect(lines[0]).toBe("● Read (src/index.ts)");
    expect(lines[1]).toBe("  └ Read 2 lines");
    expect(lines[2]).toBe("    ");
    expect(lines[3]).toBe("    line1");
    expect(lines[4]).toBe("    line2");
  });

  it("uses color painter to exercise lang truthy branch", () => {
    const ctx = makeContext<ReadToolInput, ReadToolDetails>({
      toolName: "read",
      result: {
        content: [{ type: "text", text: "const x = 1" }],
        details: {},
      },
      context: { args: { path: "src/index.ts" } },
      options: makeSharedOptions({ expanded: true }),
    });
    const lines = tool.toString(colorPainter, mockSettings, ctx).split("\n");
    // highlight() falls back to raw text when the theme isn't initialized
    expect(lines[0]).toBe(
      "<success>● </success><b>Read</b> <reset>(src/index.ts)",
    );
    expect(lines[1]).toBe("<reset>  └ Read <b>1</b> line");
    expect(lines[2]).toBe("<reset>    ");
    expect(lines[3]).toBe("<reset>    const x = 1");
  });

  it("falls back to default preprocessing when no language detected", () => {
    const ctx = makeContext<ReadToolInput, ReadToolDetails>({
      toolName: "read",
      result: {
        content: [{ type: "text", text: "line1\nline2" }],
        details: {},
      },
      context: { args: { path: "unknown.xyz" } },
      options: makeSharedOptions({ expanded: true }),
    });
    const lines = tool.toString(painter, mockSettings, ctx).split("\n");
    expect(lines[0]).toBe("● Read (unknown.xyz)");
    expect(lines[1]).toBe("  └ Read 2 lines");
    expect(lines[2]).toBe("    ");
    // Falls back to painter.fg("dim", line)
    expect(lines[3]).toBe("    line1");
    expect(lines[4]).toBe("    line2");
  });
});

describe("trailing notice: countLines", () => {
  it("keeps a trailing blank line when a notice was stripped", () => {
    // pi joins selected lines with "\n", so a blank last line leaves a
    // trailing empty element after the notice is stripped; it is real content.
    const ctx = makeContext<ReadToolInput, ReadToolDetails>({
      toolName: "read",
      result: {
        content: [
          {
            type: "text",
            text: "line1\nline2\n\n\n[1 more lines in file. Use offset=4 to continue.]",
          },
        ],
        details: {},
      },
      context: { args: { path: "file.ts" } },
    });
    const lines = tool.toString(painter, mockSettings, ctx).split("\n");
    expect(lines[1]).toBe("  └ Read 3 lines");
  });

  it("keeps a genuine blank line before the notice separator", () => {
    // Contract with the base class: Read joins lines with "\n", so the empty
    // element before the \n\n notice separator is a real blank line and must
    // be kept (the base default would pop it — covered in default.test.ts).
    const ctx = makeContext<ReadToolInput, ReadToolDetails>({
      toolName: "read",
      result: {
        content: [
          {
            type: "text",
            text: "line1\n\n\n[10 more lines in file. Use offset=3 to continue.]",
          },
        ],
        details: {},
      },
      context: { args: { path: "file.ts" } },
    });
    // line1 + blank = 2 lines.
    expect(tool.toString(painter, mockSettings, ctx).split("\n")[1]).toBe(
      "  └ Read 2 lines",
    );
  });

  it("pops a trailing newline when no notice is present", () => {
    const ctx = makeContext<ReadToolInput, ReadToolDetails>({
      toolName: "read",
      result: {
        content: [{ type: "text", text: "line1\nline2\n" }],
        details: {},
      },
      context: { args: { path: "file.ts" } },
    });
    const lines = tool.toString(painter, mockSettings, ctx).split("\n");
    expect(lines[1]).toBe("  └ Read 2 lines");
  });

  it("strips 'more lines in file' notice (regex fallback, no details)", () => {
    const ctx = makeContext<ReadToolInput, ReadToolDetails>({
      toolName: "read",
      result: {
        content: [
          {
            type: "text",
            text: "line1\nline2\n\n[10 more lines in file. Use offset=3 to continue.]",
          },
        ],
        details: {},
      },
      context: { args: { path: "file.ts" } },
    });
    const lines = tool.toString(painter, mockSettings, ctx).split("\n");
    expect(lines[0]).toBe("● Read (file.ts)");
    expect(lines[1]).toBe("  └ Read 2 lines");
  });

  it("strips 'Showing lines (limit)' notice when details carry truncation (structured)", () => {
    const ctx = makeContext<ReadToolInput, ReadToolDetails>({
      toolName: "read",
      result: {
        content: [
          {
            type: "text",
            text: "line1\nline2\n\n[Showing lines 1-2000 of 5000 (50KB limit). Use offset=2001 to continue.]",
          },
        ],
        details: { truncation: makeTruncation() },
      },
      context: { args: { path: "file.ts" } },
    });
    const lines = tool.toString(painter, mockSettings, ctx).split("\n");
    expect(lines[0]).toBe("● Read (file.ts)");
    expect(lines[1]).toBe("  └ Read 2 lines");
  });

  it("strips 'Showing lines' notice when details carry truncation (structured)", () => {
    const ctx = makeContext<ReadToolInput, ReadToolDetails>({
      toolName: "read",
      result: {
        content: [
          {
            type: "text",
            text: "line1\nline2\n\n[Showing lines 1-2000 of 5000. Use offset=2001 to continue.]",
          },
        ],
        details: { truncation: makeTruncation() },
      },
      context: { args: { path: "file.ts" } },
    });
    const lines = tool.toString(painter, mockSettings, ctx).split("\n");
    expect(lines[0]).toBe("● Read (file.ts)");
    expect(lines[1]).toBe("  └ Read 2 lines");
  });

  it("strips 'first line exceeds' notice when details carry truncation (structured)", () => {
    const truncation = makeTruncation();
    truncation.firstLineExceedsLimit = true;
    const ctx = makeContext<ReadToolInput, ReadToolDetails>({
      toolName: "read",
      result: {
        content: [
          {
            type: "text",
            text: "[Line 1 is 51.2KB, exceeds 50KB limit. Use bash: sed -n '1p' file.ts | head -c 51200]",
          },
        ],
        details: { truncation },
      },
      context: { args: { path: "file.ts" } },
    });
    const lines = tool.toString(painter, mockSettings, ctx).split("\n");
    expect(lines[0]).toBe("● Read (file.ts)");
    // followUpSuccess's firstLineExceedsLimit branch shows the notice as the
    // collapsed hint instead of the "(no output)" sentinel.
    expect(lines[1]).toBe(
      "  └ [Line 1 is 51.2KB, exceeds 50KB limit. Use bash: sed -n '1p' file.ts | head -c 51200]",
    );
  });
});

describe("trailing notice: preprocessBody", () => {
  it("dims 'more lines in file' notice", () => {
    const ctx = makeContext<ReadToolInput, ReadToolDetails>({
      toolName: "read",
      result: {
        content: [
          {
            type: "text",
            text: "line1\nline2\n\n[10 more lines in file. Use offset=3 to continue.]",
          },
        ],
        details: {},
      },
      context: { args: { path: "src/index.ts" } },
      options: makeSharedOptions({ expanded: true }),
    });
    const lines = tool.toString(colorPainter, mockSettings, ctx).split("\n");
    expect(lines[0]).toBe(
      "<success>● </success><b>Read</b> <reset>(src/index.ts)",
    );
    expect(lines[1]).toBe("<reset>  └ Read <b>2</b> lines");
    expect(lines[2]).toBe("<reset>    ");
    expect(lines[3]).toBe("<reset>    line1");
    expect(lines[4]).toBe("<reset>    line2");
    expect(lines[5]).toBe("<reset>    ");
    expect(lines[6]).toBe(
      "<reset>    <muted>[10 more lines in file. Use offset=3 to continue.]</muted>",
    );
  });

  it("dims 'Showing lines (limit)' notice when details carry truncation (structured)", () => {
    const ctx = makeContext<ReadToolInput, ReadToolDetails>({
      toolName: "read",
      result: {
        content: [
          {
            type: "text",
            text: "const x = 1\n\n[Showing lines 1-2000 of 5000 (50KB limit). Use offset=2001 to continue.]",
          },
        ],
        details: { truncation: makeTruncation() },
      },
      context: { args: { path: "src/index.ts" } },
      options: makeSharedOptions({ expanded: true }),
    });
    const lines = tool.toString(colorPainter, mockSettings, ctx).split("\n");
    expect(lines[0]).toBe(
      "<success>● </success><b>Read</b> <reset>(src/index.ts)",
    );
    expect(lines[1]).toBe("<reset>  └ Read <b>1</b> line");
    expect(lines[2]).toBe("<reset>    ");
    expect(lines[3]).toBe("<reset>    const x = 1");
    expect(lines[4]).toBe("<reset>    ");
    expect(lines[5]).toBe(
      "<reset>    <muted>[Showing lines 1-2000 of 5000 (50KB limit). Use offset=2001 to continue.]</muted>",
    );
  });

  it("collapsed shows image warning instead of line summary", () => {
    const ctx = makeContext<ReadToolInput, ReadToolDetails>({
      toolName: "read",
      result: {
        content: [{ type: "text", text: "Read image file [image/png]" }],
        details: { imageUnsupportedByModel: "qwen-3" },
      },
      context: { args: { path: "logo.png" } },
    });
    const lines = tool.toString(colorPainter, mockSettings, ctx).split("\n");
    expect(lines[1]).toBe(
      "<reset>  └ <warning>[qwen-3 does not support images]</warning>",
    );
  });

  it("expanded appends image warning after body", () => {
    const ctx = makeContext<ReadToolInput, ReadToolDetails>({
      toolName: "read",
      result: {
        content: [{ type: "text", text: "const x = 1" }],
        details: { imageUnsupportedByModel: "qwen-3" },
      },
      context: { args: { path: "src/index.ts" } },
      options: makeSharedOptions({ expanded: true }),
    });
    const lines = tool.toString(colorPainter, mockSettings, ctx).split("\n");
    expect(lines.at(-1)).toBe(
      "<reset>    <warning>[qwen-3 does not support images]</warning>",
    );
  });
});

describe("first line exceeds limit", () => {
  const notice =
    "[Line 5 is 120KB, exceeds 50KB limit. Use bash: sed -n '5p' bundle.js | head -c 51200]";

  const ctx = makeContext<ReadToolInput, ReadToolDetails>({
    toolName: "read",
    result: {
      content: [{ type: "text", text: notice }],
      details: {
        truncation: {
          content: "",
          truncated: true,
          truncatedBy: "bytes",
          totalLines: 10,
          totalBytes: 130000,
          outputLines: 0,
          outputBytes: 0,
          lastLinePartial: false,
          firstLineExceedsLimit: true,
          maxLines: 2000,
          maxBytes: 51200,
        },
      },
    },
    context: { args: { path: "bundle.js" } },
  });

  it("shows the actionable notice instead of the sentinel (collapsed)", () => {
    const lines = tool.toString(painter, mockSettings, ctx).split("\n");
    expect(lines[0]).toBe("● Read (bundle.js)");
    expect(lines[1]).toBe(`  └ ${notice}`);
  });

  it("renders the notice in the body when expanded", () => {
    const expanded = {
      ...ctx,
      options: { ...ctx.options, expanded: true },
    };
    const lines = tool.toString(painter, mockSettings, expanded).split("\n");
    expect(lines.join("\n")).toContain(notice);
  });
});
