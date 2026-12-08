import { Icons } from "../../icons";
import type { Form } from "../types";

type SurfaceHeaderProps = {
  title: string;
  form: Form;
  canStartNew: boolean;
  onNewConversation: () => void;
  /** Inline ⇄ panel. One button whose label flips, so focus stays on it when the form changes. */
  onToggleForm: () => void;
  onClose: () => void;
};

export function SurfaceHeader({ title, form, canStartNew, onNewConversation, onToggleForm, onClose }: SurfaceHeaderProps) {
  const isPanel = form === "panel";
  return (
    <header className="assistant-header">
      <Icons.sparkles data-icon="inline-start" className="assistant-mark" aria-hidden="true" />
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
