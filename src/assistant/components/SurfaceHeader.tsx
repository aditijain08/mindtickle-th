import { Icons } from "../../icons";
import { ASSISTANT_NAME } from "../brand";
import type { Form } from "../types";

type SurfaceHeaderProps = {
  title: string;
  form: Form;
  /** The conversation (or the zero state), or the list of all conversations. */
  view: "thread" | "list";
  /** There are conversations to go back to: shows the ← button. */
  hasConversations: boolean;
  canStartNew: boolean;
  onShowList: () => void;
  onNewConversation: () => void;
  /** Inline ⇄ panel. One button whose label flips, so focus stays on it when the form changes. */
  onToggleForm: () => void;
  /** Minimize to the input (the conversation is kept). Not offered in the side panel: it docks back to floating, or is resized. */
  onClose: () => void;
};

export function SurfaceHeader({
  title, form, view, hasConversations, canStartNew, onShowList, onNewConversation, onToggleForm, onClose,
}: SurfaceHeaderProps) {
  const isPanel = form === "panel";
  return (
    <header className="assistant-header">
      {view === "list" ? null : hasConversations ? (
        <button className="icon-button assistant-back" type="button" aria-label="All conversations" data-tooltip="All conversations" onClick={onShowList}>
          <Icons.arrowLeft data-icon="inline-only" />
        </button>
      ) : (
        <Icons.sparkles data-icon="inline-start" className="assistant-mark" aria-hidden="true" />
      )}
      <h2 className="assistant-title" id="assistant-title" tabIndex={-1}>{title}</h2>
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
        <button className="icon-button" type="button" aria-label={`Minimize ${ASSISTANT_NAME}`} data-tooltip="Minimize" data-tooltip-key="Esc" onClick={onClose}>
          <Icons.minimize data-icon="inline-only" />
        </button>
      )}
    </header>
  );
}
