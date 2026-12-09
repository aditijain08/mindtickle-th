import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";
import { ASSISTANT_NAME } from "../brand";

export const PANEL_WIDTH = { min: 320, default: 400, max: 640 } as const;
const STORAGE_KEY = "aria.assistant.panelWidth";
const STEP = 16;
const BIG_STEP = 64;
/** The page keeps at least this much room beside the panel. */
const PAGE_MIN = 480;

/** The widest the panel may be right now: its max, or less on a narrow window. */
export function maxPanelWidth(): number {
  const sidebar = document.querySelector<HTMLElement>(".sidebar")?.offsetWidth ?? 0;
  return Math.max(PANEL_WIDTH.min, Math.min(PANEL_WIDTH.max, window.innerWidth - sidebar - PAGE_MIN));
}

export const clampPanelWidth = (width: number, max: number) => Math.round(Math.min(Math.max(width, PANEL_WIDTH.min), max));

export function loadPanelWidth(): number {
  try {
    const saved = Number(localStorage.getItem(STORAGE_KEY));
    return Number.isFinite(saved) && saved > 0 ? saved : PANEL_WIDTH.default;
  } catch {
    return PANEL_WIDTH.default;
  }
}

export function savePanelWidth(width: number) {
  try {
    localStorage.setItem(STORAGE_KEY, String(width));
  } catch {
    // Private mode or full storage: the width just isn't remembered.
  }
}

type PanelResizerProps = {
  /** The width shown now. */
  width: number;
  /** The widest allowed right now (see maxPanelWidth); measured by the parent, not during a drag. */
  max: number;
  onResize: (width: number) => void;
  /** Drag or key sequence finished: save, announce. */
  onCommit: (width: number) => void;
};

/**
 * The panel's left edge. Drag it, or focus it and use ←/→ (Shift for bigger
 * steps), Home/End for the narrowest/widest; double-click resets. It is a
 * focusable window splitter (role="separator" with a value), per the ARIA pattern.
 */
export function PanelResizer({ width, max, onResize, onCommit }: PanelResizerProps) {
  const drag = useRef<{ startX: number; startWidth: number } | null>(null);
  const latest = useRef(width);
  latest.current = width;
  const onCommitRef = useRef(onCommit);
  onCommitRef.current = onCommit;

  // Keys commit after a short pause, so holding an arrow saves once.
  const commitTimer = useRef<number | undefined>(undefined);
  const commitPending = useRef(false);

  // If the panel goes away mid-drag or mid-keys (e.g. the window snaps narrow), finish cleanly:
  // save what was chosen and give the page its cursor and text selection back.
  useEffect(
    () => () => {
      window.clearTimeout(commitTimer.current);
      if (drag.current || commitPending.current) onCommitRef.current(latest.current);
      delete document.documentElement.dataset.resizingPanel;
    },
    [],
  );

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { startX: event.clientX, startWidth: width };
    document.documentElement.dataset.resizingPanel = "true";
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    // The panel is on the right: dragging left widens it.
    onResize(clampPanelWidth(drag.current.startWidth + (drag.current.startX - event.clientX), max));
  }

  function endDrag() {
    if (!drag.current) return;
    drag.current = null;
    delete document.documentElement.dataset.resizingPanel;
    onCommit(latest.current);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? BIG_STEP : STEP;
    let next: number | null = null;
    if (event.key === "ArrowLeft") next = width + step;
    else if (event.key === "ArrowRight") next = width - step;
    else if (event.key === "Home") next = PANEL_WIDTH.min;
    else if (event.key === "End") next = max;
    if (next === null) return;
    event.preventDefault();
    const clamped = clampPanelWidth(next, max);
    onResize(clamped);
    window.clearTimeout(commitTimer.current);
    commitPending.current = true;
    commitTimer.current = window.setTimeout(() => {
      commitPending.current = false;
      onCommit(clamped);
    }, 400);
  }

  return (
    <div
      className="panel-resizer"
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label={`Resize ${ASSISTANT_NAME} panel`}
      aria-controls="assistant-surface"
      aria-valuemin={PANEL_WIDTH.min}
      aria-valuemax={max}
      aria-valuenow={width}
      aria-valuetext={`${width} pixels wide`}
      data-tooltip="Drag to resize · double-click to reset"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onLostPointerCapture={endDrag}
      onKeyDown={onKeyDown}
      onDoubleClick={() => {
        const reset = clampPanelWidth(PANEL_WIDTH.default, max);
        onResize(reset);
        onCommit(reset);
      }}
    />
  );
}
