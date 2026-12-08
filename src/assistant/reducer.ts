import type { StreamEvent } from "../../mock/types";
import type { Route } from "../shell/router";
import type { ActiveSource, AssistantState, Conversation, EvidenceSource, Form, Turn } from "./types";

/** Conversations kept, including the current one. */
export const MAX_CONVERSATIONS = 6;

export const initialState: AssistantState = {
  conversations: [],
  currentId: null,
  form: "collapsed",
  activeSource: null,
};

export type Action =
  | { type: "ask"; conversationId: string; turnId: string; prompt: string; askedOn: Route; now: number }
  | { type: "event"; turnId: string; event: StreamEvent; now: number }
  | { type: "stop"; turnId: string; now: number }
  | { type: "fail"; turnId: string; now: number }
  | { type: "newConversation"; now: number }
  | { type: "openConversation"; id: string; now: number }
  | { type: "setForm"; form: Form }
  | { type: "openSource"; turnId: string; moments: EvidenceSource[]; index: number }
  | { type: "stepSource"; delta: 1 | -1 }
  | { type: "clearSource" }
  | { type: "hydrate"; state: Pick<AssistantState, "conversations" | "currentId"> };

export function currentConversation(state: AssistantState): Conversation | undefined {
  return state.conversations.find((conversation) => conversation.id === state.currentId);
}

/** The turn still running, if any. Only the latest turn of a conversation can be live. */
export function liveTurn(state: AssistantState): Turn | undefined {
  const turns = currentConversation(state)?.turns;
  const last = turns?.[turns.length - 1];
  return last && isLive(last) ? last : undefined;
}

export function isLive(turn: Turn): boolean {
  return turn.phase === "thinking" || turn.phase === "streaming";
}

function updateTurn(state: AssistantState, turnId: string, update: (turn: Turn) => Turn): AssistantState {
  let changed = false;
  const conversations = state.conversations.map((conversation) => {
    const index = conversation.turns.findIndex((turn) => turn.id === turnId);
    if (index === -1) return conversation;
    const next = update(conversation.turns[index]);
    if (next === conversation.turns[index]) return conversation;
    changed = true;
    const turns = conversation.turns.slice();
    turns[index] = next;
    return { ...conversation, turns, updatedAt: next.endedAt ?? conversation.updatedAt };
  });
  return changed ? { ...state, conversations } : state;
}

function applyEvent(turn: Turn, event: StreamEvent, now: number): Turn {
  // A finished or stopped turn ignores late events from a stream that was already replaced.
  if (!isLive(turn)) return turn;
  switch (event.type) {
    case "status":
      return { ...turn, steps: [...turn.steps, { label: event.label, at: now }] };
    case "text":
      return {
        ...turn,
        phase: "streaming",
        text: turn.text + event.delta,
        firstTextAt: turn.firstTextAt ?? now,
      };
    case "artifact":
      return {
        ...turn,
        phase: "streaming",
        artifact: event.kind === "coaching-card"
          ? { kind: "coaching-card", data: event.data }
          : { kind: "call-moments", data: event.data },
      };
    case "suggestions":
      return { ...turn, suggestions: event.items };
    case "done":
      return { ...turn, phase: "done", endedAt: now };
  }
}

export function reducer(state: AssistantState, action: Action): AssistantState {
  switch (action.type) {
    case "ask": {
      const turn: Turn = {
        id: action.turnId,
        prompt: action.prompt,
        askedOn: action.askedOn,
        phase: "thinking",
        steps: [],
        text: "",
        suggestions: [],
        startedAt: action.now,
      };
      // A new question replaces any answer still running.
      const settled = stopLive(state, action.now);
      const existing = currentConversation(settled);
      const others = settled.conversations.filter((conversation) => conversation.id !== existing?.id);
      const conversation: Conversation = existing
        ? { ...existing, turns: [...existing.turns, turn], updatedAt: action.now }
        : { id: action.conversationId, title: action.prompt, turns: [turn], updatedAt: action.now };
      const conversations = [conversation, ...others].slice(0, MAX_CONVERSATIONS);
      const sourceStillExists = conversations.some((c) => c.turns.some((t) => t.id === settled.activeSource?.turnId));
      return {
        ...settled,
        conversations,
        activeSource: sourceStillExists ? settled.activeSource : null,
        currentId: conversation.id,
        form: settled.form === "collapsed" ? "inline" : settled.form,
      };
    }
    case "event":
      return updateTurn(state, action.turnId, (turn) => applyEvent(turn, action.event, action.now));
    case "stop":
      return updateTurn(state, action.turnId, (turn) =>
        isLive(turn) ? { ...turn, phase: "stopped", endedAt: action.now } : turn,
      );
    case "fail":
      return updateTurn(state, action.turnId, (turn) =>
        isLive(turn) ? { ...turn, phase: "failed", endedAt: action.now } : turn,
      );
    case "newConversation":
      return { ...stopLive(state, action.now), currentId: null, activeSource: null };
    case "openConversation":
      if (!state.conversations.some((conversation) => conversation.id === action.id)) return state;
      return { ...stopLive(state, action.now), currentId: action.id, activeSource: null };
    case "setForm":
      return state.form === action.form ? state : { ...state, form: action.form };
    case "openSource": {
      if (action.moments.length === 0) return state;
      const index = clamp(action.index, 0, action.moments.length - 1);
      const activeSource: ActiveSource = { turnId: action.turnId, moments: action.moments, index };
      return { ...state, activeSource };
    }
    case "stepSource": {
      const source = state.activeSource;
      if (!source) return state;
      const index = clamp(source.index + action.delta, 0, source.moments.length - 1);
      return index === source.index ? state : { ...state, activeSource: { ...source, index } };
    }
    case "clearSource":
      return state.activeSource ? { ...state, activeSource: null } : state;
    case "hydrate":
      return {
        ...state,
        conversations: action.state.conversations.map(settleAfterReload),
        currentId: action.state.currentId,
      };
  }
}

function stopLive(state: AssistantState, now: number): AssistantState {
  const live = liveTurn(state);
  return live ? reducer(state, { type: "stop", turnId: live.id, now }) : state;
}

/** A stream cannot survive a reload, so a turn saved mid-stream comes back as stopped. */
function settleAfterReload(conversation: Conversation): Conversation {
  if (!conversation.turns.some(isLive)) return conversation;
  return {
    ...conversation,
    turns: conversation.turns.map((turn) =>
      isLive(turn) ? { ...turn, phase: "stopped", endedAt: turn.endedAt ?? conversation.updatedAt } : turn,
    ),
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
