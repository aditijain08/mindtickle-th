import type { Route } from "../../shell/router";
import { routeLabel } from "../routeLabel";
import { Suggestions } from "./Suggestions";

type PagePromptsProps = {
  route: Route;
  prompts: string[];
  onAsk: (prompt: string) => void;
};

/**
 * After Jordan moves to another page mid-conversation: questions about that
 * page, just above the input. They go once Jordan asks something from here.
 */
export function PagePrompts({ route, prompts, onAsk }: PagePromptsProps) {
  const label = routeLabel(route);
  return (
    <div className="page-prompts">
      <p className="page-prompts-label">
        On <strong>{label}</strong>
      </p>
      <Suggestions items={prompts} onAsk={onAsk} label={`Questions about ${label}`} />
    </div>
  );
}
