import { useId } from "react";
import { routeLabel } from "../routeLabel";
import type { Turn } from "../types";
import { AnswerText } from "./AnswerText";
import { Suggestions } from "./Suggestions";
import { ThinkingTrail } from "./ThinkingTrail";

type TurnViewProps = {
  turn: Turn;
  /** Only the latest answer offers follow-ups; older ones would compete with it. */
  isLatest: boolean;
  onAsk: (prompt: string) => void;
};

/** One question and its answer. */
export function TurnView({ turn, isLatest, onAsk }: TurnViewProps) {
  const promptId = useId();
  const askedOnPage = turn.askedOn.name !== "home";

  return (
    <article className="turn" aria-labelledby={promptId} data-phase={turn.phase}>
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
        {turn.phase === "stopped" && turn.text ? <p className="turn-note">Stopped. The answer above is incomplete.</p> : null}
        {turn.phase === "failed" ? <p className="turn-note" data-tone="error">Something went wrong. Ask again to retry.</p> : null}
        {isLatest && turn.phase === "done" ? <Suggestions items={turn.suggestions} onAsk={onAsk} /> : null}
      </div>
    </article>
  );
}
