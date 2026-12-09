import type { CallMoments, CoachingCard, EvidenceSource } from "../../mock/types";
import type { Route } from "../shell/router";

/**
 * Where the assistant is drawn. `collapsed` is the bare input. On narrow
 * screens `inline` is presented as a bottom sheet (see SheetSize) and `panel`
 * is not used; that is a presentation of the same state, not a separate form.
 */
export type Form = "collapsed" | "inline" | "panel";

/** Bottom-sheet height on narrow screens: half keeps the page usable, full is modal. */
export type SheetSize = "half" | "full";

/**
 * Life of one answer:
 * thinking (status events only) → streaming (text has started) → done.
 * `stopped` means Jordan cancelled it, or the page reloaded mid-stream.
 * `failed` means the backend errored; the mock never does, a real API might.
 */
export type Phase = "thinking" | "streaming" | "done" | "stopped" | "failed";

/** One progress status from the stream, with the time it arrived. */
export type Step = { label: string; at: number };

export type Artifact =
  | { kind: "coaching-card"; data: CoachingCard }
  | { kind: "call-moments"; data: CallMoments };

/** Why an answer missed. Fixed choices, so they can be counted; `note` is free text. */
export const FEEDBACK_REASONS = ["Not accurate", "Score seems off", "Missing context", "Not useful"] as const;
export type FeedbackReason = (typeof FEEDBACK_REASONS)[number];

/** Jordan's rating of one answer. Sent to the backend and kept with the turn. */
export type Feedback = { rating: "up" | "down"; reasons?: FeedbackReason[]; note?: string; at: number };

/**
 * What a question is about, shown above the input before asking and on the question after.
 * `call`: the call page Jordan is on (removable, to ask about everything instead).
 * `quote`: text Jordan selected on the page; `timestamp` is set when it came from a transcript line.
 */
export type AskContext =
  | { kind: "call"; callId: string; label: string }
  | { kind: "quote"; text: string; label: string; callId?: string; timestamp?: string; speaker?: string };

export type Turn = {
  id: string;
  prompt: string;
  /** The page Jordan asked from. Shown as context; the mock ignores it. */
  askedOn: Route;
  /** What the question was about (a call, or quoted text); null when Jordan removed the page's call. Absent on older turns. */
  context?: AskContext | null;
  phase: Phase;
  steps: Step[];
  /** All text deltas joined in order. */
  text: string;
  artifact?: Artifact;
  suggestions: string[];
  startedAt: number;
  /** When the first text delta arrived; the length of "the wait". */
  firstTextAt?: number;
  endedAt?: number;
  feedback?: Feedback;
};

export type Conversation = {
  id: string;
  /** The first prompt, used in the conversations list. */
  title: string;
  turns: Turn[];
  updatedAt: number;
  /** Set when Jordan archives it: it leaves the Active list but can be read and restored. */
  archivedAt?: number;
};

/** The cited moments Jordan is stepping through next to a call. */
export type ActiveSource = {
  turnId: string;
  index: number;
  moments: EvidenceSource[];
};

export type AssistantState = {
  /** Newest first. */
  conversations: Conversation[];
  currentId: string | null;
  form: Form;
  activeSource: ActiveSource | null;
};

export type { EvidenceSource };
