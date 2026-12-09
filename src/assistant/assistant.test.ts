import { describe, expect, it } from "vitest";
import { PROMPTS, streamAnswer } from "../../mock/streamAnswer";
import { citedCalls, sourcesOf } from "./citations";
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

  it("opens a cited moment within bounds, and clears it", () => {
    const moments = [
      { callId: "c2", callTitle: "", date: "", timestamp: "31:50" },
      { callId: "c4", callTitle: "", date: "", timestamp: "27:05" },
    ];
    const state = reducer(initialState, { type: "openSource", turnId: "t", moments, index: 5 });
    expect(state.activeSource?.index).toBe(1);
    expect(reducer(state, { type: "clearSource" }).activeSource).toBeNull();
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

  it("stop before any answer takes the question back (and an emptied conversation with it)", async () => {
    const store = createAssistantStore(null);
    const controller = createAssistantController(store);
    const running = controller.ask(PROMPTS.overview, home); // real timing: still thinking
    const withdrawn = controller.stop();
    await running;
    expect(withdrawn?.prompt).toBe(PROMPTS.overview);
    expect(store.getState().conversations).toHaveLength(0);
    expect(store.getState().currentId).toBeNull();
  });

  it("stop before any answer keeps the earlier turns of the conversation", async () => {
    const store = createAssistantStore(null);
    const controller = createAssistantController(store, instantAsk);
    await controller.ask(PROMPTS.overview, home);
    const slow = createAssistantController(store); // real timing for the second question
    const running = slow.ask(PROMPTS.stakeholders, home);
    expect(slow.stop()?.prompt).toBe(PROMPTS.stakeholders);
    await running;
    expect(turns(store.getState()).map((turn) => turn.prompt)).toEqual([PROMPTS.overview]);
  });

  it("taking a question back undoes it exactly: an archived conversation stays archived", async () => {
    const store = createAssistantStore(null);
    const controller = createAssistantController(store, instantAsk);
    await controller.ask(PROMPTS.overview, home);
    const id = store.getState().currentId!;
    controller.archiveConversation(id);
    controller.openConversation(id);
    const before = store.getState().conversations;
    const slow = createAssistantController(store);
    const running = slow.ask(PROMPTS.stakeholders, home);
    expect(store.getState().conversations[0].archivedAt).toBeUndefined(); // asking un-archived it
    slow.stop();
    await running;
    expect(store.getState().conversations).toEqual(before);
    expect(store.getState().conversations[0].archivedAt).toBeDefined();
  });

  function gated() {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    async function* slow(_prompt: string, { signal }: { signal: AbortSignal }) {
      yield { type: "status" as const, label: "Reading" };
      await Promise.race([gate, new Promise((resolve) => signal.addEventListener("abort", resolve, { once: true }))]);
      if (signal.aborted) return;
      yield { type: "text" as const, delta: "Answer" };
      yield { type: "done" as const };
    }
    return { slow, release: () => release() };
  }

  it("an answer keeps coming after switching to another conversation", async () => {
    const store = createAssistantStore(null);
    const { slow, release } = gated();
    const controller = createAssistantController(store, slow);
    const first = controller.ask("First", home);
    const firstId = store.getState().currentId!;
    controller.newConversation();
    const second = controller.ask("Second", home);
    release();
    await Promise.all([first, second]);
    const phases = store.getState().conversations.map((c) => [c.id === firstId ? "first" : "second", c.turns[0].phase]);
    expect(phases).toEqual(expect.arrayContaining([["first", "done"], ["second", "done"]]));
  });

  it("archiving a conversation stops its answer, even in the background", async () => {
    const store = createAssistantStore(null);
    const { slow } = gated();
    const controller = createAssistantController(store, slow);
    const first = controller.ask("First", home);
    const firstId = store.getState().currentId!;
    controller.newConversation();
    controller.archiveConversation(firstId);
    await first;
    expect(store.getState().conversations.find((c) => c.id === firstId)?.turns[0].phase).toBe("stopped");
  });

  it("stop mid-answer keeps the partial answer and marks it stopped", async () => {
    const store = createAssistantStore(null);
    async function* partial(_prompt: string, { signal }: { signal: AbortSignal }) {
      yield { type: "text" as const, delta: "Part" };
      await new Promise((resolve) => signal.addEventListener("abort", resolve, { once: true }));
    }
    const controller = createAssistantController(store, partial);
    const running = controller.ask("Hi", home);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(controller.stop()).toBeNull();
    await running;
    expect(turns(store.getState())[0]).toMatchObject({ phase: "stopped", text: "Part" });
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
  it("lists the cited calls", async () => {
    const store = createAssistantStore(null);
    const controller = createAssistantController(store, instantAsk);
    await controller.ask(PROMPTS.overview, home);
    await controller.ask(PROMPTS.stakeholders, home);
    const [overview, stakeholders] = turns(store.getState());

    expect(sourcesOf(overview.artifact)).toHaveLength(5);
    expect(citedCalls(overview.artifact).map((call) => call.callId)).toEqual(["c3", "c1", "c2", "c4", "c6"]);
    expect(citedCalls(stakeholders.artifact).map((call) => call.callId)).toEqual(["c2", "c4", "c6"]);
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
      state = reducer(state, { type: "event", turnId: `t${i}`, event: { type: "done" }, now: 2 + i });
    }
    expect(state.conversations.filter((c) => c.archivedAt === undefined)).toHaveLength(6);
    expect(state.conversations.filter((c) => c.archivedAt !== undefined).map((c) => c.id).sort()).toEqual(["n0", "n1", "old"]);
  });

  it("never archives a conversation whose answer is still coming", () => {
    let state = reducer(initialState, { type: "ask", conversationId: "busy", turnId: "b1", prompt: "Busy", askedOn: home, now: 0 });
    for (let i = 0; i < 7; i++) {
      state = reducer(state, { type: "newConversation", now: 1 + i });
      state = reducer(state, { type: "ask", conversationId: `n${i}`, turnId: `t${i}`, prompt: `Q${i}`, askedOn: home, now: 1 + i });
      state = reducer(state, { type: "event", turnId: `t${i}`, event: { type: "done" }, now: 1 + i });
    }
    expect(state.conversations.find((c) => c.id === "busy")?.archivedAt).toBeUndefined();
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
