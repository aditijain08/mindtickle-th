import { forwardRef, useEffect, useRef, useState, type FormEvent } from "react";
import type { DraftRequest } from "../AssistantProvider";
import { useDictation, type DictationEvent } from "../useDictation";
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
  /** Status for the assistant's live region (dictation started, stopped, failed). */
  onAnnounce: (message: string) => void;
};

/**
 * The input. It is always mounted: collapsed it is the whole assistant; open,
 * it stays where it was and the conversation card grows above it.
 */
export const Composer = forwardRef<HTMLInputElement, ComposerProps>(function Composer(
  { isOpen, isLive, conversationTitle, onAsk, onStop, onOpen, prefill, placeholder: placeholderOverride, onAnnounce },
  inputRef,
) {
  const [draft, setDraft] = useState("");

  // Dictation adds to what is already typed; the final words stay in the input to check and send.
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const typedBefore = useRef("");
  const joinWithTyped = (spoken: string) => [typedBefore.current, spoken].filter(Boolean).join(" ");
  const dictation = useDictation((event: DictationEvent) => {
    switch (event.type) {
      case "start":
        setVoiceNote(null);
        onAnnounce("Listening. Speak your question, then pause.");
        return;
      case "text":
        setDraft(joinWithTyped(event.text));
        return;
      case "end":
        onAnnounce(event.text ? `Dictated: ${event.text}. Press Enter to ask, or edit it first.` : "Stopped listening.");
        focusInput();
        return;
      case "error":
        setVoiceNote(event.message);
        onAnnounce(event.message);
        focusInput();
        return;
    }
  });

  // Back to the input when dictation ends, unless Jordan has moved on to something else.
  function focusInput() {
    const input = document.getElementById("assistant-prompt") as HTMLInputElement | null;
    const active = document.activeElement;
    const stayedHere = !active || active === document.body || !!input?.form?.contains(active);
    if (!stayedHere) return;
    input?.focus({ preventScroll: true });
    input?.setSelectionRange(input.value.length, input.value.length);
  }

  function toggleDictation() {
    if (!dictation.isSupported) {
      const message = "Voice input isn't available in this browser. Try Chrome, Edge or Safari.";
      setVoiceNote(message);
      onAnnounce(message);
      return;
    }
    if (dictation.isListening) {
      dictation.stop();
      return;
    }
    typedBefore.current = draft.trim();
    dictation.start();
  }

  // A note about voice (an error, or "not available") clears once Jordan types or tries again.
  useEffect(() => {
    if (!voiceNote) return;
    const timer = window.setTimeout(() => setVoiceNote(null), 6000);
    return () => window.clearTimeout(timer);
  }, [voiceNote]);

  // Type the page's question in (the parent focuses the input and only sends a prefill when it is empty).
  useEffect(() => {
    if (!prefill) return;
    dictation.cancel();
    setDraft(prefill.prompt);
  }, [prefill?.key]); // eslint-disable-line react-hooks/exhaustive-deps -- a new request is a new key
  const hasConversation = conversationTitle !== undefined;

  const placeholder = dictation.isListening ? "Listening…" : placeholderOverride ?? (!hasConversation
    ? "Ask about your team, calls or deals"
    : isOpen
      ? "Ask a follow-up"
      : `Continue: ${conversationTitle}`);

  function submit(event: FormEvent) {
    event.preventDefault();
    const prompt = draft.trim();
    if (!prompt) return;
    // Sent mid-dictation: drop the words still arriving, or they'd refill the input.
    dictation.cancel();
    onAsk(prompt);
    setDraft("");
  }

  return (
    <form
      className="assistant-composer"
      aria-label="AI Assistant"
      data-listening={dictation.isListening || undefined}
      onSubmit={submit}
      onKeyDown={(event) => {
        // Esc while listening (from the input or the mic button) stops listening only;
        // preventDefault tells the assistant's Escape rule to skip it.
        if (event.key === "Escape" && dictation.isListening) {
          event.preventDefault();
          dictation.stop();
        }
      }}
    >
      <label className="sr-only" htmlFor="assistant-prompt">
        {hasConversation ? "Ask a follow-up" : "Ask AI Assistant anything"}
      </label>
      <input
        id="assistant-prompt"
        ref={inputRef}
        value={draft}
        autoComplete="off"
        placeholder={placeholder}
        onChange={(event) => {
          // Typing takes over from dictation, so later words can't overwrite the edit.
          dictation.cancel();
          setDraft(event.target.value);
          setVoiceNote(null);
        }}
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
      {voiceNote ? (
        <p className="voice-note" role="note">
          {voiceNote}
        </p>
      ) : null}
      <button
        className="icon-button voice-button"
        type="button"
        aria-label="Dictate a question"
        title={!dictation.isSupported ? "Voice input isn't available in this browser" : dictation.isListening ? "Stop dictating" : "Dictate a question"}
        aria-pressed={dictation.isListening}
        aria-disabled={!dictation.isSupported || undefined}
        onClick={toggleDictation}
      >
        {dictation.isListening ? <Icons.listening data-icon="inline-only" /> : <Icons.mic data-icon="inline-only" />}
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
