import { describe, expect, it } from "vitest";
import { CALLS } from "./calls";
import { PROMPTS, streamAnswer } from "./streamAnswer";
import type { StreamEvent } from "./types";

async function collect(prompt: string): Promise<StreamEvent[]> {
  const events: StreamEvent[] = [];
  for await (const event of streamAnswer(prompt, { speed: 0 })) events.push(event);
  return events;
}

const shape = (events: StreamEvent[]) =>
  events.map((event) => (event.type === "artifact" ? `artifact:${event.kind}` : event.type));

function artifact<K extends "coaching-card" | "call-moments">(events: StreamEvent[], kind: K) {
  const found = events.find((event) => event.type === "artifact" && event.kind === kind);
  if (!found || found.type !== "artifact") throw new Error(`No ${kind} artifact in the stream`);
  return found.data as Extract<StreamEvent, { type: "artifact"; kind: K }>["data"];
}

describe("streamAnswer", () => {
  it("answers the overview question with three statuses, three text chunks and the coaching card", async () => {
    const events = await collect(PROMPTS.overview);
    expect(shape(events)).toEqual([
      "status",
      "status",
      "status",
      "text",
      "text",
      "text",
      "artifact:coaching-card",
      "suggestions",
      "done",
    ]);
  });

  it.each([
    {
      name: "stakeholder prompt",
      prompt: PROMPTS.stakeholders,
      expected: ["status", "text", "text", "artifact:call-moments", "suggestions", "done"],
      verify: (events: StreamEvent[]) => expect(artifact(events, "call-moments").moments).toHaveLength(3),
    },
    {
      name: "stakeholder keyword in capitals with extra spaces and punctuation",
      prompt: "  SHOW ME WHERE HE MISSED THE   STAKEHOLDERS!! ",
      expected: ["status", "text", "text", "artifact:call-moments", "suggestions", "done"],
    },
    {
      name: "1:1 prompt",
      prompt: PROMPTS.oneOnOne,
      expected: ["status", "text", "text", "text", "suggestions", "done"],
    },
    {
      name: "1:1 keyword variant",
      prompt: "what should I say in our one on one with Marcus",
      expected: ["status", "text", "text", "text", "suggestions", "done"],
    },
    {
      name: "unrelated prompt",
      prompt: "What's the weather?",
      expected: ["status", "text", "suggestions", "done"],
      verify: (events: StreamEvent[]) => {
        expect(events.find((event) => event.type === "text")).toMatchObject({
          delta: expect.stringContaining("Marcus's discovery calls"),
        });
        expect(events.find((event) => event.type === "suggestions")).toEqual({
          type: "suggestions",
          items: [PROMPTS.overview],
        });
      },
    },
  ])("routes the $name to its scripted answer", async ({ prompt, expected, verify }) => {
    const events = await collect(prompt);
    expect(shape(events)).toEqual(expected);
    verify?.(events);
  });

  it("stops without further events or done when aborted during a pause", async () => {
    const controller = new AbortController();
    // A small speed keeps the real timers short while still exercising the abort-during-pause path.
    const stream = streamAnswer(PROMPTS.overview, { speed: 100, signal: controller.signal });

    const first = await stream.next();
    expect(first.value).toMatchObject({ type: "status" });

    const pending = stream.next(); // starts the next pause
    controller.abort();
    expect(await pending).toEqual({ done: true, value: undefined });
    expect(await stream.next()).toEqual({ done: true, value: undefined });
  });
});

describe("mock data", () => {
  it("every evidence source and moment points at a real transcript line", async () => {
    const card = artifact(await collect(PROMPTS.overview), "coaching-card");
    const moments = artifact(await collect(PROMPTS.stakeholders), "call-moments").moments;
    const sources = [...card.rows.flatMap((row) => row.sources), ...moments];
    expect(sources.length).toBeGreaterThan(0);

    for (const source of sources) {
      const call = CALLS.find((candidate) => candidate.id === source.callId);
      if (!call) throw new Error(`Unknown call ${source.callId}`);
      expect(source.callTitle).toBe(call.title);
      expect(source.date).toBe(call.date);
      expect(call.transcript.some((line) => line.t === source.timestamp)).toBe(true);
    }

    for (const moment of moments) {
      const line = CALLS.find((call) => call.id === moment.callId)?.transcript.find((entry) => entry.t === moment.timestamp);
      expect(moment.quote).toBe(line?.text);
      expect(moment.speaker).toBe(line?.speaker);
    }
  });
});
