import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { isTouch } from "../touch";

type Shown = { text: string; key?: string; target: HTMLElement; truncated?: boolean };

/** Where tooltips are offered: the assistant and the selection menu. */
const SCOPE = ".assistant, .selection-ask";
const HOVER_DELAY = 450;
/** Moving between buttons soon after one showed: the next shows at once, like a toolbar. */
const WARM_FOR = 400;
/** Touch: a press held this long shows the tooltip (they never show by themselves on a phone). */
const LONG_PRESS = 500;
/** How long a long-press tooltip stays once the finger lifts (or until the next tap). */
const LONG_PRESS_LINGER = 2000;

/**
 * One tooltip for every assistant control with `data-tooltip` (and an optional
 * `data-tooltip-key`, e.g. "Esc"). It shows after a short hover, or at once on
 * keyboard focus, and hides on Escape, a press, scroll or moving away.
 *
 * Text cut off with an ellipsis (marked `data-truncate`) shows its whole text the
 * same way, only while it is actually cut off: on hover over it, or when the
 * keyboard reaches the control it sits in.
 *
 * On touch there is no hover, and focus moves as a side effect of tapping, so neither shows a tooltip there:
 * pressing and holding a control does, and it stays a moment after the finger lifts.
 *
 * Every control already has an aria-label with the same words, and truncated text
 * is whole in the DOM, so the tooltip is hidden from assistive technology rather
 * than read twice.
 */
export function Tooltips() {
  const [shown, setShown] = useState<Shown | null>(null);
  const shownRef = useRef<Shown | null>(null);
  shownRef.current = shown;

  useEffect(() => {
    let timer: number | undefined;
    let lastHiddenAt = 0;
    const isCut = (element: HTMLElement) => element.scrollWidth > element.clientWidth + 1;
    const targetOf = (node: EventTarget | null) => {
      const element = node instanceof Element ? node.closest<HTMLElement>("[data-tooltip], [data-truncate]") : null;
      if (!element || !element.closest(SCOPE)) return null;
      if (element.dataset.truncate !== undefined) {
        if (isCut(element)) return element;
        // Whole text: the control it sits in may have a tooltip of its own ("Open the call").
        const control = element.parentElement?.closest<HTMLElement>("[data-tooltip]");
        return control && control.closest(SCOPE) && control.dataset.tooltip ? control : null;
      }
      return element.dataset.tooltip ? element : null;
    };
    // A focused control without its own tooltip offers the cut-off text inside it (a conversation's title).
    const cutInside = (node: EventTarget | null) => {
      const element = node instanceof Element ? node.querySelector<HTMLElement>("[data-truncate]") : null;
      return element && element.closest(SCOPE) && isCut(element) ? element : null;
    };
    const show = (target: HTMLElement) =>
      target.dataset.truncate !== undefined
        ? setShown({ text: target.textContent ?? "", target, truncated: true })
        : setShown({ text: target.dataset.tooltip!, key: target.dataset.tooltipKey, target });
    const hide = () => {
      window.clearTimeout(timer);
      if (shownRef.current) lastHiddenAt = Date.now();
      setShown(null);
    };

    const onPointerOver = (event: PointerEvent) => {
      if (event.pointerType === "touch" || isTouch()) return; // no hover on a touch screen (long press instead)
      const target = targetOf(event.target);
      if (!target || target === shownRef.current?.target) return;
      window.clearTimeout(timer);
      const warm = shownRef.current || Date.now() - lastHiddenAt < WARM_FOR;
      if (warm) show(target);
      else timer = window.setTimeout(() => show(target), HOVER_DELAY);
    };
    const onPointerOut = (event: PointerEvent) => {
      // The element showing (or about to show) a tooltip: leaving it hides that tooltip.
      const from = shownRef.current?.target ?? targetOf(event.target);
      if (!from || !(event.target instanceof Node) || !from.contains(event.target)) return;
      if (event.relatedTarget instanceof Node && from.contains(event.relatedTarget)) return;
      hide();
    };
    const onFocusIn = (event: FocusEvent) => {
      if (isTouch()) return;
      if (!(event.target instanceof HTMLElement) || !event.target.matches(":focus-visible")) return;
      // Cut-off text inside the control first: its whole text is what the keyboard can't otherwise see.
      const target = cutInside(event.target) ?? targetOf(event.target);
      if (target) show(target);
    };
    // Touch: press and hold. Moving (a scroll or a drag) or lifting early cancels it.
    let press: { id: number; x: number; y: number; target: HTMLElement } | null = null;
    let linger: number | undefined;
    let longPressed = false;
    const onTouchDown = (event: PointerEvent) => {
      if (event.pointerType !== "touch") return;
      const target = targetOf(event.target);
      if (!target) return;
      press = { id: event.pointerId, x: event.clientX, y: event.clientY, target };
      longPressed = false;
      window.clearTimeout(linger);
      timer = window.setTimeout(() => {
        if (!press) return;
        longPressed = true;
        show(press.target);
      }, LONG_PRESS);
    };
    const onTouchMove = (event: PointerEvent) => {
      if (!press || event.pointerId !== press.id) return;
      if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > 10) {
        press = null;
        window.clearTimeout(timer);
      }
    };
    const onTouchUp = (event: PointerEvent) => {
      if (!press || event.pointerId !== press.id) return;
      press = null;
      window.clearTimeout(timer);
      if (longPressed) linger = window.setTimeout(hide, LONG_PRESS_LINGER);
    };
    // A long press is for reading the tooltip: it doesn't also press the button, or open the browser's menu.
    const onClick = (event: MouseEvent) => {
      if (!longPressed) return;
      longPressed = false;
      event.preventDefault();
      event.stopPropagation();
    };
    const onContextMenu = (event: Event) => {
      if (targetOf(event.target) && isTouch()) event.preventDefault();
    };

    // Escape closes only the tooltip when one is showing (WCAG 1.4.13), not the assistant behind it.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !shownRef.current) return;
      event.stopPropagation();
      hide();
    };

    document.addEventListener("pointerover", onPointerOver);
    document.addEventListener("pointerout", onPointerOut);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", hide);
    document.addEventListener("pointerdown", hide, true);
    document.addEventListener("pointerdown", onTouchDown);
    document.addEventListener("pointermove", onTouchMove);
    document.addEventListener("pointerup", onTouchUp);
    document.addEventListener("pointercancel", onTouchUp);
    document.addEventListener("click", onClick, true);
    document.addEventListener("contextmenu", onContextMenu);
    document.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("scroll", hide, true);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(linger);
      document.removeEventListener("pointerdown", onTouchDown);
      document.removeEventListener("pointermove", onTouchMove);
      document.removeEventListener("pointerup", onTouchUp);
      document.removeEventListener("pointercancel", onTouchUp);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("contextmenu", onContextMenu);
      document.removeEventListener("pointerover", onPointerOver);
      document.removeEventListener("pointerout", onPointerOut);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", hide);
      document.removeEventListener("pointerdown", hide, true);
      document.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("scroll", hide, true);
    };
  }, []);

  // A control that disappears (e.g. Minimize closing the card) takes its tooltip with it.
  useEffect(() => {
    if (!shown) return;
    const check = window.setInterval(() => {
      if (!shown.target.isConnected || shown.target.closest("[inert], [hidden]")) setShown(null);
    }, 200);
    return () => window.clearInterval(check);
  }, [shown]);

  const tipRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ top: number; left: number; side: "above" | "below" } | null>(null);
  useLayoutEffect(() => {
    const tip = tipRef.current;
    if (!shown || !tip) return setPosition(null);
    const anchor = shown.target.getBoundingClientRect();
    const { width, height } = tip.getBoundingClientRect();
    const gap = 6;
    const above = anchor.top - height - gap >= 8;
    const top = above ? anchor.top - height - gap : anchor.bottom + gap;
    // Whole text lines up with the cut-off text it completes; a control's label is centred on the control.
    const start = shown.truncated ? anchor.left - 8 : anchor.left + anchor.width / 2 - width / 2;
    const left = Math.min(Math.max(8, start), window.innerWidth - width - 8);
    setPosition({ top, left, side: above ? "above" : "below" });
  }, [shown]);

  if (!shown) return null;
  return createPortal(
    <div
      ref={tipRef}
      className="assistant-tooltip"
      aria-hidden="true"
      data-side={position?.side}
      data-truncated={shown.truncated || undefined}
      style={position ? { top: position.top, left: position.left } : { visibility: "hidden", top: 0, left: 0 }}
    >
      {shown.text}
      {shown.key ? <kbd>{shown.key}</kbd> : null}
    </div>,
    document.body,
  );
}
