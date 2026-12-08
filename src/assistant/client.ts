import { streamAnswer } from "../../mock/streamAnswer";
import type { StreamEvent } from "../../mock/types";
import type { Route } from "../shell/router";

/**
 * The assistant's only connection to a backend. Today it is the scripted mock;
 * a real API replaces the body of `ask` and nothing else changes.
 *
 * Contract: yields events in order and ends with `done`. If `signal` aborts,
 * it returns early without `done` and without throwing.
 */
export type AskOptions = { signal: AbortSignal; askedOn?: Route; speed?: number };

export function ask(prompt: string, { signal, speed }: AskOptions): AsyncGenerator<StreamEvent> {
  // The mock does not use page context; a real backend would receive `askedOn`.
  return streamAnswer(prompt, { signal, speed });
}
