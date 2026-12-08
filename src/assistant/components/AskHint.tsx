import { Icons } from "../../icons";
import { useAskAbout } from "../AssistantProvider";

type AskHintProps = {
  /** The question typed into the assistant's input. */
  prompt: string;
  /** Short visible label; the accessible name adds the question. */
  label: string;
};

/** "✦ Ask about this": a page's way into the assistant, with a question ready to send. */
export function AskHint({ prompt, label }: AskHintProps) {
  const askAbout = useAskAbout();
  return (
    <button className="ask-hint" type="button" aria-label={`${label}: type “${prompt}” into the assistant`} onClick={() => askAbout(prompt)}>
      <Icons.sparkles data-icon="inline-start" aria-hidden="true" />
      {label}
    </button>
  );
}
