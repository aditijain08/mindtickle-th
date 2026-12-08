import { CALLS, findCall, type Call } from "./calls";
import { PROMPTS } from "./streamAnswer";
import type { CallMoments, StreamEvent } from "./types";

/**
 * Prepared answers for questions asked about a page, added for the assistant's
 * page-aware suggestions. Same contract as `streamAnswer` (statuses, text, at
 * most one artifact, suggestions, `done`; an abort returns without `done`), and
 * every moment points at a real transcript line in `mock/calls.ts`.
 *
 * `pageAnswer(prompt, page)` returns null when it has no answer, so the caller
 * falls back to `streamAnswer`. "This call" is resolved from the page the
 * question was asked on; a call can also be named ("the Harborview discovery").
 */

export type AskedOn = { name: "home" } | { name: "calls" } | { name: "call"; id: string };

export const PAGE_PROMPTS = {
  summary: "Summarise this call",
  ending: "How did this call end?",
  triage: "Which calls should I review first?",
} as const;

/** How each call is named in prompts. Lower-case forms are matched. */
const CALL_NAMES: Record<string, string> = {
  c1: "Brookfield initial discovery",
  c2: "Harborview discovery",
  c3: "Brookfield security requirements",
  c4: "Northgate discovery",
  c5: "Lakeshore discovery",
  c6: "Brookfield operations walkthrough",
};

type CallNotes = {
  summary: [string, string];
  keyMoments: string[];
  ending: string;
  /** Whether the call confirmed who else shapes the decision. */
  mappedDecision: boolean;
};

/** Written from the transcripts in mock/calls.ts. */
const NOTES: Record<string, CallNotes> = {
  c1: {
    summary: [
      "Renee Castillo and Omar Haddad described an overnight coverage gap and a board that wants faster detection with evidence it can stand behind.",
      " Omar raised footage retention early; Marcus reflected the concern back before showing how retention is set per site.",
    ],
    keyMoments: ["03:10", "12:15", "24:30"],
    ending:
      "It ended with a clear next step. Marcus asked who should join the security requirements call, and Renee named Daniel Okafor from IT security.",
    mappedDecision: true,
  },
  c2: {
    summary: [
      "Tomas Lindqvist and Priya Nair described twelve kilometres of perimeter, slow call-outs, and wildlife false alarms that drive overtime.",
      " Marcus's strongest question asked what verifying an alarm before anyone drives out would change for the team.",
    ],
    keyMoments: ["06:15", "17:40", "24:10"],
    ending:
      "It ended with a meeting next Tuesday and coastal flight data to bring, but nobody confirmed who else shapes the decision or how budget is approved.",
    mappedDecision: false,
  },
  c3: {
    summary: [
      "Daniel Okafor set out Brookfield's security review: a questionnaire, a pen test summary and a data flow diagram, plus his worry about the control channel.",
      " Marcus's question about trust turned Renee's concern into four pilot success measures.",
    ],
    keyMoments: ["05:55", "08:41", "11:30"],
    ending:
      "It ended with owners and dates: a recap with the four success measures and the security documentation this week, Daniel copied, and the operations walkthrough set up next.",
    mappedDecision: true,
  },
  c4: {
    summary: [
      "Helen Marsh and Ibrahim Yusuf want faster response to late-night incidents across two sites, with privacy and an October budget close as constraints.",
      " Marcus turned “how would you know it was working” into a concrete measure from student reports.",
    ],
    keyMoments: ["01:15", "11:30", "16:00", "21:30"],
    ending:
      "It ended with a summary and case studies to send, but without asking who signs off, even though the faculty senate and the October budget close both came up.",
    mappedDecision: false,
  },
  c5: {
    summary: [
      "Grace Whitfield wants to know whether autonomous patrols could cover two depots overnight.",
      " Success would be fewer copper thefts and cleaner reports for the insurer.",
    ],
    keyMoments: ["04:00", "10:30", "22:15"],
    ending:
      "It ended well on stakeholders. Marcus asked who else should see this, and Grace will bring her operations director, Kareem, to the next call.",
    mappedDecision: true,
  },
  c6: {
    summary: [
      "Luis Moreno and Renee Castillo walked through how patrols fit three overnight routes: alerts ranked by severity, officers deciding whether to respond, and timelines that export into incident reports.",
      " Renee asked for a night-shift session and said the board wants the east yard pilot soon.",
    ],
    keyMoments: ["04:35", "06:30", "10:50"],
    ending:
      "It ended with a proposal promised by Friday, without asking who must validate operational and legal readiness, although legal review came up on the first Brookfield call.",
    mappedDecision: false,
  },
};

type Step = readonly [delay: number, event: StreamEvent];

/** "Summarise the Harborview discovery" / "How did the Harborview discovery end?" */
export const namedPrompt = {
  summary: (callId: string) => `Summarise the ${CALL_NAMES[callId]}`,
  ending: (callId: string) => `How did the ${CALL_NAMES[callId]} end?`,
};

function moments(call: Call, title: string, timestamps: string[]): CallMoments {
  return {
    title,
    moments: timestamps.map((t) => {
      const line = call.transcript.find((candidate) => candidate.t === t);
      // A typo here would quietly drop evidence; fail loudly instead (the tests build every script).
      if (!line) throw new Error(`No transcript line at ${t} in ${call.id}`);
      return { callId: call.id, callTitle: call.title, date: call.date, timestamp: t, speaker: line.speaker, quote: line.text };
    }),
  };
}

function summaryScript(call: Call): Step[] {
  const notes = NOTES[call.id];
  return [
    [500, { type: "status", label: "Reading the transcript" }],
    [900, { type: "text", delta: notes.summary[0] }],
    [500, { type: "text", delta: notes.summary[1] }],
    [600, { type: "artifact", kind: "call-moments", data: moments(call, "Key moments", notes.keyMoments) }],
    [400, { type: "suggestions", items: [namedPrompt.ending(call.id), PROMPTS.overview] }],
    [0, { type: "done" }],
  ];
}

function endingScript(call: Call): Step[] {
  const notes = NOTES[call.id];
  const closing = call.transcript.slice(-2).map((line) => line.t);
  return [
    [500, { type: "status", label: "Reading the last few minutes" }],
    [900, { type: "text", delta: notes.ending }],
    [600, { type: "artifact", kind: "call-moments", data: moments(call, "How it ended", closing) }],
    [400, { type: "suggestions", items: [namedPrompt.summary(call.id), notes.mappedDecision ? PROMPTS.overview : PROMPTS.stakeholders] }],
    [0, { type: "done" }],
  ];
}

const TRIAGE_SCRIPT: Step[] = [
  [500, { type: "status", label: "Comparing Marcus's six calls" }],
  [800, { type: "text", delta: "Start with the Brookfield operations walkthrough: the deal enters security review this week, and the call ended without mapping who signs off." }],
  [500, { type: "text", delta: " Then Harborview and Northgate, which ended the same way. The Brookfield security requirements call is the one to share as a good example." }],
  [
    600,
    {
      type: "artifact",
      kind: "call-moments",
      data: {
        title: "Review these first",
        moments: [
          ...moments(findCall("c6")!, "", ["14:02"]).moments,
          ...moments(findCall("c2")!, "", ["31:50"]).moments,
          ...moments(findCall("c4")!, "", ["27:05"]).moments,
        ],
      },
    },
  ],
  [400, { type: "suggestions", items: [namedPrompt.summary("c6"), PROMPTS.oneOnOne] }],
  [0, { type: "done" }],
];

function normalise(prompt: string): string {
  return prompt.toLowerCase().replace(/\s+/g, " ").trim().replace(/[\s?.!]+$/, "");
}

/** The call a prompt is about: one it names, else the call page it was asked on. */
function callFor(text: string, page: AskedOn | undefined): Call | undefined {
  const named = CALLS.find((call) => text.includes(CALL_NAMES[call.id].toLowerCase()));
  if (named) return named;
  if (page?.name === "call" && /\bthis call\b/.test(text)) return findCall(page.id);
  return undefined;
}

export function pageAnswer(prompt: string, page?: AskedOn): Step[] | null {
  const text = normalise(prompt);
  if (text === normalise(PAGE_PROMPTS.triage) || /review first|which calls? should i (review|listen)/.test(text)) return TRIAGE_SCRIPT;
  const call = callFor(text, page);
  if (!call || !NOTES[call.id]) return null;
  if (/\b(end|ended|close|closed|wrap|wrapped)\b/.test(text)) return endingScript(call);
  if (/summar|recap|what happened/.test(text)) return summaryScript(call);
  return null;
}

function pause(milliseconds: number, speed: number, signal?: AbortSignal): Promise<boolean> {
  if (signal?.aborted) return Promise.resolve(false);
  if (speed === 0) return Promise.resolve(true);
  return new Promise<boolean>((resolve) => {
    const onAbort = () => {
      clearTimeout(timer);
      resolve(false);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve(true);
    }, milliseconds / speed);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** Play a prepared script with the same timing and abort rules as `streamAnswer`. */
export async function* streamScript(
  steps: readonly Step[],
  options: { speed?: number; signal?: AbortSignal } = {},
): AsyncGenerator<StreamEvent> {
  const { speed = 1, signal } = options;
  for (const [delay, event] of steps) {
    const completed = await pause(delay, speed, signal);
    if (!completed || signal?.aborted) return;
    yield event;
  }
}
