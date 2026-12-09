import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import {
  useAssistantActions,
  useAssistantState,
  useCitationsFor,
  useDraftRequests,
  useRevealRequests,
  type DraftRequest,
} from "./assistant/AssistantProvider";
import { citationsForCall, sourcesOf, type Citation } from "./assistant/citations";
import { indexOfSource } from "./assistant/components/ArtifactView";
import { Composer } from "./assistant/components/Composer";
import { ConversationList } from "./assistant/components/ConversationList";
import { LiveRegion } from "./assistant/components/LiveRegion";
import { CallPicker, CallView } from "./assistant/components/CallView";
import { PagePrompts } from "./assistant/components/PagePrompts";
import { accountOf } from "./assistant/components/SourceChip";
import { pageKey, startersFor } from "./assistant/pageSuggestions";
import { clampPanelWidth, loadPanelWidth, maxPanelWidth, PanelResizer, savePanelWidth } from "./assistant/components/PanelResizer";
import { findCall } from "../mock/calls";
import { SurfaceHeader } from "./assistant/components/SurfaceHeader";
import { Thread } from "./assistant/components/Thread";
import { ZeroState } from "./assistant/components/ZeroState";
import { currentConversation, isLive } from "./assistant/reducer";
import type { Conversation, EvidenceSource, Feedback, Form, SheetSize } from "./assistant/types";
import { NARROW_QUERY, useMediaQuery } from "./assistant/usePrefersReducedMotion";
import "./assistant/assistant.css";
import { Icons } from "./icons";
import { href, type Route } from "./shell/router";

type AssistantExperienceProps = {
  /** The page Jordan is on. Recorded with each question and used for the call view and page questions. */
  route: Route;
  /** Go to another page, e.g. navigate(href({ name: "call", id: "c3", t: "08:41" })). */
  navigate: (to: string) => void;
};

/**
 * The assistant: the input at the bottom of every page and everything after it.
 * State lives in the store (see AssistantProvider), so it survives page changes
 * and reloads; this component decides the form and applies the Escape and focus
 * rules from DECISIONS.md (full detail in docs/plan.md).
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
  const isNarrow = useMediaQuery(NARROW_QUERY);
  const callCitations = useCitationsFor(route.name === "call" ? route.id : undefined);

  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [announcement, setAnnouncement] = useState<{ message: string; key: number }>();
  const enteredFrom = useEnteredFrom(form);
  // What the surface shows: the conversation (or zero state), the list of all conversations, or, beside a call,
  // what the assistant found on that call. Local: it resets when the assistant closes.
  const [view, setView] = useState<"thread" | "list" | "call">("thread");

  const isOpen = form !== "collapsed";
  const isPanel = form === "panel";
  // On narrow screens the open assistant is a bottom sheet: half height keeps the page usable, full is modal.
  const isSheet = isNarrow && isOpen;
  const [chosenSheetSize, setSheetSize] = useState<SheetSize>("full");
  // Before the first question there is only a short list of suggestions: half height is enough.
  const sheetSize: SheetSize = conversation ? chosenSheetSize : "half";
  const isModal = isSheet && sheetSize === "full";
  const turns = conversation?.turns ?? [];
  const lastTurn = turns[turns.length - 1];
  const isAnswering = lastTurn ? isLive(lastTurn) : false;

  // The call view needs a call on screen, a conversation to report on, and room beside or below the page.
  const call = route.name === "call" ? findCall(route.id) : undefined;
  const callViewAvailable = !!call && !!conversation && (isPanel || isSheet);
  const shownView = view === "call" && !callViewAvailable ? "thread" : view;

  const announce = (message: string) => setAnnouncement({ message, key: Date.now() });

  // "Ask about this" from a page: open (keeping the current form and conversation) with the question typed in.
  const [prefill, setPrefill] = useState<DraftRequest>();
  const formRef = useRef(form);
  formRef.current = form;
  const onDraftRequest = useCallback(
    (draft: DraftRequest) => {
      if (formRef.current === "collapsed") actions.setForm("inline");
      setView("thread");
      const input = inputRef.current;
      // Never overwrite a question Jordan is still typing.
      const typing = !!input?.value.trim();
      if (!typing) setPrefill(draft);
      requestAnimationFrame(() => {
        input?.focus({ preventScroll: true });
        input?.setSelectionRange(input.value.length, input.value.length);
      });
      setAnnouncement({
        message: typing
          ? `You have an unsent question in the assistant, so it was kept. Clear it to ask: ${draft.prompt}.`
          : `Question ready in the assistant: ${draft.prompt}. Press Enter to ask.`,
        key: Date.now(),
      });
    },
    [actions],
  );
  useDraftRequests(onDraftRequest);

  // Tell the page a sheet is open (and how tall), so it can leave room for it and land cited lines above it.
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (isSheet) root.dataset.assistantSheet = sheetSize;
    else delete root.dataset.assistantSheet;
    return () => {
      delete root.dataset.assistantSheet;
    };
  }, [isSheet, sheetSize]);

  // Full height is modal: the page behind is inert, and focus moves into the sheet if it was left on the page.
  useEffect(() => {
    if (!isModal) return;
    const background = [...document.querySelectorAll<HTMLElement>(".sidebar, .main")];
    background.forEach((element) => (element.inert = true));
    if (!rootRef.current?.contains(document.activeElement)) inputRef.current?.focus({ preventScroll: true });
    return () => background.forEach((element) => (element.inert = false));
  }, [isModal]);

  // Reviewing ends when Jordan goes somewhere other than the call being reviewed. Runs on route changes only:
  // a chip click sets the moment first and navigates second, so it always arrives on a matching route.
  const activeSourceRef = useRef(activeSource);
  activeSourceRef.current = activeSource;
  const routeKey = pageKey(route);
  useEffect(() => {
    const source = activeSourceRef.current;
    const moment = source?.moments[source.index];
    if (moment && !(route.name === "call" && route.id === moment.callId)) actions.clearSource();
  }, [routeKey]); // keyed on the page only, on purpose

  // Arriving on a call the conversation cites, with the assistant beside the page, shows what it found there.
  // A call it never mentions keeps the conversation (the "Findings on …" link still offers the call view).
  const hasCallFindings = callViewAvailable && callCitations.length > 0;
  const hasCallFindingsRef = useRef(hasCallFindings);
  hasCallFindingsRef.current = hasCallFindings;
  useEffect(() => {
    if (hasCallFindingsRef.current) setView((current) => (current === "thread" ? "call" : current));
  }, [routeKey]); // keyed on the page only, on purpose

  // A page asked to show something in the conversation (a citation badge): switch to it.
  useRevealRequests(useCallback(() => setView("thread"), []));

  // Panel width: Jordan's choice is kept as chosen (and remembered); what is shown is that choice
  // within what the window and sidebar allow right now, so a narrow moment never loses it.
  const isPanelShown = isPanel && !isNarrow;
  const [preferredWidth, setPreferredWidth] = useState(loadPanelWidth);
  const [panelMax, setPanelMax] = useState(() => maxPanelWidth());
  useLayoutEffect(() => {
    if (!isPanelShown) return;
    const measure = () => setPanelMax(maxPanelWidth());
    measure();
    window.addEventListener("resize", measure);
    const sidebar = document.querySelector(".sidebar");
    const observer = sidebar ? new ResizeObserver(measure) : null;
    if (sidebar) observer?.observe(sidebar);
    return () => {
      window.removeEventListener("resize", measure);
      observer?.disconnect();
    };
  }, [isPanelShown]);
  const panelWidth = clampPanelWidth(preferredWidth, panelMax);

  // The panel needs room. If the window narrows while it is open, float instead.
  useEffect(() => {
    if (isNarrow && isPanel) actions.setForm("inline");
  }, [isNarrow, isPanel, actions]);

  function collapse() {
    actions.setForm("collapsed");
    setSheetSize("full");
    setView("thread");
    inputRef.current?.focus({ preventScroll: true });
    announce("Assistant closed. Your conversation is kept.");
  }

  function toggleForm() {
    const next: Form = isPanel ? "inline" : "panel";
    actions.setForm(next);
    // Beside a call it has findings on, the panel shows that call; floating is the general assistant. The list stays.
    const citesThisCall = !!call && !!conversation && callCitations.length > 0;
    setView((current) => (current === "list" ? current : next === "panel" && citesThisCall ? "call" : "thread"));
    announce(next === "panel" ? "Assistant moved beside the page." : "Assistant is floating again.");
  }

  /**
   * A citation was followed (the link itself navigates). The answer moves beside
   * the page so the transcript line is visible, and shows the findings on that call
   * (the opened line marked as current). On narrow screens the sheet drops to half height so the line shows above it.
   */
  function openSource(turnId: string, moments: EvidenceSource[], index: number) {
    actions.openSource(turnId, moments, index);
    setView("call");
    if (isNarrow) {
      setSheetSize("half");
      announce("Showing the call above. The assistant is at half height.");
    } else if (!isPanel) {
      actions.setForm("panel");
      announce("Assistant moved beside the page.");
    }
  }

  // From the call view: the link goes to the line, which becomes the current one.
  function openCitation(citation: Citation) {
    const turn = turns.find((candidate) => candidate.id === citation.turnId);
    const moments = sourcesOf(turn?.artifact);
    if (moments.length > 0) actions.openSource(citation.turnId, moments, indexOfSource(moments, citation));
    // The line shows above the sheet, so a full-height sheet drops to half.
    if (isSheet && sheetSize === "full") {
      setSheetSize("half");
      announce("Showing the line above. The assistant is at half height.");
    }
  }

  function showCallView() {
    setView("call");
    announce(`Findings on ${call?.title ?? "the call"}.`);
    requestAnimationFrame(() => (document.querySelector<HTMLElement>(".call-picker select") ?? document.getElementById("assistant-title"))?.focus());
  }

  // Switch the call view to another call the conversation cites: go to its first cited line.
  function pickCall(id: string) {
    const first = citationsForCall(conversation, id)[0];
    if (first) openCitation(first);
    navigate(href({ name: "call", id, t: first?.timestamp }));
    announce(`Findings on ${findCall(id)?.title ?? "the call"}.`);
  }

  function ask(prompt: string, askedOn: Route = route) {
    setView("thread");
    void actions.ask(prompt, askedOn);
    // Focus rule: after asking, Jordan stays in the input to type a follow-up.
    inputRef.current?.focus({ preventScroll: true });
  }

  /**
   * Escape rule: one step per press, innermost first. Esc never deletes the conversation.
   * 1. an answer is streaming → stop it (any form)
   *    (layers that handle Esc themselves close first: feedback form, dictation)
   * 2. the conversations list or the call view → back to the conversation
   * 3. inline → collapse to the input
   * 4. panel → hand focus back to the page (the cited line, else the page heading);
   *    the panel stays, because it sits beside the page rather than over it
   * Narrow screens (sheet): 3 becomes full → half → collapsed.
   */
  function onKeyDown(event: { key: string; defaultPrevented: boolean; preventDefault(): void }) {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    if (isAnswering) {
      event.preventDefault();
      actions.stop();
      return;
    }
    if (shownView === "list" || shownView === "call") {
      event.preventDefault();
      backToThread();
      return;
    }
    if (isSheet && sheetSize === "full") {
      event.preventDefault();
      shrinkSheet();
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

  function showList() {
    setView("list");
    announce("All conversations.");
  }

  // Back from the list or the call view, landing on the control that leads there again.
  function backToThread() {
    const from = shownView;
    setView("thread");
    requestAnimationFrame(() => {
      const root = rootRef.current;
      const target =
        (from === "call" ? root?.querySelector<HTMLElement>(".call-link") : null) ??
        root?.querySelector<HTMLElement>(".assistant-back");
      (target ?? inputRef.current)?.focus({ preventScroll: true });
    });
  }

  function startNewConversation() {
    actions.newConversation();
    setView("thread");
    setSheetSize("full");
    inputRef.current?.focus({ preventScroll: true });
    announce("New conversation.");
  }

  function openConversation(id: string) {
    setView("thread");
    // Focus rule: after choosing, Jordan lands in the input, ready to continue that thread.
    inputRef.current?.focus({ preventScroll: true });
    if (id === conversation?.id) return;
    const interrupted = isAnswering;
    actions.openConversation(id);
    setSheetSize("full");
    const title = conversations.find((candidate) => candidate.id === id)?.title;
    announce(`${interrupted ? "Stopped the answer in progress. " : ""}Opened “${title ?? "earlier conversation"}”.`);
  }

  const titleOf = (id: string) => conversations.find((candidate) => candidate.id === id)?.title ?? "conversation";

  function giveFeedback(turnId: string, feedback: Feedback | null) {
    if (!actions.setFeedback(turnId, feedback)) return;
    if (!feedback) announce("Rating removed.");
    else if (feedback.reasons?.length || feedback.note) announce("Feedback sent. Thank you.");
    else announce(feedback.rating === "up" ? "Marked as a good answer. Thank you." : "Marked as a bad answer. Tell us what went wrong, or skip.");
  }

  function shrinkSheet() {
    setSheetSize("half");
    announce("Assistant at half height.");
  }

  // A half sheet sits over the page while focus is often on the page (e.g. on the cited line), so Escape
  // there still applies the rule above. Keys pressed inside the assistant are handled by its own onKeyDown.
  const onKeyDownRef = useRef(onKeyDown);
  onKeyDownRef.current = onKeyDown;
  useEffect(() => {
    if (!isSheet) return;
    const onDocumentKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.target instanceof Node && rootRef.current?.contains(event.target)) return;
      onKeyDownRef.current(event);
    };
    document.addEventListener("keydown", onDocumentKeyDown);
    return () => document.removeEventListener("keydown", onDocumentKeyDown);
  }, [isSheet]);

  // An empty assistant opened only to show suggestions closes again when Jordan moves on.
  useEffect(() => {
    if (form !== "inline" || conversation) return;
    const leave = (event: Event) => {
      const target = event.target as Element;
      if (!rootRef.current?.contains(target)) actions.setForm("collapsed");
    };
    document.addEventListener("pointerdown", leave);
    document.addEventListener("focusin", leave);
    return () => {
      document.removeEventListener("pointerdown", leave);
      document.removeEventListener("focusin", leave);
    };
  }, [form, conversation, actions]);

  // Full-height sheet is a modal dialog: Tab cycles inside it.
  function trapTab(event: KeyboardEvent<HTMLDivElement>) {
    if (!isModal || event.key !== "Tab") return;
    const focusable = [...(rootRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])].filter((el) => !el.closest("[inert]"));
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  }

  // The calls the call view can switch between: those this conversation cites, plus the one on screen.
  const pickerCalls = (() => {
    const ids = new Set<string>(call ? [call.id] : []);
    for (const turn of turns) for (const source of sourcesOf(turn.artifact)) ids.add(source.callId);
    return [...ids].flatMap((id) => {
      const found = findCall(id);
      return found ? [{ id, title: found.title }] : [];
    });
  })();

  // After a page change, questions about the new page wait above the input (until Jordan asks from here).
  // A question counts as asked only on the page it was asked on ("Summarise this call" is new on each call).
  const asked = new Set(turns.filter((turn) => pageKey(turn.askedOn) === routeKey).map((turn) => turn.prompt));
  const pagePrompts =
    isOpen && shownView === "thread" && lastTurn && !isAnswering && pageKey(lastTurn.askedOn) !== routeKey
      ? startersFor(route).prompts.filter((prompt) => !asked.has(prompt)).slice(0, 3)
      : [];

  return (
    <div
      ref={rootRef}
      className="assistant"
      data-form={isSheet ? "sheet" : form}
      data-sheet={isSheet ? sheetSize : undefined}
      data-open={isOpen}
      data-thread={conversation ? true : undefined}
      data-entered-from={enteredFrom ?? undefined}
      role={isModal ? "dialog" : undefined}
      aria-modal={isModal || undefined}
      aria-labelledby={isModal ? "assistant-title" : undefined}
      style={isPanelShown ? ({ "--assistant-panel-w": `${panelWidth}px` } as CSSProperties) : undefined}
      onKeyDown={(event) => {
        trapTab(event);
        onKeyDown(event);
      }}
    >
      {isPanelShown ? (
        <PanelResizer width={panelWidth} max={panelMax} onResize={setPreferredWidth} onCommit={savePanelWidth} />
      ) : null}
      {isModal
        ? createPortal(
            <div className="assistant-scrim" aria-hidden="true" onClick={shrinkSheet} />,
            document.body,
          )
        : null}
      {isSheet && conversation ? (
        <button
          className="sheet-handle"
          type="button"
          aria-label={sheetSize === "full" ? "Shrink assistant to half height" : "Expand assistant to full height"}
          onClick={() => setSheetSize((size) => (size === "full" ? "half" : "full"))}
        >
          <span aria-hidden="true" />
        </button>
      ) : null}
      <section
        id="assistant-surface"
        className="assistant-surface"
        aria-labelledby="assistant-title"
        inert={!isOpen}
      >
        <div className="assistant-surface-inner">
          <SurfaceHeader
            title={
              shownView === "list" ? (
                "Conversations"
              ) : shownView === "call" && call ? (
                <CallPicker calls={pickerCalls} currentId={call.id} onPick={pickCall} />
              ) : (
                conversation?.title ?? "AI Assistant"
              )
            }
            form={form}
            view={shownView}
            hasConversations={conversations.length > 0}
            canStartNew={!!conversation || shownView === "list"}
            onShowList={showList}
            onBack={backToThread}
            onNewConversation={startNewConversation}
            onToggleForm={toggleForm}
            onClose={collapse}
          />
          {shownView === "list" ? (
            <ConversationList
              conversations={conversations}
              currentId={conversation?.id ?? null}
              onOpen={openConversation}
              onArchive={(id) => {
                const title = titleOf(id);
                actions.archiveConversation(id);
                announce(`Archived “${title}”.`);
              }}
              onRestore={(id) => {
                const title = titleOf(id);
                actions.unarchiveConversation(id);
                announce(`Restored “${title}” to active.`);
              }}
              onDelete={(id) => {
                const title = titleOf(id);
                actions.deleteConversation(id);
                announce(`Deleted “${title}”.`);
              }}
            />
          ) : null}
          {shownView === "call" && call ? (
            <CallView call={call} citations={callCitations} turns={turns} onOpenCitation={openCitation} onAsk={ask} />
          ) : null}
          {shownView === "thread" && callViewAvailable && call ? (
            <button className="call-link" type="button" onClick={showCallView}>
              <Icons.sparkles data-icon="inline-start" aria-hidden="true" />
              <span className="call-link-text">
                Findings on <strong>{call.title}</strong>
              </span>
              <Icons.chevronRight data-icon="inline-end" aria-hidden="true" />
            </button>
          ) : null}
          {/* The thread stays mounted behind the list and the call view, so its scroll position and any
              half-written feedback survive a look elsewhere. */}
          {conversation ? (
            <div className="assistant-thread-slot" hidden={shownView !== "thread"}>
              <Thread turns={turns} isOpen={isOpen} onAsk={ask} onOpenSource={openSource} onFeedback={giveFeedback} />
            </div>
          ) : shownView === "thread" ? (
            <ZeroState route={route} recent={mostRecentActive(conversations)} onAsk={ask} onContinue={openConversation} />
          ) : null}
          {pagePrompts.length > 0 ? <PagePrompts route={route} prompts={pagePrompts} onAsk={ask} /> : null}
        </div>
      </section>

      <Composer
        ref={inputRef}
        isOpen={isOpen}
        isLive={isAnswering}
        conversationTitle={conversation?.title}
        prefill={prefill}
        onAnnounce={announce}
        placeholder={isOpen && shownView === "call" && call ? `Ask about ${accountOf(call.title)}` : undefined}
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

/** The active conversation Jordan touched last (list order can differ: a restored one moves to the top). */
function mostRecentActive(conversations: Conversation[]): Conversation | undefined {
  return conversations
    .filter((candidate) => candidate.archivedAt === undefined)
    .reduce<Conversation | undefined>((latest, candidate) => (!latest || candidate.updatedAt > latest.updatedAt ? candidate : latest), undefined);
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex="0"]';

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
