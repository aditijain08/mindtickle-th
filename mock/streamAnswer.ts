import type { CallMoments, CoachingCard, StreamEvent } from "./types";

/**
 * The mock assistant backend, in plain words.
 *
 * `streamAnswer(prompt, { speed, signal })` is an async generator. Each prompt
 * is matched to one of four scripted answers; every script is a list of events
 * separated by pauses, always ending in `done`:
 *
 *   1. status events (progress labels), then
 *   2. text events (answer chunks to append in order), then
 *   3. at most one artifact (a complete, structured result), then
 *   4. one `suggestions` event (follow-up prompts to offer), then `done`.
 *
 * The three prompts in `PROMPTS` get scripted answers. The matching ignores
 * case, extra spaces and trailing punctuation, and falls back to keywords, so a
 * slightly different phrasing still lands on the right answer. Anything else
 * gets a short "I can only answer..." reply with one suggestion.
 *
 * Options:
 *   - `speed`: divides every pause. `0` removes pauses (use it in tests). The
 *     default timing is designed for the experience.
 *   - `signal`: if it aborts before or during a pause, the generator stops
 *     yielding and returns. It does not throw and it does not yield `done`, so
 *     treat an abort as "the consumer cancelled", not as a finished answer.
 *
 * Transcript pointers in artifacts (`callId` + `timestamp`) always match a line
 * in `mock/calls.ts`, so they are safe to turn into links.
 */

export const PROMPTS = {
  overview: "How is Marcus doing on discovery calls this quarter?",
  stakeholders: "Show me where he missed the stakeholders",
  oneOnOne: "What should I say in my 1:1 with Marcus?",
} as const;

const OVERVIEW_TEXT = [
  "Marcus is improving at discovery, especially when he slows down and follows the buyer's language.",
  " His strongest recent moment was turning a vague security concern into a concrete success measure.",
  " The next coaching opportunity is to involve more stakeholders before proposing a solution.",
];

const COACHING_CARD: CoachingCard = {
  rep: "Marcus Bell",
  period: "Last 6 discovery calls · Q3",
  summary: "Clear progress, with one repeatable gap in stakeholder discovery.",
  rows: [
    {
      id: "question-depth",
      skill: "Question depth",
      score: 4.1,
      evidence: "“What would need to be true for your team to trust an autonomous patrol?”",
      sources: [
        { callId: "c3", callTitle: "Brookfield · Security requirements", date: "2026-08-06", timestamp: "08:41" },
      ],
    },
    {
      id: "active-listening",
      skill: "Active listening",
      score: 3.8,
      evidence: "Marcus reflected Omar's compliance concern before moving to product detail.",
      sources: [
        { callId: "c1", callTitle: "Brookfield · Initial discovery", date: "2026-07-14", timestamp: "12:15" },
      ],
    },
    {
      id: "multithreading",
      skill: "Stakeholder discovery",
      score: 2.9,
      evidence: "Three calls ended without confirming who else shapes the decision.",
      sources: [
        { callId: "c2", callTitle: "Harborview Port Authority · Discovery", date: "2026-07-29", timestamp: "31:50" },
        { callId: "c4", callTitle: "Northgate University · Campus security discovery", date: "2026-08-13", timestamp: "27:05" },
        { callId: "c6", callTitle: "Brookfield · Operations walkthrough", date: "2026-08-27", timestamp: "14:02" },
      ],
    },
  ],
  nextStep: "In the next Brookfield call, ask who must validate operational and legal readiness.",
};

const STAKEHOLDER_MOMENTS: CallMoments = {
  title: "Calls that ended without mapping the decision",
  moments: [
    {
      callId: "c2",
      callTitle: "Harborview Port Authority · Discovery",
      date: "2026-07-29",
      timestamp: "31:50",
      speaker: "Marcus Bell",
      quote: "Great, let's meet next Tuesday. I'll bring the coastal flight data and a short overview of how patrols are scheduled. Thanks both, this was really useful.",
    },
    {
      callId: "c4",
      callTitle: "Northgate University · Campus security discovery",
      date: "2026-08-13",
      timestamp: "27:05",
      speaker: "Marcus Bell",
      quote: "Will do. I'll send a summary and the campus case studies tomorrow, plus a few times for a follow-up call. Thanks again.",
    },
    {
      callId: "c6",
      callTitle: "Brookfield · Operations walkthrough",
      date: "2026-08-27",
      timestamp: "14:02",
      speaker: "Marcus Bell",
      quote: "That covers what I needed. I'll pull together the proposal for the east yard pilot and have it to you by Friday.",
    },
  ],
};

/** One scripted step: wait `delay` ms (before dividing by speed), then emit `event`. */
type Step = readonly [delay: number, event: StreamEvent];

// Delays are relative to the previous event. The overview lands its statuses at
// about 0.4 s, 1.4 s and 2.4 s, its text from 3.2 s in 0.5 s steps, and the card
// 0.6 s after the last chunk.
const OVERVIEW_SCRIPT: Step[] = [
  [400, { type: "status", label: "Finding Marcus's discovery calls" }],
  [1000, { type: "status", label: "Reviewing 6 discovery calls" }],
  [1000, { type: "status", label: "Scoring against the discovery rubric" }],
  [800, { type: "text", delta: OVERVIEW_TEXT[0] }],
  [500, { type: "text", delta: OVERVIEW_TEXT[1] }],
  [500, { type: "text", delta: OVERVIEW_TEXT[2] }],
  [600, { type: "artifact", kind: "coaching-card", data: COACHING_CARD }],
  [400, { type: "suggestions", items: [PROMPTS.stakeholders, PROMPTS.oneOnOne] }],
  [0, { type: "done" }],
];

const STAKEHOLDER_SCRIPT: Step[] = [
  [700, { type: "status", label: "Finding the moments" }],
  [800, { type: "text", delta: "Three of the six calls ended without confirming who else shapes the decision: Harborview, Northgate and the Brookfield operations walkthrough." }],
  [500, { type: "text", delta: " The Brookfield call matters most, because that deal is active and enters security review this week." }],
  [600, { type: "artifact", kind: "call-moments", data: STAKEHOLDER_MOMENTS }],
  [400, { type: "suggestions", items: [PROMPTS.oneOnOne] }],
  [0, { type: "done" }],
];

const ONE_ON_ONE_SCRIPT: Step[] = [
  [700, { type: "status", label: "Drafting talking points" }],
  [800, { type: "text", delta: "Start with the win. On the Brookfield security requirements call, Marcus asked, “What would need to be true for your team to trust an autonomous patrol?” That question turned a vague worry into measures the team could track." }],
  [500, { type: "text", delta: " Then name the gap. On the Brookfield operations walkthrough he moved to a proposal without asking who must validate operational and legal readiness, and two other recent calls ended the same way." }],
  [500, { type: "text", delta: " Agree on one question to practise before the next Brookfield call: “Who needs to validate operational and legal readiness before this goes live?”" }],
  [400, { type: "suggestions", items: [PROMPTS.stakeholders] }],
  [0, { type: "done" }],
];

const FALLBACK_SCRIPT: Step[] = [
  [500, { type: "status", label: "Checking what I can answer" }],
  [600, { type: "text", delta: "In this demo I can only answer questions about Marcus's discovery calls. Try one of the suggestions below." }],
  [400, { type: "suggestions", items: [PROMPTS.overview] }],
  [0, { type: "done" }],
];

/** Lower-case, collapse whitespace, and drop trailing punctuation. */
function normalise(prompt: string): string {
  return prompt.toLowerCase().replace(/\s+/g, " ").trim().replace(/[\s?.!]+$/, "");
}

function routePrompt(prompt: string): Step[] {
  const text = normalise(prompt);

  if (text === normalise(PROMPTS.oneOnOne) || /1:1|one-on-one|one on one/.test(text)) return ONE_ON_ONE_SCRIPT;
  if (text === normalise(PROMPTS.stakeholders) || text.includes("stakeholder")) return STAKEHOLDER_SCRIPT;
  if (text === normalise(PROMPTS.overview) || (text.includes("marcus") && /discovery|doing|performing/.test(text))) {
    return OVERVIEW_SCRIPT;
  }
  return FALLBACK_SCRIPT;
}

/**
 * Wait for `milliseconds / speed`. Resolves true when the wait finished and
 * false when `signal` aborted first (or was already aborted). The timer and the
 * abort listener are always cleaned up.
 */
function pause(milliseconds: number, speed: number, signal?: AbortSignal): Promise<boolean> {
  if (signal?.aborted) return Promise.resolve(false);
  if (speed === 0) return Promise.resolve(true);

  return new Promise<boolean>((resolve) => {
    const onAbort = () => {
      clearTimeout(timer);
      resolve(false);
    };
    const timer: ReturnType<typeof setTimeout> = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve(true);
    }, milliseconds / speed);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export async function* streamAnswer(
  prompt: string,
  options: { speed?: number; signal?: AbortSignal } = {},
): AsyncGenerator<StreamEvent> {
  const { speed = 1, signal } = options;

  for (const [delay, event] of routePrompt(prompt)) {
    const completed = await pause(delay, speed, signal);
    if (!completed || signal?.aborted) return;
    yield event;
  }
}
