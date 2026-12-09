import type { StreamEvent } from "../../mock/types";
import type { Route } from "../shell/router";
import { ask as defaultAsk, sendFeedback, type AskOptions } from "./client";
import { liveTurn } from "./reducer";
import { conversationTitle } from "./routeLabel";
import type { AssistantStore } from "./store";
import type { AskContext, AssistantState, EvidenceSource, Feedback, Form, Turn } from "./types";

type AskFn = (prompt: string, options: AskOptions) => AsyncIterable<StreamEvent>;

export type AssistantController = ReturnType<typeof createAssistantController>;

const id = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);

/**
 * Intents the UI raises. Owns the AbortControllers for the answers coming in:
 * a new question, stopping, archiving or deleting cancels that conversation's
 * stream; switching conversation does not.
 */
export function createAssistantController(store: AssistantStore, askFn: AskFn = defaultAsk, now: () => number = Date.now) {
  /**
   * Answers coming in, by turn. One per conversation: asking again in a conversation replaces its answer,
   * but switching conversation lets an answer finish in the background. Each keeps the conversations as
   * they were before its question, so stopping it before any answer can undo the question exactly.
   */
  const running = new Map<string, { abort: AbortController; conversationId: string; before: Pick<AssistantState, "conversations" | "currentId"> }>();

  function abortTurn(turnId: string) {
    running.get(turnId)?.abort.abort();
    running.delete(turnId);
  }
  function abortIn(conversationId: string | null) {
    for (const [turnId, entry] of running) if (entry.conversationId === conversationId) abortTurn(turnId);
  }

  async function ask(prompt: string, askedOn: Route, context?: AskContext | null): Promise<void> {
    const text = prompt.trim();
    if (!text) return;
    const { conversations, currentId } = store.getState();
    abortIn(currentId);
    const abort = new AbortController();
    const turnId = id();
    store.dispatch({ type: "ask", conversationId: id(), turnId, prompt: text, askedOn, context, now: now(), title: conversationTitle(text, askedOn) });
    running.set(turnId, { abort, conversationId: store.getState().currentId ?? "", before: { conversations, currentId } });

    try {
      for await (const event of askFn(text, { signal: abort.signal, askedOn, context })) {
        if (abort.signal.aborted) break;
        store.dispatch({ type: "event", turnId, event, now: now() });
      }
    } catch (error) {
      // The mock never throws; a real backend might. Keep what arrived and mark it failed, not cancelled.
      console.error("Assistant answer failed", error);
      store.dispatch({ type: "fail", turnId, now: now() });
    } finally {
      // Ended without `done` (aborted or failed): the reducer turns a live turn into "stopped".
      store.dispatch({ type: "stop", turnId, now: now() });
      if (running.get(turnId)?.abort === abort) running.delete(turnId);
    }
  }

  /**
   * Stop the answer coming in for the open conversation. Stopped before any of it arrived, the question is
   * taken back and returned, so the UI can put it in the input to edit; otherwise what arrived is kept.
   */
  function stop(): Turn | null {
    const live = liveTurn(store.getState());
    if (!live) return null;
    const entry = running.get(live.id);
    abortTurn(live.id);
    if (!live.text && !live.artifact && entry) {
      store.dispatch({ type: "retract", turnId: live.id, before: entry.before });
      return live;
    }
    store.dispatch({ type: "stop", turnId: live.id, now: now() });
    return null;
  }

  return {
    ask,
    stop,
    /** Abort every stream without touching state; for unmount. */
    dispose() {
      for (const turnId of [...running.keys()]) abortTurn(turnId);
    },
    newConversation() {
      store.dispatch({ type: "newConversation", now: now() });
    },
    openConversation(conversationId: string) {
      store.dispatch({ type: "openConversation", id: conversationId, now: now() });
    },
    archiveConversation(conversationId: string) {
      abortIn(conversationId);
      store.dispatch({ type: "archiveConversation", id: conversationId, now: now() });
    },
    unarchiveConversation(conversationId: string) {
      store.dispatch({ type: "unarchiveConversation", id: conversationId, now: now() });
    },
    deleteConversation(conversationId: string) {
      abortIn(conversationId);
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
    clearSource() {
      store.dispatch({ type: "clearSource" });
    },
  };
}
