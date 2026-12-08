import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { useAssistantActions, useAssistantState, useCitationsFor, useRevealInAssistant } from "./assistant/AssistantProvider";
import { sourcesOf, type Citation } from "./assistant/citations";
import { indexOfSource } from "./assistant/components/ArtifactView";
import { Composer } from "./assistant/components/Composer";
import { LiveRegion } from "./assistant/components/LiveRegion";
import { MomentStepper } from "./assistant/components/MomentStepper";
import { OnThisCall } from "./assistant/components/OnThisCall";
import { SurfaceHeader } from "./assistant/components/SurfaceHeader";
import { Thread } from "./assistant/components/Thread";
import { ZeroState } from "./assistant/components/ZeroState";
import { currentConversation, isLive } from "./assistant/reducer";
import type { EvidenceSource, Form } from "./assistant/types";
import { NARROW_QUERY, useMediaQuery } from "./assistant/usePrefersReducedMotion";
import "./assistant/assistant.css";
import { href, type Route } from "./shell/router";

type AssistantExperienceProps = {
  /** The page Jordan is on. Recorded with each question and used for "On this call". */
  route: Route;
  /** Go to another page, e.g. navigate(href({ name: "call", id: "c3", t: "08:41" })). */
  navigate: (to: string) => void;
};

/**
 * The assistant: the input at the bottom of every page and everything after it.
 * State lives in the store (see AssistantProvider), so it survives page changes
 * and reloads; this component decides the form and applies the Escape and focus
 * rules from decisions.md.
 *
 * Forms: collapsed (the input) → inline (floating above it) → panel (a column
 * beside the page, for checking sources). Narrow screens never use the panel.
 */
export function AssistantExperience({ route, navigate }: AssistantExperienceProps) {
  const form = useAssistantState((state) => state.form);
  const activeSource = useAssistantState((state) => state.activeSource);
  const conversation = useAssistantState(currentConversation);
  const conversations = useAssistantState((state) => state.conversations);
  const actions = useAssistantActions();
  const reveal = useRevealInAssistant();
  const isNarrow = useMediaQuery(NARROW_QUERY);
  const callCitations = useCitationsFor(route.name === "call" ? route.id : undefined);

  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [announcement, setAnnouncement] = useState<{ message: string; key: number }>();
  const enteredFrom = useEnteredFrom(form);

  const isOpen = form !== "collapsed";
  const isPanel = form === "panel";
  const turns = conversation?.turns ?? [];
  const lastTurn = turns[turns.length - 1];
  const isAnswering = lastTurn ? isLive(lastTurn) : false;

  const announce = (message: string) => setAnnouncement({ message, key: Date.now() });

  // Reviewing ends when Jordan goes somewhere other than the call being reviewed. Runs on route changes only:
  // a chip click sets the moment first and navigates second, so it always arrives on a matching route.
  const activeSourceRef = useRef(activeSource);
  activeSourceRef.current = activeSource;
  const routeKey = route.name === "call" ? `call:${route.id}` : route.name;
  useEffect(() => {
    const source = activeSourceRef.current;
    const moment = source?.moments[source.index];
    if (moment && !(route.name === "call" && route.id === moment.callId)) actions.clearSource();
  }, [routeKey]); // keyed on the page only, on purpose

  // The panel needs room. If the window narrows while it is open, float instead.
  useEffect(() => {
    if (isNarrow && isPanel) actions.setForm("inline");
  }, [isNarrow, isPanel, actions]);

  function collapse() {
    actions.setForm("collapsed");
    inputRef.current?.focus({ preventScroll: true });
    announce("Assistant closed. Your conversation is kept.");
  }

  function toggleForm() {
    const next: Form = isPanel ? "inline" : "panel";
    actions.setForm(next);
    announce(next === "panel" ? "Assistant moved beside the page." : "Assistant is floating again.");
  }

  /**
   * A citation was followed (the link itself navigates). The answer moves beside
   * the page so the transcript line is visible, and the moment list becomes the
   * stepper. On narrow screens the assistant gets out of the way instead.
   */
  function openSource(turnId: string, moments: EvidenceSource[], index: number) {
    actions.openSource(turnId, moments, index);
    if (isNarrow) {
      actions.setForm("collapsed");
      announce("Showing the call. Your conversation is kept.");
    } else if (!isPanel) {
      actions.setForm("panel");
      announce("Assistant moved beside the page.");
    }
  }

  function stepSource(delta: 1 | -1) {
    if (!activeSource) return;
    const index = activeSource.index + delta;
    const moment = activeSource.moments[index];
    if (!moment) return;
    actions.stepSource(delta);
    navigate(href({ name: "call", id: moment.callId, t: moment.timestamp }));
    announce(`Moment ${index + 1} of ${activeSource.moments.length}: ${moment.callTitle}, ${moment.timestamp}.`);
  }

  // From the "On this call" list: go to the line, start stepping from it, and show its claim in the thread.
  function openCitation(citation: Citation) {
    const turn = turns.find((candidate) => candidate.id === citation.turnId);
    const moments = sourcesOf(turn?.artifact);
    if (moments.length > 0) actions.openSource(citation.turnId, moments, indexOfSource(moments, citation));
    reveal(citation);
  }

  function ask(prompt: string, askedOn: Route = route) {
    void actions.ask(prompt, askedOn);
    // Focus rule: after asking, Jordan stays in the input to type a follow-up.
    inputRef.current?.focus({ preventScroll: true });
  }

  /**
   * Escape rule: one step per press, innermost first. Esc never deletes the conversation.
   * 1. an answer is streaming → stop it (any form)
   * 2. inline → collapse to the input
   * 3. panel → hand focus back to the page (the cited line, else the page heading);
   *    the panel stays, because it sits beside the page rather than over it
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
      return;
    }
    if (isPanel) {
      event.preventDefault();
      const line = document.querySelector<HTMLElement>('.transcript-row[data-active="true"]');
      (line ?? document.getElementById("page-title"))?.focus({ preventScroll: !!line });
    }
  }

  // An empty assistant opened only to show suggestions closes again when Jordan moves on.
  useEffect(() => {
    if (form !== "inline" || conversation) return;
    const leave = (event: Event) => {
      const target = event.target as Element;
      // The history menu is portalled out of the assistant but still belongs to it.
      if (!rootRef.current?.contains(target) && !target.closest?.(".history-menu")) actions.setForm("collapsed");
    };
    document.addEventListener("pointerdown", leave);
    document.addEventListener("focusin", leave);
    return () => {
      document.removeEventListener("pointerdown", leave);
      document.removeEventListener("focusin", leave);
    };
  }, [form, conversation, actions]);

  const showStepper = isPanel && activeSource !== null;

  return (
    <div
      ref={rootRef}
      className="assistant"
      data-form={form}
      data-open={isOpen}
      data-entered-from={enteredFrom ?? undefined}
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
            form={form}
            conversations={conversations}
            currentId={conversation?.id ?? null}
            canStartNew={!!conversation}
            onNewConversation={() => {
              actions.newConversation();
              inputRef.current?.focus({ preventScroll: true });
              announce("New conversation.");
            }}
            onOpenConversation={(id) => {
              const interrupted = isAnswering;
              actions.openConversation(id);
              // Focus rule: after switching, Jordan lands in the input, ready to continue that thread.
              inputRef.current?.focus({ preventScroll: true });
              const title = conversations.find((candidate) => candidate.id === id)?.title;
              announce(`${interrupted ? "Stopped the answer in progress. " : ""}Opened conversation: ${title ?? "earlier conversation"}.`);
            }}
            onToggleForm={toggleForm}
            onClose={collapse}
          />
          {showStepper ? (
            <MomentStepper
              source={activeSource}
              onStep={stepSource}
              onClose={() => {
                // The stepper unmounts with the focused button in it, so hand focus to the panel heading.
                actions.clearSource();
                document.getElementById("assistant-title")?.focus();
                announce("Stopped reviewing moments.");
              }}
            />
          ) : null}
          {isPanel ? <OnThisCall citations={callCitations} onOpen={openCitation} /> : null}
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

/** The form the assistant just left, so CSS can choose the entrance (e.g. docking back from the panel). */
function useEnteredFrom(form: Form): Form | null {
  const previous = useRef(form);
  const [enteredFrom, setEnteredFrom] = useState<Form | null>(null);
  useLayoutEffect(() => {
    if (previous.current === form) return;
    setEnteredFrom(previous.current);
    previous.current = form;
  }, [form]);
  return enteredFrom;
}
