import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

type Shown = { text: string; key?: string; target: HTMLElement };

/** Where tooltips are offered: the assistant and the selection menu. */
const SCOPE = ".assistant, .selection-ask";
const HOVER_DELAY = 450;
/** Moving between buttons soon after one showed: the next shows at once, like a toolbar. */
const WARM_FOR = 400;

/**
 * One tooltip for every assistant control with `data-tooltip` (and an optional
 * `data-tooltip-key`, e.g. "Esc"). It shows after a short hover, or at once on
 * keyboard focus, and hides on Escape, a press, scroll or moving away.
 *
 * Every control already has an aria-label with the same words, so the tooltip is
 * hidden from assistive technology rather than read twice.
 */
export function Tooltips() {
  const [shown, setShown] = useState<Shown | null>(null);
  const shownRef = useRef<Shown | null>(null);
  shownRef.current = shown;

  useEffect(() => {
    let timer: number | undefined;
    let lastHiddenAt = 0;
    const targetOf = (node: EventTarget | null) => {
      const element = node instanceof Element ? node.closest<HTMLElement>("[data-tooltip]") : null;
      return element && element.closest(SCOPE) && element.dataset.tooltip ? element : null;
    };
    const show = (target: HTMLElement) =>
      setShown({ text: target.dataset.tooltip!, key: target.dataset.tooltipKey, target });
    const hide = () => {
      window.clearTimeout(timer);
      if (shownRef.current) lastHiddenAt = Date.now();
      setShown(null);
    };

    const onPointerOver = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const target = targetOf(event.target);
      if (!target || target === shownRef.current?.target) return;
      window.clearTimeout(timer);
      const warm = shownRef.current || Date.now() - lastHiddenAt < WARM_FOR;
      if (warm) show(target);
      else timer = window.setTimeout(() => show(target), HOVER_DELAY);
    };
    const onPointerOut = (event: PointerEvent) => {
      const from = targetOf(event.target);
      if (!from || (event.relatedTarget instanceof Node && from.contains(event.relatedTarget))) return;
      hide();
    };
    const onFocusIn = (event: FocusEvent) => {
      const target = targetOf(event.target);
      if (target && target.matches(":focus-visible")) show(target);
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
    document.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("scroll", hide, true);
    return () => {
      window.clearTimeout(timer);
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
    const left = Math.min(Math.max(8, anchor.left + anchor.width / 2 - width / 2), window.innerWidth - width - 8);
    setPosition({ top, left, side: above ? "above" : "below" });
  }, [shown]);

  if (!shown) return null;
  return createPortal(
    <div
      ref={tipRef}
      className="assistant-tooltip"
      aria-hidden="true"
      data-side={position?.side}
      style={position ? { top: position.top, left: position.left } : { visibility: "hidden", top: 0, left: 0 }}
    >
      {shown.text}
      {shown.key ? <kbd>{shown.key}</kbd> : null}
    </div>,
    document.body,
  );
}
