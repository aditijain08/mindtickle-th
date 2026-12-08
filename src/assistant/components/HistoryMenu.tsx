import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { Icons } from "../../icons";
import type { Conversation } from "../types";

type HistoryMenuProps = {
  conversations: Conversation[];
  currentId: string | null;
  /** False on the zero state: there is nothing to start fresh from. */
  canStartNew: boolean;
  onOpen: (id: string) => void;
  onNew: () => void;
};

const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
const day = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const dayAndYear = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

/** "2:14 PM" today, "Yesterday", "Dec 6" this year, "Dec 20, 2025" before that. */
export function whenLabel(timestamp: number, now = Date.now()): string {
  const date = new Date(timestamp);
  const today = new Date(now);
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  // Built from calendar fields, not "minus 24 hours", so daylight-saving days are right.
  const startOfYesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1).getTime();
  if (timestamp >= startOfToday) return time.format(date);
  if (timestamp >= startOfYesterday) return "Yesterday";
  return date.getFullYear() === today.getFullYear() ? day.format(date) : dayAndYear.format(date);
}

type Placement = { right: number; maxHeight: number } & ({ top: number } | { bottom: number });

/** Below the button, or above it when there is not enough room below (e.g. the floating panel on a short screen). */
function placeNear(button: HTMLElement): Placement {
  const rect = button.getBoundingClientRect();
  const right = Math.max(8, window.innerWidth - rect.right);
  const below = window.innerHeight - rect.bottom - 22;
  const above = rect.top - 22;
  if (below >= 200 || below >= above) return { top: rect.bottom + 6, right, maxHeight: Math.min(352, below) };
  return { bottom: window.innerHeight - rect.top + 6, right, maxHeight: Math.min(352, above) };
}

/**
 * Menu button: past conversations, newest first, and "New conversation".
 * Arrow keys move, Home/End jump, Enter picks, Esc and Tab close and return
 * focus to the button. Esc is handled here (preventDefault), so the
 * assistant's own Escape rule skips it.
 */
export function HistoryMenu({ conversations, currentId, canStartNew, onOpen, onNew }: HistoryMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);

  const [position, setPosition] = useState<Placement | null>(null);

  // The menu is portalled and fixed, so the panel's overflow (needed for its grow animation) cannot clip it.
  // It follows its button through resizes and any scroll.
  useLayoutEffect(() => {
    if (!isOpen) return;
    const place = () => {
      if (buttonRef.current) setPosition(placeNear(buttonRef.current));
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      setPosition(null);
    };
  }, [isOpen]);

  const items = () => [...(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"]), [role="menuitemradio"]') ?? [])];

  function close(returnFocus: boolean) {
    setIsOpen(false);
    if (returnFocus) buttonRef.current?.focus();
  }

  // Focus the current conversation (or the first item) once the menu is placed.
  useEffect(() => {
    if (!isOpen || !position) return;
    const all = items();
    (all.find((item) => item.getAttribute("aria-checked") === "true") ?? all[0])?.focus();
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !buttonRef.current?.contains(target)) close(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [isOpen, position !== null]);

  function onMenuKeyDown(event: KeyboardEvent<HTMLUListElement>) {
    const all = items();
    const index = all.indexOf(document.activeElement as HTMLElement);
    const move = (to: number) => {
      event.preventDefault();
      all[(to + all.length) % all.length]?.focus();
    };
    switch (event.key) {
      case "ArrowDown": return move(index + 1);
      case "ArrowUp": return move(index - 1);
      case "Home": return move(0);
      case "End": return move(all.length - 1);
      case "Escape":
        event.preventDefault();
        return close(true);
      case "Tab":
        // The menu is portalled to the end of the page, so a default Tab would leave the document.
        event.preventDefault();
        return close(true);
    }
  }

  return (
    <div className="history">
      <button
        ref={buttonRef}
        className="icon-button"
        type="button"
        aria-label="Conversations"
        title="Conversations"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        onClick={() => setIsOpen((open) => !open)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && !isOpen) {
            event.preventDefault();
            setIsOpen(true);
          }
        }}
      >
        <Icons.history data-icon="inline-only" />
      </button>

      {isOpen && position ? createPortal(
        <ul
          ref={menuRef}
          id={menuId}
          className="history-menu"
          role="menu"
          aria-label="Conversations"
          style={position}
          onKeyDown={onMenuKeyDown}
        >
          <li role="none">
            <button
              type="button"
              role="menuitem"
              className="history-item history-new"
              tabIndex={-1}
              aria-disabled={!canStartNew}
              onClick={() => {
                if (!canStartNew) return;
                close(false);
                onNew();
              }}
            >
              <Icons.newChat data-icon="inline-start" aria-hidden="true" />
              New conversation
            </button>
          </li>
          {conversations.length > 0 ? <li role="separator" className="history-sep" /> : null}
          {conversations.map((conversation) => {
            const isCurrent = conversation.id === currentId;
            const turns = conversation.turns.length;
            return (
              <li role="none" key={conversation.id}>
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={isCurrent}
                  className="history-item"
                  tabIndex={-1}
                  onClick={() => {
                    // Picking the open conversation just closes the menu; focus goes back to the button, not to <body>.
                    close(isCurrent);
                    if (!isCurrent) onOpen(conversation.id);
                  }}
                >
                  <span className="history-check" aria-hidden="true">
                    {isCurrent ? <Icons.check data-icon="inline-only" /> : null}
                  </span>
                  <span className="history-text">
                    <span className="history-title">{conversation.title}</span>
                    <span className="history-meta">
                      {whenLabel(conversation.updatedAt)} · {turns} {turns === 1 ? "question" : "questions"}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>,
        document.body,
      ) : null}
    </div>
  );
}
