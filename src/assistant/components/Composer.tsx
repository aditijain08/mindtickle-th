import { forwardRef, useEffect, useRef, useState, type FormEvent } from "react";
import { useDictation, type DictationEvent } from "../useDictation";
import { Icons } from "../../icons";
import { ASSISTANT_NAME } from "../brand";
import type { AskContext } from "../types";

type ComposerProps = {
  isOpen: boolean;
  isLive: boolean;
  /** There is a current conversation (Enter on the empty, collapsed input brings it back). */
  hasConversation: boolean;
  /** The collapsed hint for this page, e.g. "Ask Aria AI about this call". */
  hint: string;
  /** A suggested question waiting in the empty input: Enter or send asks it; Tab, → or a click types it in to edit. */
  suggestion?: string;
  /** What the next question is about, shown as a chip above the input (open only). */
  context: AskContext | null;
  /** The page's call, after its chip was removed: offered back as "+ This call". */
  contextOffer: AskContext | null;
  onClearContext: () => void;
  onAddContext: () => void;
  onAsk: (prompt: string) => void;
  onStop: () => void;
  /** Open the assistant without asking (a click on the input, or Enter while it is empty). */
  onOpen: (reason: "focus" | "click") => void;
  /** Status for the assistant's live region (dictation started, stopped, failed). */
  onAnnounce: (message: string) => void;
};

const UNSUPPORTED = "Voice input isn't available in this browser. Type your question, or open this page in Chrome or Safari.";

/**
 * The input. It is always mounted: collapsed it is a slim pill (its buttons appear
 * on focus); open, it stays where it was and the conversation card grows above it.
 */
export const Composer = forwardRef<HTMLInputElement, ComposerProps>(function Composer(
  { isOpen, isLive, hasConversation, hint, suggestion, context, contextOffer, onClearContext, onAddContext, onAsk, onStop, onOpen, onAnnounce },
  inputRef,
) {
  const [draft, setDraft] = useState("");
  const isEmpty = !draft.trim();
  const clickOpened = useRef(false);
  const offered = isOpen && isEmpty ? suggestion : undefined;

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
  // Errors (blocked, no microphone, no speech service) only show their note: the next press tries again,
  // since a permission or connection can come back. Only a browser without the API is "unavailable".
  const voiceUnavailable = !dictation.isSupported ? UNSUPPORTED : null;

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
    if (voiceUnavailable) {
      setVoiceNote(voiceUnavailable);
      onAnnounce(voiceUnavailable);
      return;
    }
    if (dictation.isListening) {
      dictation.stop();
      return;
    }
    typedBefore.current = draft.trim();
    dictation.start();
  }

  function dismissVoiceNote() {
    setVoiceNote(null);
    focusInput();
  }

  // A note about voice clears by itself, when Jordan types, or from its × (or Esc).
  useEffect(() => {
    if (!voiceNote) return;
    const timer = window.setTimeout(() => setVoiceNote(null), 8000);
    return () => window.clearTimeout(timer);
  }, [voiceNote]);

  const placeholder = dictation.isListening ? "Listening…" : isOpen ? suggestion ?? `Ask ${ASSISTANT_NAME} anything` : hint;

  function submit(event: FormEvent) {
    event.preventDefault();
    const prompt = draft.trim() || offered;
    if (!prompt) return;
    // Sent mid-dictation: drop the words still arriving, or they'd refill the input.
    dictation.cancel();
    onAsk(prompt);
    setDraft("");
  }

  const showContext = isOpen && !!(context || contextOffer);
  const describedBy = offered || (isOpen && context) || (hasConversation && !isOpen) ? "assistant-prompt-hint" : undefined;
  const hintText = [
    isOpen && context ? `About ${contextName(context)}.` : "",
    offered ? `Suggested: ${offered}. Press Enter to ask it, or Tab to edit it first.` : "",
    !isOpen && hasConversation ? "Press Enter to show the conversation." : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <form
      className="assistant-composer"
      data-listening={dictation.isListening || undefined}
      data-has-draft={!isEmpty || undefined}
      data-offered={offered ? true : undefined}
      data-context={showContext || undefined}
      onSubmit={submit}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        // Esc stops listening, or closes the voice note, and nothing else;
        // preventDefault tells the assistant's Escape rule to skip it.
        if (dictation.isListening) {
          event.preventDefault();
          dictation.stop();
        } else if (voiceNote) {
          event.preventDefault();
          dismissVoiceNote();
        }
      }}
    >
      {showContext ? (
        <div className="composer-context">
          {context ? (
            <span className="context-chip" data-kind={context.kind}>
              {context.kind === "call" ? <Icons.phone aria-hidden="true" /> : <Icons.transcript aria-hidden="true" />}
              <span className="context-chip-label">{context.kind === "quote" ? `“${context.text}”` : context.label}</span>
              {context.kind === "quote" ? <span className="context-chip-meta">{context.label}</span> : null}
              <button
                className="context-chip-remove"
                type="button"
                aria-label={`Remove ${contextName(context)} from the question`}
                data-tooltip={context.kind === "call" ? "Ask about all calls instead" : "Remove quote"}
                onClick={() => {
                  onClearContext();
                  document.getElementById("assistant-prompt")?.focus({ preventScroll: true });
                }}
              >
                <Icons.close aria-hidden="true" />
              </button>
            </span>
          ) : contextOffer ? (
            <button
              className="context-chip"
              data-empty
              type="button"
              data-tooltip={`Ask about ${contextOffer.label}`}
              onClick={() => {
                onAddContext();
                document.getElementById("assistant-prompt")?.focus({ preventScroll: true });
              }}
            >
              <Icons.plus aria-hidden="true" />
              This call
            </button>
          ) : null}
        </div>
      ) : null}
      <Icons.sparkles className="composer-mark" aria-hidden="true" />
      <label className="sr-only" htmlFor="assistant-prompt">
        Ask {ASSISTANT_NAME}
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
        onPointerDown={() => {
          clickOpened.current = !isOpen;
          onOpen("click");
        }}
        onClick={(event) => {
          // Clicking into a waiting suggestion makes it editable, all selected: type to replace it, or edit it.
          // (Sending it as is: Enter, or the send button.) On click, after the caret is placed, so the selection holds.
          // Not on the click that opened the assistant: that one just shows the suggestion.
          if (!offered || clickOpened.current) return;
          const input = event.currentTarget;
          setDraft(offered);
          requestAnimationFrame(() => input.select());
        }}
        onKeyDown={(event) => {
          // Tab (or →) on the empty input types the suggestion in, to edit before asking. Once there is text,
          // Tab moves on as usual, so it is only held back while a suggestion is waiting.
          if ((event.key === "Tab" && !event.shiftKey && !event.altKey && !event.metaKey && !event.ctrlKey && offered) || (event.key === "ArrowRight" && offered)) {
            event.preventDefault();
            setDraft(offered);
            return;
          }
          // Enter on the empty, collapsed input brings back the conversation (there is no separate "show" button).
          if (event.key === "Enter" && isEmpty && !isOpen) {
            event.preventDefault();
            onOpen("click");
          }
        }}
        aria-describedby={describedBy}
      />
      {describedBy ? (
        <span id="assistant-prompt-hint" className="sr-only">
          {hintText}
        </span>
      ) : null}
      {voiceNote ? (
        <div className="voice-note" role="note">
          <p>{voiceNote}</p>
          <button className="icon-button" type="button" aria-label="Dismiss" data-tooltip="Dismiss" onClick={dismissVoiceNote}>
            <Icons.close data-icon="inline-only" />
          </button>
        </div>
      ) : null}
      <button
        className="icon-button voice-button"
        type="button"
        aria-label="Dictate a question"
        data-tooltip={voiceUnavailable ? "Voice input isn't available here" : dictation.isListening ? "Stop dictating" : "Dictate a question"}
        aria-pressed={dictation.isListening}
        aria-disabled={!!voiceUnavailable || undefined}
        onClick={toggleDictation}
      >
        {dictation.isListening ? <Icons.listening data-icon="inline-only" /> : <Icons.mic data-icon="inline-only" />}
      </button>
      {isLive && isEmpty ? (
        <button className="icon-button primary" type="button" aria-label="Stop answer" data-tooltip="Stop answer" data-tooltip-key="Esc" onClick={onStop}>
          <Icons.stop data-icon="inline-only" className="stop-icon" />
        </button>
      ) : (
        <button
          className="icon-button primary"
          type="submit"
          aria-label={offered ? `Ask: ${offered}` : `Ask ${ASSISTANT_NAME}`}
          data-tooltip={isEmpty && !offered ? undefined : "Ask"}
          data-tooltip-key="Enter"
          disabled={isEmpty && !offered}
        >
          <Icons.arrowUp data-icon="inline-only" />
        </button>
      )}
    </form>
  );
});

/** How a context is read out: "Harborview Port Authority · Discovery", or "the quote “…”". */
function contextName(context: AskContext): string {
  return context.kind === "call" ? context.label : `the quote “${context.text}”`;
}
