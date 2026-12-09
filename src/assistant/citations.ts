import { CALLS } from "../../mock/calls";
import type { Artifact, EvidenceSource } from "./types";

/** Every source in an artifact, in reading order, de-duplicated by call + timestamp. */
export function sourcesOf(artifact: Artifact | undefined): EvidenceSource[] {
  if (!artifact) return [];
  const all: EvidenceSource[] =
    artifact.kind === "coaching-card"
      ? artifact.data.rows.flatMap((row) => row.sources)
      : artifact.data.moments.map(({ callId, callTitle, date, timestamp }) => ({ callId, callTitle, date, timestamp }));
  return uniqueBy(all, (source) => `${source.callId}@${source.timestamp}`);
}

export const sameSource = (a: EvidenceSource, b: EvidenceSource) => a.callId === b.callId && a.timestamp === b.timestamp;

/** The distinct calls an answer cites, in first-cited order, for the answer's source list. */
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

function uniqueBy<T>(items: T[], key: (item: T) => string): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const k = key(item);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
