import type {
  Component,
  TuiMouseEvent,
  TuiMouseEventResult,
} from "@earendil-works/pi-tui";
import { Input } from "@earendil-works/pi-tui";

/**
 * A modal input prompt with a title label and an input field.
 *
 * Renders as:
 *   [title]
 *   > [input]
 *
 * Enter submits, Esc cancels.
 */
export class Prompt implements Component {
  private readonly title: string;
  private readonly input: Input;

  constructor(
    title: string,
    onSubmit?: (value: string) => void,
    onCancel?: () => void,
  ) {
    this.title = title;
    this.input = new Input({ placeholder: "Enter value" });
    this.input.onSubmit = onSubmit;
    this.input.onEscape = onCancel;
  }

  invalidate(): void {
    this.input.invalidate();
  }

  render(width: number): string[] {
    const titleLine = [`  ${this.title}`];
    const inputLines = this.input.render(width - 4);
    return [...titleLine, ...inputLines];
  }

  handleInput(data: string): void {
    this.input.handleInput(data);
  }

  handleMouse(event: TuiMouseEvent): TuiMouseEventResult | undefined {
    return this.input.handleMouse(event);
  }
}
