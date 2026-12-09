import { useId, useMemo, useState } from "react";
import { Icons } from "../../icons";
import { href } from "../../shell/router";
import { sourcesOf } from "../citations";
import { isLive } from "../reducer";
import type { EvidenceSource, Feedback, Turn } from "../types";
import { AnswerFeedback } from "./AnswerFeedback";
import { AnswerText } from "./AnswerText";
import { ArtifactView } from "./ArtifactView";
import { SourcesList, SourcesToggle } from "./SourcesStrip";
import { Suggestions } from "./Suggestions";
import { ThinkingTrail } from "./ThinkingTrail";

type TurnViewProps = {
  turn: Turn;
  /** Only the latest answer offers follow-ups; older ones would compete with it. */
  isLatest: boolean;
  /** `again` re-asks an earlier question as it was asked (its page and context); otherwise it is about what is in view now. */
  onAsk: (prompt: string, again?: Turn) => void;
  /** A citation was opened: step through `moments` starting at `index`. */
  onOpenSource: (turnId: string, moments: EvidenceSource[], index: number) => void;
  onFeedback: (turnId: string, feedback: Feedback | null) => void;
  /** The suggestion waiting in the input. */
  inputSuggestion?: string;
};

/** One question and its answer, in reading order: text, structured result, sources, follow-ups. */
export function TurnView({ turn, isLatest, onAsk, onOpenSource, onFeedback, inputSuggestion }: TurnViewProps) {
  const promptId = useId();
  const moments = useMemo(() => sourcesOf(turn.artifact), [turn.artifact]);
  const openSource = (list: EvidenceSource[], index: number) => onOpenSource(turn.id, list, index);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const sourcesId = useId();
  const hasSources = !!turn.artifact && !isLive(turn) && moments.length > 0;
  const canRate = turn.phase === "done";
  const sourceList =
    hasSources && sourcesOpen && turn.artifact ? (
      <SourcesList artifact={turn.artifact} moments={moments} id={sourcesId} onOpenSource={openSource} />
    ) : null;

  return (
    <article className="turn" aria-labelledby={promptId} data-phase={turn.phase} data-latest={isLatest || undefined}>
      <div className="turn-question">
        {turn.context?.kind === "quote" ? (
          <blockquote className="turn-quote">
            <span className="sr-only">About the quote: </span>
            <span className="turn-quote-text">“{turn.context.text}”</span>
            <span className="turn-quote-meta">{turn.context.label}</span>
          </blockquote>
        ) : null}
        {turn.context?.kind === "call" && dependsOnCall(turn.prompt) ? (
          <a className="turn-context" href={href({ name: "call", id: turn.context.callId })} data-tooltip="Open the call">
            <Icons.phone aria-hidden="true" />
            <span className="sr-only">About the call </span>
            <span className="turn-context-label" data-truncate>{turn.context.label}</span>
          </a>
        ) : null}
        <p className="turn-prompt" id={promptId}>
          <span className="sr-only">You asked: </span>
          {turn.prompt}
        </p>
      </div>
      <div className="turn-answer">
        <ThinkingTrail turn={turn} />
        <AnswerText text={turn.text} />
        {turn.artifact ? <ArtifactView turnId={turn.id} artifact={turn.artifact} moments={moments} onOpenSource={openSource} /> : null}
        {turn.phase === "stopped" && turn.text ? <p className="turn-note">Stopped. The answer above is incomplete.</p> : null}
        {turn.phase === "failed" ? <p className="turn-note" data-tone="error">Something went wrong.</p> : null}
        {isLatest && (turn.phase === "stopped" || turn.phase === "failed") ? (
          <button className="retry" type="button" onClick={() => onAsk(turn.prompt, turn)}>
            <Icons.retry data-icon="inline-start" aria-hidden="true" />
            Ask again
          </button>
        ) : null}
        {/* One line under the answer: its sources on the left, the rating on the right. What either
            opens (the source list, the "what went wrong" form) wraps onto its own line below. */}
        {hasSources || canRate ? (
          <div className="turn-footer">
            {hasSources && turn.artifact ? (
              <SourcesToggle
                artifact={turn.artifact}
                moments={moments}
                isOpen={sourcesOpen}
                listId={sourcesId}
                onToggle={() => setSourcesOpen((open) => !open)}
              />
            ) : null}
            {canRate ? (
              <AnswerFeedback feedback={turn.feedback} onChange={(feedback) => onFeedback(turn.id, feedback)}>
                {sourceList}
              </AnswerFeedback>
            ) : (
              sourceList
            )}
          </div>
        ) : null}
        {/* A lone follow-up already waiting in the input isn't repeated as a chip; otherwise chips offer the choice. */}
        {isLatest && turn.phase === "done" && !(turn.suggestions.length === 1 && turn.suggestions[0] === inputSuggestion) ? (
          <Suggestions items={turn.suggestions} onAsk={onAsk} />
        ) : null}
      </div>
    </article>
  );
}

/** A question that only makes sense with the call it was asked on ("How did this call end?"). */
function dependsOnCall(prompt: string): boolean {
  return /\b(this|the) (call|meeting|conversation)\b|\bon this\b/i.test(prompt);
}
