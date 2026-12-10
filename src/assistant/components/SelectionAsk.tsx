import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { findCall } from "../../../mock/calls";
import { quotePrompts } from "../../../mock/pageAnswers";
import { Icons } from "../../icons";
import type { Route } from "../../shell/router";
import { ASSISTANT_NAME } from "../brand";
import type { AskContext } from "../types";
import { isTouch } from "../touch";

type Quote = Extract<AskContext, { kind: "quote" }>;

type SelectionAskProps = {
  route: Route;
  /** Ask one of the suggested questions about the selection now. */
  onAsk: (prompt: string, quote: Quote) => void;
  /** Put the selection above the input, to write a question about it. */
  onAttach: (quote: Quote) => void;
};

const MAX_QUOTE = 280;
const SELECTION_KEYS = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"]);

/**
 * Select text anywhere on the page and a small menu offers to ask about it:
 * "Ask Aria AI" (the quote goes above the input) and, for a transcript line,
 * questions about that moment. The menu sits under the selection, never over it.
 * Keyboard: select with Shift+arrows (a polite hint says what to press), Alt+A
 * moves focus into the menu, ↑/↓ or Tab move through it, Enter chooses, and
 * Escape closes it and returns focus to where it was.
 */
export function SelectionAsk({ route, onAsk, onAttach }: SelectionAskProps) {
  const [quote, setQuote] = useState<Quote | null>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const pointerDown = useRef(false);
  const routeRef = useRef(route);
  routeRef.current = route;
  const quoteRef = useRef(quote);
  quoteRef.current = quote;
  const [keyboardHint, setKeyboardHint] = useState("");
  const returnFocus = useRef<HTMLElement | null>(null);
  const onAttachRef = useRef(onAttach);
  onAttachRef.current = onAttach;
  // Touch: follow the selection itself, not the finger. A long-press, then dragging its handles, may never
  // send a clean pointerup (iOS cancels it), so the selection is read each time it settles.
  useEffect(() => {
    if (!isTouch()) return;
    let timer = 0;
    const onSelectionChange = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const result = readSelection(routeRef.current);
        setQuote(result?.quote ?? null);
        setRect(result?.rect ?? null);
      }, 250);
    };
    document.addEventListener("selectionchange", onSelectionChange);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("selectionchange", onSelectionChange);
    };
  }, []);

  // Closing the menu, however it happens, also drops the keyboard hint and the saved focus.
  const clear = () => {
    setQuote(null);
    setKeyboardHint("");
    returnFocus.current = null;
  };

  useEffect(() => {
    const read = () => {
      const result = readSelection(routeRef.current);
      setQuote(result?.quote ?? null);
      setRect(result?.rect ?? null);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (isTouch()) return; // touch follows the selection itself (see above)
      if (event.target instanceof Element && event.target.closest(".selection-ask")) return;
      pointerDown.current = true;
      clear();
    };
    const onPointerUp = () => {
      if (!pointerDown.current || isTouch()) return;
      pointerDown.current = false;
      // After the browser settles the selection (a click inside a selection clears it on pointerup).
      requestAnimationFrame(read);
    };
    // Shift with an arrow, Home or End: a keyboard selection. (Not Shift+Tab, or capitals typed in a field.)
    const onKeyUp = (event: KeyboardEvent) => {
      if (!event.shiftKey || !SELECTION_KEYS.has(event.key)) return;
      const result = readSelection(routeRef.current);
      setQuote(result?.quote ?? null);
      setRect(result?.rect ?? null);
      setKeyboardHint(result ? `Text selected. Press Alt+A to ask ${ASSISTANT_NAME} about it.` : "");
    };
    const onSelectionChange = () => {
      if (!pointerDown.current && window.getSelection()?.isCollapsed) clear();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && quoteRef.current) {
        event.preventDefault(); // one step per press: the assistant's Escape rule skips this one
        clear();
        return;
      }
      if (event.altKey && event.code === "KeyA" && quoteRef.current) {
        event.preventDefault();
        returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        document.querySelector<HTMLElement>(".selection-ask button")?.focus();
      }
    };
    const onMove = () => {
      if (!quoteRef.current) return;
      const range = currentRange();
      setRect(range ? range.getBoundingClientRect() : null);
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("pointerup", onPointerUp, true);
    document.addEventListener("keyup", onKeyUp);
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("selectionchange", onSelectionChange);
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("pointerup", onPointerUp, true);
      document.removeEventListener("keyup", onKeyUp);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("selectionchange", onSelectionChange);
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, []);

  // A new page: whatever was selected is gone.
  useEffect(clear, [route]);

  function done() {
    window.getSelection()?.removeAllRanges();
    clear();
  }

  // Inside the menu: ↑/↓ move between choices; Escape closes it and goes back to where focus was.
  function onMenuKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const buttons = [...event.currentTarget.querySelectorAll<HTMLElement>("button")];
    const index = buttons.indexOf(document.activeElement as HTMLElement);
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      buttons[(index + step + buttons.length) % buttons.length]?.focus();
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.nativeEvent.stopImmediatePropagation();
      const back = returnFocus.current?.isConnected ? returnFocus.current : document.getElementById("page-title");
      clear();
      back?.focus({ preventScroll: true });
    }
  }
  function attach(selected: Quote) {
    done();
    onAttachRef.current(selected);
  }

  const menuRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!quote || !rect || !menu) return setPosition(null);
    const { width, height } = menu.getBoundingClientRect();
    // Touch: on the side of the selection the system's own menu (Copy, Look Up…) doesn't use, clear of the
    // selection handles. iOS puts its menu below the selection, Android's Chrome above it.
    const touch = isTouch();
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const gap = touch ? 20 : 8;
    const fitsBelow = rect.bottom + gap + height <= window.innerHeight - 8;
    const fitsAbove = rect.top - gap - height >= 8;
    // Below the selection reads naturally on desktop; above when there's no room.
    const below = touch && ios ? !fitsAbove && fitsBelow : fitsBelow;
    const top = below ? rect.bottom + gap : Math.max(8, rect.top - gap - height);
    const left = Math.min(Math.max(8, rect.left), window.innerWidth - width - 8);
    setPosition({ top, left });
  }, [quote, rect]);

  // The hint's live region is always mounted, so changing its text is announced.
  const hint = createPortal(
    <span className="sr-only" role="status" aria-live="polite">
      {quote ? keyboardHint : ""}
    </span>,
    document.body,
  );
  if (!quote) return hint;
  const prompts = quotePrompts(quote);
  return (
    <>
    {hint}
    {createPortal(
    <div
      ref={menuRef}
      className="selection-ask"
      role="toolbar"
      aria-orientation="vertical"
      aria-label={`Ask ${ASSISTANT_NAME} about the selection`}
      onKeyDown={onMenuKeyDown}
      style={position ?? { visibility: "hidden", top: 0, left: 0 }}
      // Keep the page's selection while choosing.
      onPointerDown={(event) => event.preventDefault()}
    >
      <button
        type="button"
        className="selection-ask-main"
        data-tooltip="Write your own question about it"
        onClick={() => attach(quote)}
      >
        <Icons.sparkles aria-hidden="true" />
        Ask {ASSISTANT_NAME}
      </button>
      {prompts.length > 0 ? (
        <ul className="selection-ask-prompts">
          {prompts.map((prompt) => (
            <li key={prompt}>
              <button
                type="button"
                onClick={() => {
                  done();
                  onAsk(prompt, quote);
                }}
              >
                {prompt}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>,
    document.body,
    )}
    </>
  );
}

function currentRange(): Range | null {
  const selection = window.getSelection();
  return selection && !selection.isCollapsed && selection.rangeCount > 0 ? selection.getRangeAt(0) : null;
}

/** The page selection as a quote, if it is page text (not the assistant, a field, or a whisker of whitespace). */
function readSelection(route: Route): { quote: Quote; rect: DOMRect } | null {
  const range = currentRange();
  if (!range) return null;
  const start = range.startContainer instanceof Element ? range.startContainer : range.startContainer.parentElement;
  if (!start?.closest(".main") || start.closest(".assistant, input, textarea, [contenteditable]")) return null;
  const text = range.toString().replace(/\s+/g, " ").trim();
  if (text.length < 2) return null;
  const clipped = text.length > MAX_QUOTE ? `${text.slice(0, MAX_QUOTE - 1)}…` : text;

  const row = start.closest<HTMLElement>(".transcript-row");
  const call = route.name === "call" ? findCall(route.id) : undefined;
  const line = row && call ? call.transcript.find((candidate) => candidate.t === row.dataset.timestamp) : undefined;
  const quote: Quote =
    call && line
      ? { kind: "quote", text: clipped, label: `${line.speaker.split(" ")[0]} · ${line.t}`, callId: call.id, timestamp: line.t, speaker: line.speaker }
      : call
        ? { kind: "quote", text: clipped, label: call.title, callId: call.id }
        : { kind: "quote", text: clipped, label: "From this page" };
  return { quote, rect: range.getBoundingClientRect() };
}
