/** A finger, not a cursor: focusing a text field here raises the on-screen keyboard. */
export const isTouch = () => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;

/**
 * Put Jordan in the input after an action (asking, stopping, opening). With a keyboard and cursor that is
 * free, so it always happens. On touch it would raise the on-screen keyboard over the answer they want to
 * read, so the keyboard only comes up when they tap the input themselves; if it is up, it goes away.
 */
export function focusInput(input: HTMLInputElement | null | undefined) {
  if (!input) return;
  if (isTouch()) {
    if (document.activeElement === input) input.blur();
    return;
  }
  input.focus({ preventScroll: true });
}
