import { useMemo, useSyncExternalStore } from "react";

/**
 * A tiny hash router for the host shell.
 *
 *   #/                 home
 *   #/calls            call list
 *   #/calls/:id        call view, optionally #/calls/:id?t=mm:ss to land on a transcript line
 *
 * Unknown hashes fall back to home. Because it is hash based, browser back and
 * forward work and plain <a href={href(...)}> links need no click handler.
 */
export type Route =
  | { name: "home" }
  | { name: "calls" }
  | { name: "call"; id: string; /** "mm:ss" transcript timestamp to scroll to. */ t?: string };

const TIMESTAMP = /^\d{1,3}:[0-5]\d$/;

function decode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

export function parseRoute(hash: string): Route {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  const queryStart = raw.indexOf("?");
  const path = queryStart === -1 ? raw : raw.slice(0, queryStart);
  const query = new URLSearchParams(queryStart === -1 ? "" : raw.slice(queryStart + 1));
  const segments = path.split("/").filter(Boolean);

  if (segments[0] === "calls" && segments.length === 1) return { name: "calls" };
  if (segments[0] === "calls" && segments.length === 2) {
    const t = query.get("t");
    return { name: "call", id: decode(segments[1]), t: t !== null && TIMESTAMP.test(t) ? t : undefined };
  }
  return { name: "home" };
}

/** Build a link for a route, e.g. href({ name: "call", id: "c3", t: "08:41" }) is "#/calls/c3?t=08:41". */
export function href(route: Route): string {
  switch (route.name) {
    case "home":
      return "#/";
    case "calls":
      return "#/calls";
    case "call":
      return `#/calls/${encodeURIComponent(route.id)}${route.t && TIMESTAMP.test(route.t) ? `?t=${route.t}` : ""}`;
  }
}

/** Go to a link made with href(). A leading "#" is optional. */
export function navigate(to: string): void {
  window.location.hash = to.startsWith("#") ? to : `#${to}`;
}

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

const getHash = () => window.location.hash;

/** The current route. Re-renders when the hash changes, including on back and forward. */
export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, getHash);
  return useMemo(() => parseRoute(hash), [hash]);
}
