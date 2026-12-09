import { Icons } from "../../icons";
import { formatDate } from "../../shell/format";
import { href } from "../../shell/router";
import { citedCalls } from "../citations";
import { isPlainClick } from "../isPlainClick";
import type { Artifact, EvidenceSource } from "../types";

type SourcesToggleProps = {
  artifact: Artifact;
  moments: EvidenceSource[];
  isOpen: boolean;
  listId: string;
  onToggle: () => void;
};

/**
 * "Sources · 5 lines from 3 calls": plain text on the answer's footer line, beside
 * the rating. Opens the list of cited calls (SourcesList) under that line.
 */
export function SourcesToggle({ artifact, moments, isOpen, listId, onToggle }: SourcesToggleProps) {
  const calls = citedCalls(artifact);
  if (calls.length === 0) return null;
  return (
    <button className="sources-toggle" type="button" aria-expanded={isOpen} aria-controls={isOpen ? listId : undefined} onClick={onToggle}>
      <span className="sources-count">Sources</span>
      <span className="sources-meta">
        {moments.length} {moments.length === 1 ? "line" : "lines"} from {calls.length} {calls.length === 1 ? "call" : "calls"}
      </span>
      <Icons.chevronDown data-icon="inline-end" className="sources-chevron" aria-hidden="true" />
    </button>
  );
}

type SourcesListProps = {
  artifact: Artifact;
  moments: EvidenceSource[];
  id: string;
  onOpenSource: (moments: EvidenceSource[], index: number) => void;
};

/** The calls this answer actually cites, nothing more. Each opens at its first cited line. */
export function SourcesList({ artifact, moments, id, onOpenSource }: SourcesListProps) {
  const calls = citedCalls(artifact);
  return (
    <ul className="sources-list" id={id}>
      {calls.map((call) => {
        const index = moments.findIndex((moment) => moment.callId === call.callId);
        const first = moments[index];
        return (
          <li key={call.callId}>
            <a
              href={href({ name: "call", id: call.callId, t: first?.timestamp })}
              onClick={(event) => {
                if (isPlainClick(event)) onOpenSource(moments, Math.max(0, index));
              }}
            >
              <span className="sources-title">{call.callTitle}</span>
              <span className="sources-detail">
                <time dateTime={call.date}>{formatDate(call.date)}</time>
                {call.count > 1 ? ` · ${call.count} lines` : ""}
              </span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
