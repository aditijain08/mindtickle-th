import { useId, type CSSProperties } from "react";
import type { CallMoments as CallMomentsData } from "../../../mock/types";
import type { EvidenceSource } from "../types";
import { momentItemId } from "../citations";
import { indexOfSource } from "./ArtifactView";
import { SourceChip } from "./SourceChip";

type CallMomentsProps = {
  turnId: string;
  data: CallMomentsData;
  /** The turn's de-duplicated sources; chips open into this list, the same one the Sources strip uses. */
  moments: EvidenceSource[];
  onOpenSource: (moments: EvidenceSource[], index: number) => void;
};

/** Exact transcript lines, quoted, each one click from its place in the call. */
export function CallMoments({ turnId, data, moments, onOpenSource }: CallMomentsProps) {
  const titleId = useId();
  // Only the first quote of a line gets the id the call page links to, so ids stay unique.
  const seen = new Set<string>();
  const targetId = (moment: EvidenceSource) => {
    const key = `${moment.callId}@${moment.timestamp}`;
    if (seen.has(key)) return undefined;
    seen.add(key);
    return momentItemId(turnId, moment);
  };

  return (
    <section className="call-moments" aria-labelledby={titleId}>
      <h3 id={titleId} className="call-moments-title">{data.title}</h3>
      <ol className="moment-list">
        {data.moments.map((moment, index) => (
          <li key={`${index}:${moment.callId}@${moment.timestamp}`} className="moment" id={targetId(moment)} tabIndex={-1} style={{ "--i": index } as CSSProperties}>
            <blockquote className="moment-quote">
              <p>{moment.quote}</p>
            </blockquote>
            <div className="moment-foot">
              <span className="moment-speaker">{moment.speaker}</span>
              <SourceChip turnId={turnId} source={moment} onOpen={() => onOpenSource(moments, indexOfSource(moments, moment))} />
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
