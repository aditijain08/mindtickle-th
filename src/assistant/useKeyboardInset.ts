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
      // While typing, the bottom sheet is placed on what is actually visible (the visual viewport): browsers
      // differ in how the keyboard moves and resizes the page (iOS scrolls it up under the keyboard; in-app
      // browsers resize it), so the sheet goes where the browser says the screen is, not where it is worked out.
      if (typing && !zoomed && window.matchMedia("(pointer: coarse)").matches) {
        root.style.setProperty("--visible-top", `${Math.round(viewport.offsetTop)}px`);
        root.style.setProperty("--visible-h", `${Math.round(viewport.height)}px`);
        root.dataset.typing = "true";
      } else {
        root.style.removeProperty("--visible-top");
        root.style.removeProperty("--visible-h");
        delete root.dataset.typing;
      }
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
      root.style.removeProperty("--visible-top");
      delete root.dataset.typing;
    };
  }, []);
}
