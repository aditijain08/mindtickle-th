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
  review: "How did Marcus do on this call?",
} as const;

/** Questions about text Jordan selected on a call's transcript. */
export const QUOTE_PROMPTS = {
  explain: "Explain this moment",
  handled: "How did Marcus handle this?",
  similar: "Find similar moments in other calls",
} as const;

/** Selected text, and the transcript line it came from (when it came from one). */
export type Quote = { text: string; callId?: string; timestamp?: string };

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

function reviewScript(call: Call): Step[] {
  const notes = NOTES[call.id];
  return [
    [500, { type: "status", label: "Reading the transcript" }],
    [500, { type: "status", label: "Comparing with his other calls" }],
    [900, { type: "text", delta: notes.summary[1].trim() }],
    [500, { type: "text", delta: ` ${notes.ending}` }],
    [
      500,
      {
        type: "text",
        delta: notes.mappedDecision
          ? " Next step: share this call with the team as a good example."
          : " Next step: in your 1:1, ask Marcus who else signs off on this deal.",
      },
    ],
    [600, { type: "artifact", kind: "call-moments", data: moments(call, "Moments to replay", notes.keyMoments) }],
    [400, { type: "suggestions", items: [namedPrompt.ending(call.id), PROMPTS.oneOnOne] }],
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
  if (/how did (marcus|he) do|how did (marcus|he) perform|how was marcus/.test(text)) return reviewScript(call);
  return null;
}

/** The suggested questions for a selection: about the line for transcript text, else about a call it names. */
export function quotePrompts(quote: Quote): string[] {
  if (quote.callId && quote.timestamp) return Object.values(QUOTE_PROMPTS);
  const named = CALLS.find((call) => quote.text.includes(call.title));
  return named ? [namedPrompt.summary(named.id), namedPrompt.ending(named.id)] : [];
}

/**
 * Answers about a selected transcript line. Any question about the line that isn't one
 * of the three suggestions gets the explanation. Returns null for text from elsewhere,
 * so the caller falls back to the usual answers.
 */
export function quoteAnswer(prompt: string, quote: Quote): Step[] | null {
  const call = quote.callId ? findCall(quote.callId) : undefined;
  const index = call?.transcript.findIndex((line) => line.t === quote.timestamp) ?? -1;
  if (!call || index < 0) return null;
  const text = normalise(prompt);
  if (text === normalise(QUOTE_PROMPTS.similar) || /similar|elsewhere|other calls/.test(text)) return similarScript(call, index);
  const judging = /handle|respond|repl|good|well|strong|weak|effective|better/.test(text);
  if (text === normalise(QUOTE_PROMPTS.handled) || judging) {
    return isMarcus(call.transcript[index].speaker) ? judgeScript(call, index) : handledScript(call, index);
  }
  return explainScript(call, index);
}

const isMarcus = (speaker: string) => speaker === "Marcus Bell";
const firstName = (speaker: string) => speaker.split(" ")[0];

function explainScript(call: Call, index: number): Step[] {
  const line = call.transcript[index];
  const before = call.transcript[index - 1];
  const after = call.transcript[index + 1];
  const context = isMarcus(line.speaker)
    ? after
      ? ` ${firstName(after.speaker)} answered: “${after.text}”`
      : " It was the last line of the call."
    : before && isMarcus(before.speaker)
      ? ` It answers Marcus's question just before: “${before.text}”`
      : "";
  const next = isMarcus(line.speaker)
    ? " Next step: ask Marcus what he wanted to learn here."
    : " Next step: check whether Marcus came back to it later in the call.";
  const around = [before, line, after].filter(Boolean).map((candidate) => candidate!.t);
  return [
    [500, { type: "status", label: "Reading the lines around it" }],
    [800, { type: "text", delta: `${line.speaker} said this at ${line.t} in ${call.title}.` }],
    [500, { type: "text", delta: context }],
    [400, { type: "text", delta: next }],
    [500, { type: "artifact", kind: "call-moments", data: moments(call, "Around this moment", around) }],
    [400, { type: "suggestions", items: [isMarcus(line.speaker) ? QUOTE_PROMPTS.similar : QUOTE_PROMPTS.handled] }],
    [0, { type: "done" }],
  ];
}

/** One of Marcus's own lines: was it a good discovery move? Judged on its shape, and shown with the reply. */
function judgeScript(call: Call, index: number): Step[] {
  const line = call.transcript[index];
  const reply = call.transcript.slice(index + 1).find((candidate) => !isMarcus(candidate.speaker));
  const said = line.text.trim();
  // Open: asks "what / how / why…" anywhere ("If a patrol could…, what would that change?"), or invites a story.
  const open = said.endsWith("?") && /\b(what|how|why|who|where|when|tell me|walk me)\b/i.test(said);
  const verdict = open
    ? "Yes. It's an open question, so the buyer describes their own situation in their own words."
    : said.endsWith("?")
      ? "It's a closed question: it gets a yes or no, not the buyer's own picture."
      : "It's a statement, not a question, so it tells rather than discovers.";
  const next = open ? " Next step: share it with the team as an example." : " Next step: in your 1:1, practise turning it into a “what” or “how” question.";
  return [
    [500, { type: "status", label: "Reading the exchange" }],
    [800, { type: "text", delta: verdict }],
    [500, { type: "text", delta: reply ? ` ${firstName(reply.speaker)} answered: “${reply.text}”` : "" }],
    [400, { type: "text", delta: next }],
    [500, { type: "artifact", kind: "call-moments", data: moments(call, "The exchange", reply ? [line.t, reply.t] : [line.t]) }],
    [400, { type: "suggestions", items: [QUOTE_PROMPTS.similar] }],
    [0, { type: "done" }],
  ];
}

function handledScript(call: Call, index: number): Step[] {
  const line = call.transcript[index];
  const reply = call.transcript.slice(index + 1).find((candidate) => isMarcus(candidate.speaker));
  const steps: Step[] = [[500, { type: "status", label: "Finding Marcus's reply" }]];
  if (!reply) {
    steps.push([800, { type: "text", delta: `Marcus didn't reply after ${firstName(line.speaker)}'s line in this excerpt.` }]);
    steps.push([400, { type: "text", delta: " Next step: listen to the end of the recording to check." }]);
    steps.push([400, { type: "suggestions", items: [QUOTE_PROMPTS.similar] }]);
  } else {
    const asked = reply.text.trim().endsWith("?");
    steps.push([800, { type: "text", delta: `Marcus replied at ${reply.t} ${asked ? "with a question" : "with a statement"}.` }]);
    steps.push([
      500,
      {
        type: "text",
        delta: asked
          ? " That kept the buyer talking about their own problem, which is what good discovery does."
          : " He moved to his own point; one more question would have drawn out more detail.",
      },
    ]);
    steps.push([400, { type: "text", delta: asked ? " Worth sharing as an example." : " Next step: practise the follow-up question with him." }]);
    steps.push([500, { type: "artifact", kind: "call-moments", data: moments(call, "The exchange", [line.t, reply.t]) }]);
    steps.push([400, { type: "suggestions", items: [QUOTE_PROMPTS.similar] }]);
  }
  steps.push([0, { type: "done" }]);
  return steps;
}

const STOP_WORDS = new Set(
  "about after again also because been before being could does doing from have here into just like more most much only other over really right same should some than that their them then there these they this those through very want what when where which while will with would your you're we're it's that's".split(" "),
);
const keywords = (text: string) =>
  new Set(text.toLowerCase().match(/[a-z']{4,}/g)?.filter((word) => !STOP_WORDS.has(word)) ?? []);

function similarScript(call: Call, index: number): Step[] {
  const line = call.transcript[index];
  const wanted = keywords(line.text);
  const found = CALLS.filter((other) => other.id !== call.id)
    .flatMap((other) =>
      other.transcript
        .filter((candidate) => isMarcus(candidate.speaker) === isMarcus(line.speaker))
        .map((candidate) => ({
          call: other,
          line: candidate,
          score: [...keywords(candidate.text)].filter((word) => wanted.has(word)).length,
        })),
    )
    .filter((match) => match.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  const steps: Step[] = [[500, { type: "status", label: "Searching Marcus's other five calls" }]];
  if (found.length === 0) {
    steps.push([800, { type: "text", delta: "I couldn't find a similar moment in Marcus's other calls." }]);
    steps.push([400, { type: "suggestions", items: [QUOTE_PROMPTS.explain] }]);
  } else {
    steps.push([
      800,
      { type: "text", delta: `${found.length === 1 ? "One moment" : `${found.length} moments`} in other calls ${found.length === 1 ? "uses" : "use"} the same words.` },
    ]);
    steps.push([400, { type: "text", delta: " Matched on shared words, so check each one before using it in coaching." }]);
    steps.push([
      500,
      {
        type: "artifact",
        kind: "call-moments",
        data: {
          title: "Similar moments",
          moments: found.map((match) => ({
            callId: match.call.id,
            callTitle: match.call.title,
            date: match.call.date,
            timestamp: match.line.t,
            speaker: match.line.speaker,
            quote: match.line.text,
          })),
        },
      },
    ]);
    steps.push([400, { type: "suggestions", items: [PROMPTS.overview] }]);
  }
  steps.push([0, { type: "done" }]);
  return steps;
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
