# Mindtickle AI Assistant: Lead Design Engineer take-home

Design and build the AI assistant in the Mindtickle platform. Your work starts when a sales manager asks the assistant a question. It ends when the manager comes back to the assistant later.

**Time:** plan for approximately **3 to 4 hours of building**. This is a target for the scope, so use your judgment. We look at the quality of your decisions and your priorities, not at the number of hours. If possible, send your solution in **3 to 4 days**.

**You can use AI tools, and the scope assumes that you use them.** Use any AI coding agent and tools. The choice is not important to us. We want to see how you direct them: what you ask for, what you keep, what you change by hand, and what you throw away.

After you send your work, we meet you for a debrief. You explain your work to us, and we ask about specific design and code decisions. You also make one small change with us, by hand or with an AI tool.

## The task

### Context you need

**Mindtickle** is a platform that companies buy to train and coach their sales reps and to review calls with customers. The AI assistant that you build is a feature of this platform, and every customer's team uses it.

**Aria** is one of these customers. It is a fictional company that makes autonomous drones and sells security systems to large organisations. You see the platform as Aria's sales team sees it, so the shell shows Aria's name and logo. **Jordan Ashby** manages a team of sales reps at Aria. **Marcus Bell** is one of those reps and works on the Brookfield public-safety deal.

So there are three parties: Mindtickle makes the platform and the assistant, Aria's sales team uses it, and Brookfield buys from Aria.

A **discovery call** is an early conversation with a customer. The rep learns the buyer's needs, success criteria and concerns, and who else takes part in the decision. Jordan reviews moments from these calls to decide what Marcus does well and what to coach next.

You do not need knowledge of sales enablement or of Mindtickle's real product. This README, the mock data and the shell contain everything that you need.

### The shell

The shell is a simplified representation of the Mindtickle platform, set up as Aria's workspace. It is not a copy of the real product. It is complete and responsive. It has a Home page, a **Calls** list with Marcus's six discovery calls this quarter, and a call view with a timestamped transcript. A call view can open at a moment, for example `#/calls/c3?t=08:41`. The `href()` helper in `src/shell/router.ts` builds these links.

**The input at the bottom of the page is part of your work.** `src/AssistantExperience.tsx` owns the input and everything that happens after Jordan asks. The shell keeps this component mounted on every page and gives it the current route and a `navigate` function.

### The form to start from

When Jordan asks, the assistant opens as a floating panel at the bottom centre of the page, above the input. The floating panel and the input are one object, and the page stays visible around them. When Jordan closes the assistant, the floating panel goes back into the input.

```text
+---------+----------------------------------------+
| sidebar |  page (stays visible)                  |
|         |       +----------------------+         |
|         |       | floating panel       |         |
|         |       +----------------------+         |
|         |       | input                |         |
+---------+-------+----------------------+---------+
```

This form is where your design starts. You decide how the floating panel opens and closes, what it shows, and how large it is. The assistant can change form when the task needs it, for example when Jordan reads the answer next to a call. You can also choose a different form. If you do, give your reason in `DECISIONS.md`. You can change the shell where your concept needs it, but put most of your effort into the assistant.

Jordan's first question is:

> **How is Marcus doing on discovery calls this quarter?**

### The mock

`mock/streamAnswer.ts` streams prepared answers. For the first question, it sends three progress statuses in a few seconds. Then it sends three text chunks, a coaching card, suggested follow-ups, and `done`. Each skill on the coaching card has a score out of 5 and cites the call moments that it comes from (`sources`: call, date, timestamp). `mock/calls.ts` contains those calls and their transcripts.

Jordan can continue the conversation. The two suggested follow-ups have their own answers, and one returns a `call-moments` artifact. Any other question gets a short reply that explains what the demo can answer. To stop a stream, pass an `AbortSignal`. Nothing else is hidden: there are no failure protocols, permissions, or extra datasets.

```ts
type StreamEvent =
  | { type: "status"; label: string }
  | { type: "text"; delta: string }
  | { type: "artifact"; kind: "coaching-card"; data: CoachingCard }
  | { type: "artifact"; kind: "call-moments"; data: CallMoments }
  | { type: "suggestions"; items: string[] }
  | { type: "done" };

streamAnswer(
  prompt: string,
  options?: { speed?: number; signal?: AbortSignal },
): AsyncGenerator<StreamEvent>;
```

`npm test` checks the contract. `speed: 0` runs a stream with no delay. We set the default timing for the experience.

## What we will look at

Five areas of the experience:

1. **Entry and exit:** how the assistant opens from the place where Jordan asked, and where it goes when Jordan finishes.
2. **The wait:** what Jordan sees and feels between the question and the first words of the answer.
3. **Checking a claim:** how Jordan understands the answer quickly and checks any part of it.
4. **Page and answer together:** how Jordan uses the answer together with the rest of the product, for example with one of Marcus's calls open.
5. **After the first answer:** what happens next, and what happens when Jordan leaves and comes back.

**Scope:** everyone does detailed work on **area 4 (Page and answer together)**. Choose **two more** areas for detailed work, and tell us why you chose them. The other two areas can be simple, as long as they work.

**Baseline for everything you build:**

- Jordan can dismiss the assistant and bring it back, and the conversation stays. Tell us your `Escape` rule and your focus rule for each form of the assistant.
- Every action works with a keyboard. Focus is visible, and it moves where the user expects. Assistive technology announces the important status changes, but not every text chunk.
- Motion shows state and hierarchy. For `prefers-reduced-motion`, give an alternative that you designed with care.
- The assistant works on a desktop and at a narrow mobile width. It can change form on mobile.
- The code is typed. Another engineer can read it and extend it.

## Start

You need Node 20 or newer.

```bash
git init && git add -A && git commit -m "Starter kit"
npm install
npm run dev
```

Commit the unchanged kit first, so your changes show as a diff.

You can add any motion library or headless primitive. Do not use a ready-made chat UI kit or assistant UI kit. The experience is the exercise.

## Submit

Send source code that we can read, and present your solution in the way that makes it easiest to understand. We suggest:

1. A live preview.
2. A short `DECISIONS.md` (approximately 400 words) that contains:
   - your priorities, the two areas that you chose for detailed work, and why
   - the form of your assistant and why, if it is not the form to start from
   - one design decision or motion decision that you are proud of
   - your `Escape` rule and your focus rule
   - **What I threw away:** one direction that you tried and dropped, with a screenshot and the reason. Also one AI output that you rejected or redirected, with the exchange as text or as a screenshot
   - the first thing that you want to improve next
3. A screen recording of the desktop journey and the mobile journey (approximately 2 to 5 minutes).

These are recommendations, not formatting tests. Keep your natural commit history. We do not use your work outside the hiring process, and you are free to publish it afterwards.

Questions are welcome. Reply to the email that came with this kit.

Aria and all people, accounts, calls and coaching data are fictional and exist only for this exercise.
