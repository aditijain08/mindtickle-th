import { Icons } from "../../icons";
import { formatDate, formatShortDate } from "../../shell/format";
import { href } from "../../shell/router";
import { useAssistantState } from "../AssistantProvider";
import { sameSource } from "../citations";
import { isPlainClick } from "../isPlainClick";
import type { EvidenceSource } from "../types";

/** "Brookfield · Security requirements" → "Brookfield". */
export const accountOf = (callTitle: string) => callTitle.split(" · ")[0];

type SourceChipProps = {
  turnId: string;
  source: EvidenceSource;
  /** Called before the link navigates, so the assistant can follow Jordan to the call. */
  onOpen: () => void;
};

/**
 * A citation: account, date, timestamp. It is a real link to the transcript
 * line, so it also works with middle-click and "copy link"; the full call
 * title is in the accessible name and the tooltip. The chip for the moment
 * Jordan is looking at is marked current.
 */
export function SourceChip({ turnId, source, onOpen }: SourceChipProps) {
  const isCurrent = useAssistantState((state) => {
    const active = state.activeSource;
    const moment = active?.moments[active.index];
    return !!moment && active.turnId === turnId && sameSource(moment, source);
  });
  const label = `${source.callTitle}, ${formatDate(source.date)}, at ${source.timestamp}`;

  return (
    <a
      className="source-chip"
      href={href({ name: "call", id: source.callId, t: source.timestamp })}
      aria-label={`Open ${label}`}
      aria-current={isCurrent ? "location" : undefined}
      data-tooltip={label}
      onClick={(event) => {
        if (isPlainClick(event)) onOpen();
      }}
    >
      <Icons.transcript data-icon="inline-start" aria-hidden="true" />
      <span className="source-chip-account" data-truncate>{accountOf(source.callTitle)}</span>
      <span className="source-chip-meta">
        {formatShortDate(source.date)} · {source.timestamp}
      </span>
    </a>
  );
}
