# Assistant experience: plan and decisions

Working plan for `src/AssistantExperience.tsx` and what it needs. The rules for Escape, focus, and reduced motion are fixed here first. Every component must follow them.

## Priorities

The brief requires detailed work on **area 4 (Page and answer together)**. The two other areas I'm taking in depth:

- **Area 2, The wait.** A thinking trail that shows what the assistant is doing and can be stopped.
- **Area 3, Checking a claim.** Every score cites call moments, and one click lands on the exact transcript line with the cited lines highlighted.

Areas 1 (Entry and exit) and 5 (After the first answer) get less polish, but they must work. The conversation persists. Jordan can dismiss it, bring it back, and resume after a reload.

## Flow

1. **Collapsed.** A slim pill at the bottom centre with a hint for this page ("Ask about Marcus's calls"); its mic and send buttons appear on focus. Enter on the empty pill reopens the conversation.
2. **Zero state.** Focusing an empty conversation shows the 3 prompts the demo can answer as chips.
3. **Ask.** The input grows into a floating panel above it. The panel and the input are one object.
4. **Thinking.** Each status event becomes a step with a ✓ and a timer. The "Reviewing 6 discovery calls" step can expand to list Marcus's 6 real calls from `CALLS`. When text arrives, the steps collapse to one line, "Reviewed 6 calls · 3.2s", which can be expanded again.
5. **Answer.** In order: text chunks, then the coaching card (skill, score /5, evidence, source chips), then a **Sources** strip listing only the calls the answer cites, then suggested follow-ups.
6. **Check a source.** A source chip opens `#/calls/:id?t=mm:ss`, and the conversation moves into the **side panel**. Cited lines in the transcript are marked "Cited for: <skill>".
7. **Page and answer together.** While the call is open, Jordan keeps asking in the side panel. "Return to inline" moves the panel back into the floating panel.
8. **Conversations.** "← All conversations" opens a list view: "+" for a new one, collapsible **Active** (open, up to 6) and **Archived** (closed) sections, each shown only when it has conversations. Each row can be archived, restored or deleted (immediately, no confirm).
9. **Feedback.** Every finished answer has 👍 / 👎. 👎 opens a short form (reasons, optional note); it is stored with the turn and can be changed or removed.
10. **Asking about the page.** The zero state suggests questions for the page Jordan is on. The first suggestion waits in the open input: Enter or send asks it (send lights up on hover); a click or → types it in, selected, to edit or replace. Chips show only when there is more than one. The pages themselves carry no AI hints or badges.
11. **Side panel.** The same conversation, docked beside the page. Its only extra is pointing into the product: an opened source highlights its transcript line. No close button: it docks back to floating, or is resized.
13. **Page questions.** After a page change mid-conversation, the input suggests a question about the new page until Jordan asks from it.
12. **Voice.** The mic dictates into the input; nothing is sent until Jordan presses Enter.

We don't invent per-call findings. The UI shows only what the mock streams or what exists in `mock/calls.ts`.

## Forms

```
collapsed ──submit / focus with a thread──▶ inline
inline ──source click / "Open beside page"──▶ panel   (right grid column; page reflows)
panel ──"Return to inline"──▶ inline
inline | panel ──close / Esc──▶ collapsed             (conversation kept)
≤ 760px: inline and panel become a bottom sheet at half (48dvh) or full (92dvh) height.
         Full is modal. Before the first question the sheet stays at half (it only holds suggestions).
         Opening or stepping a source drops it to half, so the line shows above it.
```

## Escape rule

Esc acts on the innermost thing first and does one step per press:

1. **Inner layers handle Esc themselves first:** the feedback dialog (closes), dictation (stops listening, keeps the words), the voice note (closes).
2. **Stream running:** stop it (abort the signal). The turn keeps its partial text and is marked "Stopped". Focus stays where it was.
3. **Conversations list:** back to the conversation, focus on "← All conversations".
4. **Inline form:** collapse to the input. The conversation is kept.
5. **Panel form, focus inside the panel:** return focus to the page (the cited transcript line on a call, or the page heading). The panel stays open, because it sits next to the page rather than over it. A second Esc does nothing; "Return to floating" sends it back above the input.
6. **Mobile sheet:** step down from full to half, then collapse. This also works when focus is on the page under a half sheet (e.g. on the cited line), through a document listener that runs only while the sheet is open.

Esc never deletes a conversation.

## Focus rule

- **Submit:** focus stays in the input so Jordan can type a follow-up. Status changes are announced; focus is never pulled into the panel mid-stream.
- **Opening without a submit** (a click on the "Continue" input): focus goes to the input. The latest turn scrolls into view.
- **Collapse** (Esc or Close): focus returns to the input.
- **Source chip:** the call page focuses the cited transcript line, and the conversation moves into the side panel without taking focus. On narrow screens the sheet drops to half height, the line lands near the top of the page above it, and focus is on the line.
- **Call picker:** switching calls keeps focus on the dropdown; the page scrolls to that call's first cited line without taking focus, and the switch is announced.
- **Inline → panel or panel → inline**, triggered from the header: focus moves to the same toggle button in its new position, so Jordan stays oriented.
- **Suggestion chip:** sends the prompt and moves focus to the input.
- **Conversations list:** opening it focuses the open conversation's row (else the first row); opening a row focuses the input; archiving, restoring or deleting moves focus to the neighbouring row (or a section toggle when it empties, or "← Back" when nothing is left). Delete is immediate. "← Back" returns focus to "← All conversations".
- **Answer feedback:** 👎 opens a modal `<dialog>` with focus on the first reason; closing it returns focus to 👎.
- **Panel edge:** a focusable separator (`role="separator"`, `aria-valuenow`): ←/→ resize (Shift for bigger steps), Home/End for min/max, double-click to reset. The width is remembered.
- **Dictation:** focus stays on the mic button while listening; when it ends, focus returns to the input unless Jordan has moved elsewhere.
- **Mobile sheet (full height):** a modal dialog. The page behind is `inert`, Tab cycles inside the sheet, and focus moves to the input if it was on the page. At half height it is not modal, because the page above stays usable. Collapsing returns focus to the input.
- Every interactive element has a visible `:focus-visible` ring using `--ring`.

## Announcements (one polite live region)

Announced:
- "Thinking"
- each status label
- "Answer ready, coaching card with 3 skills"
- "Stopped"
- "Moved to side panel" and "Returned to inline"
- "All conversations", "Archived “…”", "Restored “…” to active", "Deleted “…”"
- "Marked as a good answer", "Feedback sent", "Rating removed"
- "Listening. Speak your question, then pause." and "Dictated: <text>. Press Enter to ask, or edit it first."

Text chunks are not announced one by one. The finished answer is reachable as a labelled `article`.

## Motion and `prefers-reduced-motion`

Motion shows state and hierarchy only. It uses the existing tokens: `--duration-*`, `--ease-out`, `--ease-in-out`.

| Moment | Default | Reduced motion |
|---|---|---|
| Input → floating panel | Panel grows up from the input (transform + clip-path, `--duration-panel`) | Panel appears in place with a 120 ms opacity fade; no size or position change |
| Thinking | Active step has a soft shimmer; ✓ morphs in | Static "Thinking… step 2 of 3" with the counter; ✓ swaps instantly |
| Steps collapse to a summary | Height collapse with `--ease-out` | Instant collapse; the summary line keeps its place so nothing jumps |
| Text chunks | Each chunk fades in at 140 ms | Chunks appear instantly |
| Coaching card | Rows stagger in; score bars fill | All rows appear together; bars are drawn at their final width |
| Inline ↔ panel | The panel slides in from the right edge (1.5rem) as the page reflows; going back, the floating panel rises 1rem into place | 120 ms crossfade in place; the page reflows without animation |
| Transcript citation highlight | Highlight pulses once on arrival | Static highlight plus a "Cited" label, so the meaning never depends on motion |
| Scroll to the cited line | Smooth scroll | `behavior: "auto"` (CallPage already does this) |

Reduced motion is implemented with a `@media (prefers-reduced-motion: reduce)` block in CSS. JavaScript checks it through one `usePrefersReducedMotion()` hook, used for scroll behaviour. No animation carries information that isn't also shown statically.

## Architecture

Three layers. Each layer talks only to the one below it.

```
UI components        render state, raise intents (ask, stop, openSource…)
      │  useAssistant()
State (store)        one reducer: conversations, turns, form, active source
      │  client.ask(prompt, signal)
Data (client)        wraps mock/streamAnswer; owns the AbortController
```

### Files

```
src/assistant/
  types.ts                  all shared types (below)
  reducer.ts                pure reducer + selectors (currentConversation, liveTurn)
  store.ts                  tiny external store (useSyncExternalStore) + localStorage persistence
  controller.ts             intents (ask, stop, …); owns the AbortController for the running answer
  client.ts                 the only file that imports streamAnswer
  citations.ts              pure functions: artifact → cited calls, per-call highlights, moment list
  AssistantProvider.tsx     context + hooks: useAssistantState(selector), useAssistantActions(), useCitationsFor(callId), useAssistantForm()
  usePrefersReducedMotion.ts
  components/               UI, listed in the component map below
src/AssistantExperience.tsx  entry the shell mounts; picks the form and renders the tree
```

### Types

```ts
type Form = "collapsed" | "inline" | "panel";          // stored; "sheet" is a presentation of inline/panel on narrow screens
type SheetSize = "half" | "full";                       // local UI state, not persisted
type Phase = "thinking" | "streaming" | "done" | "stopped" | "failed";  // failed: backend error (never from the mock)

type Step = { label: string; at: number };                // from status events
type Artifact =
  | { kind: "coaching-card"; data: CoachingCard }
  | { kind: "call-moments"; data: CallMoments };

type Turn = {
  id: string;
  prompt: string;
  askedOn: Route;                // page Jordan was on: shapes page answers and suggestions
  phase: Phase;
  steps: Step[];
  text: string;                  // text deltas joined
  artifact?: Artifact;
  suggestions: string[];
  startedAt: number;
  firstTextAt?: number;          // for "Reviewed 6 calls · 3.2s"
  endedAt?: number;
};

type Conversation = { id: string; title: string; turns: Turn[]; updatedAt: number; archivedAt?: number };
type Feedback = { rating: "up" | "down"; reasons?: FeedbackReason[]; note?: string; at: number }; // Turn.feedback?

type ActiveSource = { turnId: string; index: number; moments: EvidenceSource[] }; // the opened citation; marks the current line

type AssistantState = {
  conversations: Conversation[];   // newest first; 6 active (older ones auto-archive), 10 archived
  currentId: string | null;
  form: Form;
  activeSource: ActiveSource | null;
};
```

### State management

- **One store, one reducer.** `store.ts` holds `AssistantState` and is read with `useSyncExternalStore`. There's no extra library. Context isn't used for the state itself, so a text delta re-renders only the components that select it.
- **Actions:** `ask`, `status`, `text`, `artifact`, `suggestions`, `done`, `stop`, `newConversation`, `openConversation`, `archiveConversation`, `unarchiveConversation`, `deleteConversation`, `setFeedback`, `setForm`, `openSource`, `stepSource`, `clearSource`, `hydrate`. The reducer is pure and tested with Vitest.
- **Streaming loop.** `controller.ask(prompt, route)` aborts any running turn, dispatches `ask`, then runs `for await (event of client.ask(prompt, signal))` and dispatches one action per event. If the stream returns without `done`, it was aborted, so the turn becomes `stopped`.
- **Persistence.** The store subscribes to itself and writes `conversations` and `currentId` to `localStorage` (key `aria.assistant.v1`), throttled to one write per 500 ms and flushed on `done`. On load, a turn still in `thinking` or `streaming` is rewritten to `stopped`, because the stream didn't survive the reload. `form` is not persisted: the assistant always starts collapsed.
- **Local UI state stays local.** Menu open/closed, expanded thinking steps, and hover all use `useState` inside the component. Only state that two places need goes in the store: the panel and the transcript both need `activeSource`, and the shell needs `form`.
- **Shell access.** `AssistantProvider` exposes `useCitationsFor(callId)` and `useAssistantForm()`. `App.tsx` reads `form` to open the panel column and compact the sidebar. `CallPage.tsx` reads citations to mark transcript rows. Neither imports the store directly.

### Component map

```
AssistantExperience               picks Surface variant from form + viewport; mounts LiveRegion
├─ Composer                       the input; always mounted so the panel grows out of it
│   ├─ VoiceButton                dictation (useDictation, Web Speech API)
│   └─ ZeroStatePrompts           the 3 demo prompts when the thread is empty
├─ Surface  variant=inline|panel|sheet
│   ├─ PanelResizer               panel only: drag edge / arrow keys, width remembered
│   ├─ SurfaceHeader              ← All conversations · New · Inline⇄Panel toggle · Close (not in the panel)
│   ├─ ConversationList           view="list": Active / Archived, archive · restore · delete
│   └─ Thread                     scroll container (focusable, labelled; not a live region)
│       └─ TurnView  ×n           one question + answer (article)
│           ├─ UserPrompt
│           ├─ ThinkingTrail      steps → collapsed summary; expandable call list
│           ├─ AnswerText
│           ├─ ArtifactView       switches on artifact.kind
│           │   ├─ CoachingCard
│           │   │   └─ SkillRow ×n   ScoreMeter · evidence · SourceChip ×n
│           │   └─ CallMoments
│           │       └─ MomentItem ×n quote · speaker · SourceChip
│           ├─ SourcesStrip       unique cited calls
│           ├─ Suggestions        follow-up chips (latest turn only)
│           ├─ AnswerFeedback     👍 / 👎, reasons form
│           └─ StopButton         while phase is thinking/streaming
└─ LiveRegion                     single polite region for announcements

Shell side (reads AssistantProvider):
  App.tsx       grid column for Surface variant=panel; auto-compact sidebar below 1280px
  CallPage.tsx  highlights the line in the route (`?t=`); no AI badges or hints on pages
```

### Responsibilities and contracts

| Component | Props / reads | Owns | Raises | A11y |
|---|---|---|---|---|
| `AssistantExperience` | `route`, `navigate`, `form` | which variant renders | `setForm` on viewport change | — |
| `Composer` | current conversation, phase | draft text | `ask`, `setForm("inline")` | labelled input; Enter sends, Esc per Escape rule |
| `Surface` | `variant` | enter animation | `setForm` | inline: `role="region"`; panel: `<aside aria-label="Assistant">`; sheet: `role="dialog" aria-modal` |
| `SurfaceHeader` | form, conversation title | — | `newConversation`, `setForm`, close | heading receives focus on form change |
| `ConversationList` | conversations | expanded sections | `openConversation`, `archive…`, `unarchive…`, `delete…` | accordion buttons with `aria-expanded` |
| `Thread` | turns | scroll anchoring | — | labelled, focusable region; deliberately not `role="log"`, which is a live region and would read every chunk |
| `ThinkingTrail` | `steps`, `phase`, timing | expanded state | — | `<details>`-like disclosure; steps as a list |
| `AnswerText` | `text`, `phase` | chunk fade-in | — | not announced per chunk |
| `CoachingCard` | `CoachingCard` | — | — | `<section>` with heading; rows as a list |
| `ScoreMeter` | `score`, max 5 | — | — | `role="meter"`, `aria-valuenow`, visible "4.1 / 5" |
| `SourceChip` | `EvidenceSource`, sibling sources | — | `openSource` (navigate + panel) | link with full label: "Northgate, Aug 13, 27:05" |
| `AnswerFeedback` | `turn.feedback` | form open | `setFeedback` | `aria-pressed` toggles; form is a labelled group |
| `PanelResizer` | width, max | drag | resize, commit | `role="separator"` with value; keys |
| `Suggestions` | `suggestions` | — | `ask` | button list |
| `LiveRegion` | store subscription | message queue | — | `aria-live="polite"` |

### Rules that keep it extensible

- **New artifact kind:** add it to `Artifact` and add a case to `ArtifactView`. TypeScript's exhaustive `switch` flags every place that's missing it.
- **Real backend:** replace the body of `client.ask` (and `sendFeedback`). Nothing else imports `streamAnswer` or `pageAnswer`.
- **New form:** add it to `Form`, add a `Surface` variant, and add a row to the Escape and focus tables above.
- **Escape** is handled in one ordered function in `AssistantExperience` (`onKeyDown` on the assistant root), so the whole rule reads top to bottom. A layer that handles Esc itself (feedback form, dictation) calls `preventDefault`, and the root skips handled events. The listener is on the assistant, not the document, so Esc on the page never closes the assistant behind the page’s own popovers. The one exception is the mobile half sheet, which sits over the page: while it is open, Esc on the page runs the same function. (Replaced the planned `useEscapeStack`: one ordered function was simpler to read than a registry.)
- **Motion** is in CSS and keyed off `data-form` and `data-phase` attributes. Components don't hold animation timings; `usePrefersReducedMotion` is used only where JS has to decide (scrolling).

**Shell changes (kept small):**
- `App.tsx`: the grid's third column, already marked as the layout seam, holds the side panel. Wrap the tree in `AssistantProvider`.
- `CallPage.tsx`: highlights and focuses the transcript line named in the route.

## Build order

1. Types, store, client, and tests for the reducer and persistence
2. Composer, inline panel, thinking trail, text, stop, plus the Escape and focus rules above
3. Coaching card, source chips, call moments, suggestions
4. Panel form, App seam, return to inline, MomentStepper and OnThisCall (both later replaced by CallView), CitationBadge on CallPage
5. History menu, new conversation, resume after reload
6. Mobile sheet, reduced-motion pass, live-region pass, final write-up

## Feedback v1 (built)

Decisions taken with the user:
- Page questions get real answers: the mock gains a few prepared answers (e.g. a call summary built from that call's transcript), keeping the same stream contract.
- On a call page the panel shows a **call view**: "This call · <account>", what the assistant found on it, cited moments, "Ask about this call" suggestions, and "← Back to: <conversation>". Floating shows the general assistant.
- Voice is real dictation (Web Speech API), with a clear unavailable state where unsupported.
- Past conversations are a **list view** behind a back arrow: "+" (icon-only) for new, Active, Archived (only when something is archived), archive and delete per row.

Steps:
1. **Read and look:** separate input card from the conversation; no ˄ chevron; light grey widget surfaces; starter prompts styled like follow-ups; transcript icon instead of play; the new question pins near the top and the answer fills below (no chasing the bottom).
2. **Conversations list:** back arrow, list view, archive / unarchive / delete (with confirm), Active and Archived sections.
3. **Feedback on answers:** 👍 / 👎 per answer; 👎 offers reasons; stored with the turn; announced.
4. **Page-aware asking:** suggestions per page, "Continue: <last conversation>" in the zero state, mock answers for the new questions, "Ask about this" hints across the app.
5. **Call view in the panel:** per-call summary, cited moments, call questions, back to conversation; clearer citation labels on the transcript.
6. **Resizable panel:** drag edge and arrow keys, min/max, remembered.
7. **Voice dictation.**

## Feedback v2 (built)

- Call view: the header is the call's name with a dropdown of cited calls; "This call", section labels and the moment stepper are gone (stepping no longer shows over the conversation).
- Conversations: Active and Archived are accordions, each shown only when non-empty; delete is immediate.
- Page questions above the input after a page change.
- Answers: sources and 👍 / 👎 share one plain footer line; what they open wraps below it.

## Feedback v3 (built)

- Side panel = the same conversation, docked; it differs from floating only by pointing into the product (the opened line is highlighted). Call view, call dropdown and "Findings on" banner removed; no close button in the panel.
- Pages carry no AI badges or hints ("Evidence for…", "N lines used as evidence", "Ask about…" chips).
- Suggestions live in the input: the first waits as the placeholder (Enter asks it, → edits it); chips only for a choice. The collapsed pill is slim and its hint follows the page.
- 👍 / 👎 fill in without any text; 👎 details are collected in a modal dialog.
- Conversations: no back button in the list; no headings unless something is archived; deleting the last one returns to the start screen.
- Voice: the note can be dismissed (× or Esc); a speech-service failure says the browser can't do voice here.

## Feedback v4 (built)

- Floating and side panel are the same experience. No page-question strip in either. Opening a source keeps the card floating if the line lands visibly above it; otherwise the conversation docks beside the page.
- Clicking a suggestion in the input makes it editable (selected); send lights up on hover.
- The floating card's × is now Minimize. No "Asked on …" line above questions. "Pick up where you left off" removed (past conversations are under "All conversations").

## Feedback v5 (built)

- The assistant is named **Aria AI**. The name is one setting (`src/assistant/brand.ts`, `ASSISTANT_NAME`), so a customer can rename it. The header, input hints, labels and screen-reader announcements all use it.
- Voice: answer first, cite the line, say when unsure, end with one next step.
- Hints are short so the pill never truncates: "Ask Aria AI about this call", "… about your team".

## Feedback v6 (built)

- **Tab** accepts the suggested question into the input to edit it (→ still works). Tab is held back only while a suggestion is waiting in an empty input; otherwise it moves focus as usual.
- **Floating → side panel** now morphs: the card travels into the panel (View Transitions), the page doesn't animate, and the line re-centres only after the card has landed. A brief accent glow on the panel's edge marks where it went. Without View Transitions or with reduced motion, the old entrance plays instead.
- **Ask about a selection**, on any page: a small menu under the selection offers "Ask Aria AI" (the quote goes above the input; Alt+A from the keyboard) and, for a transcript line, "Explain this moment", "How did Marcus handle this?" and "Find similar moments in other calls". The quote is shown above the question in the thread.
- **Context above the input** (Linear-style): on a call page a chip names the call; × asks about everything instead, "+ This call" brings it back. It resets when the page changes. Alternatives considered: naming the call in the header under the title; an @-mention to pick any call; leading the answer with the call's name.
- **Tooltips** on every assistant icon: after a short hover, or straight away on keyboard focus; Esc closes the tooltip only. Shortcut keys are shown (Enter, Esc, Alt A).
- Call page starter: "How did Marcus do on this call?", answered from that call.

## Feedback v7 (built)

- Panel move designed reduced-motion first: fade in place plus a static edge by default; morph, slide and glow only for `no-preference`.
- Floating and open is one card (conversation + input in a single box).
- The space under the last message: 3rem floating, 4.5rem in the panel. A finished answer gives back the room it didn't use, so short answers don't leave a screen of white.
- No permanent call chip. A selected quote shows above the input until it is sent. A question that depends on the call ("this call") shows the call on the question once asked.
- Selection menu by keyboard: Shift+arrows selects (a polite hint mentions Alt+A), Alt+A moves into the menu, ↑/↓ move, Escape returns focus.

## Feedback v8 (built)

- Escape (or Stop) while still thinking takes the question back: the empty turn is removed and the question returns to the input to edit or resend. Mid-answer, the partial answer stays and the input offers the question again.
- Reopening the minimized assistant on a different page starts fresh with that page's suggestions (the pill's hint promised them); the conversation is kept under "All conversations" and resumes on its own page.

## Feedback v9 (built)

- Minimized while answering: the pill shows the live step; when the answer finishes it shows "Answer ready" with a dot (or failed), announced once. Reopening an unread or running answer always resumes that conversation, on any page; the fresh-start rule only applies once it has been read. Step announcements are muted while minimized.

## Feedback v10 (built)

- The ← back arrow and the separate list screen are replaced by a history button in the header with a dropdown (Active / Archived kept). Archive and delete show on hover or keyboard focus only.
- Answers keep coming when switching conversation; rows show "Answering" (pulsing dot) or "New answer" (solid dot), and the history button has a dot when another conversation has news. Archive or delete stops a conversation's answer.
- Asking about a selection continues the open conversation when it is about this page, and starts a new one when it belongs to another page or is busy answering.
