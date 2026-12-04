import { useState } from "react";
import { PROMPTS } from "../mock/streamAnswer";
import { Icons } from "./icons";
import type { Route } from "./shell/router";

type AssistantExperienceProps = {
  /** The page Jordan is on. Read it to make your answer aware of where it was asked. */
  route: Route;
  /** Go to another page, e.g. navigate(href({ name: "call", id: "c3", t: "08:41" })). */
  navigate: (to: string) => void;
};

/**
 * Candidate starting point.
 *
 * This component owns both the entry point (the input at the bottom of the
 * page) and the whole experience that follows it. It stays mounted for the life
 * of the app, so it keeps its state while Jordan moves between pages. You choose
 * its form, hierarchy, interaction and motion. Consume `streamAnswer(prompt,
 * { signal })` from `../mock/streamAnswer` and abort the signal when an answer
 * is cancelled or replaced.
 *
 * The stub below keeps the input and says it was invoked. Replace it.
 */
export function AssistantExperience(_props: AssistantExperienceProps) {
  const [prompt, setPrompt] = useState<string>(PROMPTS.overview);
  const [isInvoked, setIsInvoked] = useState(false);

  return (
    <form
      className="assistant-trigger"
      aria-label="AI Assistant"
      onSubmit={(event) => {
        event.preventDefault();
        setIsInvoked(true);
      }}
    >
      <label className="sr-only" htmlFor="assistant-prompt">Ask AI Assistant anything</label>
      <input id="assistant-prompt" value={prompt} autoComplete="off" onChange={(event) => setPrompt(event.target.value)} />
      {isInvoked ? <span className="assistant-note" aria-hidden="true">Assistant invoked</span> : null}
      <span className="sr-only" aria-live="polite">{isInvoked ? "Assistant invoked" : ""}</span>
      <button className="icon-button optional-action" type="button" aria-label="Voice input" disabled><Icons.mic data-icon="inline-only" /></button>
      <button className="icon-button primary" type="submit" aria-label="Ask AI Assistant"><Icons.arrowUp data-icon="inline-only" /></button>
    </form>
  );
}
