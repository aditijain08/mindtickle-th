import type { Route } from "../../shell/router";
import { pageHint, startersFor } from "../pageSuggestions";
import { Suggestions } from "./Suggestions";

type ZeroStateProps = {
  /** The page Jordan is on: the starter questions follow it. */
  route: Route;
  /** Questions about a quote attached above the input, instead of the page's. */
  prompts?: string[];
  onAsk: (prompt: string) => void;
};

/** Before the first question: questions about this page (or the attached quote). Past conversations are in the history. */
export function ZeroState({ route, prompts, onAsk }: ZeroStateProps) {
  const starters = startersFor(route);
  const items = prompts && prompts.length > 0 ? prompts : starters.prompts;
  // The same words as the pill's hint, so opening it reads as one step, not a new screen.
  const lead = prompts && prompts.length > 0 ? "Ask about the quote, or write your own question." : pageHint(route);
  return (
    <div className="zero-state">
      <p className="zero-state-lead">{lead}</p>
      <Suggestions items={items} onAsk={onAsk} label="Suggested questions" />
    </div>
  );
}
