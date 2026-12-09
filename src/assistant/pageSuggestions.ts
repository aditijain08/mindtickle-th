import { findCall } from "../../mock/calls";
import { PAGE_PROMPTS } from "../../mock/pageAnswers";
import { PROMPTS } from "../../mock/streamAnswer";
import type { Route } from "../shell/router";
import { ASSISTANT_NAME } from "./brand";

/** What the assistant offers before the first question, for the page Jordan is on. Every prompt has an answer. */
export function startersFor(route: Route): { lead: string; prompts: string[] } {
  switch (route.name) {
    case "call": {
      const call = findCall(route.id);
      if (!call) break;
      return {
        lead: "Ask about this call, or about Marcus's quarter. Select any line on the page to ask about it.",
        prompts: [PAGE_PROMPTS.review, PAGE_PROMPTS.summary, PAGE_PROMPTS.ending],
      };
    }
    case "calls":
      return {
        lead: "Ask about Marcus's discovery calls this quarter.",
        prompts: [PAGE_PROMPTS.triage, PROMPTS.stakeholders, PROMPTS.overview],
      };
    case "home":
      break;
  }
  return { lead: "Ask about Marcus Bell's discovery calls this quarter.", prompts: Object.values(PROMPTS) };
}

/** Which page a route is, for "has Jordan moved since asking?" (a call's timestamp doesn't count). */
export function pageKey(route: Route): string {
  return route.name === "call" ? `call:${route.id}` : route.name;
}

/** The collapsed input's hint: what Jordan can ask about on this page. */
export function pageHint(route: Route): string {
  switch (route.name) {
    case "call":
      // The call's title is on the page, and repeating it makes the pill truncate.
      return `Ask ${ASSISTANT_NAME} about this call`;
    case "calls":
      return `Ask ${ASSISTANT_NAME} about Marcus's calls`;
    case "home":
      return `Ask ${ASSISTANT_NAME} about your team`;
  }
}

/** A question whose answer depends on the page it is asked on ("Summarise this call"). */
export function isPagePrompt(prompt: string): boolean {
  return (Object.values(PAGE_PROMPTS) as string[]).includes(prompt);
}
