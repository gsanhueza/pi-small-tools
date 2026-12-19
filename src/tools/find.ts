import type {
  FindToolInput,
  FindToolDetails,
} from "@earendil-works/pi-coding-agent";
import { DefaultTool } from "./default";

export class FindTool extends DefaultTool<FindToolInput, FindToolDetails> {
  protected override get notFoundSentinel(): string {
    return "No files found matching pattern";
  }

  protected override get knownKeys(): string[] {
    return ["pattern", "path"];
  }

  protected override get verb(): string {
    return "Found";
  }
  protected override get label(): string {
    return "item";
  }

  /** Find's details carry one extra notice flag besides truncation. */
  protected override detailsIndicateNotice(
    details: FindToolDetails | undefined,
  ): boolean {
    return (
      super.detailsIndicateNotice(details) ||
      details?.resultLimitReached !== undefined
    );
  }
}
