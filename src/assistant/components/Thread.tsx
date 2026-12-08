import { Fragment, useLayoutEffect, useRef } from "react";
import type { EvidenceSource, Turn } from "../types";
import type { Route } from "../../shell/router";
import { whenLabel } from "./HistoryMenu";
import { TurnView } from "./TurnView";

/** How close to the bottom counts as "following along". */
const FOLLOW_THRESHOLD = 96;

/** A pause this long between questions reads as "came back later", and gets a divider. */
const RESUME_GAP_MS = 30 * 60 * 1000;

const startOfToday = () => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
};

type ThreadProps = {
  turns: Turn[];
  isOpen: boolean;
  onAsk: (prompt: string, askedOn?: Route) => void;
  onOpenSource: (turnId: string, moments: EvidenceSource[], index: number) => void;
};

/**
 * The scrolling list of turns. It follows a streaming answer only while Jordan
 * is already at the bottom, so scrolling up to reread is never interrupted.
 * Deliberately not role="log": that would be a live region and read every chunk.
 */
export function Thread({ turns, isOpen, onAsk, onOpenSource }: ThreadProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const isFollowing = useRef(true);
  const last = turns[turns.length - 1];

  // A new question always jumps to the bottom; opening the panel lands on the latest turn.
  useLayoutEffect(() => {
    isFollowing.current = true;
    const element = scrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [last?.id, isOpen]);

  // While streaming, keep up with new content if Jordan has not scrolled away. Instant on purpose:
  // a smooth scroll emits in-between positions that would read as "Jordan scrolled up". New text
  // already fades in, so the jump is not felt.
  useLayoutEffect(() => {
    const element = scrollRef.current;
    if (!element || !isFollowing.current) return;
    element.scrollTop = element.scrollHeight;
  }, [last?.text, last?.steps.length, last?.phase, last?.artifact, last?.suggestions]);

  return (
    <div
      ref={scrollRef}
      className="assistant-thread"
      tabIndex={0}
      aria-label="Conversation"
      onScroll={(event) => {
        const element = event.currentTarget;
        isFollowing.current = element.scrollHeight - element.scrollTop - element.clientHeight < FOLLOW_THRESHOLD;
      }}
    >
      {turns.map((turn, index) => {
        const previous = turns[index - 1];
        const resumed = previous && turn.startedAt - (previous.endedAt ?? previous.startedAt) > RESUME_GAP_MS;
        // A thread that began before today says when, so the first answer is read as dated.
        const startedBeforeToday = !previous && turn.startedAt < startOfToday();
        return (
          <Fragment key={turn.id}>
            {startedBeforeToday ? (
              <p className="thread-divider">
                <span>{whenLabel(turn.startedAt)}</span>
              </p>
            ) : null}
            {resumed ? (
              <p className="thread-divider">
                <span>Picked up again · {whenLabel(turn.startedAt)}</span>
              </p>
            ) : null}
            <TurnView turn={turn} isLatest={turn === last} onAsk={onAsk} onOpenSource={onOpenSource} />
          </Fragment>
        );
      })}
    </div>
  );
}
