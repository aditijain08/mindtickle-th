import { CALLS, findCall } from "../../mock/calls";
import type { Artifact, Conversation, EvidenceSource, Turn } from "./types";

/** One cited transcript line, with the claim it supports. */
export type Citation = EvidenceSource & {
  turnId: string;
  /** What the line is cited for: a skill name, or the call-moments title. */
  reason: string;
  /** Coaching row id, when the citation comes from a coaching card. */
  rowId?: string;
};

/** Every source in an artifact, in reading order, de-duplicated by call + timestamp. */
export function sourcesOf(artifact: Artifact | undefined): EvidenceSource[] {
  if (!artifact) return [];
  const all: EvidenceSource[] =
    artifact.kind === "coaching-card"
      ? artifact.data.rows.flatMap((row) => row.sources)
      : artifact.data.moments.map(({ callId, callTitle, date, timestamp }) => ({ callId, callTitle, date, timestamp }));
  return uniqueBy(all, (source) => `${source.callId}@${source.timestamp}`);
}

/** One citation per (row or moments list, line), so keys and DOM ids are unique even if an artifact repeats a source. */
function citationsOfTurn(turn: Turn): Citation[] {
  const artifact = turn.artifact;
  if (!artifact) return [];
  const all: Citation[] =
    artifact.kind === "coaching-card"
      ? artifact.data.rows.flatMap((row) =>
          row.sources.map((source) => ({ ...source, turnId: turn.id, reason: row.skill, rowId: row.id })),
        )
      : artifact.data.moments.map(({ callId, callTitle, date, timestamp }) => ({
          callId, callTitle, date, timestamp, turnId: turn.id, reason: artifact.data.title,
        }));
  return uniqueBy(all, (citation) => `${citation.rowId ?? "moments"}:${citation.callId}@${citation.timestamp}`);
}

/**
 * All citations in a conversation that point into one call. Later turns come last.
 * Not de-duplicated: a line cited for two reasons appears twice, so the page can
 * show both. Key rendered items with `citationKey`, not the timestamp alone.
 */
export function citationsForCall(conversation: Conversation | undefined, callId: string): Citation[] {
  if (!conversation) return [];
  return conversation.turns.flatMap(citationsOfTurn).filter((citation) => citation.callId === callId);
}

/** DOM id of a coaching row, unique per turn, so the call page can point back at it. */
export const skillRowId = (turnId: string, rowId: string) => `skill-${turnId}-${rowId}`;

/** DOM id of a quoted call moment, unique per turn. */
export const momentItemId = (turnId: string, source: EvidenceSource) => `moment-${turnId}-${source.callId}-${source.timestamp.replace(":", "")}`;

/** Where in the assistant a citation comes from: the coaching row or the quoted moment. */
export const citationTargetId = (citation: Citation) =>
  citation.rowId ? skillRowId(citation.turnId, citation.rowId) : momentItemId(citation.turnId, citation);

export const sameSource = (a: EvidenceSource, b: EvidenceSource) => a.callId === b.callId && a.timestamp === b.timestamp;

export const citationKey = (citation: Citation) => `${citation.turnId}:${citation.rowId ?? "moments"}:${citation.callId}@${citation.timestamp}`;

/** The distinct calls an answer cites, in first-cited order, for the Sources strip. */
export function citedCalls(artifact: Artifact | undefined): { callId: string; callTitle: string; date: string; count: number }[] {
  const byCall = new Map<string, { callId: string; callTitle: string; date: string; count: number }>();
  for (const source of sourcesOf(artifact)) {
    const entry = byCall.get(source.callId);
    if (entry) entry.count += 1;
    else byCall.set(source.callId, { callId: source.callId, callTitle: source.callTitle, date: source.date, count: 1 });
  }
  return [...byCall.values()];
}

/** The calls the assistant had available to review: Marcus's discovery calls. */
export function reviewableCalls() {
  return CALLS.map(({ id, title, date }) => ({ id, title, date }));
}

/**
 * The transcript lines just before a cited line, for showing what led up to it.
 * Returns timestamps only; at most `count` lines, never the cited line itself.
 */
export function leadInTimestamps(callId: string, timestamp: string, count = 3): string[] {
  const transcript = findCall(callId)?.transcript ?? [];
  const index = transcript.findIndex((line) => line.t === timestamp);
  if (index <= 0) return [];
  return transcript.slice(Math.max(0, index - count), index).map((line) => line.t);
}

function uniqueBy<T>(items: T[], key: (item: T) => string): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const k = key(item);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
