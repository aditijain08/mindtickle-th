import { findCall } from "../../mock/calls";
import type { Route } from "../shell/router";

/**
 * A conversation's title from its first question. A question about "this call"
 * names the call, so the conversations list still makes sense from another page.
 */
export function conversationTitle(prompt: string, askedOn: Route): string {
  const call = askedOn.name === "call" && /\bthis call\b/i.test(prompt) ? findCall(askedOn.id) : undefined;
  return call ? `${prompt} — ${call.title}` : prompt;
}
