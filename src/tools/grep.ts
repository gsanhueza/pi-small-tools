import type {
  GrepToolDetails,
  GrepToolInput,
} from "@earendil-works/pi-coding-agent";
import { DefaultTool } from "./default";

export class GrepTool extends DefaultTool<GrepToolInput, GrepToolDetails> {
  protected override get notFoundSentinel(): string {
    return "No matches found";
  }

  protected override get knownKeys(): string[] {
    return ["pattern", "path"];
  }

  protected override get verb(): string {
    return "Matched";
  }
  protected override get label(): string {
    return "pattern";
  }

  /** Grep's details carry two extra notice flags besides truncation. */
  protected override detailsIndicateNotice(
    details: GrepToolDetails | undefined,
  ): boolean {
    return (
      super.detailsIndicateNotice(details) ||
      details?.matchLimitReached !== undefined ||
      details?.linesTruncated === true
    );
  }
}
