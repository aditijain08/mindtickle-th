import type { Route } from "../../shell/router";
import { startersFor } from "../pageSuggestions";
import { Suggestions } from "./Suggestions";

type ZeroStateProps = {
  /** The page Jordan is on: the starter questions follow it. */
  route: Route;
  onAsk: (prompt: string) => void;
};

/** Before the first question: questions about this page. Past conversations are under "All conversations". */
export function ZeroState({ route, onAsk }: ZeroStateProps) {
  const { lead, prompts } = startersFor(route);
  return (
    <div className="zero-state">
      <p className="zero-state-lead">{lead}</p>
      <Suggestions items={prompts} onAsk={onAsk} label="Suggested questions" />
    </div>
  );
}
