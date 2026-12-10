import { useRef, type PointerEvent, type RefObject } from "react";

export type SheetStop = "full" | "half" | "collapsed";

/** Movement under this is a tap (the handle's click still toggles), not a drag. */
const DRAG_THRESHOLD = 6;
/** Released faster than this (px/ms), the gesture is a flick: it goes one stop on in its direction. */
const FLICK_SPEED = 0.5;

/**
 * Drag the bottom sheet by its handle or header: it follows the finger, then settles at the nearest stop
 * (full, half, or put away) once let go. A quick flick goes one stop on from where it started, in its
 * direction (never two: a fast swipe down from full lands on half), so a short swipe up expands and a short
 * swipe down steps down. The stops match the CSS heights (92dvh and 48dvh).
 */
export function useSheetDrag({
  rootRef,
  enabled,
  canBeFull,
  onSettle,
}: {
  rootRef: RefObject<HTMLElement | null>;
  enabled: boolean;
  /** Full height is only for a conversation; the suggestions sheet is half or nothing. */
  canBeFull: boolean;
  onSettle: (stop: SheetStop) => void;
}) {
  const drag = useRef<{ id: number; startY: number; startH: number; lastY: number; lastT: number; velocity: number; moved: boolean } | null>(null);
  const dragged = useRef(false);

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    if (!enabled || !event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) return;
    const target = event.target as Element;
    if (!target.closest(".sheet-handle, .assistant-header")) return;
    if (target.closest("button:not(.sheet-handle), a, input, textarea")) return;
    const root = rootRef.current;
    if (!root) return;
    dragged.current = false;
    drag.current = {
      id: event.pointerId,
      startY: event.clientY,
      startH: root.getBoundingClientRect().height,
      lastY: event.clientY,
      lastT: event.timeStamp,
      velocity: 0,
      moved: false,
    };
    // Followed on the window: a swipe up leaves the sheet at once, before it is a drag.
    const move = (moveEvent: globalThis.PointerEvent) => onPointerMove(moveEvent);
    const end = (endEvent: globalThis.PointerEvent) => {
      if (endEvent.pointerId !== event.pointerId) return;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      onPointerEnd(endEvent);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  }

  function onPointerMove(event: globalThis.PointerEvent) {
    const state = drag.current;
    const root = rootRef.current;
    if (!state || !root || event.pointerId !== state.id) return;
    const dy = event.clientY - state.startY;
    if (!state.moved) {
      if (Math.abs(dy) < DRAG_THRESHOLD) return;
      state.moved = true;
      root.dataset.dragging = "true";
    }
    const max = window.innerHeight * (canBeFull ? 0.92 : 0.48);
    let height = state.startH - dy;
    if (height > max) height = max + (height - max) * 0.2; // resists past the top stop
    root.style.height = `${Math.max(0, height)}px`;
    const dt = Math.max(1, event.timeStamp - state.lastT);
    // Smoothed, so one jittery last frame doesn't decide the flick.
    state.velocity = state.velocity * 0.6 + ((event.clientY - state.lastY) / dt) * 0.4;
    state.lastY = event.clientY;
    state.lastT = event.timeStamp;
  }

  function onPointerEnd(event: globalThis.PointerEvent) {
    const state = drag.current;
    const root = rootRef.current;
    if (!state || event.pointerId !== state.id) return;
    drag.current = null;
    if (!state.moved || !root) return;
    dragged.current = true;
    const height = root.getBoundingClientRect().height;
    const stops: [SheetStop, number][] = [
      ["collapsed", 0],
      ["half", window.innerHeight * 0.48],
      ...(canBeFull ? ([["full", window.innerHeight * 0.92]] as [SheetStop, number][]) : []),
    ];
    const nearest = (to: number) =>
      stops.reduce((best, candidate, index) => (Math.abs(candidate[1] - to) < Math.abs(stops[best][1] - to) ? index : best), 0);
    // A cancelled gesture (the browser took it over) settles where it is, without a flick.
    const flick = event.type === "pointercancel" || Math.abs(state.velocity) < FLICK_SPEED ? 0 : Math.sign(-state.velocity);
    const index = flick
      ? Math.min(stops.length - 1, Math.max(0, nearest(state.startH) + flick))
      : nearest(height);
    const [stop] = stops[index];
    // Hand the height back to the CSS in the same frame as the new stop, so it glides from the finger to it.
    root.style.removeProperty("height");
    delete root.dataset.dragging;
    onSettle(stop);
  }

  return {
    handlers: { onPointerDown },
    /** True once for the click that ends a drag, so the handle doesn't also toggle. */
    consumeDrag() {
      const was = dragged.current;
      dragged.current = false;
      return was;
    },
  };
}
