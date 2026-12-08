import { findCall } from "../../mock/calls";
import type { Route } from "../shell/router";

/** A short, human name for a page, e.g. "Brookfield · Operations walkthrough". */
export function routeLabel(route: Route): string {
  switch (route.name) {
    case "home":
      return "Home";
    case "calls":
      return "Calls";
    case "call":
      return findCall(route.id)?.title ?? "a call";
  }
}
