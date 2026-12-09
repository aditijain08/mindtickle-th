import type { StreamEvent } from "../../mock/types";
import type { Route } from "../shell/router";
import type { ActiveSource, AskContext, AssistantState, Conversation, EvidenceSource, Feedback, Form, Turn } from "./types";

/** Active conversations, including the current one. Past this, the oldest moves to Archived. */
export const MAX_CONVERSATIONS = 6;
/** Archived conversations kept. Past this, the longest-archived is dropped. */
export const MAX_ARCHIVED = 10;

export const initialState: AssistantState = {
  conversations: [],
  currentId: null,
  form: "collapsed",
  activeSource: null,
};

export type Action =
  | { type: "ask"; conversationId: string; turnId: string; prompt: string; askedOn: Route; context?: AskContext | null; now: number; title?: string }
  | { type: "event"; turnId: string; event: StreamEvent; now: number }
  | { type: "stop"; turnId: string; now: number }
  | { type: "fail"; turnId: string; now: number }
  /** Take back a question stopped before any answer arrived; a conversation left empty goes too. */
  | { type: "retract"; turnId: string; before: Pick<AssistantState, "conversations" | "currentId"> }
  | { type: "newConversation"; now: number }
  | { type: "openConversation"; id: string; now: number }
  | { type: "archiveConversation"; id: string; now: number }
  | { type: "unarchiveConversation"; id: string; now: number }
  | { type: "deleteConversation"; id: string; now: number }
  | { type: "setFeedback"; turnId: string; feedback: Feedback | null }
  | { type: "setForm"; form: Form }
  | { type: "openSource"; turnId: string; moments: EvidenceSource[]; index: number }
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
        ...(action.context !== undefined ? { context: action.context } : {}),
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
      // Asking in an archived conversation brings it back to Active.
      const conversation: Conversation = existing
        ? { ...withoutArchive(existing), turns: [...existing.turns, turn], updatedAt: action.now }
        : { id: action.conversationId, title: action.title ?? action.prompt, turns: [turn], updatedAt: action.now };
      const conversations = capped([conversation, ...others], action.now);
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
    case "retract": {
      // As if never sent, for the conversation it was asked in: back to how it was before the question (its
      // place and archive state), or gone if the question started it. Every other conversation stays exactly
      // as it is now, including changes Jordan made to them while it was thinking.
      const owner = state.conversations.find((conversation) => conversation.turns.some((turn) => turn.id === action.turnId));
      const turn = owner?.turns.find((candidate) => candidate.id === action.turnId);
      if (!owner || !turn || turn.text || turn.artifact) return state; // only an empty answer can be taken back
      const others = state.conversations.filter((conversation) => conversation.id !== owner.id);
      const beforeIndex = action.before.conversations.findIndex((conversation) => conversation.id === owner.id);
      const previous = action.before.conversations[beforeIndex];
      if (previous) others.splice(Math.min(beforeIndex, others.length), 0, previous);
      const currentId = state.currentId === owner.id ? (previous ? owner.id : action.before.currentId) : state.currentId;
      const conversations = others;
      const sourceStillExists = conversations.some((c) => c.turns.some((t) => t.id === state.activeSource?.turnId));
      return {
        ...state,
        conversations,
        currentId: conversations.some((conversation) => conversation.id === currentId) ? currentId : null,
        activeSource: sourceStillExists ? state.activeSource : null,
      };
    }
    case "fail":
      return updateTurn(state, action.turnId, (turn) =>
        isLive(turn) ? { ...turn, phase: "failed", endedAt: action.now } : turn,
      );
    // Switching conversation doesn't stop an answer: it finishes in the background (marked in the history).
    case "newConversation":
      return { ...state, currentId: null, activeSource: null };
    case "openConversation":
      if (!state.conversations.some((conversation) => conversation.id === action.id)) return state;
      return { ...state, currentId: action.id, activeSource: null };
    case "archiveConversation": {
      const settled = stopLiveIn(state, action.id, action.now);
      const conversations = settled.conversations.map((conversation) =>
        conversation.id === action.id && conversation.archivedAt === undefined
          ? { ...conversation, archivedAt: action.now }
          : conversation,
      );
      return leave(settled, action.id, capped(conversations, action.now));
    }
    case "unarchiveConversation": {
      // Restored conversations go to the top of Active, so the cap moves an older one out instead.
      const restored = state.conversations.find((conversation) => conversation.id === action.id);
      if (!restored || restored.archivedAt === undefined) return state;
      const others = state.conversations.filter((conversation) => conversation.id !== action.id);
      return { ...state, conversations: capped([withoutArchive(restored), ...others], action.now) };
    }
    case "deleteConversation": {
      const settled = stopLiveIn(state, action.id, action.now);
      return leave(settled, action.id, settled.conversations.filter((conversation) => conversation.id !== action.id));
    }
    case "setFeedback":
      return updateTurn(state, action.turnId, (turn) => {
        if (turn.phase !== "done") return turn; // only a finished answer can be rated (the UI offers it there only)
        if (!action.feedback) {
          const { feedback: _feedback, ...rest } = turn;
          return rest;
        }
        return { ...turn, feedback: action.feedback };
      });
    case "setForm":
      return state.form === action.form ? state : { ...state, form: action.form };
    case "openSource": {
      if (action.moments.length === 0) return state;
      const index = clamp(action.index, 0, action.moments.length - 1);
      const activeSource: ActiveSource = { turnId: action.turnId, moments: action.moments, index };
      return { ...state, activeSource };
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

/** Archived or deleted: if it was open, show a fresh conversation; drop a moment being reviewed from it. */
function leave(state: AssistantState, id: string, conversations: Conversation[]): AssistantState {
  const left = state.conversations.find((conversation) => conversation.id === id);
  const sourceWasInIt = !!left?.turns.some((turn) => turn.id === state.activeSource?.turnId);
  return {
    ...state,
    conversations,
    currentId: state.currentId === id ? null : state.currentId,
    activeSource: sourceWasInIt ? null : state.activeSource,
  };
}

function withoutArchive(conversation: Conversation): Conversation {
  if (conversation.archivedAt === undefined) return conversation;
  const { archivedAt: _archivedAt, ...rest } = conversation;
  return rest;
}

/**
 * Keep at most MAX_CONVERSATIONS active (the list is newest first): older ones move to Archived
 * rather than being lost. Then keep the MAX_ARCHIVED most recently archived.
 */
function capped(conversations: Conversation[], now: number): Conversation[] {
  // A conversation with an answer coming in is never moved by the cap (its stream would write into an
  // archived or dropped conversation); it counts, and an older idle one goes instead.
  let active = 0;
  const settled = conversations.map((conversation) =>
    conversation.archivedAt === undefined && ++active > MAX_CONVERSATIONS && !conversation.turns.some(isLive)
      ? { ...conversation, archivedAt: now }
      : conversation,
  );
  const keptArchived = new Set(
    settled
      .filter((conversation) => conversation.archivedAt !== undefined)
      .sort((a, b) => (b.archivedAt ?? 0) - (a.archivedAt ?? 0))
      .slice(0, MAX_ARCHIVED)
      .map((conversation) => conversation.id),
  );
  return settled.filter((conversation) => conversation.archivedAt === undefined || keptArchived.has(conversation.id));
}

function stopLive(state: AssistantState, now: number): AssistantState {
  const live = liveTurn(state);
  return live ? reducer(state, { type: "stop", turnId: live.id, now }) : state;
}

/** Stop an answer still coming in one conversation (archiving or deleting it). */
function stopLiveIn(state: AssistantState, conversationId: string, now: number): AssistantState {
  const turns = state.conversations.find((conversation) => conversation.id === conversationId)?.turns ?? [];
  const live = turns.find(isLive);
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
