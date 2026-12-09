import { useEffect, useRef, useState } from "react";
import { ASSISTANT_NAME } from "../brand";
import type { Turn } from "../types";

/**
 * The one place the assistant speaks to assistive technology. It announces
 * status changes (thinking, each step, answer ready, stopped), never text chunks.
 * `extra` lets the experience announce its own changes, e.g. "Aria AI minimized".
 */
/** `brief`: the assistant is minimized; the experience announces the answer's end itself (once), so nothing here. */
export function LiveRegion({ turn, extra, brief = false }: { turn: Turn | undefined; extra?: { message: string; key: number }; brief?: boolean }) {
  const [message, setMessage] = useState("");
  const seen = useRef<string | null>(null);
  const frame = useRef(0);

  // Clear, then set on the next frame, so the same words twice in a row are still spoken twice.
  function say(text: string) {
    cancelAnimationFrame(frame.current);
    setMessage("");
    frame.current = requestAnimationFrame(() => setMessage(text));
  }

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const key = turn ? `${turn.id}|${turn.phase}|${turn.steps.length}` : null;

  const seenTurn = useRef<string | null>(null);
  useEffect(() => {
    if (!turn || key === null) return;
    const previous = seen.current;
    const switched = seenTurn.current !== null && seenTurn.current !== turn.id;
    seen.current = key;
    seenTurn.current = turn.id;
    // A different turn that isn't a new question starting (another conversation opened, or the newest
    // question taken back by stopping it) is not news: those changes announce themselves.
    if (switched && turn.phase !== "thinking") return;
    // Do not announce what was already there on mount (a restored conversation).
    if (previous === null && turn.phase !== "thinking") return;
    if (previous === key) return;
    if (brief) return;
    say(announcementFor(turn));
  }, [key]); // `key` captures the parts of `turn` that change the announcement

  useEffect(() => {
    if (extra) say(extra.message);
  }, [extra]);

  return (
    <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
      {message}
    </div>
  );
}

function announcementFor(turn: Turn): string {
  switch (turn.phase) {
    case "thinking":
      return turn.steps.length === 0 ? `${ASSISTANT_NAME} is thinking` : turn.steps[turn.steps.length - 1].label;
    case "streaming":
      return `${ASSISTANT_NAME} is writing the answer`;
    case "done": {
      const artifact = turn.artifact;
      const extra =
        artifact?.kind === "coaching-card"
          ? `, with a coaching card for ${artifact.data.rows.length} skills`
          : artifact?.kind === "call-moments"
            ? `, with ${artifact.data.moments.length} call moments`
            : "";
      const follow = turn.suggestions.length > 0 ? ` ${turn.suggestions.length} suggested follow-ups.` : "";
      return `Answer ready${extra}.${follow}`;
    }
    case "stopped":
      return "Answer stopped.";
    case "failed":
      return "The answer failed. Ask again to retry.";
  }
}
