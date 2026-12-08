import { useSyncExternalStore } from "react";

/** Live result of a media query. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
  );
}

/** Below this the side panel has no room; the assistant stays floating (a bottom sheet on mobile). */
export const NARROW_QUERY = "(max-width: 760px)";

/**
 * For the few places where JavaScript decides motion (scrolling).
 * Everything else switches on the same media query in CSS.
 */
export function usePrefersReducedMotion(): boolean {
  return useMediaQuery("(prefers-reduced-motion: reduce)");
}

export const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const scrollBehavior = (reduced: boolean): ScrollBehavior => (reduced ? "auto" : "smooth");
