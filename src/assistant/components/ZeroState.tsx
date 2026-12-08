import { PROMPTS } from "../../../mock/streamAnswer";
import { Suggestions } from "./Suggestions";

/** What the assistant can answer in this demo, offered before the first question. Same chips as follow-ups. */
export function ZeroState({ onAsk }: { onAsk: (prompt: string) => void }) {
  return (
    <div className="zero-state">
      <p className="zero-state-lead">Ask about Marcus Bell's discovery calls this quarter.</p>
      <Suggestions items={Object.values(PROMPTS)} onAsk={onAsk} label="Suggested questions" />
    </div>
  );
}
