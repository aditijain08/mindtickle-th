import { Icons } from "../../icons";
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
  /** From the list, back to the conversation (or the zero state) without choosing. */
  onBack: () => void;
  onNewConversation: () => void;
  /** Inline ⇄ panel. One button whose label flips, so focus stays on it when the form changes. */
  onToggleForm: () => void;
  onClose: () => void;
};

export function SurfaceHeader({
  title, form, view, hasConversations, canStartNew, onShowList, onBack, onNewConversation, onToggleForm, onClose,
}: SurfaceHeaderProps) {
  const isPanel = form === "panel";
  return (
    <header className="assistant-header">
      {view === "list" ? (
        <button className="icon-button assistant-back" type="button" aria-label="Back" title="Back" onClick={onBack}>
          <Icons.arrowLeft data-icon="inline-only" />
        </button>
      ) : hasConversations ? (
        <button className="icon-button assistant-back" type="button" aria-label="All conversations" title="All conversations" onClick={onShowList}>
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
        title="New conversation"
        disabled={!canStartNew}
        onClick={onNewConversation}
      >
        <Icons.newChat data-icon="inline-only" />
      </button>
      <button
        className="icon-button form-toggle"
        type="button"
        aria-label={isPanel ? "Return to floating" : "Open beside the page"}
        title={isPanel ? "Return to floating" : "Open beside the page"}
        onClick={onToggleForm}
      >
        {isPanel ? <Icons.panelBottom data-icon="inline-only" /> : <Icons.panelRight data-icon="inline-only" />}
      </button>
      <button className="icon-button" type="button" aria-label="Close assistant" title="Close" onClick={onClose}>
        <Icons.close data-icon="inline-only" />
      </button>
    </header>
  );
}
