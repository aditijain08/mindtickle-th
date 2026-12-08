import { useEffect, useMemo, useRef } from "react";
import { findCall } from "../../mock/calls";
import { PAGE_PROMPTS } from "../../mock/pageAnswers";
import { AskHint } from "../assistant/components/AskHint";
import { useCitationsFor, useRevealInAssistant } from "../assistant/AssistantProvider";
import { citationKey, leadInTimestamps, type Citation } from "../assistant/citations";
import { Icons } from "../icons";
import { formatDate, formatDuration, initials } from "../shell/format";
import { href } from "../shell/router";

type CallPageProps = {
  id: string;
  /** "mm:ss" transcript timestamp from the route. When it matches a line, that line is highlighted and focused. */
  t?: string;
};

/** One call: header, participants and transcript. Lines the assistant cites are marked and link back to the claim. */
export function CallPage({ id, t }: CallPageProps) {
  const call = findCall(id);
  const transcriptRef = useRef<HTMLOListElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const citations = useCitationsFor(id);
  const reveal = useRevealInAssistant();

  const byTimestamp = useMemo(() => {
    const map = new Map<string, Citation[]>();
    for (const citation of citations) map.set(citation.timestamp, [...(map.get(citation.timestamp) ?? []), citation]);
    return map;
  }, [citations]);

  // A quoted moment at the very end of a call is a claim about how the call ended ("ended without…"): the evidence
  // is what was not said, so tint the lines that led up to it. Quotes from mid-call get no tint.
  const leadIn = useMemo(() => {
    const lines = new Set<string>();
    const closing = new Set(call?.transcript.slice(-2).map((line) => line.t));
    for (const citation of citations) {
      if (!citation.rowId && closing.has(citation.timestamp)) {
        leadInTimestamps(id, citation.timestamp).forEach((line) => lines.add(line));
      }
    }
    return lines;
  }, [citations, id, call]);

  // The first cited line in transcript order, for the "N lines cited" link.
  const firstCited = call?.transcript.find((line) => byTimestamp.has(line.t))?.t;

  // Land on the requested line: scroll it into view, then move focus to it so keyboard and screen-reader users arrive there too.
  // Exception: while Jordan steps through moments with the assistant's stepper, scroll only, so the next press of ◀ ▶ still works.
  useEffect(() => {
    if (!t) return;
    const row = transcriptRef.current?.querySelector<HTMLElement>(`[data-timestamp="${t}"]`);
    const steppingInAssistant = !!document.activeElement?.closest(".moment-stepper");
    if (!row) {
      if (!steppingInAssistant) titleRef.current?.focus({ preventScroll: true });
      return;
    }
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!steppingInAssistant) row.focus({ preventScroll: true });
    // While the assistant is a bottom sheet it covers the lower half, so land the line near the top instead of the centre.
    const underSheet = !!document.documentElement.dataset.assistantSheet;
    row.scrollIntoView({ block: underSheet ? "start" : "center", behavior: reduceMotion ? "auto" : "smooth" });
  }, [id, t]);

  if (!call) {
    return (
      <div className="main-inner">
        <BackToCalls />
        <h1 className="greeting" id="page-title" tabIndex={-1} ref={titleRef}>Call not found</h1>
        <p className="call-account">There is no call with the id “{id}”. It may have been moved or removed.</p>
      </div>
    );
  }

  const sideBySpeaker = new Map(call.participants.map((participant) => [participant.name, participant.side]));
  const citedLines = byTimestamp.size;

  return (
    <div className="main-inner">
      <BackToCalls />

      <div className="greeting-row">
        <h1 className="greeting" id="page-title" tabIndex={-1} ref={titleRef}>{call.title}</h1>
        <p className="date-eyebrow">
          <time dateTime={call.date}>{formatDate(call.date)}</time> · {formatDuration(call.durationMinutes)}
        </p>
      </div>
      <p className="call-account">
        {call.account}
        {citedLines > 0 ? (
          <a className="cited-count" href={href({ name: "call", id, t: firstCited })}>
            <Icons.sparkles data-icon="inline-start" aria-hidden="true" />
            {citedLines} {citedLines === 1 ? "line" : "lines"} used as evidence
          </a>
        ) : null}
        <AskHint prompt={PAGE_PROMPTS.summary} label="Summarise this call" />
      </p>

      <div className="content">
        <section className="section" aria-labelledby="participants-title">
          <h2 id="participants-title" className="section-title">Participants</h2>
          <ul className="participants">
            {call.participants.map((participant) => (
              <li key={participant.name}>
                <span className={`avatar ${participant.side === "aria" ? "cool" : "warm"}`} aria-hidden="true">{initials(participant.name)}</span>
                <span>
                  <strong>{participant.name}</strong>
                  <small>{participant.role} · {participant.side === "aria" ? "Aria" : "Buyer"}</small>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="section" aria-labelledby="transcript-title">
          <h2 id="transcript-title" className="section-title">Transcript</h2>
          <ol className="transcript" ref={transcriptRef}>
            {call.transcript.map((line) => {
              const cited = byTimestamp.get(line.t);
              return (
                <li
                  key={line.t}
                  className="transcript-row"
                  tabIndex={-1}
                  data-timestamp={line.t}
                  data-active={line.t === t}
                  data-cited={cited ? true : undefined}
                  data-lead-in={!cited && leadIn.has(line.t) ? true : undefined}
                >
                  <span className="transcript-time">{line.t}</span>
                  <span className="transcript-speaker" data-side={sideBySpeaker.get(line.speaker)}>{line.speaker}</span>
                  <span className="transcript-text">
                    {line.text}
                    {cited ? (
                      <span className="cite-badges">
                        {cited.map((citation) => (
                          <button
                            key={citationKey(citation)}
                            type="button"
                            className="cite-badge"
                            onClick={() => reveal(citation)}
                            aria-label={`Evidence for “${citation.reason}”. Show the claim in the assistant`}
                          >
                            <Icons.sparkles data-icon="inline-start" aria-hidden="true" />
                            <span>Evidence for “{citation.reason}”</span>
                          </button>
                        ))}
                      </span>
                    ) : null}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
      </div>
    </div>
  );
}

function BackToCalls() {
  return (
    <a className="back-link" href={href({ name: "calls" })}>
      <Icons.arrowLeft data-icon="inline-start" />
      Back to calls
    </a>
  );
}
