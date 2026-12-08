import { CALLS } from "../../mock/calls";
import { PAGE_PROMPTS } from "../../mock/pageAnswers";
import { AskHint } from "../assistant/components/AskHint";
import { formatDate, formatDuration } from "../shell/format";
import { href } from "../shell/router";

/** Marcus Bell's discovery calls this quarter, newest first. Each row opens the call view. */
export function CallsPage() {
  const calls = [...CALLS].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="main-inner">
      <div className="greeting-row">
        <h1 className="greeting" id="page-title" tabIndex={-1}>Calls</h1>
        <p className="date-eyebrow">Marcus Bell · Q3 2026</p>
      </div>

      <div className="content">
        <section className="section" aria-labelledby="call-list-title">
          <div className="section-head">
            <h2 id="call-list-title" className="section-title">Discovery calls this quarter</h2>
            <span className="section-meta">
              {calls.length} calls · newest first
              <AskHint prompt={PAGE_PROMPTS.triage} label="Which to review first?" />
            </span>
          </div>
          <ul className="call-list">
            {calls.map((call) => (
              <li key={call.id}>
                <a className="call-row" href={href({ name: "call", id: call.id })}>
                  <span className="call-main">
                    <strong>{call.title}</strong>
                    <small>{call.account}</small>
                  </span>
                  <time className="call-date" dateTime={call.date}>{formatDate(call.date)}</time>
                  <span className="call-duration">{formatDuration(call.durationMinutes)}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
