import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { citationsForCall, citationTargetId, type Citation } from "./citations";
import { NARROW_QUERY, prefersReducedMotion } from "./usePrefersReducedMotion";
import { createAssistantController, type AssistantController } from "./controller";
import { currentConversation } from "./reducer";
import { createAssistantStore, type AssistantStore } from "./store";
import type { AssistantState } from "./types";

type AssistantContextValue = { store: AssistantStore; controller: AssistantController };

const AssistantContext = createContext<AssistantContextValue | null>(null);

/**
 * Creates the store once and shares it with the assistant and the shell.
 * `store` is read on first render only (tests pass one in); later values are ignored.
 */
export function AssistantProvider({ children, store: injected }: { children: ReactNode; store?: AssistantStore }) {
  const [value] = useState<AssistantContextValue>(() => {
    const store = injected ?? createAssistantStore();
    return { store, controller: createAssistantController(store) };
  });

  // Save when the tab hides (mobile often skips pagehide), and stop the stream on unmount.
  useEffect(() => {
    const flush = () => value.store.flush();
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
      value.controller.dispose();
      flush();
    };
  }, [value]);

  return <AssistantContext.Provider value={value}>{children}</AssistantContext.Provider>;
}

function useAssistantContext(): AssistantContextValue {
  const value = useContext(AssistantContext);
  if (!value) throw new Error("useAssistant must be used inside <AssistantProvider>");
  return value;
}

/**
 * Read a slice of assistant state. The selector must return a value that is
 * stable between renders (a piece of state, not a new object), so that a text
 * delta re-renders only the components that read it.
 */
export function useAssistantState<T>(selector: (state: AssistantState) => T): T {
  const { store } = useAssistantContext();
  return useSyncExternalStore(store.subscribe, () => selector(store.getState()));
}

/** The intents: ask, stop, newConversation, openConversation, setForm, openSource… */
export function useAssistantActions(): AssistantController {
  return useAssistantContext().controller;
}

/** For the shell: the current form, to lay out the side panel column. */
export function useAssistantForm() {
  return useAssistantState((state) => state.form);
}

/** For the shell: transcript lines the current conversation cites in one call. */
export function useCitationsFor(callId: string | undefined): Citation[] {
  const conversation = useAssistantState(currentConversation);
  return useMemo(() => (callId ? citationsForCall(conversation, callId) : []), [conversation, callId]);
}

/**
 * For the shell: show where a citation comes from in the assistant. Opens the
 * assistant beside the page (floating on narrow screens), scrolls to the
 * coaching row or quoted moment, moves focus there and flashes it once.
 */
export function useRevealInAssistant() {
  const { controller } = useAssistantContext();
  return useCallback((citation: Citation) => {
    const narrow = window.matchMedia(NARROW_QUERY).matches;
    controller.setForm(narrow ? "inline" : "panel");
    // Two frames: one for React to render the new form (and drop `inert`), one for layout.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const target = document.getElementById(citationTargetId(citation));
      if (!target) return;
      target.scrollIntoView({ block: "center", behavior: prefersReducedMotion() ? "auto" : "smooth" });
      target.focus({ preventScroll: true });
      flash(target);
    }));
  }, [controller]);
}

const flashTimers = new WeakMap<HTMLElement, number>();

/** Play the one-off highlight, restarting it if it is already running. */
function flash(target: HTMLElement) {
  window.clearTimeout(flashTimers.get(target));
  delete target.dataset.flash;
  void target.offsetWidth; // reflow, so the animation starts again
  target.dataset.flash = "true";
  flashTimers.set(target, window.setTimeout(() => delete target.dataset.flash, 1600));
}
