import { describe, expect, it } from "vitest";
import type {
  BashToolDetails,
  BashToolInput,
  TruncationResult,
} from "@earendil-works/pi-coding-agent";
import type { IPainter } from "../../src/utils/painter";
import { MockPainter } from "../mocks/painter";
import { makeContext, makeSharedOptions } from "../mocks/context";
import { mockSettings, truncatedSettings } from "../mocks/settings";
import { BashTool } from "../../src/tools/bash";

const painter: IPainter = new MockPainter();
const tool = new BashTool();

// ── Top-level shared contexts ─────────────────────────────────────────

const successCtx = makeContext<BashToolInput, BashToolDetails>({
  toolName: "bash",
  result: {
    content: [
      { type: "text", text: "line1\nline2\nline3\nline4\nline5\nline6\n" },
    ],
  },
  context: { args: { command: "echo" } },
});

const errorCtx = makeContext<BashToolInput, BashToolDetails>({
  toolName: "bash",
  result: {
    content: [
      {
        type: "text",
        text: "err1\nerr2\nerr3\nerr4\nerr5\nerr6\nerr7\n\nCommand exited with code 1",
      },
    ],
    isError: true,
  },
  context: { args: { command: "bad" } },
});

const partialCtx = makeContext<BashToolInput, BashToolDetails>({
  toolName: "bash",
  result: { content: [], details: {} },
  options: makeSharedOptions({ isPartial: true }),
  context: { args: { command: "ls" } },
});

// ── Test definitions ──────────────────────────────────────────────────

describe("follow-up rendering: collapsed", () => {
  it("renders success", () => {
    const lines = tool.toString(painter, mockSettings, successCtx).split("\n");
    expect(lines[0]).toBe("● Bash (echo)");
    expect(lines[1]).toBe("  └ 6 lines");
  });

  it("renders error", () => {
    const lines = tool.toString(painter, mockSettings, errorCtx).split("\n");
    expect(lines[0]).toBe("● Bash (bad)");
    expect(lines[1]).toBe("  └ 7 lines (Command exited with code 1)");
  });

  it("renders partial", () => {
    const result = tool.toString(painter, mockSettings, partialCtx);
    expect(result).toBe("● Bash (ls)");
  });

  describe("edge cases", () => {
    it("renders 0 lines (success)", () => {
      const ctx = makeContext<BashToolInput, BashToolDetails>({
        toolName: "bash",
        result: {
          content: [{ type: "text", text: "(no output)" }],
          details: {},
        },
        context: { args: { command: "true" } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Bash (true)");
      expect(lines[1]).toBe("  └ (no output)");
    });

    it("renders 1 line (success)", () => {
      const ctx = makeContext<BashToolInput, BashToolDetails>({
        toolName: "bash",
        result: {
          content: [{ type: "text", text: "hello\n" }],
          details: {},
        },
        context: { args: { command: "echo" } },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Bash (echo)");
      expect(lines[1]).toBe("  └ 1 line");
    });

    it("strips status from structuredContent.exit_code (structured)", () => {
      const ctx = makeContext<BashToolInput, BashToolDetails>({
        toolName: "bash",
        result: {
          content: [
            { type: "text", text: "out1\nout2\n\nCommand exited with code 3" },
          ],
          details: {},
          structuredContent: {
            output: "out1\nout2",
            truncated: false,
            exit_code: 3,
            wall_time_seconds: 0.1,
          },
          isError: true,
        },
        context: { args: { command: "bad" }, isError: true },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Bash (bad)");
      expect(lines[1]).toBe("  └ 2 lines (Command exited with code 3)");
    });

    it("lifts truncation bracket and status when both are present (structured)", () => {
      const ctx = makeContext<BashToolInput, BashToolDetails>({
        toolName: "bash",
        result: {
          content: [
            {
              type: "text",
              text: "out1\nout2\n\n[Full output: /tmp/full.txt]\n\nCommand exited with code 3",
            },
          ],
          details: { truncation: { truncated: true } },
          structuredContent: {
            output: "out1\nout2",
            truncated: false,
            exit_code: 3,
            wall_time_seconds: 0.1,
          },
          isError: true,
        },
        context: { args: { command: "bad" }, isError: true },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Bash (bad)");
      // The bracket is lifted from the count (2, not 4); the collapsed reason
      // shows only the status (lastLine of the assembled notice).
      expect(lines[1]).toBe("  └ 2 lines (Command exited with code 3)");
    });

    it("renders 0 lines (error)", () => {
      const ctx = makeContext<BashToolInput, BashToolDetails>({
        toolName: "bash",
        result: {
          content: [
            { type: "text", text: "(no output)\n\nCommand exited with code 1" },
          ],
          details: {},
        },
        context: { args: { command: "bad" }, isError: true },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Bash (bad)");
      expect(lines[1]).toBe("  └ (no output) (Command exited with code 1)");
    });

    it("renders with blank line before footer", () => {
      const ctx = makeContext<BashToolInput, BashToolDetails>({
        toolName: "bash",
        result: {
          content: [
            {
              type: "text",
              text: "err1\nerr2\n\nCommand exited with code 1",
            },
          ],
          details: {},
          isError: true,
        },
        context: { args: { command: "bad" }, isError: true },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Bash (bad)");
      expect(lines[1]).toBe("  └ 2 lines (Command exited with code 1)");
    });

    it("renders when content type is not text (error)", () => {
      const ctx = makeContext<BashToolInput, BashToolDetails>({
        toolName: "bash",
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
      expect(lines[0]).toBe("● Bash (bad)");
      expect(lines[1]).toBe("  └ (no output)");
    });

    it("renders 1 line (error)", () => {
      const ctx = makeContext<BashToolInput, BashToolDetails>({
        toolName: "bash",
        result: {
          content: [
            {
              type: "text",
              text: "error\n\nCommand exited with code 1",
            },
          ],
          details: {},
        },
        context: { args: { command: "bad" }, isError: true },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Bash (bad)");
      expect(lines[1]).toBe("  └ 1 line (Command exited with code 1)");
    });

    it("renders partial with null command", () => {
      const ctx = makeContext<BashToolInput, BashToolDetails>({
        toolName: "bash",
        result: { content: [], details: {} },
        options: makeSharedOptions({ isPartial: true }),
        context: { args: { command: null as unknown as string } },
      });
      const result = tool.toString(painter, mockSettings, ctx);
      expect(result).toBe("● Bash");
    });

    it("renders n lines when the last lines end with newlines", () => {
      const ctx = makeContext<BashToolInput, BashToolDetails>({
        toolName: "bash",
        result: {
          content: [
            {
              type: "text",
              text: "err1\nerr2\nerr3\n\n\n\nCommand exited with code 1",
            },
          ],
          details: {},
        },
        context: { args: { command: "bad" }, isError: true },
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Bash (bad)");
      expect(lines[1]).toBe("  └ 3 lines (Command exited with code 1)");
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
    expect(lines[0]).toBe("● Bash (echo)");
    expect(lines[1]).toBe("  └ 6 lines");
    expect(lines[2]).toBe("    ");
    expect(lines[3]).toBe("    line1");
    expect(lines[4]).toBe("    line2");
    expect(lines[5]).toBe("    line3");
    expect(lines[6]).toBe("    line4");
    expect(lines[7]).toBe("    line5");
    expect(lines[8]).toBe("    line6");
  });

  it("renders error", () => {
    const ctx = {
      ...errorCtx,
      options: { ...errorCtx.options, expanded: true },
    };
    const lines = tool.toString(painter, mockSettings, ctx).split("\n");
    expect(lines[0]).toBe("● Bash (bad)");
    expect(lines[1]).toBe("  └ 7 lines (Command exited with code 1)");
    expect(lines[2]).toBe("    ");
    expect(lines[3]).toBe("    err1");
    expect(lines[4]).toBe("    err2");
    expect(lines[5]).toBe("    err3");
    expect(lines[6]).toBe("    err4");
    expect(lines[7]).toBe("    err5");
    expect(lines[8]).toBe("    err6");
    expect(lines[9]).toBe("    err7");
  });

  it("renders partial", () => {
    const ctx = {
      ...partialCtx,
      options: { ...partialCtx.options, expanded: true },
    };
    const result = tool.toString(painter, mockSettings, ctx);
    expect(result).toBe("● Bash (ls)");
  });

  describe("edge cases", () => {
    it("renders success with trailing newline", () => {
      const ctx = makeContext<BashToolInput, BashToolDetails>({
        toolName: "bash",
        result: {
          content: [
            {
              type: "text",
              text: "line1\nline2\nline3\nline4\nline5\nline6\nline7\n",
            },
          ],
          details: {},
        },
        context: { args: { command: "echo" } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Bash (echo)");
      expect(lines[1]).toBe("  └ 7 lines");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    line1");
      expect(lines[4]).toBe("    line2");
      expect(lines[5]).toBe("    line3");
      expect(lines[6]).toBe("    line4");
      expect(lines[7]).toBe("    line5");
      expect(lines[8]).toBe("    line6");
      expect(lines[9]).toBe("    line7");
    });

    it("renders beyond maxExpandedLines (success)", () => {
      const smallSettings = truncatedSettings(2);
      const ctx = makeContext<BashToolInput, BashToolDetails>({
        toolName: "bash",
        result: {
          content: [{ type: "text", text: "line1\nline2\nline3\nline4" }],
          details: {},
        },
        context: { args: { command: "echo" } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, smallSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Bash (echo)");
      expect(lines[1]).toBe("  └ 4 lines");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    line1");
      expect(lines[4]).toBe("    line2");
      expect(lines[5]).toBe("    ");
      expect(lines[6]).toBe("    ... 2 more lines");
    });

    it("renders beyond maxExpandedLines (error)", () => {
      const smallSettings = truncatedSettings(2);
      const ctx = {
        ...errorCtx,
        options: { ...errorCtx.options, expanded: true },
      };
      const lines = tool.toString(painter, smallSettings, ctx).split("\n");
      expect(lines[0]).toBe("● Bash (bad)");
      expect(lines[1]).toBe("  └ 7 lines (Command exited with code 1)");
      expect(lines[2]).toBe("    ");
      expect(lines[3]).toBe("    err1");
      expect(lines[4]).toBe("    err2");
      expect(lines[5]).toBe("    ");
      expect(lines[6]).toBe("    ... 5 more lines");
    });

    it("shows fullOutputPath footer when truncated", () => {
      const smallSettings = truncatedSettings(2);
      const ctx = makeContext<BashToolInput, BashToolDetails>({
        toolName: "bash",
        result: {
          content: [{ type: "text", text: "line1\nline2\nline3\nline4" }],
          details: { fullOutputPath: "/tmp/bash-out.txt" },
        },
        context: { args: { command: "echo" } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, smallSettings, ctx).split("\n");
      expect(lines[6]).toBe("    ... 2 more lines");
      expect(lines[7]).toBe("    Full output: /tmp/bash-out.txt");
    });

    it("omits fullOutputPath footer when not truncated", () => {
      const ctx = makeContext<BashToolInput, BashToolDetails>({
        toolName: "bash",
        result: {
          content: [{ type: "text", text: "line1" }],
          details: { fullOutputPath: "/tmp/bash-out.txt" },
        },
        context: { args: { command: "echo" } },
        options: makeSharedOptions({ expanded: true }),
      });
      const lines = tool.toString(painter, mockSettings, ctx).split("\n");
      expect(lines.at(-1)).toBe("    line1");
      expect(lines.join("\n")).not.toContain("Full output:");
    });
  });
});

describe("truncation notices and error statuses", () => {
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

  const errorCtxWith = (text: string) =>
    makeContext<BashToolInput, BashToolDetails>({
      toolName: "bash",
      result: {
        content: [{ type: "text", text }],
        details: {},
        isError: true,
      },
      context: { args: { command: "bad" }, isError: true },
    });

  it("excludes the truncation notice from the collapsed count", () => {
    // e.g. `seq 1 5000` truncated to the last 2000 lines
    const ctx = makeContext<BashToolInput, BashToolDetails>({
      toolName: "bash",
      result: {
        content: [
          {
            type: "text",
            text: "line3001\nline3002\n\n[Showing lines 3001-5000 of 5000. Full output: /tmp/pi-bash-abc.txt]",
          },
        ],
        details: { truncation: truncation() },
      },
      context: { args: { command: "seq" } },
    });
    const lines = tool.toString(painter, mockSettings, ctx).split("\n");
    expect(lines[1]).toBe("  └ 2 lines");
  });

  it("renders the notice dimmed and skips the duplicate footer when expanded", () => {
    const smallSettings = truncatedSettings(1);
    const ctx = makeContext<BashToolInput, BashToolDetails>({
      toolName: "bash",
      result: {
        content: [
          {
            type: "text",
            text: "line1\nline2\n\n[Showing lines 1-2 of 100. Full output: /tmp/pi-bash-abc.txt]",
          },
        ],
        details: {
          truncation: truncation({ totalLines: 100, outputLines: 2 }),
          fullOutputPath: "/tmp/pi-bash-abc.txt",
        },
      },
      context: { args: { command: "seq" } },
      options: makeSharedOptions({ expanded: true }),
    });
    const lines = tool.toString(painter, smallSettings, ctx).split("\n");
    expect(lines[0]).toBe("● Bash (seq)");
    expect(lines[1]).toBe("  └ 2 lines");
    expect(lines[2]).toBe("    ");
    expect(lines[3]).toBe("    line1");
    expect(lines[4]).toBe("    ");
    expect(lines[5]).toBe("    ... 1 more line");
    // No footer line: the notice already names the full-output file.
    expect(lines[6]).toBe("    ");
    expect(lines[7]).toBe(
      "    [Showing lines 1-2 of 100. Full output: /tmp/pi-bash-abc.txt]",
    );
    expect(lines.length).toBe(8);
  });

  it("renders a timeout status as the error reason", () => {
    const lines = tool
      .toString(
        painter,
        mockSettings,
        errorCtxWith("out1\nout2\n\nCommand timed out after 5 seconds"),
      )
      .split("\n");
    expect(lines[1]).toBe("  └ 2 lines (Command timed out after 5 seconds)");
  });

  it("renders the timeout status with its shell-exit suffix", () => {
    const status =
      "Command timed out after 5 seconds. The shell exited with code 1 after 30 seconds, but background processes it started kept writing output until the timeout.";
    const lines = tool
      .toString(painter, mockSettings, errorCtxWith(`out\n\n${status}`))
      .split("\n");
    expect(lines[1]).toBe(`  └ 1 line (${status})`);
  });

  it("strips the truncation notice before counting an errored, truncated output", () => {
    const lines = tool
      .toString(
        painter,
        mockSettings,
        errorCtxWith(
          "out1\nout2\n\n[Showing lines 1-2 of 3000. Full output: /tmp/x.txt]\n\nCommand timed out after 5 seconds",
        ),
      )
      .split("\n");
    expect(lines[1]).toBe("  └ 2 lines (Command timed out after 5 seconds)");
  });

  it("renders 'Command aborted' as the error reason", () => {
    const lines = tool
      .toString(painter, mockSettings, errorCtxWith("out\n\nCommand aborted"))
      .split("\n");
    expect(lines[1]).toBe("  └ 1 line (Command aborted)");
  });

  it("renders a status-only error (empty output)", () => {
    const lines = tool
      .toString(
        painter,
        mockSettings,
        errorCtxWith("Command terminated without an exit code"),
      )
      .split("\n");
    expect(lines[1]).toBe(
      "  └ (no output) (Command terminated without an exit code)",
    );
  });

  it("renders a bare exit-code status as empty output with the status as reason", () => {
    // pi appends "Command exited with code N" without the \n\n separator when
    // the output is empty, so a bare status is the empty-output signature.
    const lines = tool
      .toString(
        painter,
        mockSettings,
        errorCtxWith("Command exited with code 1"),
      )
      .split("\n");
    expect(lines[1]).toBe("  └ (no output) (Command exited with code 1)");
  });

  it("renders a blocked-call reason (permission cancel) as the error reason", () => {
    const lines = tool
      .toString(
        painter,
        mockSettings,
        errorCtxWith(
          "Cancelled by the user. Do not attempt to repeat or circumvent.",
        ),
      )
      .split("\n");
    expect(lines[1]).toBe(
      "  └ 1 line (Cancelled by the user. Do not attempt to repeat or circumvent.)",
    );
  });
});
