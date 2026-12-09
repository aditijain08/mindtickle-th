import { initialState, reducer, type Action } from "./reducer";
import { FEEDBACK_REASONS, type AssistantState, type Conversation } from "./types";

export const STORAGE_KEY = "aria.assistant.v1";
const SAVE_THROTTLE_MS = 500;

type Saved = { version: 1; conversations: Conversation[]; currentId: string | null };

export type AssistantStore = {
  getState: () => AssistantState;
  dispatch: (action: Action) => void;
  subscribe: (listener: () => void) => () => void;
  /** Write pending changes now (used on `done` and when the page hides). */
  flush: () => void;
};

/**
 * A tiny external store for useSyncExternalStore. It holds the whole assistant
 * state, persists conversations to `storage`, and restores them on creation.
 * Only conversations are saved: the assistant always comes back collapsed.
 */
export function createAssistantStore(storage: Storage | null = safeLocalStorage()): AssistantStore {
  let state = initialState;
  const listeners = new Set<() => void>();
  let saveTimer: ReturnType<typeof setTimeout> | null = null;
  let lastSaved: Pick<AssistantState, "conversations" | "currentId"> | null = null;

  const restored = load(storage);
  if (restored) {
    try {
      state = reducer(state, { type: "hydrate", state: restored });
      lastSaved = { conversations: state.conversations, currentId: state.currentId };
    } catch {
      state = initialState; // Saved data we cannot use must never break the app.
    }
  }

  function save() {
    saveTimer = null;
    if (!storage) return;
    if (lastSaved?.conversations === state.conversations && lastSaved.currentId === state.currentId) return;
    lastSaved = { conversations: state.conversations, currentId: state.currentId };
    const saved: Saved = { version: 1, ...lastSaved };
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {
      // Storage full or blocked: the conversation still works for this session.
    }
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dispatch(action) {
      const next = reducer(state, action);
      if (next === state) return;
      state = next;
      listeners.forEach((listener) => listener());
      const finished = action.type === "event" && action.event.type === "done";
      if (finished || SAVE_NOW.has(action.type)) {
        if (saveTimer) clearTimeout(saveTimer);
        save();
      } else if (!saveTimer) {
        saveTimer = setTimeout(save, SAVE_THROTTLE_MS);
      }
    },
    flush() {
      if (saveTimer) clearTimeout(saveTimer);
      save();
    },
  };
}

function load(storage: Storage | null): Pick<AssistantState, "conversations" | "currentId"> | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Partial<Saved>;
    if (saved.version !== 1 || !Array.isArray(saved.conversations)) return null;
    const conversations = saved.conversations.map(dropBadFeedback).filter(isConversation);
    const currentId = conversations.some((c) => c.id === saved.currentId) ? saved.currentId ?? null : null;
    return { conversations, currentId };
  } catch {
    return null;
  }
}

/** A rating is optional extra: one that no longer fits the type is dropped, not the conversation around it. */
function dropBadFeedback(value: unknown): unknown {
  const c = value as { turns?: unknown } | null;
  if (!c || typeof c !== "object" || !Array.isArray(c.turns)) return value;
  return {
    ...c,
    turns: c.turns.map((turn) => {
      if (!turn || typeof turn !== "object" || !("feedback" in turn) || isFeedback((turn as { feedback: unknown }).feedback)) return turn;
      const { feedback: _feedback, ...rest } = turn as Record<string, unknown>;
      return rest;
    }),
  };
}

function isConversation(value: unknown): value is Conversation {
  if (!value || typeof value !== "object") return false;
  const c = value as Partial<Conversation>;
  return (
    typeof c.id === "string" &&
    typeof c.title === "string" &&
    (c.archivedAt === undefined || typeof c.archivedAt === "number") &&
    Array.isArray(c.turns) &&
    c.turns.every(isTurn)
  );
}

/** Actions Jordan would be surprised to see undone by a crash: saved at once, not on the 500 ms throttle. */
const SAVE_NOW = new Set<Action["type"]>([
  "stop",
  "retract",
  "newConversation",
  "openConversation",
  "archiveConversation",
  "unarchiveConversation",
  "deleteConversation",
  "setFeedback",
]);

const PHASES = new Set(["thinking", "streaming", "done", "stopped", "failed"]);

/** Every field the UI reads without a guard must be checked here. */
function isTurn(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const t = value as Record<string, unknown>;
  const askedOn = t.askedOn as { name?: unknown } | undefined;
  return typeof t.id === "string"
    && typeof t.prompt === "string"
    && typeof t.phase === "string" && PHASES.has(t.phase)
    && typeof t.text === "string"
    && typeof t.startedAt === "number"
    && Array.isArray(t.steps) && t.steps.every((s) => !!s && typeof (s as { label?: unknown }).label === "string")
    && Array.isArray(t.suggestions) && t.suggestions.every((s) => typeof s === "string")
    && !!askedOn && typeof askedOn.name === "string"
    && (t.artifact === undefined || isArtifact(t.artifact))
    && (t.feedback === undefined || isFeedback(t.feedback));
}

function isFeedback(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const f = value as Record<string, unknown>;
  return (f.rating === "up" || f.rating === "down")
    && typeof f.at === "number"
    && (f.reasons === undefined || (Array.isArray(f.reasons) && f.reasons.every((r) => (FEEDBACK_REASONS as readonly unknown[]).includes(r))))
    && (f.note === undefined || typeof f.note === "string");
}

function isSource(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const s = value as Record<string, unknown>;
  return typeof s.callId === "string" && typeof s.callTitle === "string" && typeof s.date === "string" && typeof s.timestamp === "string";
}

function isArtifact(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const { kind, data } = value as { kind?: unknown; data?: Record<string, unknown> };
  if (!data || typeof data !== "object") return false;
  if (kind === "coaching-card") {
    return Array.isArray(data.rows) && data.rows.every((row) =>
      !!row && typeof row.skill === "string" && typeof row.score === "number" && Array.isArray(row.sources) && row.sources.every(isSource));
  }
  if (kind === "call-moments") {
    return Array.isArray(data.moments) && data.moments.every((m) => isSource(m) && typeof m.quote === "string");
  }
  return false;
}

function safeLocalStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}
