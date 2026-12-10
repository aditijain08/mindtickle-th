import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { createPortal, flushSync } from "react-dom";
import { findCall } from "../mock/calls";
import { QUOTE_PROMPTS, quotePrompts } from "../mock/pageAnswers";
import { useAssistantActions, useAssistantState } from "./assistant/AssistantProvider";
import { ASSISTANT_NAME } from "./assistant/brand";
import { Composer } from "./assistant/components/Composer";
import { ConversationList } from "./assistant/components/ConversationList";
import { SelectionAsk } from "./assistant/components/SelectionAsk";
import { Tooltips } from "./assistant/components/Tooltips";
import { LiveRegion } from "./assistant/components/LiveRegion";
import { isPagePrompt, pageHint, pageKey, startersFor } from "./assistant/pageSuggestions";
import { clampPanelWidth, loadPanelWidth, maxPanelWidth, PanelResizer, savePanelWidth } from "./assistant/components/PanelResizer";
import { SurfaceHeader } from "./assistant/components/SurfaceHeader";
import { Icons } from "./icons";
import { Thread } from "./assistant/components/Thread";
import { ZeroState } from "./assistant/components/ZeroState";
import { currentConversation, isLive } from "./assistant/reducer";
import type { AskContext, EvidenceSource, Feedback, Form, SheetSize, Turn } from "./assistant/types";
import { useKeyboardInset } from "./assistant/useKeyboardInset";
import { NARROW_QUERY, prefersReducedMotion, scrollBehavior, useMediaQuery } from "./assistant/usePrefersReducedMotion";
import { afterKeyboardCloses, focusInput, isTouch } from "./assistant/touch";
import { useSheetDrag } from "./assistant/useSheetDrag";
import "./assistant/assistant.css";
import type { Route } from "./shell/router";

type AssistantExperienceProps = {
  /** The page Jordan is on. Recorded with each question, and it shapes the suggested questions. */
  route: Route;
};

/**
 * The assistant: the input at the bottom of every page and everything after it.
 * State lives in the store (see AssistantProvider), so it survives page changes
 * and reloads; this component decides the form and applies the Escape and focus
 * rules from DECISIONS.md (full detail in docs/plan.md).
 *
 * Forms: collapsed (the input) → inline (floating above it) → panel (a column
 * beside the page). Both show the same conversation; the panel is for when an
 * answer points into the page (a cited line), so the two can be read side by side.
 * Narrow screens never use the panel.
 */
export function AssistantExperience({ route }: AssistantExperienceProps) {
  const form = useAssistantState((state) => state.form);
  const activeSource = useAssistantState((state) => state.activeSource);
  const conversation = useAssistantState(currentConversation);
  const conversations = useAssistantState((state) => state.conversations);
  const actions = useAssistantActions();
  useKeyboardInset();
  const isNarrow = useMediaQuery(NARROW_QUERY);

  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [announcement, setAnnouncement] = useState<{ message: string; key: number }>();
  const enteredFrom = useEnteredFrom(form);
  // The conversation history: a dropdown from the header's history button, over the conversation.
  const [historyOpen, setHistoryOpen] = useState(false);

  const isOpen = form !== "collapsed";
  const isPanel = form === "panel";
  // On narrow screens the open assistant is a bottom sheet: half height keeps the page usable, full is modal.
  const isSheet = isNarrow && isOpen;
  const [chosenSheetSize, setSheetSize] = useState<SheetSize>("full");
  // Before the first question there is only a short list of suggestions: half height is enough.
  // Typing on a phone (the on-screen keyboard is up): the sheet takes all the height left above the keyboard,
  // so what is being asked about stays in view. It goes back to its own height when the keyboard goes.
  const [typingOnTouch, setTypingOnTouch] = useState(false);
  useEffect(() => {
    const update = () => setTypingOnTouch(isTouch() && document.activeElement === inputRef.current);
    document.addEventListener("focusin", update);
    document.addEventListener("focusout", update);
    return () => {
      document.removeEventListener("focusin", update);
      document.removeEventListener("focusout", update);
    };
  }, []);
  // Before a conversation the sheet opens at half (the suggestions fit), and can be dragged to full like any other.
  const [emptySheetSize, setEmptySheetSize] = useState<SheetSize>("half");
  const sheetSize: SheetSize = typingOnTouch ? "full" : conversation ? chosenSheetSize : emptySheetSize;
  const chooseSheetSize = (size: SheetSize) => (conversation ? setSheetSize(size) : setEmptySheetSize(size));
  const isModal = isSheet && sheetSize === "full";
  const turns = conversation?.turns ?? [];
  const lastTurn = turns[turns.length - 1];
  const isAnswering = lastTurn ? isLive(lastTurn) : false;

  const announce = (message: string) => setAnnouncement({ message, key: Date.now() });

  // Answers keep coming when Jordan minimizes or opens another conversation. One that finishes unseen is
  // "unread": a dot in the history, announced once, and for the open conversation "Answer ready" on the pill
  // (it never pops open by itself). Reopening always brings that conversation back, on any page.
  const [unread, setUnread] = useState<ReadonlySet<string>>(() => new Set());
  const watched = useRef(new Map<string, { turnId: string; live: boolean }>());
  useEffect(() => {
    const before = watched.current;
    const next = new Map<string, { turnId: string; live: boolean }>();
    const messages: string[] = [];
    const finishedIds: string[] = [];
    for (const candidate of conversations) {
      const last = candidate.turns[candidate.turns.length - 1];
      if (!last) continue;
      next.set(candidate.id, { turnId: last.id, live: isLive(last) });
      const was = before.get(candidate.id);
      const finished = was?.turnId === last.id && was.live && (last.phase === "done" || last.phase === "failed");
      const inView = candidate.id === conversation?.id && isOpen;
      if (!finished || inView) continue;
      finishedIds.push(candidate.id);
      const ok = last.phase === "done";
      messages.push(
        candidate.id === conversation?.id
          ? ok
            ? `Answer ready for “${last.prompt}”. Open ${ASSISTANT_NAME} to read it.`
            : `The answer to “${last.prompt}” failed. Open ${ASSISTANT_NAME} to try again.`
          : `${ok ? "Answer ready" : "Answer failed"} in “${candidate.title}”. It's in your conversation history.`,
      );
    }
    watched.current = next;
    // Several can finish together: one announcement for all. Ids of conversations that are gone are dropped.
    const existing = new Set(conversations.map((candidate) => candidate.id));
    setUnread((current) => {
      const kept = [...current, ...finishedIds].filter((id) => existing.has(id));
      return kept.length === current.size && finishedIds.length === 0 ? current : new Set(kept);
    });
    if (messages.length > 0) announce(messages.join(" "));
  }, [conversations, conversation?.id, isOpen]); // eslint-disable-line react-hooks/exhaustive-deps -- announces on the change itself
  // A quote is only sent while it can be seen above the input: however the assistant closes, it goes.
  useEffect(() => {
    if (!isOpen) setQuote(null);
  }, [isOpen]);

  // Shown = read. It stays "the answer Jordan came back for" (its follow-ups, not the page's) until minimized
  // or another question is asked: keyed to that answer, not the conversation.
  const [cameBackFor, setCameBackFor] = useState<string | null>(null);
  useEffect(() => {
    if (!isOpen) return setCameBackFor(null);
    if (!conversation || !unread.has(conversation.id)) return;
    setCameBackFor(conversation.turns[conversation.turns.length - 1]?.id ?? null);
    setUnread((current) => {
      const next = new Set(current);
      next.delete(conversation.id);
      return next;
    });
  }, [isOpen, conversation?.id, unread]); // eslint-disable-line react-hooks/exhaustive-deps -- keyed on the conversation shown
  const hasUnseen = !isOpen && !!conversation && unread.has(conversation.id);
  const cameBack = hasUnseen || (!!lastTurn && cameBackFor === lastTurn.id);
  const liveIds = new Set(conversations.filter((candidate) => candidate.turns.some(isLive)).map((candidate) => candidate.id));
  // The history button's dot: something new in a conversation other than the open one.
  const otherIds = conversations.filter((candidate) => candidate.id !== conversation?.id).map((candidate) => candidate.id);
  const historyDot = otherIds.some((id) => unread.has(id)) ? "unread" : otherIds.some((id) => liveIds.has(id)) ? "live" : undefined;
  // What the pill says instead of the page hint while an answer is under way or waiting to be read.
  const pillStatus =
    isOpen || !lastTurn
      ? undefined
      : isAnswering
        ? {
            kind: "answering" as const,
            text: `${lastTurn.phase === "streaming" ? "Writing the answer" : lastTurn.steps[lastTurn.steps.length - 1]?.label ?? "Thinking"}…`,
          }
        : hasUnseen
          ? lastTurn.phase === "failed"
            ? { kind: "failed" as const, text: "Answer failed" }
            : { kind: "ready" as const, text: "Answer ready" }
          : undefined;

  // Tell the page when the assistant covers its lower part (a sheet, or the floating card), so it lands
  // a cited line near the top, above the assistant, instead of in the middle behind it.
  const isFloatingOpen = form === "inline" && !isNarrow;
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (isSheet) root.dataset.assistantSheet = sheetSize;
    else delete root.dataset.assistantSheet;
    if (isFloatingOpen) root.dataset.assistantFloating = "true";
    else delete root.dataset.assistantFloating;
    return () => {
      delete root.dataset.assistantSheet;
      delete root.dataset.assistantFloating;
    };
  }, [isSheet, sheetSize, isFloatingOpen]);

  // Full height is modal: the page behind is inert, and focus moves into the sheet if it was left on the page.
  // It lands on the sheet itself, not the input: expanding is for reading, and the input would raise the
  // keyboard on a phone. Tapping the input is what types.
  useEffect(() => {
    if (!isModal) return;
    const background = [...document.querySelectorAll<HTMLElement>(".sidebar, .main")];
    background.forEach((element) => (element.inert = true));
    if (!rootRef.current?.contains(document.activeElement)) rootRef.current?.focus({ preventScroll: true });
    return () => background.forEach((element) => (element.inert = false));
  }, [isModal]);

  // On a phone the sheet is in the way of the page: a tap anywhere outside it (the page, or the dimmed
  // backdrop of the full sheet) puts it away. The conversation is kept in the pill.
  const collapseRef = useRef<() => void>(() => {});
  useEffect(() => {
    if (!isSheet) return;
    const outside = (event: PointerEvent) => {
      const target = event.target as Element;
      if (rootRef.current?.contains(target) || target.closest?.(".selection-ask, dialog[open], [role='tooltip']")) return;
      collapseRef.current();
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [isSheet]);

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

  // What the next question is about. On a call page, that call, implicitly: it is shown on the question
  // once asked (when the question depends on it), not as a permanent chip. Text Jordan selects on the page
  // is an explicit choice, so it shows above the input until the question is asked (or it is removed).
  const [quote, setQuote] = useState<Extract<AskContext, { kind: "quote" }> | null>(null);
  const call = route.name === "call" ? findCall(route.id) : undefined;
  const callContext: AskContext | null = call ? { kind: "call", callId: call.id, label: call.title } : null;
  const context: AskContext | null = quote ?? callContext;
  useEffect(() => setQuote(null), [routeKey]);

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

  collapseRef.current = () => collapse();

  // Drag the sheet by its handle or header: up to expand, down to step down or put it away.
  const sheetDrag = useSheetDrag({
    rootRef,
    enabled: isSheet,
    canBeFull: true,
    onSettle: (stop) => {
      // Dragged down: the keyboard goes too (it would otherwise hold the sheet at full height).
      if (stop !== "full") inputRef.current?.blur();
      if (stop === "collapsed") collapse();
      else if (stop !== sheetSize) {
        chooseSheetSize(stop);
        announce(stop === "full" ? `${ASSISTANT_NAME} at full height.` : `${ASSISTANT_NAME} at half height.`);
      }
    },
  });
  function collapse() {
    actions.setForm("collapsed");
    setQuote(null); // a quote is only sent while it can be seen above the input
    setSheetSize("full");
    setEmptySheetSize("half");
    setHistoryOpen(false);
    focusInput(inputRef.current);
    announce(`${ASSISTANT_NAME} minimized. Your conversation is kept.`);
  }

  // Changing between floating and the side panel morphs the one into the other, so the eye can follow
  // where the conversation went (the page itself doesn't animate). Without View Transitions, or with
  // reduced motion, the CSS entrance below is used instead.
  function changeForm(next: Form, then?: () => void) {
    const start = (document as Document & { startViewTransition?: (update: () => void) => { finished: Promise<void> } })
      .startViewTransition;
    const root = document.documentElement;
    if (!start || prefersReducedMotion()) {
      delete root.dataset.assistantMorphed;
      actions.setForm(next);
      if (then) requestAnimationFrame(then);
      return;
    }
    // Morphing: no CSS entrance during the morph (it would play inside it), nor after it (it would play twice).
    root.dataset.assistantMorphing = "true";
    root.dataset.assistantMorphed = next; // only for the form the morph produced
    const transition = start.call(document, () => flushSync(() => actions.setForm(next)));
    void transition.finished.finally(() => {
      delete root.dataset.assistantMorphing;
      then?.();
    });
  }

  // The morph flag belongs to the form it produced; any other form change drops it.
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (root.dataset.assistantMorphed && root.dataset.assistantMorphed !== form) delete root.dataset.assistantMorphed;
  }, [form]);

  function toggleForm() {
    const next: Form = isPanel ? "inline" : "panel";
    changeForm(next);
    announce(next === "panel" ? `${ASSISTANT_NAME} moved beside the page.` : `${ASSISTANT_NAME} is floating again.`);
  }

  /**
   * A citation was followed (the link itself navigates and the call highlights the line).
   * Floating and the side panel are the same conversation; the card only docks beside the
   * page when it would hide the line. On narrow screens the sheet drops to half height so
   * the line shows above it.
   */
  function openSource(turnId: string, moments: EvidenceSource[], index: number) {
    actions.openSource(turnId, moments, index);
    const moment = moments[index];
    if (isNarrow) {
      // One thing at a time: the keyboard goes first, then the sheet drops to half so the line shows above it,
      // then the conversation brings the citation that was tapped back into view (the shorter sheet hid it).
      const chip = pressedRef.current;
      afterKeyboardCloses(inputRef.current, () => {
        setSheetSize("half");
        afterSheetSettles(() => keepInView(chip));
      });
      announce(`Showing the call above. ${ASSISTANT_NAME} is at half height.`);
    } else if (form === "inline" && moment) {
      const alreadyThere = route.name === "call" && route.id === moment.callId && route.t === moment.timestamp;
      if (alreadyThere) {
        // Same line again: the page won't scroll, so judge where the line is now.
        const row = document.querySelector<HTMLElement>(`.transcript-row[data-timestamp="${moment.timestamp}"]`);
        if (row && isHiddenByCard(row, rootRef.current, "now")) dockForLine(row);
      } else {
        // Judged once the call page has the line (see below).
        lineToCheck.current = { callId: moment.callId, timestamp: moment.timestamp };
      }
    }
  }

  // The citation last pressed in the conversation (a tap doesn't focus links on iOS, so it is noted here).
  const pressedRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const note = (event: Event) => {
      pressedRef.current = (event.target as Element).closest?.<HTMLElement>(".assistant-thread a, .assistant-thread button") ?? null;
    };
    root.addEventListener("pointerdown", note, true);
    root.addEventListener("click", note, true);
    return () => {
      root.removeEventListener("pointerdown", note, true);
      root.removeEventListener("click", note, true);
    };
  }, []);

  /** Once the sheet has finished changing height (or at once, with reduced motion). */
  function afterSheetSettles(then: () => void) {
    const root = rootRef.current;
    if (!root || prefersReducedMotion()) return void requestAnimationFrame(then);
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      root.removeEventListener("transitionend", onEnd);
      then();
    };
    const onEnd = (event: TransitionEvent) => {
      if (event.target === root && event.propertyName === "height") finish();
    };
    root.addEventListener("transitionend", onEnd);
    window.setTimeout(finish, 600);
  }

  /** Scroll the conversation (not the page) so this element sits in the middle of what is visible. */
  function keepInView(element: HTMLElement | null) {
    const thread = element?.closest<HTMLElement>(".assistant-thread");
    if (!element || !thread || !element.isConnected) return;
    const box = element.getBoundingClientRect();
    const view = thread.getBoundingClientRect();
    if (box.top >= view.top && box.bottom <= view.bottom) return; // already in view
    thread.scrollTo({
      top: thread.scrollTop + box.top - view.top - (view.height - box.height) / 2,
      behavior: scrollBehavior(prefersReducedMotion()),
    });
  }

  function dockForLine(row: HTMLElement) {
    announce(`${ASSISTANT_NAME} moved beside the page so the line stays visible.`);
    // One thing moves at a time: the card travels to the side first, then the line settles in the middle
    // (with the card gone it no longer needs pinning to the top). A brief glow marks where it went.
    setDockCue(true);
    changeForm("panel", () => row.scrollIntoView({ block: "center", behavior: scrollBehavior(prefersReducedMotion()) }));
  }
  const [dockCue, setDockCue] = useState(false);
  useEffect(() => {
    if (!dockCue) return;
    const timer = window.setTimeout(() => setDockCue(false), 2200);
    return () => window.clearTimeout(timer);
  }, [dockCue]);

  // After a source opens with the card floating, once the call page shows that line: if the line will end
  // up behind the card (a short window, or a line too near the end to scroll up), dock beside the page.
  // The check is for that one line: it is dropped as soon as this render can answer it, either way.
  const lineToCheck = useRef<{ callId: string; timestamp: string } | null>(null);
  useEffect(() => {
    const target = lineToCheck.current;
    if (!target) return;
    if (route.name !== "call" || route.id !== target.callId || route.t !== target.timestamp) return; // not landed yet
    lineToCheck.current = null;
    const row = document.querySelector<HTMLElement>(`.transcript-row[data-timestamp="${target.timestamp}"]`);
    if (form === "inline" && row && isHiddenByCard(row, rootRef.current, "after-scroll")) dockForLine(row);
  }, [route, form]); // eslint-disable-line react-hooks/exhaustive-deps -- reads the ref and announces; runs when the page changes

  // A follow-up about a quote ("Find similar moments…") stays about that quote.
  function contextFor(prompt: string): AskContext | null {
    const previous = lastTurn?.context;
    if (!quote && previous?.kind === "quote" && QUOTE_PROMPT_SET.has(prompt)) return previous;
    return context;
  }

  // Stopping (Escape or the stop button). Stopped before any answer arrived, the question is taken back:
  // it returns to the input to edit or resend (with its quote, if it had one), as if never sent.
  // Stopped mid-answer, what arrived stays and the input offers the question again.
  const [restore, setRestore] = useState<{ text: string; key: number }>();
  // Sent again as it is, the taken-back question keeps the page and context it was asked with.
  const withdrawnRef = useRef<Turn | null>(null);
  function stopAnswer() {
    const withdrawn = actions.stop();
    withdrawnRef.current = withdrawn;
    if (withdrawn) {
      setRestore({ text: withdrawn.prompt, key: Date.now() });
      if (withdrawn.context?.kind === "quote") setQuote(withdrawn.context);
      announce("Stopped. Your question is back in the input to edit or send again.");
    } else {
      announce("Stopped. The answer so far is kept. Press Enter to ask again.");
    }
    focusInput(inputRef.current);
  }

  function ask(prompt: string, about: AskContext | null | undefined = contextFor(prompt), askedOn: Route = route) {
    setHistoryOpen(false);
    setQuote(null);
    void actions.ask(prompt, askedOn, about);
    // Focus rule: after asking, Jordan stays in the input to type a follow-up.
    focusInput(inputRef.current);
  }

  /**
   * Escape rule: one step per press, innermost first. Esc never deletes the conversation.
   * 1. the history dropdown → closes, back on its button
   *    (layers that handle Esc themselves close first: tooltip, feedback form, dictation, selection menu)
   * 2. an answer is streaming → stop it (any form)
   * 3. inline → collapse to the input
   * 4. panel → hand focus back to the page (the cited line, else the page heading);
   *    the panel stays, because it sits beside the page rather than over it
   * Narrow screens (sheet): 3 becomes full → half → collapsed.
   */
  function onKeyDown(event: { key: string; defaultPrevented: boolean; preventDefault(): void }) {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    if (historyOpen) {
      event.preventDefault();
      closeHistory();
      return;
    }
    if (isAnswering) {
      event.preventDefault();
      stopAnswer();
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

  function toggleHistory() {
    setHistoryOpen((open) => !open);
  }

  // Closed without choosing (Esc, or the button again): back on the button that opened it.
  function closeHistory() {
    setHistoryOpen(false);
    requestAnimationFrame(() => document.getElementById("assistant-history-button")?.focus({ preventScroll: true }));
  }

  // A press outside the dropdown (and its button) closes it, leaving focus where the press put it.
  useEffect(() => {
    if (!historyOpen) return;
    const outside = (event: PointerEvent) => {
      const target = event.target as Element;
      if (target.closest?.(".history-popover, #assistant-history-button")) return;
      setHistoryOpen(false);
      // A press on something that can't take focus would leave it on the row that just went: use the button.
      requestAnimationFrame(() => {
        if (document.activeElement === document.body) document.getElementById("assistant-history-button")?.focus({ preventScroll: true });
      });
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [historyOpen]);

  // Asking about a selection continues the open conversation when it is about this page. It starts a new
  // one when the conversation belongs to another page (as the pill does), or is busy answering (that answer
  // carries on in the background, marked in the history).
  function startFreshForSelection() {
    if (!conversation || !(movedPage || isAnswering)) return;
    actions.newConversation();
    setHistoryOpen(false);
    announce(`New conversation. “${conversation.title}” is in your conversation history.`);
  }

  // Selected text, attached above the input. It opens the assistant without the keyboard on a phone:
  // the next step is usually one of the suggested questions about it, not typing.
  function attachSelection(selected: Extract<AskContext, { kind: "quote" }>) {
    startFreshForSelection();
    setQuote(selected);
    setTouchSelection(null);
    if (!isOpen) actions.setForm("inline");
    focusInput(inputRef.current);
    announce(`Quoted “${selected.text}”. Ask ${ASSISTANT_NAME} about it.`);
  }

  // Touch: text selected on the page, offered by the pill (the browser's own menu is by the selection).
  const [touchSelection, setTouchSelection] = useState<Extract<AskContext, { kind: "quote" }> | null>(null);
  const touchPrompt = touchSelection ? quotePrompts(touchSelection)[0] : undefined;

  function startNewConversation() {
    actions.newConversation();
    setHistoryOpen(false);
    setSheetSize("full");
    focusInput(inputRef.current);
    announce("New conversation.");
  }

  function openConversation(id: string) {
    setHistoryOpen(false);
    // Focus rule: after choosing, Jordan lands in the input, ready to continue that thread.
    focusInput(inputRef.current);
    if (id === conversation?.id) return;
    const leftAnswering = isAnswering ? conversation?.title : undefined;
    actions.openConversation(id);
    setSheetSize("full");
    const title = conversations.find((candidate) => candidate.id === id)?.title;
    announce(
      `Opened “${title ?? "earlier conversation"}”.${leftAnswering ? ` “${leftAnswering}” keeps answering; it's marked in the history.` : ""}`,
    );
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
    announce(`${ASSISTANT_NAME} at half height.`);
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
      if (rootRef.current?.contains(target) || target.closest?.(".selection-ask")) return;
      actions.setForm("collapsed");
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

  // What to suggest next. Before the first question: questions about this page. After moving to another page
  // mid-conversation: questions about the new page (until Jordan asks from it). Otherwise: the answer's follow-ups.
  // A question about "this call" is new on each call; any other question, once asked, is asked.
  const asked = new Set(
    turns.filter((turn) => !isPagePrompt(turn.prompt) || pageKey(turn.askedOn) === routeKey).map((turn) => turn.prompt),
  );
  // Moved on from the page the conversation is about (an answer still coming, or not yet read, doesn't count).
  const movedPage = !!lastTurn && !isAnswering && !cameBack && pageKey(lastTurn.askedOn) !== routeKey;
  // Only offered through the input (there is no strip of page questions), so one is enough.
  const pagePrompts = movedPage ? startersFor(route).prompts.filter((prompt) => !asked.has(prompt)).slice(0, 1) : [];
  const suggestions = quote
    ? quotePrompts(quote)
    : !conversation
    ? startersFor(route).prompts
    : lastTurn?.phase === "stopped" || lastTurn?.phase === "failed"
      ? [lastTurn.prompt] // the question again, ready to re-ask (or edit)
      : pagePrompts.length > 0
        ? pagePrompts
        : lastTurn?.phase === "done"
          ? lastTurn.suggestions
          : [];
  // The first one waits in the input, ready to send; chips only when there is a choice.
  const inputSuggestion = isOpen ? suggestions[0] : undefined;

  // Will opening show questions to tap (chips)? Then, on a phone, the tap that opens keeps the keyboard down:
  // the next step is likely a chip. With nothing to pick from, the input is all there is, so that same tap
  // puts Jordan in it, keyboard up. (Decided before the tap: iOS only raises the keyboard within it.)
  const opensFresh = !conversation || movedPage;
  const opensWithChoices = touchSelection
    ? true // the pill asks the selection's question, or opens with its questions
    : opensFresh
      ? (quote ? quotePrompts(quote) : startersFor(route).prompts).length > 0
      : lastTurn?.phase === "done" && lastTurn.suggestions.length > 1; // a single one waits in the input instead

  return (
    <div
      ref={rootRef}
      className="assistant"
      data-form={isSheet ? "sheet" : form}
      data-sheet={isSheet ? sheetSize : undefined}
      data-open={isOpen}
      data-thread={conversation ? true : undefined}
      data-entered-from={enteredFrom ?? undefined}
      data-dock-cue={dockCue && isPanel ? true : undefined}
      role={isModal ? "dialog" : undefined}
      tabIndex={isModal ? -1 : undefined}
      aria-modal={isModal || undefined}
      aria-labelledby={isModal ? "assistant-title" : undefined}
      style={isPanelShown ? ({ "--assistant-panel-w": `${panelWidth}px` } as CSSProperties) : undefined}
      {...sheetDrag.handlers}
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
            <div className="assistant-scrim" aria-hidden="true" />,
            document.body,
          )
        : null}
      {isSheet ? (
        // Always there on the sheet: it says the sheet can be dragged. A tap toggles half and full height.
        <button
          className="sheet-handle"
          type="button"
          aria-label={sheetSize === "full" ? `Shrink ${ASSISTANT_NAME} to half height` : `Expand ${ASSISTANT_NAME} to full height`}
          onClick={() => {
            if (sheetDrag.consumeDrag()) return; // the end of a drag, not a tap
            chooseSheetSize(sheetSize === "full" ? "half" : "full");
          }}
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
            title={conversation?.title ?? ASSISTANT_NAME}
            form={form}
            hasConversations={conversations.length > 0}
            historyOpen={historyOpen}
            historyDot={historyDot}
            canStartNew={!!conversation}
            onToggleHistory={toggleHistory}
            onNewConversation={startNewConversation}
            onToggleForm={toggleForm}
            onClose={collapse}
          />
          {historyOpen && conversations.length > 0 ? (
            <div className="history-popover" id="assistant-history" role="dialog" aria-label="Conversation history">
              <ConversationList
                conversations={conversations}
                currentId={conversation?.id ?? null}
                liveIds={liveIds}
                unreadIds={unread}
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
                  if (conversations.length === 1) {
                    // That was the last one: the dropdown goes, back to the start screen, ready to ask.
                    setHistoryOpen(false);
                    focusInput(inputRef.current);
                  }
                  announce(`Deleted “${title}”.`);
                }}
              />
            </div>
          ) : null}
          {conversation ? (
            <div className="assistant-thread-slot">
              <Thread
                turns={turns}
                isOpen={isOpen}
                inputSuggestion={inputSuggestion}
                onAsk={(prompt, again) => (again ? ask(prompt, again.context, again.askedOn) : ask(prompt))}
                onOpenSource={openSource}
                onFeedback={giveFeedback}
              />
            </div>
          ) : (
            <ZeroState route={route} prompts={quote ? quotePrompts(quote) : undefined} onAsk={(prompt) => ask(prompt)} />
          )}
        </div>
      </section>

      <Composer
        ref={inputRef}
        isOpen={isOpen}
        isLive={isAnswering}
        hasConversation={!!conversation && !movedPage}
        keyboardOnOpen={!opensWithChoices}
        hint={
          touchSelection
            ? touchPrompt
              ? `${touchPrompt}: “${touchSelection.text}”`
              : `Ask ${ASSISTANT_NAME} about “${touchSelection.text}”`
            : pageHint(route)
        }
        status={touchSelection ? undefined : pillStatus}
        suggestion={inputSuggestion}
        quote={isOpen ? quote : null}
        onRemoveQuote={() => {
          setQuote(null);
          announce("Quote removed.");
        }}
        onAnnounce={announce}
        restore={restore}
        onAsk={(prompt) => {
          // A stopped or taken-back question sent again as it is goes out as it was first asked,
          // unless Jordan has since attached a quote (that is a new question).
          const withdrawn = withdrawnRef.current;
          withdrawnRef.current = null;
          const stopped = lastTurn && (lastTurn.phase === "stopped" || lastTurn.phase === "failed") ? lastTurn : null;
          const original = !quote ? (withdrawn?.prompt === prompt ? withdrawn : stopped?.prompt === prompt ? stopped : null) : null;
          if (original) ask(prompt, original.context, original.askedOn);
          else ask(prompt);
        }}
        onStop={stopAnswer}
        onOpen={(reason) => {
          if (isOpen) return;
          // The pill was offering the selected text: it asks the question it named, straight away
          // (text with no ready question opens with the quote attached, to write one).
          if (touchSelection) {
            window.getSelection()?.removeAllRanges();
            setTouchSelection(null);
            if (touchPrompt) {
              startFreshForSelection();
              ask(touchPrompt, touchSelection);
            } else {
              attachSelection(touchSelection);
            }
            return;
          }
          // Tabbing through only previews suggestions; reopening a conversation needs a click or the button.
          if (reason === "focus" && conversation) return;
          // The pill promised help with this page. If the conversation belongs to another page, start fresh
          // here; the earlier one is kept, one step away under "All conversations".
          const fresh = !!conversation && movedPage;
          if (fresh) actions.newConversation();
          actions.setForm("inline");
          // On a phone with nothing to pick from, the tap itself focuses the input (see opensWithChoices).
          if (reason === "click" && !(isTouch() && !opensWithChoices)) focusInput(inputRef.current);
          if (fresh) announce(`New conversation for this page. “${conversation.title}” is in your conversation history.`);
          else if (conversation) announce(`Showing your conversation, “${conversation.title}”.`);
        }}
      />

      {touchSelection && !isOpen
        ? createPortal(
            // Touch: selected text gets a plain "Ask Aria AI" button just above the pill, clear of the browser's
            // own menu by the selection. It opens with the quote and questions about it (no keyboard).
            <button
              type="button"
              className="touch-ask"
              onPointerDown={(event) => event.preventDefault()} // keep the selection while tapping
              onClick={() => {
                window.getSelection()?.removeAllRanges();
                attachSelection(touchSelection);
              }}
            >
              <Icons.sparkles aria-hidden="true" />
              Ask {ASSISTANT_NAME}
            </button>,
            document.body,
          )
        : null}

      <LiveRegion turn={lastTurn} extra={announcement} brief={!isOpen} />
      <Tooltips />
      <SelectionAsk
        route={route}
        onAsk={(prompt, selected) => {
          startFreshForSelection();
          ask(prompt, selected);
        }}
        onAttach={attachSelection}
        onTouchSelection={(selected) => {
          if (!selected) return setTouchSelection(null);
          // Open already: the selection goes straight above the input. Otherwise the pill offers it.
          if (isOpen) attachSelection(selected);
          else setTouchSelection(selected);
        }}
      />
    </div>
  );
}

/**
 * Whether a transcript line will sit behind the floating card once the page has scrolled to it.
 * Computed from where the scroll will end (the page may still be smooth-scrolling): the line goes
 * to the top, unless the page can't scroll that far.
 */
function isHiddenByCard(row: HTMLElement, root: HTMLElement | null, when: "now" | "after-scroll"): boolean {
  const surface = root?.querySelector(".assistant-surface");
  const scroller = document.scrollingElement;
  if (!surface || !scroller) return false;
  const rect = row.getBoundingClientRect();
  const cardTop = surface.getBoundingClientRect().top;
  if (when === "now") return rect.bottom > cardTop - 8 || rect.top < 0;
  const lineTop = rect.top + scroller.scrollTop;
  const margin = parseFloat(getComputedStyle(row).scrollMarginTop) || 0;
  const finalScroll = Math.max(0, Math.min(lineTop - margin, scroller.scrollHeight - window.innerHeight));
  const lineBottom = lineTop + rect.height - finalScroll;
  return lineBottom > cardTop - 8;
}

const QUOTE_PROMPT_SET = new Set<string>(Object.values(QUOTE_PROMPTS));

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
