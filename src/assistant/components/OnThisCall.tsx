import { useId } from "react";
import { href } from "../../shell/router";
import { citationKey, type Citation } from "../citations";
import { isPlainClick } from "../isPlainClick";

type OnThisCallProps = {
  citations: Citation[];
  /** Jump to the line on the page and show where the claim comes from in the thread. */
  onOpen: (citation: Citation) => void;
};

/**
 * What the assistant said about the call that is open: each claim that cites
 * it, with the line it cites. Answers "what does the answer say about this
 * page?" without scrolling the thread.
 */
export function OnThisCall({ citations, onOpen }: OnThisCallProps) {
  const titleId = useId();
  if (citations.length === 0) return null;

  return (
    <section className="on-this-call" aria-labelledby={titleId}>
      <h3 id={titleId} className="on-this-call-title">On this call</h3>
      <ul>
        {citations.map((citation) => (
          <li key={citationKey(citation)}>
            <a
              href={href({ name: "call", id: citation.callId, t: citation.timestamp })}
              onClick={(event) => {
                if (isPlainClick(event)) onOpen(citation);
              }}
            >
              <span className="on-this-call-reason">{citation.reason}</span>
              <span className="on-this-call-time">{citation.timestamp}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
