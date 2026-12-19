import { describe, expect, it } from "vitest";
import type { IPainter } from "../../src/utils/painter";
import { MockPainter } from "../mocks/painter";
import type {
  FindToolDetails,
  FindToolInput,
} from "@earendil-works/pi-coding-agent";
import { makeContext, makeSharedOptions } from "../mocks/context";
import { mockSettings, truncatedSettings } from "../mocks/settings";
import { FindTool } from "../../src/tools/find";

const painter: IPainter = new MockPainter();
const tool = new FindTool();

// ── Top-level shared contexts ─────────────────────────────────────────

const successCtx = makeContext<FindToolInput, FindToolDetails>({
  toolName: "find",
  result: {
    content: [
      {
        type: "text",
        text: "src/a.ts\nsrc/b.ts\nsrc/c.ts\nsrc/d.ts\nsrc/e.ts",
      },
    ],
    details: {},
  },
  context: { args: { pattern: "*.ts" } },
});

const errorCtx = makeContext<FindToolInput, FindToolDetails>({
  toolName: "find",
  result: {
    content: [{ type: "text", text: "err1\nerr2\nerr3\nerr4\nerr5" }],
    details: {},
    isError: true,
  },
  context: { args: { pattern: "*.ts" } },
});

const partialCtx = makeContext<FindToolInput, FindToolDetails>({
  toolName: "find",
  result: { content: [], details: {} },
  options: makeSharedOptions({ isPartial: true }),
  context: { args: { pattern: "*.ts" } },
});

// ── Test definitions ──────────────────────────────────────────────────

describe("follow-up rendering: collapsed", () => {
  it("renders success", () => {
    const lines = tool.toString(painter, mockSettings, successCtx).split("\n");
    expect(lines[0]).toBe("● Find (*.ts)");
    expect(lines[1]).toBe("  └ Found 5 items");
  });

  it("renders error", () => {
    const lines = tool.toString(painter, mockSettings, errorCtx).split("\n");
    expect(lines[0]).toBe("● Find (*.ts)");
    expect(lines[1]).toBe("  └ err1");
  });

  it("renders partial", () => {
    const result = tool.toString(painter, mockSettings, partialCtx);
    expect(result).toBe("● Find (*.ts)");
  });

  describe("edge cases", () => {
    it("renders 0 items", () => {
      const ctx = makeContext<FindToolInput, FindToolDetails>({
        toolName: "find",
        result: { content: [{ type: "text", text: "" }], details: {} },
        context: { args: { pattern: "*.ts" } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Find (*.ts)");
      expect(lines[1]).toBe("  └ No files found matching pattern");
    });

    it("renders 1 item", () => {
      const ctx = makeContext<FindToolInput, FindToolDetails>({
        toolName: "find",
        result: {
          content: [{ type: "text", text: "src/single.ts" }],
          details: {},
        },
        context: { args: { pattern: "*.ts" } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Find (*.ts)");
      expect(lines[1]).toBe("  └ Found 1 item");
    });

    it("shows not-found sentinel", () => {
      const ctx = makeContext<FindToolInput, FindToolDetails>({
        toolName: "find",
        result: {
          content: [{ type: "text", text: "No files found matching pattern" }],
          details: {},
        },
        context: { args: { pattern: "*.xyz" } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Find (*.xyz)");
      expect(lines[1]).toBe("  └ No files found matching pattern");
    });

    it("strips bracket notices when details indicate a limit (structured)", () => {
      const ctx = makeContext<FindToolInput, FindToolDetails>({
        toolName: "find",
        result: {
          content: [
            {
              type: "text",
              text: "src/a.ts\nsrc/b.ts\nsrc/c.ts\n\n[100 results limit reached. Use limit=200 for more]",
            },
          ],
          details: { resultLimitReached: 100 },
        },
        context: { args: { pattern: "*.ts" } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Find (*.ts)");
      expect(lines[1]).toBe("  └ Found 3 items");
    });

    it("renders 0 items (error)", () => {
      const ctx = makeContext<FindToolInput, FindToolDetails>({
        toolName: "find",
        result: { content: [{ type: "text", text: "" }], details: {} },
        context: { args: { pattern: "*.ts" } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Find (*.ts)");
      expect(lines[1]).toBe("  └ No files found matching pattern");
    });

    it("renders 1 line (error)", () => {
      const ctx = makeContext<FindToolInput, FindToolDetails>({
        toolName: "find",
        result: { content: [{ type: "text", text: "error" }], details: {} },
        context: { args: { pattern: "*.ts" }, isError: true },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Find (*.ts)");
      expect(lines[1]).toBe("  └ error");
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
    expect(lines[0]).toBe("● Find (*.ts)");
    expect(lines[1]).toBe("  └ Found 5 items");
    expect(lines[2]).toBe("    ");
    expect(lines[3]).toBe("    src/a.ts");
    expect(lines[4]).toBe("    src/b.ts");
    expect(lines[5]).toBe("    src/c.ts");
    expect(lines[6]).toBe("    src/d.ts");
    expect(lines[7]).toBe("    src/e.ts");
  });

  it("renders error", () => {
    const ctx = {
      ...errorCtx,
      options: { ...errorCtx.options, expanded: true },
    };
    const lines = tool.toString(painter, mockSettings, ctx).split("\n");
    expect(lines[0]).toBe("● Find (*.ts)");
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
    expect(result).toBe("● Find (*.ts)");
  });

  describe("edge cases", () => {
    it("renders beyond maxExpandedLines (success)", () => {
      const smallSettings = truncatedSettings(2);
      const ctx = makeContext<FindToolInput, FindToolDetails>({
        toolName: "find",
        result: {
          content: [
            { type: "text", text: "src/a.ts\nsrc/b.ts\nsrc/c.ts\nsrc/d.ts" },
          ],
          details: {},
        },
        context: { args: { pattern: "*.ts" } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, smallSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Find (*.ts)");
      expect(lines[1]).toBe("  └ Found 4 items");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    src/a.ts");
      expect(lines[4]).toBe("    src/b.ts");
      expect(lines[5]).toBe("    ");
      expect(lines[6]).toBe("    ... 2 more lines");
    });

    it("renders beyond maxExpandedLines (error)", () => {
      const smallSettings = truncatedSettings(2);
      const ctx = makeContext<FindToolInput, FindToolDetails>({
        toolName: "find",
        result: {
          content: [{ type: "text", text: "err1\nerr2\nerr3\nerr4" }],
          details: {},
          isError: true,
        },
        context: { args: { pattern: "*.ts" } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, smallSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Find (*.ts)");
      expect(lines[1]).toBe("  └ err1");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    err1");
      expect(lines[4]).toBe("    err2");
      expect(lines[5]).toBe("    ");
      expect(lines[6]).toBe("    ... 2 more lines");
    });
  });
});
