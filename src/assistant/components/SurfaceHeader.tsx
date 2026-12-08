import { Icons } from "../../icons";

type SurfaceHeaderProps = {
  title: string;
  canStartNew: boolean;
  onNewConversation: () => void;
  onClose: () => void;
};

export function SurfaceHeader({ title, canStartNew, onNewConversation, onClose }: SurfaceHeaderProps) {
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
      <button className="icon-button" type="button" aria-label="Close assistant" title="Close (Esc)" onClick={onClose}>
        <Icons.close data-icon="inline-only" />
      </button>
    </header>
  );
}
