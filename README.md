# pi-small-tools

A [Pi Coding Agent](https://pi.dev/) extension that renders tool calls in a compact appearance, showing a small follow-up line by default, instead of the full output.

## Overview

By default, Pi renders tool calls with their full output visible. This extension replaces that behavior with a minimal two-line rendering:

```
● ToolName (arg1="value1", arg2="value2")
  └ summary of the result
```

When expanded, the full output is shown with up to `maxExpandedLines` lines (configurable, `0` for unlimited). Files with recognized extensions get **syntax highlighting** matching Pi's theme. If output exceeds the cap, a `"... N more lines"` footer appears.

## Installation

This package is a Pi extension. Install the release version with

```bash
pi install npm:pi-small-tools
```

or the development version with

```bash
pi install https://github.com/gsanhueza/pi-small-tools
```

## Tool rendering

Pi's default rendering is `collapsed`, where the rendering has the following appearance:

### Standard tools

**Read**

```
● Read (src/index.ts)
  └ Read 42 lines
```

**Edit**

```
● Edit (src/file.ts)
  └ Added 3 lines, removed 1 line
```

**Write**

```
● Write (src/new.ts)
  └ Wrote 15 lines to src/new.ts
```

**Bash**

```
● Bash (ls -la src/)
  └ 3 lines
```

### Opt-in tools

Pi doesn't enable these tools by default, but users who enable them can still see their own rendering.

**Find**

```
● Find (*.ts, src/)
  └ Found 42 items
```

**List**

```
● List (src/)
  └ Listed 15 items
```

**Grep**

```
● Grep (pattern, src/)
  └ Matched 10 patterns
```

**PowerShell**

```
● PowerShell (Get-Process)
  └ 5 lines
```

**Codemode**

```
● Codemode
  └ Scripted 3 lines, returned 3 lines
```

### Lowercase tool names

Set `capitalize` to `false` in your config to get lowercase names:

```
● read (src/index.ts)
  └ Read 42 lines
```

### Additional tools

Unrecognized tools fall back to `DefaultTool`, showing `<n> lines` or `(no output)`.

This includes MCP tools — they're auto-renamed from their `mcp__server__tool` format into a readable `Server/tool` label:

**MCP tool (e.g. `mcp__server__tool`)**

```
● Server/tool (query="my query")
  └ 12 lines
```

### Streaming

During partial/streaming calls, some tools show a progress indicator:

**Write**

```
● Write (src/new.ts)
  └ Writing 3 lines to src/new.ts...
```

**Codemode**

```
● Codemode
  └ Scripting 5 lines...
```

### Expanded View

When a tool is expanded, up to `maxExpandedLines` lines of output are shown (set `maxExpandedLines` to `0` for unlimited). Files with recognized extensions get **syntax highlighting** matching Pi's theme. If output exceeds the cap, a `"... N more lines"` footer appears.

For tools that write truncated output to a temp file (Bash, PowerShell, Codemode), a `"Full output: <path>"` footer with the file path is also shown.

The color of the expanded text (and of the truncation/notice/footer lines) follows the `secondaryColor` setting, which takes any of Pi's theme color names — e.g. `dim`, `muted`, `accent` (see [Pi's themes](https://docs.pi.dev/latest/themes) for the available tokens). The status bullet itself always uses `dim`.

### How to expand / collapse

| Action                     | Scope                               |
| -------------------------- | ----------------------------------- |
| **`Ctrl+O`**               | Toggle **all** tool outputs at once |
| **Click** on a tool result | Toggle that **single** tool         |

> **Note:** `Ctrl+O` is a [Pi default keybinding](https://github.com/earendil-works/pi-coding-agent).

## Commands

### `/small-tools`

Opens an interactive TUI menu to edit all `smallTools` settings. Navigate with arrow keys, `Enter`/`Space` to change values, `r` to reset to default, `Esc` to close.

> **Note:** Settings apply immediately to new tool calls. To also show earlier tools with the updated adjustments, run `/reload`.

## Configuration

Add a `smallTools` section to your `~/.pi/agent/settings.json` (global) or `.pi/settings.json` (project-local):

```json
{
  "smallTools": {
    "bulletMarker": "●",
    "followMarker": "└",
    "promptMarker": "",
    "secondaryColor": "muted",
    "writeLineNumbers": true,
    "capitalize": true,
    "nativeBackground": false,
    "colorDiffs": false,
    "maxExpandedLines": 40,
    "horizontalPadding": 0,
    "verticalPadding": 0
  }
}
```

All keys are optional — omitted keys fall back to the defaults shown below.

### Configuration Options

| Option              | Type    | Default   | Description                                                                |
| ------------------- | ------- | --------- | -------------------------------------------------------------------------- |
| `bulletMarker`      | string  | `"●"`     | Bullet character for tool status lines                                     |
| `followMarker`      | string  | `"└"`     | Character for follow-up line prefixes                                      |
| `promptMarker`      | string  | `""`      | Character used as prompt marker in user messages (empty = disabled)        |
| `secondaryColor`    | string  | `"muted"` | Theme color for expanded output, notices and truncation                    |
| `writeLineNumbers`  | boolean | `true`    | Prefix dim line numbers to `Write`'s expanded content                      |
| `capitalize`        | boolean | `true`    | Capitalize tool names (e.g., `"Read"` vs `"read"`)                         |
| `nativeBackground`  | boolean | `false`   | Use Pi's native background box around tool results                         |
| `colorDiffs`        | boolean | `false`   | Color the numbers in `Edit`'s follow-up (green for added, red for removed) |
| `maxExpandedLines`  | number  | `40`      | Max lines to show in expanded tool output (`0` = unlimited)                |
| `horizontalPadding` | number  | `0`       | Horizontal text padding                                                    |
| `verticalPadding`   | number  | `0`       | Vertical text padding                                                      |

## Marker examples

### Bullet marker

Set `bulletMarker` to a different character to change the tool status indicator:

```
✓ Read (src/index.ts)
  └ Read 42 lines
```

### Follow marker

Set `followMarker` to a different character to change the follow-up line prefix:

```
● Read (src/index.ts)
  → Read 42 lines
```

### Prompt marker

Set `promptMarker` to a non-empty string to prefix your user messages:

```
❯ Explain this function
```

## Dependencies

| Peer dependency                   | Purpose             |
| --------------------------------- | ------------------- |
| `@earendil-works/pi-coding-agent` | Pi Coding Agent SDK |
| `@earendil-works/pi-tui`          | Pi TUI SDK          |
