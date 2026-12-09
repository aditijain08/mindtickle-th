import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Icons } from "../../icons";
import { FEEDBACK_REASONS, type Feedback, type FeedbackReason } from "../types";

type AnswerFeedbackProps = {
  feedback?: Feedback;
  onChange: (feedback: Feedback | null) => void;
  /** Shown under the rating line (e.g. the answer's source list). */
  children?: ReactNode;
};

/**
 * 👍 / 👎 under a finished answer. The chosen thumb fills in; nothing else moves.
 * 👎 records the rating at once and opens a small dialog asking what went wrong
 * (optional). Pressing 👎 again reopens it with what was sent, where the rating
 * can also be removed. A second 👍 withdraws a 👍.
 */
export function AnswerFeedback({ feedback, onChange, children }: AnswerFeedbackProps) {
  const [isAsking, setIsAsking] = useState(false);
  const downRef = useRef<HTMLButtonElement>(null);
  const rating = feedback?.rating;

  function rate(next: "up" | "down") {
    if (next === "down" && rating === "down") {
      setIsAsking(true);
      return;
    }
    if (next === "up" && rating === "up") {
      onChange(null);
      return;
    }
    onChange({ rating: next, at: Date.now() });
    setIsAsking(next === "down");
  }

  function finish(details?: { reasons: FeedbackReason[]; note: string } | "remove") {
    setIsAsking(false);
    if (details === "remove") onChange(null);
    else if (details && (details.reasons.length > 0 || details.note)) {
      onChange({ rating: "down", reasons: details.reasons, note: details.note || undefined, at: Date.now() });
    }
    requestAnimationFrame(() => downRef.current?.focus());
  }

  return (
    <>
      <div className="feedback-buttons" role="group" aria-label="Rate this answer">
        <button
          className="icon-button feedback-button"
          type="button"
          aria-label="Good answer"
          data-tooltip="Good answer"
          aria-pressed={rating === "up"}
          onClick={() => rate("up")}
        >
          <Icons.thumbsUp data-icon="inline-only" />
        </button>
        <button
          ref={downRef}
          className="icon-button feedback-button"
          type="button"
          aria-label="Bad answer"
          data-tooltip={rating === "down" ? "Bad answer (add details)" : "Bad answer"}
          aria-pressed={rating === "down"}
          aria-haspopup="dialog"
          onClick={() => rate("down")}
        >
          <Icons.thumbsDown data-icon="inline-only" />
        </button>
      </div>
      {children}
      {isAsking ? <FeedbackDialog initial={feedback} onDone={finish} /> : null}
    </>
  );
}

type FeedbackDialogProps = {
  initial?: Feedback;
  onDone: (details?: { reasons: FeedbackReason[]; note: string } | "remove") => void;
};

/** A modal <dialog>: the browser traps focus, makes the rest inert and draws the backdrop. */
function FeedbackDialog({ initial, onDone }: FeedbackDialogProps) {
  const [reasons, setReasons] = useState<FeedbackReason[]>(initial?.reasons ?? []);
  const [note, setNote] = useState(initial?.note ?? "");
  const isEdit = !!(initial?.reasons?.length || initial?.note);
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  // Every way out goes through onDone once, including closes the browser makes itself (e.g. a back gesture).
  const doneRef = useRef(false);
  const done: typeof onDone = (details) => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone(details);
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    // No close() on cleanup: unmounting removes it from the top layer anyway, and a close() here would
    // fire onClose (and end the feedback) when React re-runs effects in development.
    if (!dialog.open) dialog.showModal();
    // Start on the first reason (React keeps autoFocus to itself, so the dialog can't see it).
    dialog.querySelector<HTMLElement>(".feedback-reason")?.focus();
  }, []);

  const toggle = (reason: FeedbackReason) =>
    setReasons((current) => (current.includes(reason) ? current.filter((r) => r !== reason) : [...current, reason]));

  return (
    <dialog
      ref={dialogRef}
      className="feedback-dialog"
      aria-labelledby={titleId}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault(); // closes this dialog only; the assistant's Escape rule skips it
        done();
      }}
      onClose={() => done()}
      onClick={(event) => {
        // A click on the backdrop (the dialog element itself, outside its content) closes it.
        if (event.target === event.currentTarget) done();
      }}
    >
      <form
        className="feedback-form"
        onSubmit={(event) => {
          event.preventDefault();
          done({ reasons, note: note.trim() });
        }}
      >
        <div className="feedback-dialog-head">
          <h2 id={titleId} className="feedback-legend">
            What went wrong?
          </h2>
          <button className="icon-button" type="button" aria-label="Close" onClick={() => done()}>
            <Icons.close data-icon="inline-only" />
          </button>
        </div>
        <p className="feedback-sub">Optional. It helps us improve answers.</p>
        <div className="feedback-reasons" role="group" aria-label="Reasons">
          {FEEDBACK_REASONS.map((reason) => (
            <button key={reason} className="feedback-reason" type="button" aria-pressed={reasons.includes(reason)} onClick={() => toggle(reason)}>
              {reasons.includes(reason) ? <Icons.check data-icon="inline-start" aria-hidden="true" /> : null}
              {reason}
            </button>
          ))}
        </div>
        <label className="sr-only" htmlFor={`${titleId}-note`}>
          Anything else
        </label>
        <textarea
          id={`${titleId}-note`}
          className="feedback-note"
          value={note}
          rows={3}
          placeholder="What should the answer have said? (optional)"
          onChange={(event) => setNote(event.target.value)}
        />
        <div className="feedback-actions">
          {isEdit ? (
            <button className="button-link" type="button" onClick={() => done("remove")}>
              Remove rating
            </button>
          ) : null}
          <button className="button-quiet" type="button" onClick={() => done()}>
            {isEdit ? "Cancel" : "Skip"}
          </button>
          <button className="button-primary" type="submit" disabled={reasons.length === 0 && !note.trim()}>
            Send
          </button>
        </div>
      </form>
    </dialog>
  );
}
