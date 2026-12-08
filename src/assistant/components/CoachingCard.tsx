import { useId, type CSSProperties } from "react";
import type { CoachingCard as CoachingCardData } from "../../../mock/types";
import type { EvidenceSource } from "../types";
import { skillRowId } from "../citations";
import { indexOfSource } from "./ArtifactView";
import { ScoreMeter } from "./ScoreMeter";
import { SourceChip } from "./SourceChip";

type CoachingCardProps = {
  turnId: string;
  card: CoachingCardData;
  /** Open one of `moments` (all sources on the card, in reading order) at `index`. */
  onOpenSource: (moments: EvidenceSource[], index: number) => void;
  /** All sources on the card in reading order; chips open into this list so Jordan can step through. */
  moments: EvidenceSource[];
};

/** The structured answer: one row per skill, each with its score, evidence and the moments it rests on. */
export function CoachingCard({ turnId, card, moments, onOpenSource }: CoachingCardProps) {
  const titleId = useId();
  return (
    <section className="coaching-card" aria-labelledby={titleId}>
      <header className="coaching-head">
        <h3 id={titleId} className="coaching-title">{card.rep}</h3>
        <p className="coaching-period">{card.period}</p>
      </header>
      <p className="coaching-summary">{card.summary}</p>

      <ul className="skill-rows">
        {card.rows.map((row, index) => (
          <li key={row.id} className="skill-row" id={skillRowId(turnId, row.id)} tabIndex={-1} style={{ "--i": index } as CSSProperties}>
            <div className="skill-head">
              <h4 className="skill-name">{row.skill}</h4>
              <ScoreMeter score={row.score} skill={row.skill} />
            </div>
            <p className="skill-evidence">{row.evidence}</p>
            <div className="skill-sources">
              <span className="skill-sources-label">
                {row.sources.length === 1 ? "From" : `From ${row.sources.length} calls`}
              </span>
              <ul className="source-list" aria-label={`Sources for ${row.skill}`}>
                {row.sources.map((source, sourceIndex) => (
                  <li key={`${sourceIndex}:${source.callId}@${source.timestamp}`}>
                    <SourceChip
                      turnId={turnId}
                      source={source}
                      onOpen={() => onOpenSource(moments, indexOfSource(moments, source))}
                    />
                  </li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ul>

      <div className="coaching-next">
        <h4>Next step</h4>
        <p>{card.nextStep}</p>
      </div>
    </section>
  );
}
