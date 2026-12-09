import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Icons } from "../../icons";
import { FEEDBACK_REASONS, type Feedback, type FeedbackReason } from "../types";

type AnswerFeedbackProps = {
  feedback?: Feedback;
  onChange: (feedback: Feedback | null) => void;
  /** Shown under the rating line, above the form (e.g. the answer's source list). */
  children?: ReactNode;
};

/**
 * 👍 / 👎 under a finished answer. 👎 opens an optional "what went wrong" form
 * (reasons and a note); Send or Skip closes it, Esc skips, and focus returns to
 * 👎. Pressing 👎 again reopens the form with what was sent, where the rating
 * can also be removed. A second 👍 withdraws a 👍 (it carries no details).
 */
export function AnswerFeedback({ feedback, onChange, children }: AnswerFeedbackProps) {
  const [isAsking, setIsAsking] = useState(false);
  const downRef = useRef<HTMLButtonElement>(null);
  const rating = feedback?.rating;

  function rate(next: "up" | "down") {
    if (next === "down" && rating === "down") {
      setIsAsking((open) => !open);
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
          title="Good answer"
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
          title="Bad answer"
          aria-pressed={rating === "down"}
          aria-expanded={rating === "down" ? isAsking : undefined}
          onClick={() => rate("down")}
        >
          <Icons.thumbsDown data-icon="inline-only" />
        </button>
        {rating && !isAsking ? (
          <span className="feedback-thanks">
            {rating === "up" ? "Thanks for the feedback." : feedback?.reasons?.length || feedback?.note ? "Thanks. We'll use this to improve answers." : "Thanks for the feedback."}
          </span>
        ) : null}
      </div>
      {children}
      {isAsking ? <FeedbackForm initial={feedback} onDone={finish} /> : null}
    </>
  );
}

type FeedbackFormProps = {
  initial?: Feedback;
  onDone: (details?: { reasons: FeedbackReason[]; note: string } | "remove") => void;
};

function FeedbackForm({ initial, onDone }: FeedbackFormProps) {
  const [reasons, setReasons] = useState<FeedbackReason[]>(initial?.reasons ?? []);
  const [note, setNote] = useState(initial?.note ?? "");
  const isEdit = !!(initial?.reasons?.length || initial?.note);
  const legendId = useId();
  const firstRef = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => firstRef.current?.focus(), []);

  const toggle = (reason: FeedbackReason) =>
    setReasons((current) => (current.includes(reason) ? current.filter((r) => r !== reason) : [...current, reason]));

  return (
    <form
      className="feedback-form"
      aria-labelledby={legendId}
      onSubmit={(event) => {
        event.preventDefault();
        onDone({ reasons, note: note.trim() });
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault(); // handled here, so the assistant's Escape rule skips it
        onDone();
      }}
    >
      <p className="feedback-legend" id={legendId}>
        What went wrong? <span>Optional</span>
      </p>
      <div className="feedback-reasons">
        {FEEDBACK_REASONS.map((reason, index) => (
          <button
            key={reason}
            ref={index === 0 ? firstRef : undefined}
            className="feedback-reason"
            type="button"
            aria-pressed={reasons.includes(reason)}
            onClick={() => toggle(reason)}
          >
            {reasons.includes(reason) ? <Icons.check data-icon="inline-start" aria-hidden="true" /> : null}
            {reason}
          </button>
        ))}
      </div>
      <label className="sr-only" htmlFor={`${legendId}-note`}>
        Anything else
      </label>
      <input
        id={`${legendId}-note`}
        className="feedback-note"
        value={note}
        placeholder="Anything else? (optional)"
        autoComplete="off"
        onChange={(event) => setNote(event.target.value)}
      />
      <div className="feedback-actions">
        <button className="button-link" type="button" onClick={() => onDone("remove")}>
          Remove rating
        </button>
        <button className="button-quiet" type="button" onClick={() => onDone()}>
          {isEdit ? "Cancel" : "Skip"}
        </button>
        <button className="button-primary" type="submit" disabled={reasons.length === 0 && !note.trim()}>
          Send
        </button>
      </div>
    </form>
  );
}
