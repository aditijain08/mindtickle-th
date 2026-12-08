import { Icons } from "../../icons";
import { formatDate } from "../../shell/format";
import { href } from "../../shell/router";
import { citedCalls } from "../citations";
import { isPlainClick } from "../isPlainClick";
import type { Artifact, EvidenceSource } from "../types";

type SourcesStripProps = {
  artifact: Artifact;
  moments: EvidenceSource[];
  onOpenSource: (moments: EvidenceSource[], index: number) => void;
};

/**
 * The calls this answer actually cites, nothing more. Each opens at its first
 * cited moment. A quick way to judge how much evidence an answer rests on.
 */
export function SourcesStrip({ artifact, moments, onOpenSource }: SourcesStripProps) {
  const calls = citedCalls(artifact);
  if (calls.length === 0) return null;

  return (
    <details className="sources-strip">
      <summary>
        <span className="sources-count">Sources</span>
        <span className="sources-meta">
          {moments.length} {moments.length === 1 ? "moment" : "moments"} from {calls.length} {calls.length === 1 ? "call" : "calls"}
        </span>
        <Icons.chevronDown data-icon="inline-end" className="sources-chevron" aria-hidden="true" />
      </summary>
      <ul>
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
                  {call.count > 1 ? ` · ${call.count} moments` : ""}
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
