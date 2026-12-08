import { Icons } from "../../icons";
import type { Route } from "../../shell/router";
import { startersFor } from "../pageSuggestions";
import type { Conversation } from "../types";
import { whenLabel } from "../whenLabel";
import { Suggestions } from "./Suggestions";

type ZeroStateProps = {
  /** The page Jordan is on: the starter questions follow it. */
  route: Route;
  /** The most recent conversation, offered to pick up where Jordan left off. */
  recent?: Conversation;
  onAsk: (prompt: string) => void;
  onContinue: (id: string) => void;
};

/** Before the first question: pick up the last conversation, or start from a question about this page. */
export function ZeroState({ route, recent, onAsk, onContinue }: ZeroStateProps) {
  const { lead, prompts } = startersFor(route);
  const questions = recent?.turns.length ?? 0;
  return (
    <div className="zero-state">
      {recent ? (
        <button className="continue-card" type="button" onClick={() => onContinue(recent.id)}>
          <span className="continue-label">Pick up where you left off</span>
          <span className="continue-title">{recent.title}</span>
          <span className="continue-meta">
            {whenLabel(recent.updatedAt)} · {questions} {questions === 1 ? "question" : "questions"}
          </span>
          <Icons.chevronRight className="continue-arrow" aria-hidden="true" />
        </button>
      ) : null}
      <p className="zero-state-lead">{lead}</p>
      <Suggestions items={prompts} onAsk={onAsk} label="Suggested questions" />
    </div>
  );
}
