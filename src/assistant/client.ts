import { pageAnswer, streamScript } from "../../mock/pageAnswers";
import { streamAnswer } from "../../mock/streamAnswer";
import type { StreamEvent } from "../../mock/types";
import type { Route } from "../shell/router";
import type { Feedback } from "./types";

/**
 * The assistant's only connection to a backend. Today it is the scripted mock;
 * a real API replaces the body of `ask` and nothing else changes.
 *
 * Contract: yields events in order and ends with `done`. If `signal` aborts,
 * it returns early without `done` and without throwing.
 */
export type AskOptions = { signal: AbortSignal; askedOn?: Route; speed?: number };

export function ask(prompt: string, { signal, speed, askedOn }: AskOptions): AsyncGenerator<StreamEvent> {
  // Page questions ("Summarise this call") are answered from the page they were asked on;
  // everything else goes to the original mock. A real backend would receive `askedOn` directly.
  const page = askedOn && (askedOn.name === "call" ? { name: "call" as const, id: askedOn.id } : { name: askedOn.name });
  const script = pageAnswer(prompt, page);
  return script ? streamScript(script, { signal, speed }) : streamAnswer(prompt, { signal, speed });
}

/**
 * Send Jordan's rating of an answer. The mock has no endpoint, so this only
 * logs in development; a real API posts it here. One record per turn, latest
 * wins (a 👎 is sent at once, then again with reasons if Jordan adds them);
 * `null` withdraws the rating.
 */
export async function sendFeedback(turnId: string, feedback: Feedback | null): Promise<void> {
  if (import.meta.env.DEV) console.info("[assistant] feedback", turnId, feedback);
}
