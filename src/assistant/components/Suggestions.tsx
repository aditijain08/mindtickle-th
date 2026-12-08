import type { CSSProperties } from "react";
import { Icons } from "../../icons";

type SuggestionsProps = {
  items: string[];
  onAsk: (prompt: string) => void;
  /** Accessible name for the list. */
  label?: string;
};

/** Questions Jordan can ask with one click: starters before the first question, follow-ups after an answer. */
export function Suggestions({ items, onAsk, label = "Suggested follow-ups" }: SuggestionsProps) {
  if (items.length === 0) return null;
  return (
    <ul className="suggestions" aria-label={label}>
      {items.map((item, index) => (
        <li key={item} style={{ "--i": index } as CSSProperties}>
          <button className="suggestion" type="button" onClick={() => onAsk(item)}>
            <Icons.sparkles data-icon="inline-start" aria-hidden="true" />
            {item}
          </button>
        </li>
      ))}
    </ul>
  );
}
