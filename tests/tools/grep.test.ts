import { describe, expect, it } from "vitest";
import type { IPainter } from "../../src/utils/painter";
import { MockPainter } from "../mocks/painter";
import type {
  GrepToolDetails,
  GrepToolInput,
} from "@earendil-works/pi-coding-agent";
import { makeContext, makeSharedOptions } from "../mocks/context";
import { mockSettings, truncatedSettings } from "../mocks/settings";
import { GrepTool } from "../../src/tools/grep";

const painter: IPainter = new MockPainter();
const tool = new GrepTool();

// ── Top-level shared contexts ─────────────────────────────────────────

const successCtx = makeContext<GrepToolInput, GrepToolDetails>({
  toolName: "grep",
  result: {
    content: [
      {
        type: "text",
        text: "a.ts:hello\nb.ts:hello\nc.ts:hello\nd.ts:hello\ne.ts:hello",
      },
    ],
    details: {},
  },
  context: { args: { pattern: "hello", path: "." } },
});

const errorCtx = makeContext<GrepToolInput, GrepToolDetails>({
  toolName: "grep",
  result: {
    content: [{ type: "text", text: "err1\nerr2\nerr3\nerr4\nerr5" }],
    details: {},
    isError: true,
  },
  context: { args: { pattern: "hello", path: "." } },
});

const partialCtx = makeContext<GrepToolInput, GrepToolDetails>({
  toolName: "grep",
  result: { content: [], details: {} },
  options: makeSharedOptions({ isPartial: true }),
  context: { args: { pattern: "hello", path: "." } },
});

// ── Test definitions ──────────────────────────────────────────────────

describe("follow-up rendering: collapsed", () => {
  it("renders success", () => {
    const lines = tool.toString(painter, mockSettings, successCtx).split("\n");
    expect(lines[0]).toBe("● Grep (hello, .)");
    expect(lines[1]).toBe("  └ Matched 5 patterns");
  });

  it("renders error", () => {
    const lines = tool.toString(painter, mockSettings, errorCtx).split("\n");
    expect(lines[0]).toBe("● Grep (hello, .)");
    expect(lines[1]).toBe("  └ err1");
  });

  it("renders partial", () => {
    const result = tool.toString(painter, mockSettings, partialCtx);
    expect(result).toBe("● Grep (hello, .)");
  });

  describe("edge cases", () => {
    it("renders 0 matches", () => {
      const ctx = makeContext<GrepToolInput, GrepToolDetails>({
        toolName: "grep",
        result: { content: [{ type: "text", text: "" }], details: {} },
        context: { args: { pattern: "hello", path: "." } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Grep (hello, .)");
      expect(lines[1]).toBe("  └ No matches found");
    });

    it("renders 1 match", () => {
      const ctx = makeContext<GrepToolInput, GrepToolDetails>({
        toolName: "grep",
        result: {
          content: [{ type: "text", text: "file.ts:hello" }],
          details: {},
        },
        context: { args: { pattern: "hello", path: "." } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Grep (hello, .)");
      expect(lines[1]).toBe("  └ Matched 1 pattern");
    });

    it("shows not-found sentinel", () => {
      const ctx = makeContext<GrepToolInput, GrepToolDetails>({
        toolName: "grep",
        result: {
          content: [{ type: "text", text: "No matches found" }],
          details: {},
        },
        context: { args: { pattern: "zzzzz" } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Grep (zzzzz)");
      expect(lines[1]).toBe("  └ No matches found");
    });

    it("filters not-found sentinel from count", () => {
      const ctx = makeContext<GrepToolInput, GrepToolDetails>({
        toolName: "grep",
        result: {
          content: [{ type: "text", text: "file.ts:hello\nNo matches found" }],
          details: {},
        },
        context: { args: { pattern: "zzzzz" } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Grep (zzzzz)");
      expect(lines[1]).toBe("  └ Matched 1 pattern");
    });

    it("strips bracket notices when details indicate a limit (structured)", () => {
      const ctx = makeContext<GrepToolInput, GrepToolDetails>({
        toolName: "grep",
        result: {
          content: [
            {
              type: "text",
              text: "file.ts:hello\nfile.ts:world\n\n[100 matches limit reached. Use limit=200 for more, or refine pattern]",
            },
          ],
          details: { matchLimitReached: 100 },
        },
        context: { args: { pattern: "hello", path: "." } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Grep (hello, .)");
      expect(lines[1]).toBe("  └ Matched 2 patterns");
    });

    it("renders 0 matches (error)", () => {
      const ctx = makeContext<GrepToolInput, GrepToolDetails>({
        toolName: "grep",
        result: { content: [{ type: "text", text: "" }], details: {} },
        context: { args: { pattern: "hello", path: "." } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Grep (hello, .)");
      expect(lines[1]).toBe("  └ No matches found");
    });

    it("renders 1 line (error)", () => {
      const ctx = makeContext<GrepToolInput, GrepToolDetails>({
        toolName: "grep",
        result: { content: [{ type: "text", text: "error" }], details: {} },
        context: { args: { pattern: "hello", path: "." }, isError: true },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Grep (hello, .)");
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
    expect(lines[0]).toBe("● Grep (hello, .)");
    expect(lines[1]).toBe("  └ Matched 5 patterns");
    expect(lines[2]).toBe("    ");
    expect(lines[3]).toBe("    a.ts:hello");
    expect(lines[4]).toBe("    b.ts:hello");
    expect(lines[5]).toBe("    c.ts:hello");
    expect(lines[6]).toBe("    d.ts:hello");
    expect(lines[7]).toBe("    e.ts:hello");
  });

  it("renders error", () => {
    const ctx = {
      ...errorCtx,
      options: { ...errorCtx.options, expanded: true },
    };
    const lines = tool.toString(painter, mockSettings, ctx).split("\n");
    expect(lines[0]).toBe("● Grep (hello, .)");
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
    expect(result).toBe("● Grep (hello, .)");
  });

  describe("edge cases", () => {
    it("renders beyond maxExpandedLines (success)", () => {
      const smallSettings = truncatedSettings(2);
      const ctx = makeContext<GrepToolInput, GrepToolDetails>({
        toolName: "grep",
        result: {
          content: [
            {
              type: "text",
              text: "a.ts:hello\nb.ts:hello\nc.ts:hello\nd.ts:hello",
            },
          ],
          details: {},
        },
        context: { args: { pattern: "hello", path: "." } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, smallSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Grep (hello, .)");
      expect(lines[1]).toBe("  └ Matched 4 patterns");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    a.ts:hello");
      expect(lines[4]).toBe("    b.ts:hello");
      expect(lines[5]).toBe("    ");
      expect(lines[6]).toBe("    ... 2 more lines");
    });

    it("renders beyond maxExpandedLines (error)", () => {
      const smallSettings = truncatedSettings(2);
      const ctx = makeContext<GrepToolInput, GrepToolDetails>({
        toolName: "grep",
        result: {
          content: [{ type: "text", text: "err1\nerr2\nerr3\nerr4" }],
          details: {},
          isError: true,
        },
        context: { args: { pattern: "hello", path: "." } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, smallSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Grep (hello, .)");
      expect(lines[1]).toBe("  └ err1");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    err1");
      expect(lines[4]).toBe("    err2");
      expect(lines[5]).toBe("    ");
      expect(lines[6]).toBe("    ... 2 more lines");
    });
  });
});
