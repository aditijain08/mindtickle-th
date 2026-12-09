# Decisions

The full working plan (architecture, component map, motion, focus) is in [docs/plan.md](docs/plan.md).

## Priorities

Area 4 is required. I went deep on **area 2, the wait**, and **area 3, checking a claim**, because a coaching score is only useful if Jordan trusts it. Areas 1 and 5 work but get less polish: conversations survive reloads, and can be archived or deleted.

## Form

The assistant is called **Aria AI**, set in one place (`brand.ts`) so each customer can name it. Collapsed, it is a slim pill whose hint follows the page ("Ask Aria AI about this call"). It grows into a floating card, and moves into a **resizable side panel** when an answer points into the product: opening a source highlights that line on the call, beside the same conversation. The panel has no separate view and no close button; it docks back to floating or is resized. The next question waits in the input: Enter sends it, Tab makes it editable. A chip above the input shows what the question is about (this call, or a selected quote); remove it to ask about everything. Selecting text anywhere on the page offers "Ask Aria AI" and questions about that line. On phones it becomes a **bottom sheet**. At half height, the cited line stays visible above it.

## A decision I'm proud of

The wait reads like thinking, not loading. Each step ticks off with a timer, and "Reviewing 6 discovery calls" lists the six calls as links. When words arrive, the trail folds into "Thought for 3.2s · 3 steps". The new question pins near the top so the answer reads from its start. With reduced motion, states change with short fades.

## Escape and focus

Escape does one step per press, innermost first: close the feedback dialog or dictation; stop a streaming answer; leave the list; shrink a full sheet; collapse the floating card; in the side panel, return focus to the page. It never deletes a conversation.

After asking, focus stays in the input. A source chip focuses the cited line. The full sheet traps Tab and makes the page `inert`. One polite live region announces status, never text chunks.

## What I threw away

**A direction.** On phones, opening a source first collapsed the assistant. That hid the claim just when Jordan wanted to compare it with the line, so I replaced it with the half sheet.

| Dropped | Kept |
| --- | --- |
| ![The assistant collapsed; only the line is visible](docs/thrown-away-before.png) | ![The half sheet shows the claim under the line](docs/thrown-away-after.png) |

**An AI output.** The AI's first plan didn't say how components and state would be managed. I sent it back, and the revision gave the store, reducer and controller split and a single `client.ts` seam for the backend.

## What I'd improve next

Test the sheet and dictation on real devices with VoiceOver and TalkBack, and let the sheet's handle drag to resize.
