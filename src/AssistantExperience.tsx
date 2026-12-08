import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useAssistantActions, useAssistantState } from "./assistant/AssistantProvider";
import { Composer } from "./assistant/components/Composer";
import { LiveRegion } from "./assistant/components/LiveRegion";
import { SurfaceHeader } from "./assistant/components/SurfaceHeader";
import { Thread } from "./assistant/components/Thread";
import { ZeroState } from "./assistant/components/ZeroState";
import { currentConversation, isLive } from "./assistant/reducer";
import type { EvidenceSource } from "./assistant/types";
import "./assistant/assistant.css";
import type { Route } from "./shell/router";

type AssistantExperienceProps = {
  /** The page Jordan is on. Recorded with each question and shown as context. */
  route: Route;
  /** Go to another page, e.g. navigate(href({ name: "call", id: "c3", t: "08:41" })). */
  navigate: (to: string) => void;
};

/**
 * The assistant: the input at the bottom of every page and everything after it.
 * State lives in the store (see AssistantProvider), so it survives page changes
 * and reloads; this component decides the form and applies the Escape and focus
 * rules from decisions.md.
 */
export function AssistantExperience({ route }: AssistantExperienceProps) {
  const form = useAssistantState((state) => state.form);
  const conversation = useAssistantState(currentConversation);
  const actions = useAssistantActions();

  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [announcement, setAnnouncement] = useState<{ message: string; key: number }>();

  const isOpen = form !== "collapsed";
  const turns = conversation?.turns ?? [];
  const lastTurn = turns[turns.length - 1];
  const isAnswering = lastTurn ? isLive(lastTurn) : false;

  const announce = (message: string) => setAnnouncement({ message, key: Date.now() });

  function collapse() {
    actions.setForm("collapsed");
    inputRef.current?.focus({ preventScroll: true });
    announce("Assistant closed. Your conversation is kept.");
  }

  // A citation link was followed (the link itself navigates). Remember which moments Jordan is checking.
  function openSource(turnId: string, moments: EvidenceSource[], index: number) {
    actions.openSource(turnId, moments, index);
  }

  function ask(prompt: string) {
    void actions.ask(prompt, route);
    // Focus rule: after asking, Jordan stays in the input to type a follow-up.
    inputRef.current?.focus({ preventScroll: true });
  }

  /**
   * Escape rule: one step per press, innermost first. Esc never deletes the conversation.
   * 1. an answer is streaming → stop it (any form)
   * 2. inline → collapse to the input
   * Panel and sheet have their own last step (step 4 and 6 of the build); until then Esc stops there.
   */
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    if (isAnswering) {
      event.preventDefault();
      actions.stop();
      return;
    }
    if (form === "inline") {
      event.preventDefault();
      collapse();
    }
  }

  // An empty assistant opened only to show suggestions closes again when Jordan moves on.
  useEffect(() => {
    if (!isOpen || conversation) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) actions.setForm("collapsed");
    };
    const onFocusIn = (event: FocusEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) actions.setForm("collapsed");
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("focusin", onFocusIn);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("focusin", onFocusIn);
    };
  }, [isOpen, conversation, actions]);

  return (
    <div
      ref={rootRef}
      className="assistant"
      data-form={form}
      data-open={isOpen}
      onKeyDown={onKeyDown}
    >
      <section
        id="assistant-surface"
        className="assistant-surface"
        aria-labelledby="assistant-title"
        inert={!isOpen}
      >
        <div className="assistant-surface-inner">
          <SurfaceHeader
            title={conversation?.title ?? "AI Assistant"}
            canStartNew={!!conversation}
            onNewConversation={() => {
              actions.newConversation();
              inputRef.current?.focus({ preventScroll: true });
              announce("New conversation.");
            }}
            onClose={collapse}
          />
          {conversation ? <Thread turns={turns} isOpen={isOpen} onAsk={ask} onOpenSource={openSource} /> : <ZeroState onAsk={ask} />}
        </div>
      </section>

      <Composer
        ref={inputRef}
        isOpen={isOpen}
        isLive={isAnswering}
        conversationTitle={conversation?.title}
        onAsk={ask}
        onStop={() => {
          actions.stop();
          inputRef.current?.focus({ preventScroll: true });
        }}
        onOpen={(reason) => {
          if (isOpen) return;
          // Tabbing through only previews suggestions; reopening a conversation needs a click or the button.
          if (reason === "focus" && conversation) return;
          actions.setForm("inline");
          if (reason === "click") inputRef.current?.focus({ preventScroll: true });
        }}
      />

      <LiveRegion turn={lastTurn} extra={announcement} />
    </div>
  );
}
