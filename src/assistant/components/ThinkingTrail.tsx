import { useEffect, useId, useState, type CSSProperties } from "react";
import { Icons } from "../../icons";
import { formatDate } from "../../shell/format";
import { href } from "../../shell/router";
import { reviewableCalls } from "../citations";
import type { Step, Turn } from "../types";

/** "Reviewing 6 discovery calls" is the step that can list the calls it covers. */
const REVIEW_STEP = /^Reviewing \d+ discovery calls$/;

/**
 * The wait, made visible. While thinking, each status is a step: done steps get
 * a check, the current one is lit. When the answer starts, the trail folds into
 * one line ("Thought for 3.2s · 3 steps") that Jordan can open again.
 */
export function ThinkingTrail({ turn }: { turn: Turn }) {
  const isThinking = turn.phase === "thinking";
  const [isExpanded, setIsExpanded] = useState(false);
  const listId = useId();
  const elapsed = useElapsed(turn.startedAt, isThinking);

  if (isThinking) {
    return (
      <div className="thinking" data-state="active">
        <p className="thinking-head">
          <span className="thinking-pulse" aria-hidden="true" />
          <span>Thinking</span>
          <span className="thinking-time" aria-hidden="true">{formatSeconds(elapsed)}</span>
        </p>
        <StepList steps={turn.steps} isLive />
      </div>
    );
  }

  // Before any text (stopped or failed early) there is nothing to fold away.
  const end = turn.firstTextAt ?? turn.endedAt ?? turn.startedAt;
  const seconds = formatSeconds(end - turn.startedAt);
  const summary =
    turn.firstTextAt === undefined && turn.phase === "stopped"
      ? `Stopped after ${seconds}`
      : turn.firstTextAt === undefined && turn.phase === "failed"
        ? `Failed after ${seconds}`
        : `Thought for ${seconds}`;

  if (turn.steps.length === 0) return <p className="thinking thinking-summary-static">{summary}</p>;

  return (
    <div className="thinking" data-state="folded">
      <button
        className="thinking-toggle"
        type="button"
        aria-expanded={isExpanded}
        aria-controls={listId}
        onClick={() => setIsExpanded((open) => !open)}
      >
        <span>{summary} · {turn.steps.length} {turn.steps.length === 1 ? "step" : "steps"}</span>
        <Icons.chevronDown data-icon="inline-end" className="thinking-chevron" aria-hidden="true" />
      </button>
      <div id={listId} hidden={!isExpanded}>
        <StepList steps={turn.steps} isLive={false} />
      </div>
    </div>
  );
}

function StepList({ steps, isLive }: { steps: Step[]; isLive: boolean }) {
  if (steps.length === 0) return null;
  return (
    <ol className="steps">
      {steps.map((step, index) => {
        const isActive = isLive && index === steps.length - 1;
        return (
          <li key={`${index}-${step.label}`} className="step" data-state={isActive ? "active" : "done"}>
            <span className="step-icon" aria-hidden="true">
              {isActive ? <span className="step-dot" /> : <Icons.check data-icon="inline-only" />}
            </span>
            <span className="step-label">{step.label}</span>
            {REVIEW_STEP.test(step.label) ? <ReviewedCalls /> : null}
          </li>
        );
      })}
    </ol>
  );
}

/** The calls the review covered, as links. These are Marcus's real calls, nothing invented. */
function ReviewedCalls() {
  return (
    <ul className="reviewed-calls" aria-label="Calls reviewed">
      {reviewableCalls().map((call, index) => (
        <li key={call.id} style={{ "--i": index } as CSSProperties}>
          <a href={href({ name: "call", id: call.id })}>
            <span className="reviewed-call-title" data-truncate>{call.title}</span>
            <time dateTime={call.date}>{formatDate(call.date)}</time>
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Milliseconds since `start`, ticking while `running`. */
function useElapsed(start: number, running: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(timer);
  }, [running]);
  return Math.max(0, now - start);
}

function formatSeconds(milliseconds: number): string {
  return `${(milliseconds / 1000).toFixed(1)}s`;
}
