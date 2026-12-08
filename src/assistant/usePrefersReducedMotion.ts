import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/**
 * For the few places where JavaScript decides motion (scrolling, FLIP).
 * Everything else switches on the same media query in CSS.
 */
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches);
}

export const scrollBehavior = (reduced: boolean): ScrollBehavior => (reduced ? "auto" : "smooth");
