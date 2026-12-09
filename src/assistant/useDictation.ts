import { useCallback, useEffect, useRef, useState } from "react";

/** The slice of the Web Speech API used here (not in TypeScript's DOM types). */
type RecognitionResult = { isFinal: boolean; 0: { transcript: string } };
type RecognitionEvent = { resultIndex: number; results: ArrayLike<RecognitionResult> };
type RecognitionErrorEvent = { error: string };
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type RecognitionConstructor = new () => Recognition;

function recognitionClass(): RecognitionConstructor | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

const ERRORS: Record<string, string> = {
  "not-allowed": "Microphone access is blocked. Allow it in your browser's site settings to dictate.",
  "service-not-allowed": "Microphone access is blocked. Allow it in your browser's site settings to dictate.",
  "no-speech": "I didn't hear anything. Try again when you're ready.",
  "audio-capture": "No microphone was found.",
  network: "Voice input couldn't reach its speech service. Check your connection and try again, or type your question. Some browsers, like Arc and Brave, don't support it.",
};

export type DictationEvent =
  | { type: "start" }
  | { type: "text"; text: string; isFinal: boolean }
  | { type: "end"; text: string }
  | { type: "error"; message: string };

/**
 * Speech to text with the browser's built-in recognition. One utterance per
 * start: interim text streams in as Jordan speaks, the final text stays in the
 * input for Jordan to check and send (nothing is sent automatically).
 */
export function useDictation(onEvent: (event: DictationEvent) => void) {
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<Recognition | null>(null);
  const transcriptRef = useRef("");
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;
  const isSupported = !!recognitionClass();

  /** Stop now and drop anything still on its way: no more text, no "end" event. */
  const cancel = useCallback(() => {
    const recognition = recognitionRef.current;
    if (!recognition) return;
    recognition.onresult = recognition.onerror = recognition.onend = null;
    recognitionRef.current = null;
    recognition.abort();
    setIsListening(false);
  }, []);

  useEffect(() => cancel, [cancel]);

  /** Stop listening but keep the last words: the final text and "end" still arrive. */
  const stop = useCallback(() => recognitionRef.current?.stop(), []);

  const start = useCallback(() => {
    const Recognition = recognitionClass();
    if (!Recognition || recognitionRef.current) return;
    const recognition = new Recognition();
    recognition.lang = navigator.language || "en-US";
    recognition.interimResults = true;
    recognition.continuous = false;
    transcriptRef.current = "";
    let failed = false;

    recognition.onresult = (event) => {
      let text = "";
      let isFinal = true;
      for (let i = 0; i < event.results.length; i++) {
        text += event.results[i][0].transcript;
        if (!event.results[i].isFinal) isFinal = false;
      }
      transcriptRef.current = text.trim();
      onEventRef.current({ type: "text", text: transcriptRef.current, isFinal });
    };
    recognition.onerror = (event) => {
      if (event.error === "aborted") return;
      failed = true;
      onEventRef.current({
        type: "error",
        message: ERRORS[event.error] ?? "Dictation stopped unexpectedly. Try again.",
      });
    };
    recognition.onend = () => {
      recognitionRef.current = null;
      setIsListening(false);
      if (!failed) onEventRef.current({ type: "end", text: transcriptRef.current });
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setIsListening(true);
      onEventRef.current({ type: "start" });
    } catch {
      recognitionRef.current = null;
      onEventRef.current({ type: "error", message: "Dictation couldn't start. Try again." });
    }
  }, []);

  return { isSupported, isListening, start, stop, cancel };
}
