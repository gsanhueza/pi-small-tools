import type {
  LsToolInput,
  LsToolDetails,
} from "@earendil-works/pi-coding-agent";
import { SmallToolsSettings } from "../settings/interfaces/settings";
import { DefaultTool } from "./default";

export class LsTool extends DefaultTool<LsToolInput, LsToolDetails> {
  protected override get notFoundSentinel(): string {
    return "(empty directory)";
  }

  protected override get knownKeys(): string[] {
    return ["path"];
  }

  protected override get verb(): string {
    return "Listed";
  }
  protected override get label(): string {
    return "item";
  }

  /** Ls's details carry one extra notice flag besides truncation. */
  protected override detailsIndicateNotice(
    details: LsToolDetails | undefined,
  ): boolean {
    return (
      super.detailsIndicateNotice(details) ||
      details?.entryLimitReached !== undefined
    );
  }

  protected override displayName(
    _toolName: string,
    settings: SmallToolsSettings,
  ): string {
    return super.displayName("list", settings);
  }
}
