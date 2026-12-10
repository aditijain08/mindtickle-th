import { useEffect } from "react";

/**
 * How much of the bottom of the layout viewport the on-screen keyboard covers, as the CSS variable
 * `--keyboard-inset` on <html>. Chrome on Android resizes the page around the keyboard (the viewport
 * meta asks for `interactive-widget=resizes-content`), so there it stays 0. iOS Safari keeps the page
 * size and lays the keyboard over it, so the assistant, fixed to the bottom, lifts by this much to stay
 * above it.
 */
export function useKeyboardInset() {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const root = document.documentElement;
    const update = () => {
      // Only a keyboard counts: something is being typed into, and the page isn't pinch-zoomed
      // (zooming shrinks the visual viewport too).
      const typing = document.activeElement?.matches("input, textarea, [contenteditable='true']") ?? false;
      const zoomed = Math.abs(viewport.scale - 1) > 0.01;
      const inset = typing && !zoomed ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) : 0;
      // Toolbars sliding in and out move it by a few pixels; only a keyboard-sized gap counts.
      root.style.setProperty("--keyboard-inset", inset > 80 ? `${Math.round(inset)}px` : "0px");
      // iOS also scrolls the page up under the keyboard, so the screen shows less than the layout viewport:
      // what is actually visible is what the bottom sheet may fill (else its top slides out of view).
      if (inset > 80) root.style.setProperty("--visible-h", `${Math.round(viewport.height)}px`);
      else root.style.removeProperty("--visible-h");
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    document.addEventListener("focusin", update);
    document.addEventListener("focusout", update);
    return () => {
      document.removeEventListener("focusin", update);
      document.removeEventListener("focusout", update);
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      root.style.removeProperty("--keyboard-inset");
      root.style.removeProperty("--visible-h");
    };
  }, []);
}
