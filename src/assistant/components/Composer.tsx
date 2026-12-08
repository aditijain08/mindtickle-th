import { forwardRef, useState, type FormEvent } from "react";
import { Icons } from "../../icons";

type ComposerProps = {
  isOpen: boolean;
  isLive: boolean;
  /** The current conversation's title, when there is one. */
  conversationTitle?: string;
  onAsk: (prompt: string) => void;
  onStop: () => void;
  /** Open the assistant without asking (click on the input, or the expand button). */
  onOpen: (reason: "focus" | "click") => void;
};

/**
 * The input. It is always mounted: collapsed it is the whole assistant, open it
 * is the bottom edge of the same object, so the panel grows out of it.
 */
export const Composer = forwardRef<HTMLInputElement, ComposerProps>(function Composer(
  { isOpen, isLive, conversationTitle, onAsk, onStop, onOpen },
  inputRef,
) {
  const [draft, setDraft] = useState("");
  const hasConversation = conversationTitle !== undefined;

  const placeholder = !hasConversation
    ? "Ask about your team, calls or deals"
    : isOpen
      ? "Ask a follow-up"
      : `Continue: ${conversationTitle}`;

  function submit(event: FormEvent) {
    event.preventDefault();
    const prompt = draft.trim();
    if (!prompt) return;
    onAsk(prompt);
    setDraft("");
  }

  return (
    <form className="assistant-composer" aria-label="AI Assistant" onSubmit={submit}>
      {hasConversation && !isOpen ? (
        <button
          className="icon-button"
          type="button"
          aria-label="Show conversation"
          aria-expanded={false}
          aria-controls="assistant-surface"
          onClick={() => onOpen("click")}
        >
          <Icons.chevronUp data-icon="inline-only" />
        </button>
      ) : null}
      <label className="sr-only" htmlFor="assistant-prompt">
        {hasConversation ? "Ask a follow-up" : "Ask AI Assistant anything"}
      </label>
      <input
        id="assistant-prompt"
        ref={inputRef}
        value={draft}
        autoComplete="off"
        placeholder={placeholder}
        onChange={(event) => setDraft(event.target.value)}
        onFocus={() => onOpen("focus")}
        onPointerDown={() => onOpen("click")}
      />
      <button className="icon-button optional-action" type="button" aria-label="Voice input" disabled>
        <Icons.mic data-icon="inline-only" />
      </button>
      {isLive && !draft.trim() ? (
        <button className="icon-button primary" type="button" aria-label="Stop answer" onClick={onStop}>
          <Icons.stop data-icon="inline-only" className="stop-icon" />
        </button>
      ) : (
        <button className="icon-button primary" type="submit" aria-label="Ask AI Assistant" disabled={!draft.trim()}>
          <Icons.arrowUp data-icon="inline-only" />
        </button>
      )}
    </form>
  );
});
