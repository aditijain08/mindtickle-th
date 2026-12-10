# Test cases

Run the automated cases:

- `npm test`: 51 unit tests (reducer, store, controller, mock answers).
- `npm run test:e2e`: 28 browser cases in `e2e/`, in the installed Chrome, at the mock's real timing. Each case's id below is in its test name.

**How each case is checked:**

- **Unit:** a `vitest` test of the state logic.
- **E2E:** a Playwright test in a real browser.
- **Manual:** not automated yet. Each needs a real device, a screen reader, or a person's judgement.

## Entry and exit

| Id | Case | Expected | How |
| --- | --- | --- | --- |
| E1 | Open the pill on Home, Calls and a call page | The hint follows the page: "…your team", "…Marcus's calls", "…this call". The suggestions open under the same words. | E2E |
| E2 | Ask, press Escape, then press Enter on the empty pill | Escape minimizes the assistant, keeps focus in the input and announces "minimized. Your conversation is kept." Enter brings the same conversation back. | E2E |
| E3 | Minimize, go to another page, reopen | Opens fresh with this page's suggestions. The earlier conversation is in the history. | E2E |
| E4 | Open the assistant to browse, then click the page | An assistant with no conversation closes again. | Manual |

## The wait

| Id | Case | Expected | How |
| --- | --- | --- | --- |
| W1 | Ask the first question | The steps tick off and each is announced. The streaming words are never announced. The trail folds into "Thought for N s · 3 steps". "Answer ready, with a coaching card for 3 skills" is announced. | E2E |
| W2 | Stop while it is still thinking, with the button and with Escape | The question returns to the input, focused, and the turn disappears. It is not sent again: before this was fixed, the stop click submitted it. | E2E, Unit |
| W3 | Stop mid-answer | What arrived is kept and marked stopped. The input offers the question again, and Enter re-asks it. | E2E, Unit |
| W4 | Minimize while thinking | The pill shows the current step, then "Answer ready". The assistant never opens by itself. Reopening lands on the answer. | E2E |
| W5 | Type while it is thinking, then press Escape | The typed text is kept after the returned question. | Manual |
| W6 | The backend throws mid-answer | The turn is marked failed and keeps what arrived. "Ask again" appears. | Unit |

## Checking a claim

| Id | Case | Expected | How |
| --- | --- | --- | --- |
| C1 | Read the coaching card | Three skills, each with a score and sources. Every source links to `#/calls/cN?t=mm:ss`, and the link points at a real transcript line. | E2E, Unit |
| C2 | Open a source from the floating card | The call opens at that line, which is highlighted and focused. If the card would hide the line, the card docks beside the page and this is announced. The source shows as current. | E2E |
| C3 | Expand "Sources" | A list of the cited calls. | E2E |
| C4 | Rate with 👍, then 👎 | 👍 toggles. 👎 opens a dialog with focus on its first reason. Escape closes only the dialog and returns focus to 👎. | E2E |
| C5 | Open the same source twice | It checks where the line is now, rather than waiting for a scroll. | Manual |

## Page and answer together

| Id | Case | Expected | How |
| --- | --- | --- | --- |
| P1 | Open the side panel, then press Escape in it | The page reflows beside the panel. Escape moves focus to the page heading, and the panel stays. | E2E |
| P2 | Select a transcript line, then choose "Explain this moment" | A menu appears under the selection. The quote shows above the question in the thread. | E2E |
| P3 | Select with Shift+arrows, press Alt+A, then Escape | The hint "Press Alt+A" is announced and Alt+A focuses the menu. The first Escape closes the button's tooltip, the second closes the menu. | E2E |
| P4 | Open the side panel at tablet width (768px) | The transcript puts the words under the speaker. Nothing in the answer runs past the panel's edge. | E2E |
| P5 | Resize the panel, reload, narrow the window | The width is remembered. In a narrow window the assistant floats instead, and the preferred width is kept. | Manual |

## After the first answer

| Id | Case | Expected | How |
| --- | --- | --- | --- |
| A1 | Reload mid-answer | The conversation is back and marked stopped, never stuck "thinking". "Ask again" is offered. | E2E, Unit |
| A2 | Open the history in a short window | The open conversation is focused and highlighted, with no "Open now". Archive and delete appear on hover. The list scrolls with the mouse wheel. | E2E |
| A3 | Hover a cut-off title | The whole title shows in a tooltip, which hides when the pointer leaves. | E2E |
| A4 | Start a new conversation while an answer is coming | The other row shows "Answering", then "New answer". The history button gets a dot. Opening that row shows the finished answer. | E2E, Unit |
| A5 | Delete a row | Focus moves to the next row, never to the page. | E2E |
| A6 | Have more than 6 active conversations | The oldest moves to Archived, unless its answer is still coming. | Unit |
| A7 | Load saved data that no longer fits the types | A bad rating is dropped. Unreadable data starts fresh without crashing. | Unit |

## Baseline

| Id | Case | Expected | How |
| --- | --- | --- | --- |
| B1 | Tab through the open assistant | Every control is reached and shows a focus ring. | E2E |
| B2 | Turn on reduced motion | There is no morph and no pulsing. State changes use short fades, and moves are still announced. | E2E (checks), Manual (feel) |
| B3 | Run the full journey | No console errors. | E2E |
| B4 | Use VoiceOver on macOS and iOS, and TalkBack on Android | Status changes are read once. Streaming text is not read chunk by chunk. Dialogs and the sheet are announced as modal. | Manual |
| B5 | Turn on Windows High Contrast (forced colours) | Focus rings, score bars and dots stay visible. | Manual |

## Phone (Pixel 7 emulation)

| Id | Case | Expected | How |
| --- | --- | --- | --- |
| M1 | Look at the pill | It runs edge to edge (12px margins). The input text is 15px, the same as the conversation; on iOS the page doesn't zoom into it (maximum-scale is set on iOS only, where pinch zoom still works). | E2E |
| M2 | Open, ask, then press Escape twice | Half sheet for suggestions, full sheet for an answer. The full sheet makes the page `inert`. Escape goes full → half → pill. | E2E |
| M3 | Open a source | The sheet drops to half height, and the cited line is visible above it. | E2E |
| M4 | Check tap targets and sideways scrolling | Every control is at least 40px wide (the full-width sheet handle is excepted). The page never scrolls sideways. | E2E |
| M5 | Use a real iPhone with the on-screen keyboard | The pill and sheet stay above the keyboard. | Manual |
| M6 | On a real phone, long-press to select text, then drag the selection handles | Aria AI's menu sits by the selection, on the side the system's menu doesn't use (above on iOS, below on Android), and follows the selection as it changes. | Manual |
| M7 | Tap the pill, a suggestion, then the pill again; then tap the open input | Only the last tap focuses the input (and raises the keyboard). After asking, a typed question's keyboard goes away so the answer can be read. | E2E |
| M8 | With the sheet open (half or full), tap the page outside it; then expand a half sheet to full | A tap outside puts the sheet away (the conversation stays in the pill). Expanding moves focus to the sheet, not the input, so no keyboard. | E2E |
| M9 | Drag the sheet by its handle (or header) up and down | It follows the finger and settles at the nearest stop: full, half, or put away. A quick flick carries on to the next stop. A tap on the handle still toggles full and half. | E2E |
| M10 | Tap into the input to type; then, typing, tap an example (a cited moment) in the answer | While the keyboard is up the sheet takes all the height above it. Tapping the example puts the keyboard away first, then the sheet drops to half with the line visible above it. | E2E |
| M11 | On a phone, select a transcript line, then tap one of the questions in Aria AI's menu | The question is asked straight away in the full sheet, without the keyboard. | E2E |
| M12 | On a phone, open the pill when there are suggestions, then when there are none (e.g. after a stopped answer) | With suggestions to tap, the keyboard stays down. With only the input, the same tap puts you in it, keyboard up. | E2E |
| M13 | On a phone, tap around the assistant; then press and hold a control | No tooltip shows on a tap or when focus moves. Holding a control about half a second shows its tooltip, which stays briefly after lifting. | E2E |
| M14 | On a phone, select text, then tap "Ask Aria AI" in the menu | The sheet opens with the quote above the input, and the input is focused (keyboard up) to write a question. | E2E |
| M15 | On a phone, tap a citation low in an answer | The keyboard (if up) goes, the sheet drops to half, and the conversation scrolls so the tapped citation is still in view. | E2E |
| M16 | On a real iPhone, tap into the input to type | The sheet fits the part of the screen above the keyboard: its header and content stay in view (iOS scrolls the page under the keyboard). | Manual |
| M17 | On a phone, before asking anything, drag the half sheet up, then down | It goes to full height and back, like a sheet with a conversation. | E2E |
| M18 | On a phone, type a question and press the keyboard's Enter key | It starts a new line (the box grows to three lines, then scrolls); the send button asks. | Manual |
| M19 | On a phone, scroll a long answer to its end | "More below" shows while there is more of the answer to read, and goes once its end is in view (not only at the very bottom of the scroll). | E2E |
