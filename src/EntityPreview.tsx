import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

type EntityPreviewProps = {
  id: string;
  label: ReactNode;
  children: ReactNode;
};

type PreviewPosition = {
  left: number;
  top: number;
  ready: boolean;
};

const VIEWPORT_GUTTER = 16;
const PREVIEW_GAP = 8;

/**
 * A disclosure: the chip is a button that opens a small preview card on click or
 * Enter/Space. Escape closes it and returns focus to the button; so does a click
 * outside. Nothing opens on hover.
 */
export function EntityPreview({ id, label, children }: EntityPreviewProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState<PreviewPosition>({ left: 0, top: 0, ready: false });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const previewRef = useRef<HTMLSpanElement>(null);

  const openPreview = useCallback(() => {
    setPosition((current) => ({ ...current, ready: false }));
    setIsOpen(true);
  }, []);

  const closePreview = useCallback(() => setIsOpen(false), []);

  const updatePosition = useCallback(() => {
    const trigger = buttonRef.current;
    const preview = previewRef.current;

    if (!trigger || !preview) return;

    const triggerRect = trigger.getBoundingClientRect();
    const previewRect = preview.getBoundingClientRect();
    const maxLeft = Math.max(VIEWPORT_GUTTER, window.innerWidth - previewRect.width - VIEWPORT_GUTTER);
    const left = Math.min(Math.max(VIEWPORT_GUTTER, triggerRect.left), maxLeft);
    const fitsBelow = triggerRect.bottom + PREVIEW_GAP + previewRect.height <= window.innerHeight - VIEWPORT_GUTTER;
    const top = fitsBelow
      ? triggerRect.bottom + PREVIEW_GAP
      : Math.max(VIEWPORT_GUTTER, triggerRect.top - previewRect.height - PREVIEW_GAP);

    setPosition({ left, top, ready: true });
  }, []);

  useLayoutEffect(() => {
    if (!isOpen) return;

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);

    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [isOpen, updatePosition]);

  useEffect(() => {
    if (!isOpen) return;

    const handleOutsidePointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!buttonRef.current?.contains(target) && !previewRef.current?.contains(target)) {
        closePreview();
      }
    };

    // Listen on the document so Escape works wherever focus is (Safari does not focus buttons on click).
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closePreview();
        buttonRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", handleOutsidePointer);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointerdown", handleOutsidePointer);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [closePreview, isOpen]);

  return (
    <span className="entity-preview">
      <button
        ref={buttonRef}
        id={`${id}-trigger`}
        className="chip"
        type="button"
        aria-expanded={isOpen}
        aria-controls={id}
        onClick={() => (isOpen ? closePreview() : openPreview())}
      >
        {label}
      </button>

      {isOpen
        ? createPortal(
            <span
              ref={previewRef}
              className="hover-card"
              id={id}
              role="group"
              aria-labelledby={`${id}-trigger`}
              data-ready={position.ready}
              style={{ left: position.left, top: position.top }}
            >
              {children}
            </span>,
            document.body,
          )
        : null}
    </span>
  );
}
