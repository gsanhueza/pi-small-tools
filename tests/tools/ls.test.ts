import { describe, expect, it } from "vitest";
import type { IPainter } from "../../src/utils/painter";
import { MockPainter } from "../mocks/painter";
import type {
  LsToolDetails,
  LsToolInput,
} from "@earendil-works/pi-coding-agent";
import { makeContext, makeSharedOptions } from "../mocks/context";
import { mockSettings, truncatedSettings } from "../mocks/settings";
import { LsTool } from "../../src/tools/ls";

const painter: IPainter = new MockPainter();
const tool = new LsTool();

// ── Top-level shared contexts ─────────────────────────────────────────

const successCtx = makeContext<LsToolInput, LsToolDetails>({
  toolName: "ls",
  result: {
    content: [{ type: "text", text: "a.ts\nb.ts\nc.ts\nd.ts\ne.ts" }],
    details: {},
  },
  context: { args: { path: "." } },
});

const errorCtx = makeContext<LsToolInput, LsToolDetails>({
  toolName: "ls",
  result: {
    content: [{ type: "text", text: "err1\nerr2\nerr3\nerr4\nerr5" }],
    details: {},
    isError: true,
  },
  context: { args: { path: "/root" } },
});

const partialCtx = makeContext<LsToolInput, LsToolDetails>({
  toolName: "ls",
  result: { content: [], details: {} },
  options: makeSharedOptions({ isPartial: true }),
  context: { args: { path: "." } },
});

// ── Test definitions ──────────────────────────────────────────────────

describe("follow-up rendering: collapsed", () => {
  it("renders success", () => {
    const lines = tool.toString(painter, mockSettings, successCtx).split("\n");
    expect(lines[0]).toBe("● List (.)");
    expect(lines[1]).toBe("  └ Listed 5 items");
  });

  it("renders error", () => {
    const lines = tool.toString(painter, mockSettings, errorCtx).split("\n");
    expect(lines[0]).toBe("● List (/root)");
    expect(lines[1]).toBe("  └ err1");
  });

  it("renders partial", () => {
    const lines = tool.toString(painter, mockSettings, partialCtx).split("\n");
    expect(lines[0]).toBe("● List (.)");
  });

  describe("edge cases", () => {
    it("renders 0 items (empty dir)", () => {
      const ctx = makeContext<LsToolInput, LsToolDetails>({
        toolName: "ls",
        result: {
          content: [{ type: "text", text: "(empty directory)" }],
          details: {},
        },
        context: { args: { path: "." } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● List (.)");
      expect(lines[1]).toBe("  └ (empty directory)");
    });

    it("renders 1 item", () => {
      const ctx = makeContext<LsToolInput, LsToolDetails>({
        toolName: "ls",
        result: {
          content: [{ type: "text", text: "single_file.ts" }],
          details: {},
        },
        context: { args: { path: "." } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● List (.)");
      expect(lines[1]).toBe("  └ Listed 1 item");
    });

    it("renders 0 items (error)", () => {
      const ctx = makeContext<LsToolInput, LsToolDetails>({
        toolName: "ls",
        result: { content: [{ type: "text", text: "" }], details: {} },
        context: { args: { path: "/root" } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● List (/root)");
      expect(lines[1]).toBe("  └ (empty directory)");
    });

    it("renders 1 line (error)", () => {
      const ctx = makeContext<LsToolInput, LsToolDetails>({
        toolName: "ls",
        result: {
          content: [{ type: "text", text: "permission denied" }],
          details: {},
        },
        context: { args: { path: "/root" }, isError: true },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● List (/root)");
      expect(lines[1]).toBe("  └ permission denied");
    });

    it("strips bracket notices when details indicate a limit (structured)", () => {
      const ctx = makeContext<LsToolInput, LsToolDetails>({
        toolName: "ls",
        result: {
          content: [
            {
              type: "text",
              text: "a.ts\nb.ts\n\n[100 entries limit reached. Use limit=200 for more]",
            },
          ],
          details: { entryLimitReached: 100 },
        },
        context: { args: { path: "." } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● List (.)");
      expect(lines[1]).toBe("  └ Listed 2 items");
    });

    it("renders 'list' for 'ls' tool name", () => {
      const ctx = makeContext<LsToolInput, LsToolDetails>({
        toolName: "ls",
        result: { content: [], details: {} },
        context: { args: {} },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● List");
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
    expect(lines[0]).toBe("● List (.)");
    expect(lines[1]).toBe("  └ Listed 5 items");
    expect(lines[2]).toBe("    ");
    expect(lines[3]).toBe("    a.ts");
    expect(lines[4]).toBe("    b.ts");
    expect(lines[5]).toBe("    c.ts");
    expect(lines[6]).toBe("    d.ts");
    expect(lines[7]).toBe("    e.ts");
  });

  it("renders error", () => {
    const ctx = {
      ...errorCtx,
      options: { ...errorCtx.options, expanded: true },
    };
    const lines = tool.toString(painter, mockSettings, ctx).split("\n");
    expect(lines[0]).toBe("● List (/root)");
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
    const lines = tool.toString(painter, mockSettings, ctx).split("\n");
    expect(lines[0]).toBe("● List (.)");
  });

  describe("edge cases", () => {
    it("renders beyond maxExpandedLines (success)", () => {
      const smallSettings = truncatedSettings(2);
      const ctx = makeContext<LsToolInput, LsToolDetails>({
        toolName: "ls",
        result: {
          content: [{ type: "text", text: "a.ts\nb.ts\nc.ts\nd.ts" }],
          details: {},
        },
        context: { args: { path: "." } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, smallSettings, ctx).split("\n");
      expect(lines[0]).toBe("● List (.)");
      expect(lines[1]).toBe("  └ Listed 4 items");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    a.ts");
      expect(lines[4]).toBe("    b.ts");
      expect(lines[5]).toBe("    ");
      expect(lines[6]).toBe("    ... 2 more lines");
    });

    it("renders beyond maxExpandedLines (error)", () => {
      const smallSettings = truncatedSettings(2);
      const ctx = makeContext<LsToolInput, LsToolDetails>({
        toolName: "ls",
        result: {
          content: [{ type: "text", text: "err1\nerr2\nerr3\nerr4" }],
          details: {},
          isError: true,
        },
        context: { args: { path: "/root" } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, smallSettings, ctx).split("\n");
      expect(lines[0]).toBe("● List (/root)");
      expect(lines[1]).toBe("  └ err1");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    err1");
      expect(lines[4]).toBe("    err2");
      expect(lines[5]).toBe("    ");
      expect(lines[6]).toBe("    ... 2 more lines");
    });
  });
});
