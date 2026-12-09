# Decisions

The full working plan (architecture, component map, motion, focus) is in [docs/plan.md](docs/plan.md).

## Priorities

Area 4 is required. I went deep on **area 2, the wait**, and **area 3, checking a claim**, because a coaching score is only useful if Jordan trusts it. Areas 1 and 5 work but get less polish: conversations survive reloads, and can be archived or deleted.

## Form

**Aria AI** (named in `brand.ts`, so each customer can rename it) is a slim pill whose hint follows the page. It opens into one floating card, and docks into a resizable **side panel** only when a cited line would be hidden behind the card. Same conversation, no close button. On phones it is a **bottom sheet**; at half height the cited line stays visible. Suggestions wait in the input (Enter sends, Tab edits). Selecting page text offers "Ask Aria AI".

## A decision I'm proud of

The wait reads like thinking, not loading. Each step ticks off with a timer, and "Reviewing 6 discovery calls" lists the six calls as links. When words arrive, the trail folds into "Thought for 3.2s · 3 steps". The new question pins near the top so the answer reads from its start. With reduced motion, states change with short fades.

## Escape and focus

One step per press, innermost first, never deleting anything: tooltip, dialog, dictation or selection menu; then an answer stops (still thinking, the question goes back into the input to edit; mid-answer, the input offers it again); then the list closes. Then:

| Form | Escape | Focus |
| --- | --- | --- |
| Pill | — | Click or Enter reopens the conversation; on another page it starts fresh, the earlier one a step away under "All conversations" |
| Floating | Minimizes; conversation kept | Stays in the input |
| Panel | Focus to the page (cited line, else heading); panel stays | Docking doesn't move focus; it's announced |
| Sheet | Full → half → pill | Full is modal: page `inert`, Tab trapped |

After asking, focus stays in the input; a source focuses its cited line. One polite live region announces status, never text chunks. Motion is reduced-motion first: a fade and a static edge by default; the morph into the panel only for `no-preference`.

## What I threw away

**A direction.** On phones, opening a source first collapsed the assistant. That hid the claim just when Jordan wanted to compare it with the line, so I replaced it with the half sheet.

| Dropped | Kept |
| --- | --- |
| ![The assistant collapsed; only the line is visible](docs/thrown-away-before.png) | ![The half sheet shows the claim under the line](docs/thrown-away-after.png) |

**An AI output.** The AI's first plan didn't say how components and state would be managed. I sent it back, and the revision gave the store, reducer and controller split and a single `client.ts` seam for the backend.

## What I'd improve next

Test the sheet and dictation on real devices with VoiceOver and TalkBack, and let the sheet's handle drag to resize.
