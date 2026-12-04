/**
 * A pointer into a call transcript. `timestamp` is "mm:ss" and always matches a
 * line in that call's transcript (see mock/calls.ts), so it is safe to build a
 * deep link from it with `href({ name: "call", id: callId, t: timestamp })`.
 */
export type EvidenceSource = {
  callId: string;
  callTitle: string;
  /** ISO date of the call, e.g. "2026-08-06". */
  date: string;
  timestamp: string;
};

export type CoachingRow = {
  id: string;
  skill: string;
  /** Skill score out of 5, one decimal. */
  score: number;
  evidence: string;
  /** The call moments that back this row. */
  sources: EvidenceSource[];
};

export type CoachingCard = {
  rep: string;
  period: string;
  summary: string;
  rows: CoachingRow[];
  nextStep: string;
};

/** A short list of transcript moments. `quote` is the exact transcript line. */
export type CallMoments = {
  title: string;
  moments: (EvidenceSource & { quote: string; speaker: string })[];
};

export type StreamEvent =
  | { type: "status"; label: string }
  | { type: "text"; delta: string }
  | { type: "artifact"; kind: "coaching-card"; data: CoachingCard }
  | { type: "artifact"; kind: "call-moments"; data: CallMoments }
  | { type: "suggestions"; items: string[] }
  | { type: "done" };
