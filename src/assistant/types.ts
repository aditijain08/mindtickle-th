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

export type Turn = {
  id: string;
  prompt: string;
  /** The page Jordan asked from. Shown as context; the mock ignores it. */
  askedOn: Route;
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
