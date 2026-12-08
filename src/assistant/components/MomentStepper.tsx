import { Icons } from "../../icons";
import { formatShortDate } from "../../shell/format";
import type { ActiveSource } from "../types";
import { accountOf } from "./SourceChip";

type MomentStepperProps = {
  source: ActiveSource;
  onStep: (delta: 1 | -1) => void;
  onClose: () => void;
};

/**
 * Review mode: Jordan walks through the moments an answer cites, one call at a
 * time, without leaving the answer. Lives at the top of the side panel.
 *
 * Focus stays on these buttons while stepping (the call page scrolls but does
 * not take focus when focus is in `.moment-stepper`). The end buttons use
 * aria-disabled, not disabled, so the button just pressed keeps focus.
 */
export function MomentStepper({ source, onStep, onClose }: MomentStepperProps) {
  const { moments, index } = source;
  const moment = moments[index];
  if (!moment) return null;
  const atStart = index === 0;
  const atEnd = index === moments.length - 1;

  return (
    <div className="moment-stepper" role="group" aria-label="Cited moments">
      <div className="moment-stepper-text">
        <span className="moment-stepper-count">Moment {index + 1} of {moments.length}</span>
        <span className="moment-stepper-where">
          {accountOf(moment.callTitle)} · {formatShortDate(moment.date)} · {moment.timestamp}
        </span>
      </div>
      <button
        className="icon-button"
        type="button"
        aria-label="Previous moment"
        aria-disabled={atStart}
        onClick={() => !atStart && onStep(-1)}
      >
        <Icons.chevronLeft data-icon="inline-only" />
      </button>
      <button
        className="icon-button"
        type="button"
        aria-label="Next moment"
        aria-disabled={atEnd}
        onClick={() => !atEnd && onStep(1)}
      >
        <Icons.chevronRight data-icon="inline-only" />
      </button>
      <button className="icon-button" type="button" aria-label="Stop reviewing moments" title="Stop reviewing" onClick={onClose}>
        <Icons.close data-icon="inline-only" />
      </button>
    </div>
  );
}
