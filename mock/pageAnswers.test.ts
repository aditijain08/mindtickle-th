import { describe, expect, it } from "vitest";
import { CALLS, findCall } from "./calls";
import { namedPrompt, PAGE_PROMPTS, pageAnswer, streamScript } from "./pageAnswers";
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
    for (const prompt of [PAGE_PROMPTS.summary, PAGE_PROMPTS.ending, namedPrompt.summary(id), namedPrompt.ending(id)]) {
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
