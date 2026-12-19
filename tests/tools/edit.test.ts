import { describe, expect, it } from "vitest";
import type { IPainter } from "../../src/utils/painter";
import { MockColorPainter, MockPainter } from "../mocks/painter";
import type {
  EditToolDetails,
  EditToolInput,
} from "@earendil-works/pi-coding-agent";
import { makeContext, makeSharedOptions } from "../mocks/context";
import { mockSettings, truncatedSettings } from "../mocks/settings";
import { EditTool } from "../../src/tools/edit";

const painter: IPainter = new MockPainter();
const colorPainter: IPainter = new MockColorPainter();
const tool = new EditTool();

// ── Top-level shared contexts ─────────────────────────────────────────

const successCtx = makeContext<EditToolInput, EditToolDetails>({
  toolName: "edit",
  result: {
    content: [{ type: "text", text: "" }],
    details: { diff: "+a\n+b\n+c\n+d\n+e" },
  },
  context: { args: { path: "file.ts", edits: [] } },
});

const errorCtx = makeContext<EditToolInput, EditToolDetails>({
  toolName: "edit",
  result: {
    content: [{ type: "text", text: "err1\nerr2\nerr3\nerr4\nerr5" }],
    details: {},
    isError: true,
  },
  context: { args: { path: "file.ts", edits: [] } },
});

const partialCtx = makeContext<EditToolInput, EditToolDetails>({
  toolName: "edit",
  result: { content: [], details: {} },
  options: makeSharedOptions({ isPartial: true }),
  context: { args: { path: "file.ts", edits: [] } },
});

// ── Test definitions ──────────────────────────────────────────────────

describe("follow-up rendering: collapsed", () => {
  it("renders success", () => {
    const lines = tool.toString(painter, mockSettings, successCtx).split("\n");
    expect(lines[0]).toBe("● Edit (file.ts)");
    expect(lines[1]).toBe("  └ Added 5 lines");
  });

  it("renders error", () => {
    const lines = tool.toString(painter, mockSettings, errorCtx).split("\n");
    expect(lines[0]).toBe("● Edit (file.ts)");
    expect(lines[1]).toBe("  └ err1");
  });

  it("renders partial", () => {
    const result = tool.toString(painter, mockSettings, partialCtx);
    expect(result).toBe("● Edit (file.ts)");
  });

  describe("edge cases", () => {
    it("renders 0 lines (no changes)", () => {
      const ctx = makeContext<EditToolInput, EditToolDetails>({
        toolName: "edit",
        result: { content: [], details: {} },
        context: { args: { path: "file.ts", edits: [] } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Edit (file.ts)");
      expect(lines[1]).toBe("  └ No changes");
    });

    it("renders 1 line", () => {
      const ctx = makeContext<EditToolInput, EditToolDetails>({
        toolName: "edit",
        result: {
          content: [{ type: "text", text: "" }],
          details: { diff: "+single line" },
        },
        context: { args: { path: "file.ts", edits: [] } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Edit (file.ts)");
      expect(lines[1]).toBe("  └ Added 1 line");
    });

    it("shows diff stats in collapsed view", () => {
      const ctx = makeContext<EditToolInput, EditToolDetails>({
        toolName: "edit",
        result: {
          content: [
            {
              type: "text",
              text: "diff --git a/file.ts b/file.ts\n+added line\n-removed line\n+another",
            },
          ],
          details: { diff: "+added line\n-removed line\n+another" },
        },
        context: { args: { path: "file.ts", edits: [] } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Edit (file.ts)");
      expect(lines[1]).toBe("  └ Added 2 lines, removed 1 line");
    });

    it("renders only added lines", () => {
      const ctx = makeContext<EditToolInput, EditToolDetails>({
        toolName: "edit",
        result: {
          content: [{ type: "text", text: "" }],
          details: { diff: "+line1\n+line2" },
        },
        context: { args: { path: "file.ts", edits: [] } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Edit (file.ts)");
      expect(lines[1]).toBe("  └ Added 2 lines");
    });

    it("renders only removed lines", () => {
      const ctx = makeContext<EditToolInput, EditToolDetails>({
        toolName: "edit",
        result: {
          content: [{ type: "text", text: "" }],
          details: { diff: "-line1\n-line2" },
        },
        context: { args: { path: "file.ts", edits: [] } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Edit (file.ts)");
      expect(lines[1]).toBe("  └ Removed 2 lines");
    });
  });
});

describe("color rendering", () => {
  it("renders diff with colorDiffs enabled (added)", () => {
    const coloredSettings = { ...mockSettings, colorDiffs: true };
    const ctx = makeContext<EditToolInput, EditToolDetails>({
      toolName: "edit",
      result: {
        content: [{ type: "text", text: "" }],
        details: { diff: "+added" },
      },
      context: { args: { path: "file.ts", edits: [] } },
    });
    const lines = tool.toString(colorPainter, coloredSettings, ctx).split("\n");
    expect(lines[0]).toBe("<success>● </success><b>Edit</b> <reset>(file.ts)");
    expect(lines[1]).toBe("<reset>  └ Added <success><b>1</b></success> line");
  });

  it("renders diff with colorDiffs enabled (removed)", () => {
    const coloredSettings = { ...mockSettings, colorDiffs: true };
    const ctx = makeContext<EditToolInput, EditToolDetails>({
      toolName: "edit",
      result: {
        content: [{ type: "text", text: "" }],
        details: { diff: "-removed" },
      },
      context: { args: { path: "file.ts", edits: [] } },
    });

    const lines = tool.toString(colorPainter, coloredSettings, ctx).split("\n");
    expect(lines[0]).toBe("<success>● </success><b>Edit</b> <reset>(file.ts)");
    expect(lines[1]).toBe("<reset>  └ Removed <error><b>1</b></error> line");
  });

  it("renders expanded diff with coloring", () => {
    const ctx = makeContext<EditToolInput, EditToolDetails>({
      toolName: "edit",
      result: {
        content: [
          {
            type: "text",
            text: "diff --git a/file.ts b/file.ts\n+added\n-removed",
          },
        ],
        details: { diff: "+added\n-removed" },
      },
      context: { args: { path: "file.ts", edits: [] } },
      options: makeSharedOptions({ expanded: true }),
    });
    const lines = tool.toString(colorPainter, mockSettings, ctx).split("\n");
    expect(lines[0]).toBe("<success>● </success><b>Edit</b> <reset>(file.ts)");
    expect(lines[1]).toBe(
      "<reset>  └ Added <b>1</b> line, removed <b>1</b> line",
    );
    expect(lines[2]).toBe("<reset>    ");
    expect(lines[3]).toBe("<reset>    <success>+added</success>");
    expect(lines[4]).toBe("<reset>    <error>-removed</error>");
  });

  it("renders expanded non-diff lines as dim", () => {
    const ctx = makeContext<EditToolInput, EditToolDetails>({
      toolName: "edit",
      result: {
        content: [{ type: "text", text: "" }],
        details: { diff: "@@ -1,0 +1,0 @@\ncontext line" },
      },
      context: { args: { path: "file.ts", edits: [] } },
      options: makeSharedOptions({ expanded: true }),
    });
    const lines = tool.toString(colorPainter, mockSettings, ctx).split("\n");
    expect(lines[0]).toBe("<success>● </success><b>Edit</b> <reset>(file.ts)");
    expect(lines[1]).toBe("<reset>  └ No changes");
    expect(lines[2]).toBe("<reset>    ");
    expect(lines[3]).toBe("<reset>    <muted>@@ -1,0 +1,0 @@</muted>");
    expect(lines[4]).toBe("<reset>    <muted>context line</muted>");
  });
});

describe("follow-up rendering: expanded", () => {
  it("renders success", () => {
    const ctx = {
      ...successCtx,
      options: { ...successCtx.options, expanded: true },
    };
    const lines = tool.toString(painter, mockSettings, ctx).split("\n");
    expect(lines[0]).toBe("● Edit (file.ts)");
    expect(lines[1]).toBe("  └ Added 5 lines");
    expect(lines[2]).toBe("    ");
    expect(lines[3]).toBe("    +a");
    expect(lines[4]).toBe("    +b");
    expect(lines[5]).toBe("    +c");
    expect(lines[6]).toBe("    +d");
    expect(lines[7]).toBe("    +e");
  });

  it("renders error", () => {
    const ctx = {
      ...errorCtx,
      options: { ...errorCtx.options, expanded: true },
    };
    const lines = tool.toString(painter, mockSettings, ctx).split("\n");
    expect(lines[0]).toBe("● Edit (file.ts)");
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
    expect(result).toBe("● Edit (file.ts)");
  });

  describe("edge cases", () => {
    it("renders beyond maxExpandedLines", () => {
      const smallSettings = truncatedSettings(2);

      const ctx = makeContext<EditToolInput, EditToolDetails>({
        toolName: "edit",
        result: {
          content: [{ type: "text", text: "" }],
          details: { diff: "+a\n+b\n+c\n+d" },
        },
        context: { args: { path: "file.ts", edits: [] } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, smallSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Edit (file.ts)");
      expect(lines[1]).toBe("  └ Added 4 lines");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    +a");
      expect(lines[4]).toBe("    +b");
      expect(lines[5]).toBe("    ");
      expect(lines[6]).toBe("    ... 2 more lines");
    });

    it("renders expanded error result", () => {
      const ctx = makeContext<EditToolInput, EditToolDetails>({
        toolName: "edit",
        result: {
          content: [{ type: "text", text: "error" }],
          details: {},
          isError: true,
        },
        context: { args: { path: "file.ts", edits: [] } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Edit (file.ts)");
      expect(lines[1]).toBe("  └ error");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    error");
    });

    it("renders expanded diff structure", () => {
      const ctx = makeContext<EditToolInput, EditToolDetails>({
        toolName: "edit",
        result: {
          content: [
            {
              type: "text",
              text: "diff --git a/file.ts b/file.ts\n+added\n-removed",
            },
          ],
          details: { diff: "+added\n-removed" },
        },
        context: { args: { path: "file.ts", edits: [] } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Edit (file.ts)");
      expect(lines[1]).toBe("  └ Added 1 line, removed 1 line");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    +added");
      expect(lines[4]).toBe("    -removed");
    });

    it("falls back to content when diff is not a string (expanded)", () => {
      const ctx = makeContext<EditToolInput, EditToolDetails>({
        toolName: "edit",
        result: {
          content: [{ type: "text", text: "some content" }],
          details: { diff: 42 },
        },
        context: { args: { path: "file.ts", edits: [] } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Edit (file.ts)");
      expect(lines[1]).toBe("  └ No changes");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    some content");
    });

    it("renders expanded non-diff lines structure", () => {
      const ctx = makeContext<EditToolInput, EditToolDetails>({
        toolName: "edit",
        result: {
          content: [{ type: "text", text: "" }],
          details: { diff: "@@ -1,0 +1,0 @@\ncontext line" },
        },
        context: { args: { path: "file.ts", edits: [] } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Edit (file.ts)");
      expect(lines[1]).toBe("  └ No changes");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    @@ -1,0 +1,0 @@");
      expect(lines[4]).toBe("    context line");
    });

    it("shows all lines when maxExpandedLines is 0", () => {
      const zeroSettings = { ...mockSettings, maxExpandedLines: 0 };
      const ctx = makeContext<EditToolInput, EditToolDetails>({
        toolName: "edit",
        result: {
          content: [{ type: "text", text: "" }],
          details: { diff: "+a\n+b\n+c" },
        },
        context: { args: { path: "file.ts", edits: [] } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, zeroSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Edit (file.ts)");
      expect(lines[1]).toBe("  └ Added 3 lines");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    +a");
      expect(lines[4]).toBe("    +b");
      expect(lines[5]).toBe("    +c");
    });
  });
});
