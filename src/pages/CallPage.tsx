import { useEffect, useRef } from "react";
import { findCall } from "../../mock/calls";
import { Icons } from "../icons";
import { formatDate, formatDuration, initials } from "../shell/format";
import { href } from "../shell/router";

type CallPageProps = {
  id: string;
  /** "mm:ss" transcript timestamp from the route. When it matches a line, that line is highlighted and focused. */
  t?: string;
};

/** One call: header, participants and transcript. The line the assistant points to (`t`) is highlighted. */
export function CallPage({ id, t }: CallPageProps) {
  const call = findCall(id);
  const transcriptRef = useRef<HTMLOListElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  // Land on the requested line: scroll it into view, then move focus to it so keyboard and screen-reader users arrive there too.
  useEffect(() => {
    if (!t) return;
    const row = transcriptRef.current?.querySelector<HTMLElement>(`[data-timestamp="${t}"]`);
    if (!row) {
      titleRef.current?.focus({ preventScroll: true });
      return;
    }
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    row.focus({ preventScroll: true });
    // While the assistant covers the lower part (a sheet, or the floating card), land the line near the top instead of the centre.
    const { assistantSheet, assistantFloating } = document.documentElement.dataset;
    const covered = !!assistantSheet || !!assistantFloating;
    row.scrollIntoView({ block: covered ? "start" : "center", behavior: reduceMotion ? "auto" : "smooth" });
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

  return (
    <div className="main-inner">
      <BackToCalls />

      <div className="greeting-row">
        <h1 className="greeting" id="page-title" tabIndex={-1} ref={titleRef}>{call.title}</h1>
        <p className="date-eyebrow">
          <time dateTime={call.date}>{formatDate(call.date)}</time> · {formatDuration(call.durationMinutes)}
        </p>
      </div>
      <p className="call-account">{call.account}</p>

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
            {call.transcript.map((line) => (
              <li key={line.t} className="transcript-row" tabIndex={-1} data-timestamp={line.t} data-active={line.t === t}>
                <span className="transcript-time">{line.t}</span>
                <span className="transcript-speaker" data-side={sideBySpeaker.get(line.speaker)}>{line.speaker}</span>
                <span className="transcript-text">{line.text}</span>
              </li>
            ))}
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
