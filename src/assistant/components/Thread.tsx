import { Fragment, useLayoutEffect, useRef, useState } from "react";
import { Icons } from "../../icons";
import { prefersReducedMotion, scrollBehavior } from "../usePrefersReducedMotion";
import type { EvidenceSource, Feedback, Turn } from "../types";
import { whenLabel } from "../whenLabel";
import { TurnView } from "./TurnView";

/** A pause this long between questions reads as "came back later", and gets a divider. */
const RESUME_GAP_MS = 30 * 60 * 1000;

const startOfToday = () => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
};

type ThreadProps = {
  turns: Turn[];
  isOpen: boolean;
  onAsk: (prompt: string, again?: Turn) => void;
  onOpenSource: (turnId: string, moments: EvidenceSource[], index: number) => void;
  onFeedback: (turnId: string, feedback: Feedback | null) => void;
  /** The suggestion waiting in the input, so the latest answer doesn't repeat it as a lone chip. */
  inputSuggestion?: string;
};

/**
 * The scrolling list of turns. A new question is pinned near the top and its
 * answer fills in below it, so Jordan reads from the start without scrolling
 * back up. The latest turn is at least one thread-height tall (CSS, via
 * --thread-h), which is what lets the question reach the top. When the answer
 * runs past the bottom, a "More below" button says so.
 * Deliberately not role="log": that would be a live region and read every chunk.
 */
export function Thread({ turns, isOpen, onAsk, onOpenSource, onFeedback, inputSuggestion }: ThreadProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const last = turns[turns.length - 1];
  const lastId = last?.id;
  const conversationKey = turns[0]?.id;
  const [moreBelow, setMoreBelow] = useState(false);

  // Measured against where the content ends, not the scroll height: the latest turn keeps a screen of room
  // below a short answer while it is written, and being at the end of the words is "the bottom".
  const measureMoreBelow = () => {
    const element = scrollRef.current;
    if (!element) return;
    const turn = element.querySelector<HTMLElement>('.turn[data-latest="true"]');
    // The answer's own last piece (its wrapper can stretch to fill the reserved room).
    const answer = turn?.lastElementChild;
    const end = (answer?.lastElementChild ?? answer)?.getBoundingClientRect().bottom;
    const visibleBottom = element.getBoundingClientRect().bottom - parseFloat(getComputedStyle(element).paddingBottom);
    setMoreBelow(end !== undefined ? end - visibleBottom > 24 : element.scrollHeight - element.scrollTop - element.clientHeight > 24);
  };

  // Keep --thread-h in step with the inner (unpadded) height of the thread.
  useLayoutEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const update = () => {
      const style = getComputedStyle(element);
      const inner = element.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      element.style.setProperty("--thread-h", `${Math.max(0, inner)}px`);
      measureMoreBelow();
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Land on the latest question: glide there after asking; jump there when the assistant opens
  // or another conversation is opened.
  const shown = useRef<{ conversation?: string; turn?: string }>({});
  useLayoutEffect(() => {
    const element = scrollRef.current;
    const turn = element?.querySelector<HTMLElement>('.turn[data-latest="true"]');
    if (!element || !turn || !isOpen) return;
    const previous = shown.current;
    const isNewQuestion =
      previous.conversation === conversationKey && previous.turn !== undefined && previous.turn !== lastId;
    shown.current = { conversation: conversationKey, turn: lastId };
    const top = turn.offsetTop - parseFloat(getComputedStyle(element).paddingTop);
    element.scrollTo({
      top,
      behavior: isNewQuestion ? scrollBehavior(prefersReducedMotion()) : "auto",
    });
  }, [lastId, conversationKey, isOpen]);

  // The answer grows while streaming: re-check whether it now runs past the bottom.
  useLayoutEffect(measureMoreBelow, [last?.text, last?.steps.length, last?.phase, last?.artifact, last?.suggestions]);

  function showMore() {
    const element = scrollRef.current;
    element?.scrollBy({
      top: element.clientHeight * 0.8,
      behavior: scrollBehavior(prefersReducedMotion()),
    });
  }

  return (
    <div className="assistant-thread-wrap">
      <div
        ref={scrollRef}
        className="assistant-thread"
        tabIndex={0}
        aria-label="Conversation"
        onScroll={measureMoreBelow}
        // The finished answer gives back its unused room (CSS transition): re-check "More below" after.
        onTransitionEnd={measureMoreBelow}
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
              <TurnView
                turn={turn}
                isLatest={turn === last}
                inputSuggestion={inputSuggestion}
                onAsk={onAsk}
                onOpenSource={onOpenSource}
                onFeedback={onFeedback}
              />
            </Fragment>
          );
        })}
      </div>
      {moreBelow ? (
        <button className="thread-more" type="button" tabIndex={-1} aria-label="More below" onClick={showMore}>
          <Icons.chevronDown aria-hidden="true" />
          <span className="thread-more-label">More below</span>
        </button>
      ) : null}
    </div>
  );
}
