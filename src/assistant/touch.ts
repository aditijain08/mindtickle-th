/** A finger, not a cursor: focusing a text field here raises the on-screen keyboard. */
export const isTouch = () => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;

/**
 * Put Jordan in the input after an action (asking, stopping, opening). With a keyboard and cursor that is
 * free, so it always happens. On touch it would raise the on-screen keyboard over the answer they want to
 * read, so the keyboard only comes up when they tap the input themselves; if it is up, it goes away.
 */
export function focusInput(input: HTMLTextAreaElement | null | undefined) {
  if (!input) return;
  if (isTouch()) {
    if (document.activeElement === input) input.blur();
    return;
  }
  input.focus({ preventScroll: true });
}

/** When the assistant's input last lost focus (its keyboard starts going away then). */
let typingEndedAt = -Infinity;
if (typeof document !== "undefined") {
  document.addEventListener("focusout", (event) => {
    if ((event.target as Element | null)?.id === "assistant-prompt") typingEndedAt = performance.now();
  });
}

/**
 * Run `then` once the on-screen keyboard has gone, so two things don't move at once (the keyboard sliding
 * away while the sheet changes height). If the input isn't being typed in, it runs at once.
 */
export function afterKeyboardCloses(input: HTMLTextAreaElement | null | undefined, then: () => void) {
  // The tap that got here may already have taken focus from the input (Android does): its keyboard is
  // still on its way down, so that counts too.
  const typing = !!input && document.activeElement === input;
  const justStopped = performance.now() - typingEndedAt < 500;
  if (!input || !isTouch() || !(typing || justStopped)) {
    then();
    return;
  }
  input.blur();
  const viewport = window.visualViewport;
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    viewport?.removeEventListener("resize", onResize);
    window.clearTimeout(fallback);
    then();
  };
  // The keyboard has gone when the visible area grows back; Android resizes in steps, so wait for it to settle.
  let settle = 0;
  const onResize = () => {
    window.clearTimeout(settle);
    settle = window.setTimeout(finish, 80);
  };
  viewport?.addEventListener("resize", onResize);
  // No resize (a hardware keyboard, or the browser reports none): don't wait long.
  const fallback = window.setTimeout(finish, 400);
}
