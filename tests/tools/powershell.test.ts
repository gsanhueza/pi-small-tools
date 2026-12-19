import { describe, expect, it } from "vitest";
import type {
  PowerShellToolDetails,
  PowerShellToolInput,
  TruncationResult,
} from "@earendil-works/pi-coding-agent";
import type { IPainter } from "../../src/utils/painter";
import { MockPainter } from "../mocks/painter";
import { makeContext, makeSharedOptions } from "../mocks/context";
import { mockSettings, truncatedSettings } from "../mocks/settings";
import { PowerShellTool } from "../../src/tools/powershell";

const painter: IPainter = new MockPainter();
const tool = new PowerShellTool();

// ── Top-level shared contexts ─────────────────────────────────────────

// PowerShell prepends: "try { [Console]::OutputEncoding=[System.Text.Encoding]::UTF8 } catch {}\n"
// 7 raw lines (preamble + line1..6) → 7 actual lines
const successCtx = makeContext<PowerShellToolInput, PowerShellToolDetails>({
  toolName: "powershell",
  result: {
    content: [
      {
        type: "text",
        text: "try { [Console]::OutputEncoding=[System.Text.Encoding]::UTF8 } catch {}\nline1\nline2\nline3\nline4\nline5\nline6",
      },
    ],
    details: {},
  },
  context: { args: { command: "echo" } },
});

// 8 raw lines (preamble + err1..7) → 8 actual lines
const errorCtx = makeContext<PowerShellToolInput, PowerShellToolDetails>({
  toolName: "powershell",
  result: {
    content: [
      {
        type: "text",
        text: "try { [Console]::OutputEncoding=[System.Text.Encoding]::UTF8 } catch {}\nerr1\nerr2\nerr3\nerr4\nerr5\nerr6\nerr7",
      },
    ],
    details: {},
    isError: true,
  },
  context: { args: { command: "bad" } },
});

// Extra lines for expanded view (body shows stripped text = 7 lines)
const errorExpandedCtx = makeContext<
  PowerShellToolInput,
  PowerShellToolDetails
>({
  toolName: "powershell",
  result: {
    content: [
      {
        type: "text",
        text: "try { [Console]::OutputEncoding=[System.Text.Encoding]::UTF8 } catch {}\nerr1\nerr2\nerr3\nerr4\nerr5\nerr6\nerr7",
      },
    ],
    details: {},
    isError: true,
  },
  context: { args: { command: "bad" } },
});

const partialCtx = makeContext<PowerShellToolInput, PowerShellToolDetails>({
  toolName: "powershell",
  result: { content: [], details: {} },
  options: makeSharedOptions({ isPartial: true }),
  context: { args: { command: "ls" } },
});

// ── Test definitions ──────────────────────────────────────────────────

describe("follow-up rendering: collapsed", () => {
  it("renders success", () => {
    const lines = tool.toString(painter, mockSettings, successCtx).split("\n");
    expect(lines[0]).toBe("● PowerShell (echo)");
    expect(lines[1]).toBe("  └ 7 lines");
  });

  it("renders error", () => {
    const lines = tool.toString(painter, mockSettings, errorCtx).split("\n");
    expect(lines[0]).toBe("● PowerShell (bad)");
    expect(lines[1]).toBe("  └ 8 lines (err7)");
  });

  it("renders partial", () => {
    const result = tool.toString(painter, mockSettings, partialCtx);
    expect(result).toBe("● PowerShell (ls)");
  });

  describe("edge cases", () => {
    it("renders 0 lines (success)", () => {
      const ctx = makeContext<PowerShellToolInput, PowerShellToolDetails>({
        toolName: "powershell",
        result: {
          content: [
            {
              type: "text",
              text: "try { [Console]::OutputEncoding=[System.Text.Encoding]::UTF8 } catch {}\nsingle",
            },
          ],
          details: {},
        },
        context: { args: { command: "true" } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● PowerShell (true)");
      expect(lines[1]).toBe("  └ 2 lines");
    });

    it("renders 1 line (success)", () => {
      const ctx = makeContext<PowerShellToolInput, PowerShellToolDetails>({
        toolName: "powershell",
        result: {
          content: [
            {
              type: "text",
              text: "try { [Console]::OutputEncoding=[System.Text.Encoding]::UTF8 } catch {}\nhello\nworld\nmore",
            },
          ],
          details: {},
        },
        context: { args: { command: "echo" } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● PowerShell (echo)");
      expect(lines[1]).toBe("  └ 4 lines");
    });

    it("renders error with status line", () => {
      const ctx = makeContext<PowerShellToolInput, PowerShellToolDetails>({
        toolName: "powershell",
        result: {
          content: [
            {
              type: "text",
              text: "try { [Console]::OutputEncoding=[System.Text.Encoding]::UTF8 } catch {}\n\nCommand exited with code 1",
            },
          ],
          details: {},
        },
        context: { args: { command: "bad" }, isError: true },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● PowerShell (bad)");
      expect(lines[1]).toBe("  └ 1 line (Command exited with code 1)");
    });

    it("renders when content type is not text (error)", () => {
      const ctx = makeContext<PowerShellToolInput, PowerShellToolDetails>({
        toolName: "powershell",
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
        context: { args: { command: "bad" }, isError: true },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● PowerShell (bad)");
      expect(lines[1]).toBe("  └ (no output)");
    });

    it("renders 1 line (error)", () => {
      const ctx = makeContext<PowerShellToolInput, PowerShellToolDetails>({
        toolName: "powershell",
        result: {
          content: [
            {
              type: "text",
              text: "try { [Console]::OutputEncoding=[System.Text.Encoding]::UTF8 } catch {}\nerror\nextra\nextra2\nextra3",
            },
          ],
          details: {},
        },
        context: { args: { command: "bad" }, isError: true },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● PowerShell (bad)");
      expect(lines[1]).toBe("  └ 5 lines (extra3)");
    });

    it("renders partial with null command", () => {
      const ctx = makeContext<PowerShellToolInput, PowerShellToolDetails>({
        toolName: "powershell",
        result: { content: [], details: {} },
        options: makeSharedOptions({ isPartial: true }),
        context: { args: { command: null as unknown as string } },
      });
      const result = tool.toString(painter, mockSettings, ctx);
      expect(result).toBe("● PowerShell");
    });

    it("renders tool name without capitalize", () => {
      const noCapSettings = { ...mockSettings, capitalize: false };
      const lines = tool
        .toString(painter, noCapSettings, successCtx)
        .split("\n");
      expect(lines[0]).toBe("● powershell (echo)");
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
    expect(lines[0]).toBe("● PowerShell (echo)");
    expect(lines[1]).toBe("  └ 7 lines");
    expect(lines[2]).toBe("    ");
    expect(lines[3]).toBe(
      "    try { [Console]::OutputEncoding=[System.Text.Encoding]::UTF8 } catch {}",
    );
    expect(lines[4]).toBe("    line1");
    expect(lines[5]).toBe("    line2");
    expect(lines[6]).toBe("    line3");
    expect(lines[7]).toBe("    line4");
    expect(lines[8]).toBe("    line5");
    expect(lines[9]).toBe("    line6");
  });

  it("renders error", () => {
    const ctx = {
      ...errorExpandedCtx,
      options: { ...errorExpandedCtx.options, expanded: true },
    };
    const lines = tool.toString(painter, mockSettings, ctx).split("\n");
    expect(lines[0]).toBe("● PowerShell (bad)");
    expect(lines[1]).toBe("  └ 8 lines (err7)");
    expect(lines[2]).toBe("    ");
    expect(lines[3]).toBe(
      "    try { [Console]::OutputEncoding=[System.Text.Encoding]::UTF8 } catch {}",
    );
    expect(lines[4]).toBe("    err1");
    expect(lines[5]).toBe("    err2");
    expect(lines[6]).toBe("    err3");
    expect(lines[7]).toBe("    err4");
    expect(lines[8]).toBe("    err5");
    expect(lines[9]).toBe("    err6");
    expect(lines[10]).toBe("    err7");
  });

  it("renders partial", () => {
    const ctx = {
      ...partialCtx,
      options: { ...partialCtx.options, expanded: true },
    };
    const result = tool.toString(painter, mockSettings, ctx);
    expect(result).toBe("● PowerShell (ls)");
  });

  describe("edge cases", () => {
    it("renders beyond maxExpandedLines (success)", () => {
      const smallSettings = truncatedSettings(2);
      const ctx = makeContext<PowerShellToolInput, PowerShellToolDetails>({
        toolName: "powershell",
        result: {
          content: [
            {
              type: "text",
              text: "try { [Console]::OutputEncoding=[System.Text.Encoding]::UTF8 } catch {}\nline1\nline2\nline3\nline4",
            },
          ],
          details: {},
        },
        context: { args: { command: "echo" } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, smallSettings, ctx).split("\n");
      expect(lines[0]).toBe("● PowerShell (echo)");
      expect(lines[1]).toBe("  └ 5 lines");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe(
        "    try { [Console]::OutputEncoding=[System.Text.Encoding]::UTF8 } catch {}",
      );
      expect(lines[4]).toBe("    line1");
      expect(lines[5]).toBe("    ");
      expect(lines[6]).toBe("    ... 3 more lines");
    });

    it("renders beyond maxExpandedLines (error)", () => {
      const smallSettings = truncatedSettings(2);
      const ctx = makeContext<PowerShellToolInput, PowerShellToolDetails>({
        toolName: "powershell",
        result: {
          content: [
            {
              type: "text",
              text: "try { [Console]::OutputEncoding=[System.Text.Encoding]::UTF8 } catch {}\nerr1\nerr2\nerr3\nerr4",
            },
          ],
          details: {},
          isError: true,
        },
        context: { args: { command: "bad" }, isError: true },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, smallSettings, ctx).split("\n");
      expect(lines[0]).toBe("● PowerShell (bad)");
      expect(lines[1]).toBe("  └ 5 lines (err4)");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe(
        "    try { [Console]::OutputEncoding=[System.Text.Encoding]::UTF8 } catch {}",
      );
      expect(lines[4]).toBe("    err1");
      expect(lines[5]).toBe("    ");
      expect(lines[6]).toBe("    ... 3 more lines");
    });

    it("shows fullOutputPath footer when truncated", () => {
      const smallSettings = truncatedSettings(2);
      const ctx = makeContext<PowerShellToolInput, PowerShellToolDetails>({
        toolName: "powershell",
        result: {
          content: [
            {
              type: "text",
              text: "try { [Console]::OutputEncoding=[System.Text.Encoding]::UTF8 } catch {}\nline1\nline2\nline3\nline4",
            },
          ],
          details: { fullOutputPath: "/tmp/ps-out.txt" },
        },
        context: { args: { command: "echo" } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, smallSettings, ctx).split("\n");
      expect(lines[6]).toBe("    ... 3 more lines");
      expect(lines[7]).toBe("    Full output: /tmp/ps-out.txt");
    });
  });
});

describe("truncation and error statuses (inherited from BashTool)", () => {
  const truncation = (
    overrides: Partial<TruncationResult> = {},
  ): TruncationResult => ({
    content: "",
    truncated: true,
    truncatedBy: "lines",
    totalLines: 5000,
    totalBytes: 100000,
    outputLines: 2000,
    outputBytes: 40000,
    lastLinePartial: false,
    firstLineExceedsLimit: false,
    maxLines: 2000,
    maxBytes: 51200,
    ...overrides,
  });

  it("excludes the truncation notice from the collapsed count", () => {
    const ctx = makeContext<PowerShellToolInput, PowerShellToolDetails>({
      toolName: "powershell",
      result: {
        content: [
          {
            type: "text",
            text: "line1\nline2\n\n[Showing lines 3001-5000 of 5000. Full output: /tmp/ps-out.txt]",
          },
        ],
        details: { truncation: truncation() },
      },
      context: { args: { command: "seq" } },
    });
    const lines = tool.toString(painter, mockSettings, ctx).split("\n");
    expect(lines[1]).toBe("  └ 2 lines");
  });

  it("renders the timeout status as the error reason", () => {
    const ctx = makeContext<PowerShellToolInput, PowerShellToolDetails>({
      toolName: "powershell",
      result: {
        content: [
          {
            type: "text",
            text: "out1\nout2\n\nCommand timed out after 5 seconds",
          },
        ],
        details: {},
        isError: true,
      },
      context: { args: { command: "sleep" }, isError: true },
    });
    const lines = tool.toString(painter, mockSettings, ctx).split("\n");
    expect(lines[1]).toBe("  └ 2 lines (Command timed out after 5 seconds)");
  });
});
