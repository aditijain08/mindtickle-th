import { useRef } from "react";

/**
 * The answer text. Each delta that arrives while Jordan watches becomes its own
 * span, so CSS fades in only the new words. Text already present on mount
 * (restored from storage, or re-opened) renders without animation. Not a live
 * region: LiveRegion announces the answer once, instead of every chunk.
 */
export function AnswerText({ text }: { text: string }) {
  const initialLength = useRef(text.length);
  // End offsets of chunks seen during this mount. Idempotent per text length, so a double render is harmless.
  const ends = useRef<number[]>([]);
  const lastEnd = ends.current[ends.current.length - 1] ?? initialLength.current;
  if (text.length > lastEnd) ends.current.push(text.length);

  if (!text) return null;

  const fresh = ends.current.map((end, index) => ({ start: ends.current[index - 1] ?? initialLength.current, end }));

  return (
    <p className="answer-text">
      {initialLength.current > 0 ? <span>{text.slice(0, initialLength.current)}</span> : null}
      {fresh.map(({ start, end }) => (
        <span key={start} className="chunk">{text.slice(start, end)}</span>
      ))}
    </p>
  );
}
