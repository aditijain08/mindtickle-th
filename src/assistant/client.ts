import { pageAnswer, quoteAnswer, streamScript } from "../../mock/pageAnswers";
import { streamAnswer } from "../../mock/streamAnswer";
import type { StreamEvent } from "../../mock/types";
import type { Route } from "../shell/router";
import type { AskContext, Feedback } from "./types";

/**
 * The assistant's only connection to a backend. Today it is the scripted mock;
 * a real API replaces the body of `ask` and nothing else changes.
 *
 * Contract: yields events in order and ends with `done`. If `signal` aborts,
 * it returns early without `done` and without throwing.
 */
/** `context`: what the question is about; null means "nothing in particular"; absent (older turns) means the page it was asked on. */
export type AskOptions = { signal: AbortSignal; askedOn?: Route; context?: AskContext | null; speed?: number };

export function ask(prompt: string, { signal, speed, askedOn, context }: AskOptions): AsyncGenerator<StreamEvent> {
  // Questions about a selected line are answered from that line. "This call" means the call in the context:
  // with the call chip removed, the question is about everything. Everything else goes to the original mock.
  // A real backend would receive `askedOn` and `context` directly.
  const quoted = context?.kind === "quote" ? quoteAnswer(prompt, context) : null;
  const callId =
    context === undefined
      ? askedOn?.name === "call"
        ? askedOn.id
        : undefined
      : context?.kind === "call"
        ? context.callId
        : context?.callId;
  const page = callId ? { name: "call" as const, id: callId } : askedOn && askedOn.name !== "call" ? { name: askedOn.name } : undefined;
  const script = quoted ?? pageAnswer(prompt, page);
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
