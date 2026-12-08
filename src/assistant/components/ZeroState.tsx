import { PROMPTS } from "../../../mock/streamAnswer";
import { Icons } from "../../icons";

/** What the assistant can answer in this demo, offered before the first question. */
export function ZeroState({ onAsk }: { onAsk: (prompt: string) => void }) {
  return (
    <div className="zero-state">
      <p className="zero-state-lead">Ask about Marcus Bell's discovery calls this quarter.</p>
      <ul className="prompt-list" aria-label="Suggested questions">
        {Object.values(PROMPTS).map((prompt) => (
          <li key={prompt}>
            <button className="prompt-button" type="button" onClick={() => onAsk(prompt)}>
              <Icons.sparkles data-icon="inline-start" aria-hidden="true" />
              {prompt}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
