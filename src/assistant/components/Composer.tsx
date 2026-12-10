import { forwardRef, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useDictation, type DictationEvent } from "../useDictation";
import { Icons } from "../../icons";
import { ASSISTANT_NAME } from "../brand";
import type { AskContext } from "../types";
import { isTouch } from "../touch";

type ComposerProps = {
  isOpen: boolean;
  isLive: boolean;
  /** There is a current conversation (Enter on the empty, collapsed input brings it back). */
  hasConversation: boolean;
  /** On touch: the tap that opens the pill also types (raises the keyboard), because there is nothing to pick from. */
  keyboardOnOpen: boolean;
  /** The collapsed hint for this page, e.g. "Ask Aria AI about this call". */
  hint: string;
  /** Collapsed only: an answer under way, or finished and not yet read. Replaces the hint. */
  status?: { kind: "answering" | "ready" | "failed"; text: string };
  /** A suggested question waiting in the empty input: Enter or send asks it; Tab, → or a click types it in to edit. */
  suggestion?: string;
  /** Text Jordan selected to ask about: shown as a chip above the input until the question is asked. */
  quote: Extract<AskContext, { kind: "quote" }> | null;
  /** Text to put back in the input (a question taken back by stopping); a new key each time. */
  restore?: { text: string; key: number };
  onRemoveQuote: () => void;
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
export const Composer = forwardRef<HTMLTextAreaElement, ComposerProps>(function Composer(
  { isOpen, isLive, hasConversation, keyboardOnOpen, hint, status, suggestion, quote, onRemoveQuote, restore, onAsk, onStop, onOpen, onAnnounce },
  inputRef,
) {
  const [draft, setDraft] = useState("");
  const isEmpty = !draft.trim();
  const clickOpened = useRef(false);
  /** One use: the focus that the opening tap on touch brings is let go (no keyboard). */
  const blurOpeningFocus = useRef(false);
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
    const input = document.getElementById("assistant-prompt") as HTMLTextAreaElement | null;
    const active = document.activeElement;
    const stayedHere = !active || active === document.body || !!input?.form?.contains(active) || !!active.closest(".composer-context");
    if (!stayedHere || isTouch()) return; // spoken, not typed: no on-screen keyboard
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

  // A question taken back by stopping returns to the input, caret at the end, ready to edit or resend.
  useEffect(() => {
    if (!restore) return;
    // Anything typed while it was thinking is kept, after the question.
    const typed = (document.getElementById("assistant-prompt") as HTMLTextAreaElement | null)?.value.trim() ?? "";
    const text = typed ? `${restore.text} ${typed}` : restore.text;
    setDraft(text);
    const input = document.getElementById("assistant-prompt") as HTMLTextAreaElement | null;
    // On touch the keyboard waits for a tap on the input (the question is there, ready to send or edit).
    if (isTouch()) return;
    requestAnimationFrame(() => {
      input?.focus({ preventScroll: true });
      input?.setSelectionRange(text.length, text.length);
    });
  }, [restore]);

  // A note about voice clears by itself, when Jordan types, or from its × (or Esc).
  useEffect(() => {
    if (!voiceNote) return;
    const timer = window.setTimeout(() => setVoiceNote(null), 8000);
    return () => window.clearTimeout(timer);
  }, [voiceNote]);

  // The box fits its text (or its placeholder), up to three lines, then scrolls inside: nothing is cut off.
  // Measured here on every browser (CSS field-sizing ignores the placeholder on some, e.g. iOS), after each
  // render and again whenever its width changes (the pill widens as it opens, after this render).
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fit = () => {
    const element = textareaRef.current;
    if (!element) return;
    element.style.height = "auto";
    // Empty, it fits its placeholder (a suggestion can wrap): measured with the placeholder as its text.
    const empty = !element.value && !!element.placeholder;
    if (empty) element.value = element.placeholder;
    const height = element.scrollHeight;
    if (empty) element.value = "";
    element.style.height = `${height}px`; // max-height (CSS) caps it at three lines
  };
  useLayoutEffect(fit);
  useEffect(() => {
    const element = textareaRef.current;
    if (!element) return;
    let width = element.clientWidth;
    const observer = new ResizeObserver(() => {
      if (element.clientWidth === width) return; // only a new width can change the wrapping
      width = element.clientWidth;
      fit();
    });
    observer.observe(element);
    void document.fonts?.ready.then(fit); // the web font can wrap differently from the fallback
    // On a phone it is one line (cut off with …) until it is typed in: refit as focus comes and goes.
    const refit = () => requestAnimationFrame(fit);
    element.addEventListener("focus", refit);
    element.addEventListener("blur", refit);
    return () => {
      observer.disconnect();
      element.removeEventListener("focus", refit);
      element.removeEventListener("blur", refit);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- fit reads the element, not props

  const placeholder = dictation.isListening ? "Listening…" : isOpen ? suggestion ?? `Ask ${ASSISTANT_NAME} anything` : status?.text ?? hint;

  // Esc stops listening, or closes the voice note, and nothing else (from the input or the chip above it);
  // preventDefault tells the assistant's Escape rule to skip it.
  function onEscape(event: KeyboardEvent) {
    if (event.key !== "Escape") return;
    if (dictation.isListening) {
      event.preventDefault();
      dictation.stop();
    } else if (voiceNote) {
      event.preventDefault();
      dismissVoiceNote();
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const prompt = draft.trim() || offered;
    if (!prompt) return;
    // Sent mid-dictation: drop the words still arriving, or they'd refill the input.
    dictation.cancel();
    onAsk(prompt);
    setDraft("");
  }

  const showContext = isOpen && !!quote;
  const describedBy = offered || (isOpen && quote) || (hasConversation && !isOpen) ? "assistant-prompt-hint" : undefined;
  const hintText = [
    quote ? `About the quote “${quote.text}”.` : "",
    offered ? `Suggested: ${offered}. Press Enter to ask it, or Tab to edit it first.` : "",
    !isOpen && hasConversation ? (status?.kind === "ready" ? "Press Enter to read it." : "Press Enter to show the conversation.") : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      {showContext ? (
        <div className="composer-context" role="group" aria-label="Question about" onKeyDown={onEscape}>
          {quote ? (
            <span className="context-chip" data-kind="quote">
              <Icons.transcript aria-hidden="true" />
              <span className="context-chip-label" data-truncate>“{quote.text}”</span>
              <span className="context-chip-meta">{quote.label}</span>
              <button
                className="context-chip-remove"
                type="button"
                aria-label={`Remove the quote “${quote.text}” from the question`}
                data-tooltip="Remove quote"
                onClick={() => {
                  onRemoveQuote();
                  if (!isTouch()) document.getElementById("assistant-prompt")?.focus({ preventScroll: true });
                }}
              >
                <Icons.close aria-hidden="true" />
              </button>
            </span>
          ) : null}
        </div>
      ) : null}
    <form
      className="assistant-composer"
      data-listening={dictation.isListening || undefined}
      data-has-draft={!isEmpty || undefined}
      data-offered={offered ? true : undefined}
      data-status={!isOpen ? status?.kind : undefined}
      onSubmit={submit}
      onKeyDown={onEscape}
    >
      {/* The mark is the closed pill's (it says this is Aria AI); open, the input is just for typing. */}
      {!isOpen ? (
        <span className="composer-mark-wrap" data-dot={status?.kind === "ready" || status?.kind === "failed" ? status.kind : undefined}>
          {status?.kind === "answering" ? (
            <span className="composer-pulse" aria-hidden="true" />
          ) : (
            <Icons.sparkles className="composer-mark" aria-hidden="true" />
          )}
        </span>
      ) : null}
      <label className="sr-only" htmlFor="assistant-prompt">
        Ask {ASSISTANT_NAME}
      </label>
      <textarea
        id="assistant-prompt"
        ref={(element) => {
          textareaRef.current = element;
          if (typeof inputRef === "function") inputRef(element);
          else if (inputRef) inputRef.current = element;
        }}
        rows={1}
        value={draft}
        autoComplete="off"
        // On a phone the keyboard's Enter key starts a new line (send is the button); with a hardware keyboard it asks.
        enterKeyHint={isTouch() ? "enter" : "send"}
        // On touch, the closed pill is a button in effect: tapping it opens (or asks) and must not raise the
        // keyboard, which some phones do even when the tap's default is prevented. Read-only fields get none.
        readOnly={!isOpen && !keyboardOnOpen && isTouch()}
        placeholder={placeholder}
        onChange={(event) => {
          // Typing takes over from dictation, so later words can't overwrite the edit.
          dictation.cancel();
          setDraft(event.target.value);
          setVoiceNote(null);
        }}
        onFocus={(event) => {
          // Focused by the tap that opened the pill (see readOnly): let go, so the next tap is the one that types.
          if (blurOpeningFocus.current) {
            blurOpeningFocus.current = false;
            event.currentTarget.blur();
          }
          onOpen("focus");
        }}
        onPointerDown={(event) => {
          clickOpened.current = !isOpen;
          blurOpeningFocus.current = !isOpen && !keyboardOnOpen && event.pointerType !== "mouse" && isTouch();
          onOpen("click");
        }}
        onTouchEnd={(event) => {
          // On touch, the tap that opens the pill only shows the conversation: no keyboard over the answer.
          // A tap on the open input is the one that types.
          if (!clickOpened.current) return;
          // The sheet grows under the finger as it opens, so the browser's own tap would land elsewhere:
          // cancel it, and (with nothing to pick from) focus here, still within the tap so the keyboard comes up.
          event.preventDefault();
          if (keyboardOnOpen) event.currentTarget.focus({ preventScroll: true });
        }}
        onClick={(event) => {
          // Clicking into a waiting suggestion makes it editable, all selected: type to replace it, or edit it.
          // (Sending it as is: Enter, or the send button.) On click, after the caret is placed, so the selection holds.
          // Not on the click that opened the assistant: that one just shows the suggestion.
          if (!offered || clickOpened.current) return;
          const input = event.currentTarget;
          setDraft(offered);
          // On touch, a selection shows handles over it: the caret goes to the end instead, ready to edit.
          requestAnimationFrame(() => (isTouch() ? input.setSelectionRange(offered.length, offered.length) : input.select()));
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
            return;
          }
          // Enter asks; Shift+Enter starts a new line (the box grows to three lines, then scrolls).
          // On touch, Enter is always a new line: the send button asks.
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing && !isTouch()) {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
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
        // Keyed apart from the send button: stopping puts the question back in the input, and a reused element
        // would turn into the submit button before this click's default action, sending the question again.
        <button
          key="stop"
          className="icon-button primary"
          type="button"
          aria-label="Stop answer"
          data-tooltip="Stop answer"
          data-tooltip-key="Esc"
          onClick={(event) => {
            event.preventDefault();
            onStop();
          }}
        >
          <Icons.stop data-icon="inline-only" className="stop-icon" />
        </button>
      ) : (
        <button
          key="send"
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
    </>
  );
});

