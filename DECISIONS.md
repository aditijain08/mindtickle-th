# Decisions

Full plan: [docs/plan.md](docs/plan.md). What was built, with edge cases: [docs/assistant-experience.md](docs/assistant-experience.md). Tests: [docs/test-cases.md](docs/test-cases.md).

## Priorities

Area 4 is required. I chose **2, the wait**, and **3, checking a claim**: a coaching score is only useful if Jordan trusts it, and trust is built in the wait and in the check. Area 1 stays simple. Area 5 grew once testing showed that answers must survive minimizing and page changes.

## Form

**Aria AI** (renamed in one setting) is a pill whose hint follows the page. It opens into one floating card. The card docks into a resizable **side panel** only when it would hide a cited line. On phones it is a **bottom sheet**; at half height the cited line stays visible above it. Selected page text can be asked about.

## A decision I'm proud of

The wait reads like thinking, not loading. Steps tick off with a timer, and "Reviewing 6 discovery calls" lists the calls as links. When the first words arrive, the steps fold into "Thought for 3.2s · 3 steps". The question pins to the top, so the answer reads from its start.

## Escape and focus

Escape takes one step per press, innermost first, and never deletes anything. The tooltip, dialog, selection menu or history closes first. Then a running answer stops: if it was still thinking, the question goes back into the input.

| Form | Escape | Focus |
| --- | --- | --- |
| Pill | — | Enter reopens; on another page it starts fresh |
| Floating | Minimizes | Stays in the input |
| Panel | Focus goes to the page; the panel stays | Docking doesn't move focus, and is announced |
| Sheet | Full → half → pill | Full is modal: Tab trapped, page `inert` |

Opening a source focuses its line. One polite live region announces status, never streaming text. Motion is designed for reduced motion first: a fade and a static edge. The card morphs into the panel only for `no-preference`.

## What I threw away

**A direction.** On phones, opening a source collapsed the assistant, which hid the claim. I replaced it with the half sheet.

| Dropped | Kept |
| --- | --- |
| ![Collapsed: only the line](docs/thrown-away-before.png) | ![Half sheet: the claim under the line](docs/thrown-away-after.png) |

**An AI output.** The AI copied Linear and put a permanent "About this call" chip above the input. I wrote back: *"This call chip permanently doesn't make sense. Only if a question is asked and we need to show the context picked, then show it."* Now the call shows on a question only when the question depends on it ("…this call…").

## Next

Test on real devices with VoiceOver and TalkBack. Keep unread answers marked after a reload.
