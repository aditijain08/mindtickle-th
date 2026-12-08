import { describe, expect, it } from "vitest";
import { PROMPTS, streamAnswer } from "../../mock/streamAnswer";
import { citationsForCall, citedCalls, leadInTimestamps, sourcesOf } from "./citations";
import { createAssistantController } from "./controller";
import { currentConversation, initialState, liveTurn, reducer } from "./reducer";
import { createAssistantStore, STORAGE_KEY } from "./store";
import type { AssistantState } from "./types";

const home = { name: "home" } as const;

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() { return data.size; },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, value),
  };
}

/** Run the real mock with no delays. */
const instantAsk = (prompt: string, options: { signal: AbortSignal }) => streamAnswer(prompt, { ...options, speed: 0 });

function turns(state: AssistantState) {
  return currentConversation(state)?.turns ?? [];
}

describe("reducer", () => {
  it("starts a conversation on the first question and opens inline", () => {
    const state = reducer(initialState, { type: "ask", conversationId: "c", turnId: "t1", prompt: "Hi", askedOn: home, now: 1 });
    expect(state.currentId).toBe("c");
    expect(state.form).toBe("inline");
    expect(turns(state)[0]).toMatchObject({ prompt: "Hi", phase: "thinking", text: "" });
  });

  it("moves thinking → streaming → done as events arrive", () => {
    let state = reducer(initialState, { type: "ask", conversationId: "c", turnId: "t1", prompt: "Hi", askedOn: home, now: 0 });
    state = reducer(state, { type: "event", turnId: "t1", event: { type: "status", label: "Looking" }, now: 400 });
    expect(turns(state)[0].phase).toBe("thinking");
    state = reducer(state, { type: "event", turnId: "t1", event: { type: "text", delta: "A" }, now: 3200 });
    state = reducer(state, { type: "event", turnId: "t1", event: { type: "text", delta: "B" }, now: 3700 });
    expect(turns(state)[0]).toMatchObject({ phase: "streaming", text: "AB", firstTextAt: 3200 });
    state = reducer(state, { type: "event", turnId: "t1", event: { type: "done" }, now: 5000 });
    expect(turns(state)[0]).toMatchObject({ phase: "done", endedAt: 5000 });
  });

  it("stops the running answer when a new question is asked, and ignores its late events", () => {
    let state = reducer(initialState, { type: "ask", conversationId: "c", turnId: "t1", prompt: "One", askedOn: home, now: 0 });
    state = reducer(state, { type: "ask", conversationId: "ignored", turnId: "t2", prompt: "Two", askedOn: home, now: 10 });
    expect(turns(state).map((turn) => turn.phase)).toEqual(["stopped", "thinking"]);
    const late = reducer(state, { type: "event", turnId: "t1", event: { type: "text", delta: "late" }, now: 20 });
    expect(late).toBe(state);
  });

  it("keeps the conversation and form choice independent", () => {
    let state = reducer(initialState, { type: "ask", conversationId: "c", turnId: "t1", prompt: "One", askedOn: home, now: 0 });
    state = reducer(state, { type: "setForm", form: "panel" });
    state = reducer(state, { type: "ask", conversationId: "x", turnId: "t2", prompt: "Two", askedOn: home, now: 1 });
    expect(state.form).toBe("panel");
    state = reducer(state, { type: "setForm", form: "collapsed" });
    expect(turns(state)).toHaveLength(2);
  });

  it("starts a new conversation and can reopen the old one", () => {
    let state = reducer(initialState, { type: "ask", conversationId: "a", turnId: "t1", prompt: "One", askedOn: home, now: 0 });
    state = reducer(state, { type: "newConversation", now: 1 });
    expect(state.currentId).toBeNull();
    state = reducer(state, { type: "ask", conversationId: "b", turnId: "t2", prompt: "Two", askedOn: home, now: 2 });
    expect(state.conversations.map((c) => c.id)).toEqual(["b", "a"]);
    expect(turns(state)).toHaveLength(1);
    state = reducer(state, { type: "openConversation", id: "a", now: 3 });
    expect(turns(state)[0].prompt).toBe("One");
  });

  it("steps through cited moments within bounds", () => {
    const moments = [
      { callId: "c2", callTitle: "", date: "", timestamp: "31:50" },
      { callId: "c4", callTitle: "", date: "", timestamp: "27:05" },
    ];
    let state = reducer(initialState, { type: "openSource", turnId: "t", moments, index: 0 });
    state = reducer(state, { type: "stepSource", delta: -1 });
    expect(state.activeSource?.index).toBe(0);
    state = reducer(state, { type: "stepSource", delta: 1 });
    state = reducer(state, { type: "stepSource", delta: 1 });
    expect(state.activeSource?.index).toBe(1);
  });
});

describe("store persistence", () => {
  it("restores conversations collapsed, and marks a mid-stream turn as stopped", () => {
    const storage = memoryStorage();
    const first = createAssistantStore(storage);
    first.dispatch({ type: "ask", conversationId: "c", turnId: "t1", prompt: "Hi", askedOn: home, now: 0 });
    first.dispatch({ type: "event", turnId: "t1", event: { type: "text", delta: "Part" }, now: 1 });
    first.flush();

    const second = createAssistantStore(storage);
    const state = second.getState();
    expect(state.form).toBe("collapsed");
    expect(turns(state)[0]).toMatchObject({ text: "Part", phase: "stopped" });
    expect(liveTurn(state)).toBeUndefined();
  });

  it("ignores unreadable saved data", () => {
    const storage = memoryStorage();
    storage.setItem(STORAGE_KEY, "{not json");
    expect(createAssistantStore(storage).getState()).toEqual(initialState);
  });

  it("drops a saved turn whose artifact has the wrong shape", () => {
    const storage = memoryStorage();
    const turn = { id: "t", prompt: "Hi", askedOn: home, phase: "done", steps: [], text: "", suggestions: [], startedAt: 0 };
    storage.setItem(STORAGE_KEY, JSON.stringify({
      version: 1,
      currentId: "ok",
      conversations: [
        { id: "ok", title: "Hi", updatedAt: 0, turns: [turn] },
        { id: "bad", title: "Hi", updatedAt: 0, turns: [{ ...turn, artifact: { kind: "call-moments", data: {} } }] },
      ],
    }));
    expect(createAssistantStore(storage).getState().conversations.map((c) => c.id)).toEqual(["ok"]);
  });

  it("drops saved conversations with the wrong shape instead of crashing", () => {
    const storage = memoryStorage();
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, conversations: [{ id: "a" }, null], currentId: "a" }));
    expect(createAssistantStore(storage).getState()).toEqual(initialState);
  });
});

describe("controller", () => {
  it("streams the overview into a finished turn with a coaching card", async () => {
    const store = createAssistantStore(null);
    await createAssistantController(store, instantAsk).ask(PROMPTS.overview, home);
    const turn = turns(store.getState())[0];
    expect(turn.phase).toBe("done");
    expect(turn.steps).toHaveLength(3);
    expect(turn.artifact?.kind).toBe("coaching-card");
    expect(turn.suggestions).toEqual([PROMPTS.stakeholders, PROMPTS.oneOnOne]);
  });

  it("stop keeps the partial answer and marks it stopped", async () => {
    const store = createAssistantStore(null);
    const controller = createAssistantController(store);
    const running = controller.ask(PROMPTS.overview, home); // real timing
    controller.stop();
    await running;
    expect(turns(store.getState())[0].phase).toBe("stopped");
  });

  it("marks a backend error as failed, not stopped", async () => {
    const store = createAssistantStore(null);
    async function* broken() {
      yield { type: "text" as const, delta: "Part" };
      throw new Error("network");
    }
    const quiet = console.error;
    console.error = () => {};
    await createAssistantController(store, broken).ask("Hi", home);
    console.error = quiet;
    expect(turns(store.getState())[0]).toMatchObject({ phase: "failed", text: "Part" });
  });
});

describe("citations", () => {
  it("lists the cited calls and the citations into one call", async () => {
    const store = createAssistantStore(null);
    const controller = createAssistantController(store, instantAsk);
    await controller.ask(PROMPTS.overview, home);
    await controller.ask(PROMPTS.stakeholders, home);
    const [overview, stakeholders] = turns(store.getState());

    expect(sourcesOf(overview.artifact)).toHaveLength(5);
    expect(citedCalls(overview.artifact).map((call) => call.callId)).toEqual(["c3", "c1", "c2", "c4", "c6"]);
    expect(citedCalls(stakeholders.artifact).map((call) => call.callId)).toEqual(["c2", "c4", "c6"]);

    const onC6 = citationsForCall(currentConversation(store.getState()), "c6");
    expect(onC6.map((citation) => citation.reason)).toEqual([
      "Stakeholder discovery",
      "Calls that ended without mapping the decision",
    ]);
  });

  it("finds the lines leading up to a cited line", () => {
    expect(leadInTimestamps("c6", "14:02")).toEqual(["10:50", "11:30", "12:40"]);
    expect(leadInTimestamps("c6", "nope")).toEqual([]);
  });
});

describe("whenLabel", () => {
  it("says the time today, Yesterday, then the date", async () => {
    const { whenLabel } = await import("./whenLabel");
    const now = new Date(2026, 8, 4, 15, 0).getTime();
    expect(whenLabel(new Date(2026, 8, 4, 9, 5).getTime(), now)).toBe("9:05 AM");
    expect(whenLabel(new Date(2026, 8, 3, 18, 0).getTime(), now)).toBe("Yesterday");
    expect(whenLabel(new Date(2026, 8, 1, 18, 0).getTime(), now)).toBe("Sep 1");
    expect(whenLabel(new Date(2025, 11, 20, 18, 0).getTime(), now)).toBe("Dec 20, 2025");
  });
});

describe("archive and delete", () => {
  function twoConversations() {
    let state = reducer(initialState, { type: "ask", conversationId: "a", turnId: "a1", prompt: "First", askedOn: home, now: 0 });
    state = reducer(state, { type: "event", turnId: "a1", event: { type: "done" }, now: 1 });
    state = reducer(state, { type: "newConversation", now: 2 });
    state = reducer(state, { type: "ask", conversationId: "b", turnId: "b1", prompt: "Second", askedOn: home, now: 3 });
    return state; // b is current and still thinking
  }

  it("archiving the open conversation stops its answer and shows a fresh one", () => {
    const state = reducer(twoConversations(), { type: "archiveConversation", id: "b", now: 10 });
    expect(state.currentId).toBeNull();
    const archived = state.conversations.find((c) => c.id === "b");
    expect(archived).toMatchObject({ archivedAt: 10 });
    expect(archived?.turns[0].phase).toBe("stopped");
  });

  it("asking in an archived conversation brings it back to active", () => {
    let state = reducer(twoConversations(), { type: "archiveConversation", id: "a", now: 10 });
    state = reducer(state, { type: "openConversation", id: "a", now: 11 });
    state = reducer(state, { type: "ask", conversationId: "x", turnId: "a2", prompt: "More", askedOn: home, now: 12 });
    expect(currentConversation(state)).toMatchObject({ id: "a" });
    expect(currentConversation(state)?.archivedAt).toBeUndefined();
  });

  it("restores and deletes, and drops a reviewed moment from a deleted conversation", () => {
    let state = reducer(twoConversations(), { type: "archiveConversation", id: "a", now: 10 });
    state = reducer(state, { type: "unarchiveConversation", id: "a", now: 11 });
    expect(state.conversations.find((c) => c.id === "a")?.archivedAt).toBeUndefined();
    const moment = { callId: "c1", callTitle: "X", date: "2026-08-06", timestamp: "08:41" };
    state = reducer(state, { type: "openSource", turnId: "b1", moments: [moment], index: 0 });
    state = reducer(state, { type: "deleteConversation", id: "b", now: 20 });
    expect(state.conversations.map((c) => c.id)).toEqual(["a"]);
    expect(state.currentId).toBeNull();
    expect(state.activeSource).toBeNull();
  });

  it("moves the oldest active conversations to Archived instead of losing them", () => {
    let state = reducer(initialState, { type: "ask", conversationId: "old", turnId: "o1", prompt: "Old", askedOn: home, now: 0 });
    state = reducer(state, { type: "archiveConversation", id: "old", now: 1 });
    for (let i = 0; i < 8; i++) {
      state = reducer(state, { type: "newConversation", now: 2 + i });
      state = reducer(state, { type: "ask", conversationId: `n${i}`, turnId: `t${i}`, prompt: `Q${i}`, askedOn: home, now: 2 + i });
    }
    expect(state.conversations.filter((c) => c.archivedAt === undefined)).toHaveLength(6);
    expect(state.conversations.filter((c) => c.archivedAt !== undefined).map((c) => c.id).sort()).toEqual(["n0", "n1", "old"]);
  });

  it("restoring puts the conversation at the top of Active", () => {
    let state = reducer(initialState, { type: "ask", conversationId: "a", turnId: "a1", prompt: "A", askedOn: home, now: 0 });
    state = reducer(state, { type: "archiveConversation", id: "a", now: 1 });
    state = reducer(state, { type: "ask", conversationId: "b", turnId: "b1", prompt: "B", askedOn: home, now: 2 });
    state = reducer(state, { type: "unarchiveConversation", id: "a", now: 3 });
    expect(state.conversations.map((c) => c.id)).toEqual(["a", "b"]);
  });
});

describe("feedback", () => {
  it("rates only finished answers, and clears", () => {
    let state = reducer(initialState, { type: "ask", conversationId: "c", turnId: "t1", prompt: "Hi", askedOn: home, now: 0 });
    const whileLive = reducer(state, { type: "setFeedback", turnId: "t1", feedback: { rating: "up", at: 1 } });
    expect(whileLive).toBe(state);
    state = reducer(state, { type: "event", turnId: "t1", event: { type: "done" }, now: 2 });
    state = reducer(state, { type: "setFeedback", turnId: "t1", feedback: { rating: "down", reasons: ["Score seems off"], at: 3 } });
    expect(turns(state)[0].feedback).toMatchObject({ rating: "down", reasons: ["Score seems off"] });
    state = reducer(state, { type: "setFeedback", turnId: "t1", feedback: null });
    expect(turns(state)[0].feedback).toBeUndefined();
  });

  it("keeps feedback across a reload, and drops only a malformed rating", () => {
    const storage = memoryStorage();
    const store = createAssistantStore(storage);
    store.dispatch({ type: "ask", conversationId: "c", turnId: "t1", prompt: "Hi", askedOn: home, now: 0 });
    store.dispatch({ type: "event", turnId: "t1", event: { type: "done" }, now: 1 });
    store.dispatch({ type: "setFeedback", turnId: "t1", feedback: { rating: "up", at: 2 } });
    expect(turns(createAssistantStore(storage).getState())[0].feedback).toMatchObject({ rating: "up" });

    const saved = JSON.parse(storage.getItem(STORAGE_KEY)!);
    saved.conversations[0].turns[0].feedback = { rating: "meh" };
    storage.setItem(STORAGE_KEY, JSON.stringify(saved));
    const reloaded = createAssistantStore(storage).getState();
    expect(reloaded.conversations).toHaveLength(1);
    expect(turns(reloaded)[0].feedback).toBeUndefined();
  });
});
