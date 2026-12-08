# Decisions

The full working plan (architecture, component map, motion table) is in [docs/plan.md](docs/plan.md).

## Priorities

Area 4 is required. I also went deep on **area 2, the wait**, and **area 3, checking a claim**. A coaching answer is only useful if Jordan trusts it. Jordan needs to see the work happening, then check any score against the call in one step. Areas 1 and 5 are simpler, but they work. The conversation survives page changes and reloads, and the history menu has past threads, "New conversation" and "Ask again".

## Form

I kept the starting form and let it grow into a **side panel** when the answer must sit beside the page. Opening a source moves the conversation next to the call. A stepper walks through the cited moments, and the call marks each cited line with a link back to its claim. On phones the assistant becomes a **bottom sheet**. At half height, the cited line stays visible above it. At full height, the sheet is modal.

## A decision I'm proud of

The wait reads like thinking, not loading. "Thinking" shows a ticking timer, and each step gets a check mark when it finishes. "Reviewing 6 discovery calls" lists the six calls as links. When the first words arrive, the trail folds into "Thought for 3.2s · 3 steps", and only new text animates. With reduced motion, nothing slides or grows: states change with short fades.

## Escape rule

Escape does one step per press, starting with the innermost thing:

1. Close the history menu.
2. Stop a streaming answer.
3. On a phone, shrink a full sheet to half.
4. Collapse the floating panel or sheet to the input.
5. In the side panel, return focus to the page (the cited line, or the page heading).

Escape never deletes a conversation.

## Focus rule

- After Jordan asks, focus stays in the input. Closing the assistant returns focus to the input.
- A source chip focuses the cited transcript line.
- The moment stepper keeps focus on ◀ ▶. Its end buttons are `aria-disabled`, so they never drop focus.
- A citation badge on the call focuses the claim it came from.
- The full-height sheet traps Tab and makes the page `inert`.
- One polite live region announces status changes, never text chunks.

## What I threw away

**A direction.** On phones, opening a source first collapsed the assistant so the call had room. That hid the claim at the moment Jordan wanted to compare it with the line. I replaced it with the half-height sheet.

| Dropped | Kept |
| --- | --- |
| ![The assistant collapsed; only the line is visible](docs/thrown-away-before.png) | ![The half sheet shows the claim under the line](docs/thrown-away-after.png) |

**An AI output.** The AI's first plan covered the flow, Escape and motion, but not how the components and state would be managed. I sent it back: *"I think the doc doesn't cover the components and how will that be managed?"* The revision gave the store, reducer and controller split, a single `client.ts` connection to the backend, and the component map the build follows.

## What I'd improve next

I'd test the mobile sheet on real devices with VoiceOver and TalkBack, and add drag-to-resize on its handle. Today the handle only responds to a tap.
