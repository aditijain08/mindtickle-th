import { forwardRef, useEffect, useState, type FormEvent } from "react";
import type { DraftRequest } from "../AssistantProvider";
import { Icons } from "../../icons";

type ComposerProps = {
  isOpen: boolean;
  isLive: boolean;
  /** The current conversation's title, when there is one. */
  conversationTitle?: string;
  onAsk: (prompt: string) => void;
  onStop: () => void;
  /** Open the assistant without asking (a click on the input, or Enter while it is empty). */
  onOpen: (reason: "focus" | "click") => void;
  /** A question a page asked to type in ("Ask about this"). Each new `key` replaces the draft. */
  prefill?: DraftRequest;
  /** Overrides the placeholder, e.g. "Ask about this call" beside a call. */
  placeholder?: string;
};

/**
 * The input. It is always mounted: collapsed it is the whole assistant; open,
 * it stays where it was and the conversation card grows above it.
 */
export const Composer = forwardRef<HTMLInputElement, ComposerProps>(function Composer(
  { isOpen, isLive, conversationTitle, onAsk, onStop, onOpen, prefill, placeholder: placeholderOverride },
  inputRef,
) {
  const [draft, setDraft] = useState("");

  // Type the page's question in (the parent focuses the input and only sends a prefill when it is empty).
  useEffect(() => {
    if (prefill) setDraft(prefill.prompt);
  }, [prefill?.key]); // eslint-disable-line react-hooks/exhaustive-deps -- a new request is a new key
  const hasConversation = conversationTitle !== undefined;

  const placeholder = placeholderOverride ?? (!hasConversation
    ? "Ask about your team, calls or deals"
    : isOpen
      ? "Ask a follow-up"
      : `Continue: ${conversationTitle}`);

  function submit(event: FormEvent) {
    event.preventDefault();
    const prompt = draft.trim();
    if (!prompt) return;
    onAsk(prompt);
    setDraft("");
  }

  return (
    <form className="assistant-composer" aria-label="AI Assistant" onSubmit={submit}>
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
        onKeyDown={(event) => {
          // Enter on an empty input brings back the conversation (there is no separate "show" button).
          if (event.key === "Enter" && !draft.trim() && !isOpen && hasConversation) {
            event.preventDefault();
            onOpen("click");
          }
        }}
        aria-describedby={hasConversation && !isOpen ? "assistant-prompt-hint" : undefined}
      />
      {hasConversation && !isOpen ? (
        <span id="assistant-prompt-hint" className="sr-only">
          Press Enter to show the conversation.
        </span>
      ) : null}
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
