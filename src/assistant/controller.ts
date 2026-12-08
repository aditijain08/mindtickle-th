import type { StreamEvent } from "../../mock/types";
import type { Route } from "../shell/router";
import { ask as defaultAsk, sendFeedback, type AskOptions } from "./client";
import { liveTurn } from "./reducer";
import { conversationTitle } from "./routeLabel";
import type { AssistantStore } from "./store";
import type { EvidenceSource, Feedback, Form } from "./types";

type AskFn = (prompt: string, options: AskOptions) => AsyncIterable<StreamEvent>;

export type AssistantController = ReturnType<typeof createAssistantController>;

const id = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);

/**
 * Intents the UI raises. Owns the one AbortController for the running answer,
 * so starting a new answer, stopping, or switching conversation always cancels
 * the old stream.
 */
export function createAssistantController(store: AssistantStore, askFn: AskFn = defaultAsk, now: () => number = Date.now) {
  let running: AbortController | null = null;

  function abortRunning() {
    running?.abort();
    running = null;
  }

  async function ask(prompt: string, askedOn: Route): Promise<void> {
    const text = prompt.trim();
    if (!text) return;
    abortRunning();
    const controller = new AbortController();
    running = controller;

    const turnId = id();
    store.dispatch({ type: "ask", conversationId: id(), turnId, prompt: text, askedOn, now: now(), title: conversationTitle(text, askedOn) });

    try {
      for await (const event of askFn(text, { signal: controller.signal, askedOn })) {
        if (controller.signal.aborted) break;
        store.dispatch({ type: "event", turnId, event, now: now() });
      }
    } catch (error) {
      // The mock never throws; a real backend might. Keep what arrived and mark it failed, not cancelled.
      console.error("Assistant answer failed", error);
      store.dispatch({ type: "fail", turnId, now: now() });
    } finally {
      // Ended without `done` (aborted or failed): the reducer turns a live turn into "stopped".
      store.dispatch({ type: "stop", turnId, now: now() });
      if (running === controller) running = null;
    }
  }

  function stop() {
    const live = liveTurn(store.getState());
    abortRunning();
    if (live) store.dispatch({ type: "stop", turnId: live.id, now: now() });
  }

  return {
    ask,
    stop,
    /** Abort any stream without touching state; for unmount. */
    dispose: abortRunning,
    newConversation() {
      abortRunning();
      store.dispatch({ type: "newConversation", now: now() });
    },
    openConversation(conversationId: string) {
      abortRunning();
      store.dispatch({ type: "openConversation", id: conversationId, now: now() });
    },
    archiveConversation(conversationId: string) {
      if (store.getState().currentId === conversationId) abortRunning();
      store.dispatch({ type: "archiveConversation", id: conversationId, now: now() });
    },
    unarchiveConversation(conversationId: string) {
      store.dispatch({ type: "unarchiveConversation", id: conversationId, now: now() });
    },
    deleteConversation(conversationId: string) {
      if (store.getState().currentId === conversationId) abortRunning();
      store.dispatch({ type: "deleteConversation", id: conversationId, now: now() });
    },
    /** Rate an answer (null clears it). Kept with the turn and sent to the backend. */
    setFeedback(turnId: string, feedback: Feedback | null): boolean {
      const before = store.getState();
      store.dispatch({ type: "setFeedback", turnId, feedback });
      if (store.getState() === before) return false; // not ratable (not finished): nothing saved, nothing sent
      void sendFeedback(turnId, feedback).catch((error) => console.error("Feedback not sent", error));
      return true;
    },
    setForm(form: Form) {
      store.dispatch({ type: "setForm", form });
    },
    openSource(turnId: string, moments: EvidenceSource[], index: number) {
      store.dispatch({ type: "openSource", turnId, moments, index });
    },
    stepSource(delta: 1 | -1) {
      store.dispatch({ type: "stepSource", delta });
    },
    clearSource() {
      store.dispatch({ type: "clearSource" });
    },
  };
}
