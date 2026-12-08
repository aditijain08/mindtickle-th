import { Icons } from "../../icons";

/** Follow-up prompts the answer offers. Shown on the latest answer only. */
export function Suggestions({ items, onAsk }: { items: string[]; onAsk: (prompt: string) => void }) {
  if (items.length === 0) return null;
  return (
    <ul className="suggestions" aria-label="Suggested follow-ups">
      {items.map((item) => (
        <li key={item}>
          <button className="suggestion" type="button" onClick={() => onAsk(item)}>
            <Icons.sparkles data-icon="inline-start" aria-hidden="true" />
            {item}
          </button>
        </li>
      ))}
    </ul>
  );
}
