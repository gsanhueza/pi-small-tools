import { describe, expect, it } from "vitest";
import type { IPainter } from "../../src/utils/painter";
import { MockColorPainter, MockPainter } from "../mocks/painter";
import type { WriteToolInput } from "@earendil-works/pi-coding-agent";
import { makeContext, makeSharedOptions } from "../mocks/context";
import { mockSettings, truncatedSettings } from "../mocks/settings";
import { WriteTool } from "../../src/tools/write";

const painter: IPainter = new MockPainter();
const colorPainter: IPainter = new MockColorPainter();
const tool = new WriteTool();

// ── Top-level shared contexts ─────────────────────────────────────────

const successCtx = makeContext<WriteToolInput, undefined>({
  toolName: "write",
  result: {
    content: [{ type: "text", text: "done" }],
    details: {},
  },
  context: {
    args: {
      path: "src/new.ts",
      content: "line1\nline2\nline3\nline4\nline5\n",
    },
  },
});

const errorCtx = makeContext<WriteToolInput, undefined>({
  toolName: "write",
  result: {
    content: [{ type: "text", text: "EROFS: read-only file system" }],
    details: {},
    isError: true,
  },
  context: { args: { path: "file.ts", content: "some content" } },
});

const partialCtx = makeContext<WriteToolInput, undefined>({
  toolName: "write",
  result: { content: [], details: {} },
  options: makeSharedOptions({ isPartial: true }),
  context: { args: { path: "file.ts", content: "line1\nline2\nline3" } },
});

// ── Test definitions ──────────────────────────────────────────────────

describe("follow-up rendering: collapsed", () => {
  it("renders success", () => {
    const lines = tool.toString(painter, mockSettings, successCtx).split("\n");
    expect(lines[0]).toBe("● Write (src/new.ts)");
    expect(lines[1]).toBe("  └ Wrote 5 lines to src/new.ts");
  });

  it("renders error", () => {
    const lines = tool.toString(painter, mockSettings, errorCtx).split("\n");
    expect(lines[0]).toBe("● Write (file.ts)");
    expect(lines[1]).toBe("  └ EROFS: read-only file system");
  });

  it("renders partial", () => {
    const lines = tool.toString(painter, mockSettings, partialCtx).split("\n");
    expect(lines[0]).toBe("● Write (file.ts)");
    expect(lines[1]).toBe("  └ Writing 3 lines to file.ts...");
  });

  describe("edge cases", () => {
    it("renders 0 lines (success)", () => {
      const ctx = makeContext<WriteToolInput, undefined>({
        toolName: "write",
        result: { content: [], details: {} },
        context: { args: { path: "file.ts", content: "" } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Write (file.ts)");
      expect(lines[1]).toBe("  └ Wrote 0 lines to file.ts");
    });

    it("renders 1 line (success)", () => {
      const ctx = makeContext<WriteToolInput, undefined>({
        toolName: "write",
        result: { content: [{ type: "text", text: "done" }], details: {} },
        context: { args: { path: "file.ts", content: "single" } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Write (file.ts)");
      expect(lines[1]).toBe("  └ Wrote 1 line to file.ts");
    });

    it("renders 0 lines (partial)", () => {
      const ctx = makeContext<WriteToolInput, undefined>({
        toolName: "write",
        result: { content: [], details: {} },
        options: makeSharedOptions({ isPartial: true }),
        context: { args: { path: "file.ts", content: "" } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Write (file.ts)");
      expect(lines[1]).toBe("  └ Writing 0 lines to file.ts...");
    });

    it("renders 1 line (partial)", () => {
      const ctx = makeContext<WriteToolInput, undefined>({
        toolName: "write",
        result: { content: [], details: {} },
        options: makeSharedOptions({ isPartial: true }),
        context: { args: { path: "file.ts", content: "single" } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Write (file.ts)");
      expect(lines[1]).toBe("  └ Writing 1 line to file.ts...");
    });

    it("renders partial without path", () => {
      const ctx = makeContext<WriteToolInput, undefined>({
        toolName: "write",
        result: { content: [], details: {} },
        options: makeSharedOptions({ isPartial: true }),
        context: {
          args: {
            path: undefined as unknown as string,
            content: "line1\nline2",
          },
        },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Write");
      expect(lines[1]).toBe("  └ Writing 2 lines...");
    });

    it("renders 0 lines (error)", () => {
      const ctx = makeContext<WriteToolInput, undefined>({
        toolName: "write",
        result: { content: [{ type: "text", text: "" }], details: {} },
        context: { args: { path: "file.ts", content: "" }, isError: true },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Write (file.ts)");
      expect(lines[1]).toBe("  └ (no output)");
    });

    it("renders when content type is not text (error)", () => {
      const ctx = makeContext<WriteToolInput, undefined>({
        toolName: "write",
        result: {
          content: [
            {
              type: "image",
              data: "some-image-in-base64",
              mimeType: "image/png",
            },
          ],
          details: {},
        },
        context: { args: { path: "image.png", content: "" }, isError: true },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Write (image.png)");
      expect(lines[1]).toBe("  └ (no output)");
    });

    it("renders partial with null content", () => {
      const ctx = makeContext<WriteToolInput, undefined>({
        toolName: "write",
        result: { content: [], details: {} },
        options: makeSharedOptions({ isPartial: true }),
        context: {
          args: { path: "file.ts", content: null as unknown as string },
        },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Write (file.ts)");
      expect(lines[1]).toBe("  └ Writing 0 lines to file.ts...");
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
    expect(lines[0]).toBe("● Write (src/new.ts)");
    expect(lines[1]).toBe("  └ Wrote 5 lines to src/new.ts");
    expect(lines[2]).toBe("    ");
    expect(lines[3]).toBe("    1 line1");
    expect(lines[4]).toBe("    2 line2");
    expect(lines[5]).toBe("    3 line3");
    expect(lines[6]).toBe("    4 line4");
    expect(lines[7]).toBe("    5 line5");
  });

  it("renders error", () => {
    const ctx = {
      ...errorCtx,
      options: { ...errorCtx.options, expanded: true },
    };
    const lines = tool.toString(painter, mockSettings, ctx).split("\n");
    expect(lines[0]).toBe("● Write (file.ts)");
    expect(lines[1]).toBe("  └ EROFS: read-only file system");
    expect(lines[2]).toBe("    ");
    expect(lines[3]).toBe("    1 some content");
  });

  it("renders partial", () => {
    const ctx = {
      ...partialCtx,
      options: { ...partialCtx.options, expanded: true },
    };
    const lines = tool.toString(painter, mockSettings, ctx).split("\n");
    expect(lines[0]).toBe("● Write (file.ts)");
    expect(lines[1]).toBe("  └ Writing 3 lines to file.ts...");
    expect(lines[2]).toBe("    ");
    expect(lines[3]).toBe("    1 line1");
    expect(lines[4]).toBe("    2 line2");
    expect(lines[5]).toBe("    3 line3");
  });

  it("dims body lines when the path has no highlightable extension", () => {
    // paintCodeLines: no lang → dim instead of highlight
    const ctx = makeContext<WriteToolInput, undefined>({
      toolName: "write",
      result: { content: [{ type: "text", text: "done" }], details: {} },
      options: makeSharedOptions({ expanded: true }),
      context: { args: { path: "data.bin", content: "all:\n\techo hi" } },
    });
    const lines = tool.toString(colorPainter, mockSettings, ctx).split("\n");
    expect(lines[3]).toBe("<reset>    <dim>1 </dim><muted>all:</muted>");
    expect(lines[4]).toBe("<reset>    <dim>2 </dim><muted>\techo hi</muted>");
  });

  it("dims body lines when there is no path arg at all", () => {
    // paintCodeLines: args.path undefined → no lang → dim
    const ctx = makeContext<WriteToolInput, undefined>({
      toolName: "write",
      result: { content: [{ type: "text", text: "done" }], details: {} },
      options: makeSharedOptions({ expanded: true }),
      context: { args: { content: "orphan line" } as WriteToolInput },
    });
    const lines = tool.toString(colorPainter, mockSettings, ctx).split("\n");
    expect(lines[3]).toBe("<reset>    <dim>1 </dim><muted>orphan line</muted>");
  });

  describe("edge cases", () => {
    it("renders beyond maxExpandedLines (success)", () => {
      const smallSettings = truncatedSettings(2);
      const ctx = makeContext<WriteToolInput, undefined>({
        toolName: "write",
        result: { content: [], details: {} },
        context: {
          args: { path: "file.ts", content: "line1\nline2\nline3\nline4" },
        },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, smallSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Write (file.ts)");
      expect(lines[1]).toBe("  └ Wrote 4 lines to file.ts");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    1 line1");
      expect(lines[4]).toBe("    2 line2");
      expect(lines[5]).toBe("    ");
      expect(lines[6]).toBe("    ... 2 more lines");
    });

    it("renders beyond maxExpandedLines (error)", () => {
      const smallSettings = truncatedSettings(2);
      const ctx = makeContext<WriteToolInput, undefined>({
        toolName: "write",
        result: {
          content: [{ type: "text", text: "EROFS: read-only file system" }],
          details: {},
          isError: true,
        },
        context: {
          args: { path: "file.ts", content: "line1\nline2\nline3\nline4" },
        },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, smallSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Write (file.ts)");
      expect(lines[1]).toBe("  └ EROFS: read-only file system");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    1 line1");
      expect(lines[4]).toBe("    2 line2");
      expect(lines[5]).toBe("    ");
      expect(lines[6]).toBe("    ... 2 more lines");
    });

    it("renders beyond maxExpandedLines (partial)", () => {
      const smallSettings = truncatedSettings(2);
      const ctx = makeContext<WriteToolInput, undefined>({
        toolName: "write",
        result: { content: [], details: {} },
        options: makeSharedOptions({ isPartial: true, expanded: true }),
        context: {
          args: { path: "file.ts", content: "line1\nline2\nline3\nline4" },
        },
      });
      const lines = tool.toString(painter, smallSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Write (file.ts)");
      expect(lines[1]).toBe("  └ Writing 4 lines to file.ts...");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    1 line1");
      expect(lines[4]).toBe("    2 line2");
      expect(lines[5]).toBe("    ");
      expect(lines[6]).toBe("    ... 2 more lines");
    });

    it("renders expanded with empty body when content is null", () => {
      const ctx = makeContext<WriteToolInput, undefined>({
        toolName: "write",
        result: { content: [], details: {} },
        context: {
          args: { path: "file.ts", content: null as unknown as string },
        },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Write (file.ts)");
      expect(lines[1]).toBe("  └ Wrote 0 lines to file.ts");
      expect(lines[2]).toBe("    ");
    });

    it("renders expanded with a non-highlighted path", () => {
      const ctx = makeContext<WriteToolInput, undefined>({
        toolName: "write",
        result: { content: [], details: {} },
        context: { args: { path: "file.unknownext", content: "hello\nworld" } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Write (file.unknownext)");
      expect(lines[1]).toBe("  └ Wrote 2 lines to file.unknownext");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    1 hello");
      expect(lines[4]).toBe("    2 world");
    });

    it("pads line numbers to the widest count (10+ lines)", () => {
      const content = Array.from({ length: 10 }, (_, i) => `line${i + 1}`).join(
        "\n",
      );
      const ctx = makeContext<WriteToolInput, undefined>({
        toolName: "write",
        result: { content: [], details: {} },
        context: { args: { path: "file.ts", content } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[3]).toBe("     1 line1");
      expect(lines[12]).toBe("    10 line10");
    });

    it("does not number the (no output) sentinel", () => {
      const ctx = makeContext<WriteToolInput, undefined>({
        toolName: "write",
        result: { content: [], details: {} },
        context: { args: { path: "file.ts", content: "" } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[3]).toBe("    (no output)");
    });

    it("does not number lines when writeLineNumbers is off", () => {
      const offSettings = { ...mockSettings, writeLineNumbers: false };
      const ctx = makeContext<WriteToolInput, undefined>({
        toolName: "write",
        result: { content: [], details: {} },
        context: { args: { path: "file.ts", content: "a\nb" } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, offSettings, ctx).split("\n");
      expect(lines[3]).toBe("    a");
      expect(lines[4]).toBe("    b");
    });

    it("renders all lines when maxExpandedLines is 0", () => {
      const zeroSettings = { ...mockSettings, maxExpandedLines: 0 };
      const ctx = makeContext<WriteToolInput, undefined>({
        toolName: "write",
        result: { content: [], details: {} },
        context: { args: { path: "src/index.ts", content: "a\nb\nc" } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, zeroSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Write (src/index.ts)");
      expect(lines[1]).toBe("  └ Wrote 3 lines to src/index.ts");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    1 a");
      expect(lines[4]).toBe("    2 b");
      expect(lines[5]).toBe("    3 c");
    });
  });
});
