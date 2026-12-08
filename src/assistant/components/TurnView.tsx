import { useId, useMemo } from "react";
import { Icons } from "../../icons";
import { sourcesOf } from "../citations";
import { isLive } from "../reducer";
import { routeLabel } from "../routeLabel";
import type { EvidenceSource, Feedback, Turn } from "../types";
import type { Route } from "../../shell/router";
import { AnswerFeedback } from "./AnswerFeedback";
import { AnswerText } from "./AnswerText";
import { ArtifactView } from "./ArtifactView";
import { SourcesStrip } from "./SourcesStrip";
import { Suggestions } from "./Suggestions";
import { ThinkingTrail } from "./ThinkingTrail";

type TurnViewProps = {
  turn: Turn;
  /** Only the latest answer offers follow-ups; older ones would compete with it. */
  isLatest: boolean;
  /** `askedOn` re-asks from the page of the original question ("Ask again"); default is the current page. */
  onAsk: (prompt: string, askedOn?: Route) => void;
  /** A citation was opened: step through `moments` starting at `index`. */
  onOpenSource: (turnId: string, moments: EvidenceSource[], index: number) => void;
  onFeedback: (turnId: string, feedback: Feedback | null) => void;
};

/** One question and its answer, in reading order: text, structured result, sources, follow-ups. */
export function TurnView({ turn, isLatest, onAsk, onOpenSource, onFeedback }: TurnViewProps) {
  const promptId = useId();
  const askedOnPage = turn.askedOn.name !== "home";
  const moments = useMemo(() => sourcesOf(turn.artifact), [turn.artifact]);
  const openSource = (list: EvidenceSource[], index: number) => onOpenSource(turn.id, list, index);

  return (
    <article className="turn" aria-labelledby={promptId} data-phase={turn.phase} data-latest={isLatest || undefined}>
      <div className="turn-question">
        {askedOnPage ? <p className="turn-context">Asked on {routeLabel(turn.askedOn)}</p> : null}
        <p className="turn-prompt" id={promptId}>
          <span className="sr-only">You asked: </span>
          {turn.prompt}
        </p>
      </div>
      <div className="turn-answer">
        <ThinkingTrail turn={turn} />
        <AnswerText text={turn.text} />
        {turn.artifact ? <ArtifactView turnId={turn.id} artifact={turn.artifact} moments={moments} onOpenSource={openSource} /> : null}
        {turn.artifact && !isLive(turn) ? (
          <SourcesStrip artifact={turn.artifact} moments={moments} onOpenSource={openSource} />
        ) : null}
        {turn.phase === "stopped" && turn.text ? <p className="turn-note">Stopped. The answer above is incomplete.</p> : null}
        {turn.phase === "failed" ? <p className="turn-note" data-tone="error">Something went wrong.</p> : null}
        {isLatest && (turn.phase === "stopped" || turn.phase === "failed") ? (
          <button className="retry" type="button" onClick={() => onAsk(turn.prompt, turn.askedOn)}>
            <Icons.retry data-icon="inline-start" aria-hidden="true" />
            Ask again
          </button>
        ) : null}
        {turn.phase === "done" ? (
          <AnswerFeedback feedback={turn.feedback} onChange={(feedback) => onFeedback(turn.id, feedback)} />
        ) : null}
        {isLatest && turn.phase === "done" ? <Suggestions items={turn.suggestions} onAsk={onAsk} /> : null}
      </div>
    </article>
  );
}
