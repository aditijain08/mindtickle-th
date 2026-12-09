# Aria AI: the assistant experience

A summary of what was built, why, and how it behaves at the edges. [DECISIONS.md](../DECISIONS.md) is the short version; [plan.md](plan.md) has the round-by-round build log.

## What it is

Aria AI is a coaching assistant inside the Mindtickle platform, used by Jordan Ashby, a sales manager at Aria. Jordan asks about the team's calls ("How did Marcus do on this call?"), and Aria AI answers in a few sentences. It names the evidence behind every claim and links each claim to the exact transcript line, so Jordan can check it beside the call.

**Philosophy**

- **Check, don't trust.** A coaching score only helps if it can be checked. Every claim cites a line. Opening a citation shows the line on the call, next to the answer.
- **Show the thinking, not a spinner.** The wait shows what the assistant is doing. When the answer starts, those steps fold away.
- **The page stays the main thing.** The assistant starts as a slim pill. It grows only as far as the task needs, and moves beside the page only when it would hide what it points at.
- **One conversation, everywhere.** Floating, side panel and phone sheet are views of the same conversation, not separate features.
- **Quiet by default.** No AI badges on the page and no banners. Suggestions wait in the input; chips appear only when there's a real choice.
- **Brandable.** The name lives in one setting (`src/assistant/brand.ts`), so each customer can rename it.

**Voice.** Answer first. Cite the line behind each claim. Say plainly when unsure. End with one next step. Stay brief.

## Forms

| Form | When | What it is |
| --- | --- | --- |
| **Pill** (collapsed) | Default on every page | A slim input with a page-aware hint ("Ask Aria AI about this call"). The mic and send buttons appear on focus. |
| **Floating card** | Click or Enter on the pill | One white box: header, conversation and input together, centred over the page. |
| **Side panel** | A cited line would be hidden behind the card, or Jordan docks it | A resizable column beside the page; the page reflows next to it. No close button: Jordan docks it back, or resizes it. Width is remembered. |
| **Bottom sheet** (phones) | Any open state under 760px | Half height when a source opens, so the line shows above it. Full height is modal. |

**Moving between forms.** The move is designed reduced-motion first:
- **By default** (and all that reduced-motion users get): the assistant changes place with a 120 ms fade, the cited line jumps into view, and a static accent edge marks the panel for two seconds. The live region says it moved.
- **With `prefers-reduced-motion: no-preference`:** the card morphs into the panel (View Transitions). The page stays still while it travels, the line re-centres only after the card lands, and the panel's edge glows briefly.

## Sub-features

### 1. Asking
- **Suggestions in the input.** The best next question waits as the placeholder. **Enter** sends it; **Tab**, **→** or a click makes it editable. Chips appear only when there is more than one choice.
- **Page-aware starters.** On a call page: "How did Marcus do on this call?", "Summarise this call", "How did this call end?". On the Calls list: triage questions. Moving to another page mid-conversation offers that page's question.
- **Dictation.** The mic types what you say into the input (it doesn't send it). Escape cancels it. When voice isn't available, a dismissible note explains why. Arc and Brave fail with a "network" error, so they get a specific message.
- **Ask about a selection.** Select text on any page and a small menu opens under it:
  - "Ask Aria AI" puts the quote above the input, so you can write your own question about it.
  - For a transcript line it also offers "Explain this moment", "How did Marcus handle this?" and "Find similar moments in other calls".
  - In the thread, the quote shows above the question.

### 2. The wait (thinking)
- Each status step ticks off with a timer. "Reviewing 6 discovery calls" lists the six calls as links.
- When text arrives, the trail folds into "Thought for 3.2s · 3 steps", which can be expanded again.
- The new question pins to the top of the thread, so the answer reads from its start. When the answer finishes, the room it didn't use is given back.
- **Stop** (the button, or Escape) ends a streaming answer and keeps what arrived.

### 3. Checking a claim (answer and page together)
- Answers carry artifacts: a **coaching card** (skill scores with evidence) or **call moments** (quoted lines).
- Each source is a link to `#/calls/:id?t=mm:ss`. The call page scrolls to the line and highlights it.
- The floating card docks into the side panel only if the line would be behind it. On phones the sheet drops to half height.
- Under each answer, "Sources · N lines from M calls" expands to a list.

### 4. Context
- On a call page, the call is the implicit context. There is no permanent chip.
- Once a question that depends on the call is asked ("…this call…"), the call shows on the question as a link. General questions don't get one.
- A selected quote is explicit context. It shows above the input until the question is sent, and can be removed.

### 5. Conversations
- They survive minimizing, page changes and reloads (saved to localStorage).
- The **history** button in the header opens a dropdown over the conversation. Archive and delete show on hover (or keyboard focus); delete needs no confirmation; archived ones can be restored.
- Without archived items the list is flat; with them, Active and Archived become sections.
- **Answers keep coming in the background.** Opening another conversation (or starting a new one) no longer stops an answer. Its row shows a pulsing dot and "Answering"; once it finishes unseen, a solid dot and "New answer" until opened. The history button carries a dot when another conversation has news. Archiving or deleting a conversation stops its answer.
- **Asking about a selection** continues the open conversation when it is about this page; it starts a new one when the conversation belongs to another page or is busy answering (that answer carries on, marked in the history).
- Deleting the last conversation returns to the start screen with this page's suggestions.

### 6. Feedback
- 👍 and 👎 fill with colour when chosen, without any "thanks" text.
- 👎 opens a small dialog: fixed reasons, an optional note, Skip and Send. The rating is sent at once; details follow if given. It can be changed or removed later.

### 7. Polish
- Tooltips on every icon: after a short hover, or at once on keyboard focus. Shortcut keys are shown (Enter, Esc).
- Text cut off with an ellipsis (conversation titles, the header title, call and source names, a quote) shows its whole text in a tooltip on hover, or when the keyboard reaches its control. Only while it is actually cut off.

### 8. Phones and tablets
- **Phone (under 760px):** the pill runs edge to edge; open, it is the bottom sheet. Every control is at least 40px to tap (`pointer: coarse`), inputs stay at 16px so iOS doesn't zoom, and the sheet and pill lift above the on-screen keyboard (Android resizes the page; on iOS a visual-viewport offset does it).
- **Tablet with the side panel:** the page and the answer adapt to the room they have, not the window: transcript lines put the words under the speaker, coaching scores go under the skill, and long source names shorten with an ellipsis instead of pushing cards past the edge.
- Hover-only controls (archive, delete) are always shown on touch screens.
- One floating box, a white panel, and room under the last message (3rem floating, 4.5rem panel).

## Escape rule

One step per press, innermost first. Escape never deletes anything.

1. A layer that owns Escape closes: tooltip → feedback dialog → dictation or its note → selection menu.
2. An answer in progress stops. Still thinking (no words yet): the question is taken back and returns to the input, caret at the end, to edit or resend; a first question returns to the start screen. Mid-answer: what arrived stays, and the input offers the same question again (Enter re-asks it).
3. (Before 2.) The history dropdown closes, back on its button.
4. Then, by form:

| Form | Escape |
| --- | --- |
| Pill | Nothing left to close |
| Floating | Minimizes to the pill; the conversation is kept |
| Side panel | Focus moves to the page (the highlighted line, else the page heading). The panel stays, because it covers nothing. |
| Sheet | Full → half → pill. Works while focus is on the page, too. |

## Focus rule

| Moment | Where focus goes |
| --- | --- |
| Open (click or Enter on the pill) | The input. On the page the conversation is about, it resumes; on another page it starts fresh with that page's suggestions, and the earlier conversation is in the history (announced). |
| Ask a question | Stays in the input, ready for a follow-up |
| Minimize | Stays in the input (now the pill) |
| Open a source | The cited line on the call |
| Dock to the panel (automatic) | Doesn't move; the move is announced |
| Toggle floating / panel | Stays on the toggle |
| Open the history / pick a conversation | The open conversation's row (else the first) / the input |
| Escape from the history | The history button |
| Delete a conversation | The next row, else the previous one; the input after the last |
| 👎 dialog | Its first reason; on close, back to 👎 |
| Selection menu | Alt+A moves in, ↑/↓ move, Escape returns to where focus was; choosing goes to the input |
| Dictation ends | The input, unless Jordan has moved elsewhere |
| Full sheet | Moves into the sheet; Tab is trapped; the page is `inert` |

**Keyboard.** Every action is a real button or link, with a visible focus ring. The thread is a focusable scroll region.

**Announcements.** One polite live region, never text chunks:
- thinking steps
- "writing the answer"
- "Answer ready, with 3 call moments. 2 suggested follow-ups."
- stopped and failed
- moved, minimized and half height
- list actions and feedback
- dictation status
- the selection hint ("Press Alt+A…")

The thread is deliberately not `role="log"`, which would read every chunk.

## Errors and edge cases

| Case | Handling |
| --- | --- |
| The backend errors mid-answer | The turn is marked **failed**: "Something went wrong.", what arrived is kept, and **Ask again** appears. It is announced. |
| Jordan stops while it is still thinking | The question is taken back into the input (with its quote, if any), as if never sent. Announced: "Your question is back in the input". (The stop and send buttons are separate elements, so the click that stops can't also send the returned question.) |
| Jordan stops mid-answer, or reloads mid-stream | **Stopped**: "The answer above is incomplete.", **Ask again**, and the question waits in the input. A reload never leaves a turn stuck "thinking". |
| A new question while one is answering | The old stream is aborted (one AbortController) and marked stopped. |
| Switching conversation mid-answer | The answer keeps coming in the background, marked in the history ("Answering", then "New answer"). |
| A question the mock can't answer | It says what it can answer and offers a suggestion, rather than guessing. |
| Saved data that no longer fits the types | A bad rating is dropped without losing the conversation; unreadable storage starts fresh. |
| Too many conversations | Capped (6 active, 10 archived); the oldest go first. |
| Asking again on an older turn | It is re-asked with the turn's original page and context. |
| Follow-ups after a quote answer | They stay about the same quote. |
| Minimized while it is thinking or writing | The answer keeps coming. The pill shows its progress instead of the page hint ("Reading the transcript…", pulsing dot); its steps are not read out. |
| The answer finishes while minimized | The pill says "Answer ready" with an accent dot (or "Answer failed"); it never pops open by itself. Announced once: "Answer ready for “…”. Open Aria AI to read it." Opened, the input offers that answer's follow-up. (The unread mark is not kept across a reload; the conversation is.) |
| Page changed while minimized and answering | Same as above: reopening on any page brings back that conversation, landed on the answer. |
| Page changed while open and answering | The answer keeps streaming in the card. The question shows the call it was about; the input then offers the new page's question. |
| Minimized, then reopened on another page | The pill promised help with this page, so it opens fresh here; the conversation is kept, one step away in the history. On its own page it resumes. An answer still streaming always resumes. |
| Something typed while it was thinking, then Escape | Kept, after the returned question. |
| A narrow window while the panel is open | It falls back to floating; the panel width preference is kept. |
| The same source clicked twice | It checks where the line is now, rather than waiting for a scroll that won't happen. |
| Voice unavailable, blocked or offline | A specific, dismissible note. The next press tries again, since permission or the connection can come back. |
| A selection inside the assistant, an input, or only whitespace | No menu. |
| A long call title in the pill | Short hints ("…about this call") so the pill never truncates. |
| More conversations than fit in a short window | The history list scrolls (it is the dropdown's only scroller, so the wheel and touch reach it). |
| An empty assistant opened only to browse | Closes again when Jordan clicks or tabs away. |

## Architecture (for extending it)

- **State:**
  - an external store with a pure reducer (`reducer.ts`), saved to localStorage (`store.ts`);
  - the controller owns one AbortController per running answer, so answers in other conversations keep coming.
- **Backend seam:** `client.ts`. `ask(prompt, { askedOn, context, signal })` yields stream events; `sendFeedback` posts ratings. A real API replaces only these.
- **Mock:**
  - `mock/streamAnswer.ts` is the original;
  - `mock/pageAnswers.ts` holds the page, review and quote answers.
  - Every cited line is checked against the transcripts in tests.
- **UI:**
  - `AssistantExperience.tsx` owns forms, Escape, focus and docking;
  - each piece lives in `src/assistant/components/` (Composer, Thread, TurnView, ThinkingTrail, SelectionAsk, Tooltips, FeedbackDialog…).

## Testing

- `npm test`: 51 unit tests of the reducer, store, controller and mock answers.
- `npm run test:e2e`: 28 browser tests (desktop and a Pixel 7) covering every area, Escape, focus, announcements, reduced motion and touch sizes.
- Every case, including the manual ones (screen readers, real devices), is in [test-cases.md](test-cases.md).
