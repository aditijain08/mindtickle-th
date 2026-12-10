import { Icons } from "../../icons";
import { ASSISTANT_NAME } from "../brand";
import type { Form } from "../types";

type SurfaceHeaderProps = {
  title: string;
  form: Form;
  /** There are conversations: the history button is offered. */
  hasConversations: boolean;
  historyOpen: boolean;
  /** Something new in another conversation: an answer coming in ("live") or finished unseen ("unread"). */
  historyDot?: "live" | "unread";
  canStartNew: boolean;
  onToggleHistory: () => void;
  onNewConversation: () => void;
  /** Inline ⇄ panel. One button whose label flips, so focus stays on it when the form changes. */
  onToggleForm: () => void;
  /** Minimize to the input (the conversation is kept). Not offered in the side panel: it docks back to floating, or is resized. */
  onClose: () => void;
};

export function SurfaceHeader({
  title, form, hasConversations, historyOpen, historyDot, canStartNew, onToggleHistory, onNewConversation, onToggleForm, onClose,
}: SurfaceHeaderProps) {
  const isPanel = form === "panel";
  const dotLabel = historyDot === "unread" ? ", a new answer" : historyDot === "live" ? ", an answer in progress" : "";
  return (
    <header className="assistant-header">
      <Icons.sparkles data-icon="inline-start" className="assistant-mark" aria-hidden="true" />
      <h2 className="assistant-title" id="assistant-title" data-truncate tabIndex={-1}>{title}</h2>
      {hasConversations ? (
        <button
          id="assistant-history-button"
          className="icon-button history-button"
          type="button"
          aria-label={`Conversation history${dotLabel}`}
          aria-expanded={historyOpen}
          aria-controls={historyOpen ? "assistant-history" : undefined}
          data-tooltip="Conversation history"
          data-dot={historyDot}
          onClick={onToggleHistory}
        >
          <Icons.history data-icon="inline-only" />
        </button>
      ) : null}
      <button
        className="icon-button"
        type="button"
        aria-label="New conversation"
        data-tooltip="New conversation"
        disabled={!canStartNew}
        onClick={onNewConversation}
      >
        <Icons.newChat data-icon="inline-only" />
      </button>
      <button
        className="icon-button form-toggle"
        type="button"
        aria-label={isPanel ? "Return to floating" : "Open beside the page"}
        data-tooltip={isPanel ? "Return to floating" : "Open beside the page"}
        onClick={onToggleForm}
      >
        {isPanel ? <Icons.panelBottom data-icon="inline-only" /> : <Icons.panelRight data-icon="inline-only" />}
      </button>
      {isPanel ? null : (
        <button className="icon-button minimize-button" type="button" aria-label={`Minimize ${ASSISTANT_NAME}`} data-tooltip="Minimize" data-tooltip-key="Esc" onClick={onClose}>
          <Icons.minimize data-icon="inline-only" />
        </button>
      )}
    </header>
  );
}
