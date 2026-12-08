import type { MouseEvent } from "react";

/** A left click with no modifier: the link will navigate in this tab, so the assistant can follow along. */
export function isPlainClick(event: MouseEvent): boolean {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}
