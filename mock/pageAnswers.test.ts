import { describe, expect, it } from "vitest";
import { CALLS, findCall } from "./calls";
import { namedPrompt, PAGE_PROMPTS, pageAnswer, QUOTE_PROMPTS, quoteAnswer, quotePrompts, streamScript } from "./pageAnswers";
import { PROMPTS } from "./streamAnswer";
import type { StreamEvent } from "./types";

async function collect(prompt: string, page?: Parameters<typeof pageAnswer>[1]): Promise<StreamEvent[]> {
  const steps = pageAnswer(prompt, page);
  if (!steps) throw new Error(`No page answer for "${prompt}"`);
  const events: StreamEvent[] = [];
  for await (const event of streamScript(steps, { speed: 0 })) events.push(event);
  return events;
}

describe("pageAnswer", () => {
  it("leaves the original prompts to streamAnswer", () => {
    for (const prompt of Object.values(PROMPTS)) {
      expect(pageAnswer(prompt, { name: "call", id: "c2" })).toBeNull();
    }
    expect(pageAnswer("What's the weather?", { name: "home" })).toBeNull();
  });

  it("needs a call: 'this call' off a call page has no answer", () => {
    expect(pageAnswer(PAGE_PROMPTS.summary, { name: "home" })).toBeNull();
  });

  it.each(CALLS.map((call) => call.id))("answers summary and ending for %s with real transcript lines", async (id) => {
    for (const prompt of [PAGE_PROMPTS.summary, PAGE_PROMPTS.ending, PAGE_PROMPTS.review, namedPrompt.summary(id), namedPrompt.ending(id)]) {
      const events = await collect(prompt, { name: "call", id });
      expect(events.at(-1)).toEqual({ type: "done" });
      const artifact = events.find((event) => event.type === "artifact");
      expect(artifact?.type === "artifact" && artifact.kind).toBe("call-moments");
      if (artifact?.type !== "artifact" || artifact.kind !== "call-moments") continue;
      expect(artifact.data.moments.length).toBeGreaterThan(0);
      for (const moment of artifact.data.moments) {
        const line = findCall(moment.callId)?.transcript.find((candidate) => candidate.t === moment.timestamp);
        expect(line?.text).toBe(moment.quote);
      }
    }
  });

  it("ranks calls to review from any page, citing real lines", async () => {
    const events = await collect(PAGE_PROMPTS.triage, { name: "calls" });
    const artifact = events.find((event) => event.type === "artifact");
    expect(artifact?.type === "artifact" && artifact.kind === "call-moments" && artifact.data.moments.map((m) => m.callId)).toEqual(["c6", "c2", "c4"]);
  });

  it("stops without done when aborted", async () => {
    const controller = new AbortController();
    const events: StreamEvent[] = [];
    for await (const event of streamScript(pageAnswer(PAGE_PROMPTS.triage)!, { speed: 0, signal: controller.signal })) {
      events.push(event);
      controller.abort();
    }
    expect(events).toHaveLength(1);
  });
});

describe("quoteAnswer", () => {
  const play = async (steps: NonNullable<ReturnType<typeof quoteAnswer>>) => {
    const events: StreamEvent[] = [];
    for await (const event of streamScript(steps, { speed: 0 })) events.push(event);
    return events;
  };

  it("answers every suggested question about every transcript line, citing real lines", async () => {
    for (const call of CALLS) {
      for (const line of call.transcript) {
        const quote = { text: line.text, callId: call.id, timestamp: line.t };
        for (const prompt of [...Object.values(QUOTE_PROMPTS), "Was this a good question?", "What does this mean"]) {
          const steps = quoteAnswer(prompt, quote);
          expect(steps, `${call.id} ${line.t} ${prompt}`).not.toBeNull();
          const events = await play(steps!);
          expect(events.at(-1)).toEqual({ type: "done" });
          expect(events.some((event) => event.type === "text" && event.delta.length > 0)).toBe(true);
          for (const event of events) {
            if (event.type !== "artifact" || event.kind !== "call-moments") continue;
            for (const moment of event.data.moments) {
              const cited = findCall(moment.callId)?.transcript.find((candidate) => candidate.t === moment.timestamp);
              expect(cited?.text).toBe(moment.quote);
            }
          }
        }
      }
    }
  });

  it("similar moments come from other calls", async () => {
    const events = await play(quoteAnswer(QUOTE_PROMPTS.similar, { text: "", callId: "c2", timestamp: "06:15" })!);
    const artifact = events.find((event) => event.type === "artifact");
    if (artifact?.type === "artifact" && artifact.kind === "call-moments") {
      expect(artifact.data.moments.every((moment) => moment.callId !== "c2")).toBe(true);
    }
  });

  it("leaves text from outside a transcript to the usual answers", () => {
    expect(quoteAnswer(QUOTE_PROMPTS.explain, { text: "Team overview" })).toBeNull();
    expect(quoteAnswer(QUOTE_PROMPTS.explain, { text: "x", callId: "c2", timestamp: "99:99" })).toBeNull();
  });

  it("suggests questions about the line, or about a call the text names", () => {
    expect(quotePrompts({ text: "x", callId: "c2", timestamp: "06:15" })).toEqual(Object.values(QUOTE_PROMPTS));
    expect(quotePrompts({ text: "Harborview Port Authority · Discovery" })).toEqual([namedPrompt.summary("c2"), namedPrompt.ending("c2")]);
    expect(quotePrompts({ text: "Good to see you" })).toEqual([]);
  });
});

describe("judging Marcus's own line", () => {
  it("counts a question with 'what' mid-sentence as open", async () => {
    const steps = quoteAnswer("Was this a good question?", { text: "", callId: "c2", timestamp: "17:40" })!;
    const events: StreamEvent[] = [];
    for await (const event of streamScript(steps, { speed: 0 })) events.push(event);
    const text = events.map((event) => (event.type === "text" ? event.delta : "")).join("");
    expect(text).toMatch(/^Yes\. It's an open question/);
  });
});
