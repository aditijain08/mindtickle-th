import type { CSSProperties } from "react";

const MAX = 5;

/** Strong at 4 and above, needs coaching below 3.5. Matches how the card's summary reads the scores. */
export function scoreTone(score: number): "strong" | "steady" | "focus" {
  if (score >= 4) return "strong";
  if (score >= 3.5) return "steady";
  return "focus";
}

const TONE_LABEL = { strong: "Strength", steady: "Steady", focus: "Coaching focus" } as const;

/** A skill score out of 5: a bar plus the number, so the value never depends on colour or length alone. */
export function ScoreMeter({ score, skill, compact = false }: { score: number; skill: string; compact?: boolean }) {
  const tone = scoreTone(score);
  return (
    <div className="score" data-tone={tone} data-compact={compact || undefined}>
      <div
        className="score-track"
        role="meter"
        aria-label={`${skill} score`}
        aria-valuemin={0}
        aria-valuemax={MAX}
        aria-valuenow={score}
        aria-valuetext={`${score.toFixed(1)} out of ${MAX}, ${TONE_LABEL[tone].toLowerCase()}`}
      >
        <span className="score-fill" style={{ "--score": score / MAX } as CSSProperties} />
      </div>
      <span className="score-value" aria-hidden="true">
        <strong>{score.toFixed(1)}</strong>
        <span>/{MAX}</span>
      </span>
      {compact ? null : <span className="score-tone" aria-hidden="true">{TONE_LABEL[tone]}</span>}
    </div>
  );
}
