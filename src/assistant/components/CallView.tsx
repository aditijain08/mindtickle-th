import { useId, useMemo } from "react";
import { Icons } from "../../icons";
import type { Call } from "../../../mock/calls";
import { PAGE_PROMPTS } from "../../../mock/pageAnswers";
import { formatDate, formatDuration } from "../../shell/format";
import { href } from "../../shell/router";
import { useAssistantState } from "../AssistantProvider";
import { citationKey, sameSource, type Citation } from "../citations";
import { isPlainClick } from "../isPlainClick";
import type { Turn } from "../types";
import { ScoreMeter } from "./ScoreMeter";
import { Suggestions } from "./Suggestions";

type CallViewProps = {
  call: Call;
  /** Lines of this call the current conversation cites. */
  citations: Citation[];
  turns: Turn[];
  /** A cited line was opened: go to it and step through that answer's moments from there. */
  onOpenCitation: (citation: Citation) => void;
  onAsk: (prompt: string) => void;
};

type Claim = {
  key: string;
  reason: string;
  /** The question whose answer makes the claim. */
  prompt: string;
  score?: number;
  citations: Citation[];
};

/**
 * The side panel while a call is open: what the assistant said about this call
 * (each claim with the lines it cites) and questions about it. The call's name
 * is in the header (CallPicker), so the view itself stays quiet.
 */
export function CallView({ call, citations, turns, onOpenCitation, onAsk }: CallViewProps) {
  const foundId = useId();
  const askId = useId();
  const current = useAssistantState((state) => state.activeSource?.moments[state.activeSource.index]);

  const claims = useMemo(() => {
    const byClaim = new Map<string, Claim>();
    for (const citation of citations) {
      const key = `${citation.turnId}:${citation.rowId ?? `moments:${citation.reason}`}`;
      let claim = byClaim.get(key);
      if (!claim) {
        const turn = turns.find((candidate) => candidate.id === citation.turnId);
        const row = turn?.artifact?.kind === "coaching-card" ? turn.artifact.data.rows.find((r) => r.id === citation.rowId) : undefined;
        claim = { key, reason: citation.reason, prompt: turn?.prompt ?? "", score: row?.score, citations: [] };
        byClaim.set(key, claim);
      }
      claim.citations.push(citation);
    }
    return [...byClaim.values()];
  }, [citations, turns]);

  const buyers = call.participants.filter((participant) => participant.side === "buyer").map((participant) => participant.name);
  const withBuyers = buyers.length > 0 ? ` · with ${new Intl.ListFormat("en-US", { type: "conjunction" }).format(buyers)}` : "";

  return (
    <div className="call-view">
      <p className="call-view-meta">
        {formatDate(call.date)} · {formatDuration(call.durationMinutes)}
        {withBuyers}
      </p>

      <section className="call-view-section" aria-labelledby={foundId}>
        <h3 id={foundId} className="sr-only">
          Findings
        </h3>
        {claims.length === 0 ? (
          <p className="call-view-empty">Nothing in this conversation cites {call.title} yet.</p>
        ) : (
          <ul className="claim-list">
            {claims.map((claim) => (
              <li key={claim.key} className="claim">
                <div className="claim-head">
                  <span className="claim-reason">{claim.reason}</span>
                  {claim.score !== undefined ? <ScoreMeter score={claim.score} skill={claim.reason} compact /> : null}
                </div>
                {claim.prompt ? <p className="claim-from">From “{claim.prompt}”</p> : null}
                <ul className="claim-lines" aria-label={`Lines cited for ${claim.reason}`}>
                  {claim.citations.map((citation) => {
                    const isCurrent = !!current && sameSource(current, citation);
                    return (
                      <li key={citationKey(citation)}>
                        <a
                          className="claim-line"
                          href={href({ name: "call", id: citation.callId, t: citation.timestamp })}
                          aria-current={isCurrent ? "location" : undefined}
                          aria-label={`Go to ${citation.timestamp}${isCurrent ? ", showing now" : ""}`}
                          onClick={(event) => {
                            if (isPlainClick(event)) onOpenCitation(citation);
                          }}
                        >
                          {citation.timestamp}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="call-view-section" aria-labelledby={askId}>
        <h3 id={askId} className="sr-only">
          Ask about {call.title}
        </h3>
        <Suggestions items={[PAGE_PROMPTS.summary, PAGE_PROMPTS.ending]} onAsk={onAsk} label={`Questions about ${call.title}`} />
      </section>
    </div>
  );
}

type CallPickerProps = {
  /** The calls Jordan can switch between: the ones this conversation cites, and the one on screen. */
  calls: { id: string; title: string }[];
  currentId: string;
  onPick: (id: string) => void;
};

/**
 * The call view's title: the call's name, and a native select to switch to another cited call.
 * Where a closed select changes on arrow keys (Windows), each press previews the next call;
 * focus stays on the select throughout (CallPage scrolls without taking focus).
 */
export function CallPicker({ calls, currentId, onPick }: CallPickerProps) {
  const current = calls.find((call) => call.id === currentId);
  if (calls.length < 2) return <>{current?.title ?? "Call"}</>;
  return (
    <span className="call-picker">
      <select aria-label="Call" title={current?.title} value={currentId} onChange={(event) => onPick(event.target.value)}>
        {calls.map((call) => (
          <option key={call.id} value={call.id}>
            {call.title}
          </option>
        ))}
      </select>
      <Icons.chevronDown data-icon="inline-end" aria-hidden="true" />
    </span>
  );
}
