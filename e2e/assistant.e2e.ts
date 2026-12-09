import { expect, test } from "@playwright/test";
import { announced, ask, assistantForm, FIRST_QUESTION, fresh, INPUT, latestTurn, trackErrors, waitForAnswer } from "./helpers";

// Test case ids (E1, W3…) match docs/test-cases.md.

test.describe("Entry and exit", () => {
  test("E1 the pill's hint follows the page, and the suggestions open with the same words", async ({ page }) => {
    for (const [path, hint] of [
      ["#/", "Ask Aria AI about your team"],
      ["#/calls", "Ask Aria AI about Marcus's calls"],
      ["#/calls/c2", "Ask Aria AI about this call"],
    ]) {
      await fresh(page, path);
      await expect(page.locator(INPUT)).toHaveAttribute("placeholder", hint);
      await page.locator(INPUT).click();
      await expect(page.locator(".zero-state-lead")).toHaveText(hint);
    }
  });

  test("E2 Enter on the empty pill opens; Escape minimizes and keeps the conversation", async ({ page }) => {
    await fresh(page);
    await ask(page, FIRST_QUESTION);
    await waitForAnswer(page);
    await page.keyboard.press("Escape");
    await expect.poll(() => assistantForm(page)).toBe("collapsed");
    await expect(page.locator(INPUT)).toBeFocused();
    expect(await announced(page)).toContain("minimized. Your conversation is kept.");
    await page.keyboard.press("Enter");
    await expect.poll(() => assistantForm(page)).toBe("inline");
    await expect(page.locator(".turn")).toHaveCount(1);
    await expect(page.locator(".turn-prompt")).toContainText(FIRST_QUESTION);
  });

  test("E3 reopening on another page starts fresh; the earlier conversation is in the history", async ({ page }) => {
    await fresh(page);
    await ask(page, FIRST_QUESTION);
    await waitForAnswer(page);
    await page.keyboard.press("Escape");
    await page.goto("#/calls/c2");
    await page.locator(INPUT).click();
    await expect(page.locator(".zero-state-lead")).toHaveText("Ask Aria AI about this call");
    await page.locator("#assistant-history-button").click();
    await expect(page.locator(".conversation-title-text")).toContainText([FIRST_QUESTION]);
  });
});

test.describe("The wait", () => {
  test("W1 thinking steps are announced, words are not; the trail folds into 'Thought for'", async ({ page }) => {
    await fresh(page);
    await ask(page, FIRST_QUESTION);
    await expect(latestTurn(page)).toHaveAttribute("data-phase", "thinking");
    await expect.poll(() => announced(page)).toContain("Finding Marcus's discovery calls");
    await expect(latestTurn(page)).toHaveAttribute("data-phase", "streaming", { timeout: 10_000 });
    // While words stream in, the live region never carries the answer text.
    const answerStart = (await latestTurn(page).locator(".answer-text, .turn-answer p").first().textContent())?.slice(0, 30) ?? "";
    expect(answerStart.length).toBeGreaterThan(0);
    expect(await announced(page)).not.toContain(answerStart);
    await waitForAnswer(page);
    await expect(page.locator(".thinking-toggle")).toContainText(/Thought for [\d.]+s · 3 steps/);
    await expect.poll(() => announced(page)).toContain("Answer ready, with a coaching card for 3 skills");
  });

  for (const how of ["stop button", "Escape"] as const) {
    test(`W2 stopping while thinking (${how}) takes the question back, and it is not sent again`, async ({ page }) => {
      await fresh(page, "#/calls/c2");
      await ask(page, "Summarise this call");
      await expect(latestTurn(page)).toHaveAttribute("data-phase", "thinking");
      if (how === "stop button") await page.getByRole("button", { name: "Stop answer" }).click();
      else await page.keyboard.press("Escape");
      await expect(page.locator(INPUT)).toHaveValue("Summarise this call");
      await expect(page.locator(INPUT)).toBeFocused();
      await expect(page.locator(".turn")).toHaveCount(0);
      // Regression: the click that stopped used to submit the returned question.
      await page.waitForTimeout(2500);
      await expect(page.locator(".turn")).toHaveCount(0);
      expect(await announced(page)).toContain("Your question is back in the input");
    });
  }

  test("W3 stopping mid-answer keeps what arrived and offers the question again", async ({ page }) => {
    await fresh(page);
    await ask(page, FIRST_QUESTION);
    await expect(latestTurn(page)).toHaveAttribute("data-phase", "streaming", { timeout: 10_000 });
    await page.getByRole("button", { name: "Stop answer" }).click();
    await expect(latestTurn(page)).toHaveAttribute("data-phase", "stopped");
    await expect(page.locator(INPUT)).toHaveAttribute("placeholder", FIRST_QUESTION);
    await page.keyboard.press("Enter");
    await expect(page.locator(".turn")).toHaveCount(2);
  });

  test("W4 minimized while thinking: the pill shows progress, then 'Answer ready'; it never pops open", async ({ page }) => {
    await fresh(page);
    await ask(page, FIRST_QUESTION);
    await page.getByRole("button", { name: "Minimize Aria AI" }).click();
    await expect(page.locator(INPUT)).toHaveAttribute("placeholder", /…$/);
    await expect(page.locator(INPUT)).toHaveAttribute("placeholder", "Answer ready", { timeout: 25_000 });
    expect(await assistantForm(page)).toBe("collapsed");
    await expect.poll(() => announced(page)).toContain("Answer ready for");
    await page.locator(INPUT).click();
    await expect(latestTurn(page)).toHaveAttribute("data-phase", "done");
  });
});

test.describe("Checking a claim", () => {
  test("C1 the coaching card cites real moments as links to the line", async ({ page }) => {
    await fresh(page);
    await ask(page, FIRST_QUESTION);
    await waitForAnswer(page);
    await expect(page.locator(".skill-row")).toHaveCount(3);
    const hrefs = await page.locator(".coaching-card .source-chip").evaluateAll((links) => links.map((link) => link.getAttribute("href")));
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) expect(href).toMatch(/^#\/calls\/c\d+\?t=\d\d:\d\d$/);
  });

  test("C2 opening a source lands on the line, focuses it, and docks beside the page if it would be hidden", async ({ page }) => {
    await fresh(page);
    await ask(page, FIRST_QUESTION);
    await waitForAnswer(page);
    await page.locator(".coaching-card .source-chip").first().click();
    await expect(page).toHaveURL(/#\/calls\/c\d+\?t=/);
    const row = page.locator('.transcript-row[data-active="true"]');
    await expect(row).toBeVisible();
    await expect(row).toBeFocused();
    await expect.poll(() => assistantForm(page)).toBe("panel");
    await expect.poll(() => announced(page)).toContain("moved beside the page");
    await expect(page.locator('.source-chip[aria-current="location"]')).toHaveCount(1);
  });

  test("C3 the sources strip expands to the list of cited calls", async ({ page }) => {
    await fresh(page);
    await ask(page, FIRST_QUESTION);
    await waitForAnswer(page);
    const toggle = page.locator(".sources-toggle");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator(".sources-list li").first()).toBeVisible();
  });

  test("C4 rating: 👍 toggles; 👎 opens a dialog, Escape closes it back on 👎", async ({ page }) => {
    await fresh(page);
    await ask(page, FIRST_QUESTION);
    await waitForAnswer(page);
    const good = page.getByRole("button", { name: "Good answer" });
    await good.click();
    await expect(good).toHaveAttribute("aria-pressed", "true");
    const bad = page.getByRole("button", { name: "Bad answer" });
    await bad.click();
    await expect(page.locator("dialog.feedback-dialog")).toBeVisible();
    await expect(page.locator(".feedback-reason").first()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.locator("dialog.feedback-dialog")).toBeHidden();
    await expect(bad).toBeFocused();
    // Escape closed only the dialog, not the assistant.
    expect(await assistantForm(page)).toBe("inline");
  });
});

test.describe("Page and answer together", () => {
  test("P1 the side panel sits beside the page, which reflows; Escape hands focus to the page", async ({ page }) => {
    await fresh(page, "#/calls/c2");
    await ask(page, "How did Marcus do on this call?");
    await waitForAnswer(page);
    const before = await page.locator(".main").evaluate((main) => main.getBoundingClientRect().width);
    await page.getByRole("button", { name: "Open beside the page" }).click();
    await expect.poll(() => assistantForm(page)).toBe("panel");
    const after = await page.locator(".main").evaluate((main) => main.getBoundingClientRect().width);
    expect(after).toBeLessThan(before);
    await page.locator(INPUT).focus();
    await page.keyboard.press("Escape");
    await expect(page.locator("#page-title")).toBeFocused();
    expect(await assistantForm(page)).toBe("panel");
  });

  test("P2 selecting a transcript line offers to ask about it; the quote travels with the question", async ({ page }) => {
    await fresh(page, "#/calls/c2");
    const line = page.locator(".transcript-text").nth(2);
    const text = (await line.textContent())!.trim();
    await line.click({ clickCount: 3 });
    const menu = page.getByRole("toolbar", { name: /Ask Aria AI about the selection/ });
    await expect(menu).toBeVisible();
    await menu.getByRole("button", { name: /Explain this moment/ }).click();
    await expect(page.locator(".turn-quote")).toContainText(text.slice(0, 20));
    await waitForAnswer(page);
  });

  test("P3 keyboard selection: Alt+A moves into the menu, Escape returns", async ({ page }) => {
    await fresh(page, "#/calls/c2");
    await page.locator(".transcript-text").nth(1).click({ clickCount: 3 });
    await page.keyboard.press("Shift+ArrowRight");
    await expect.poll(() => announced(page)).toContain("Press Alt+A");
    await page.keyboard.press("Alt+KeyA");
    await expect(page.locator(".selection-ask button").first()).toBeFocused();
    // One step per press: the focused button's tooltip closes first, then the menu.
    await expect(page.locator(".assistant-tooltip")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator(".assistant-tooltip")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(page.locator(".selection-ask")).toHaveCount(0);
  });

  test("P4 at tablet width with the panel, transcript lines put the words under the speaker", async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await fresh(page, "#/calls/c2");
    await ask(page, "How did Marcus do on this call?");
    await waitForAnswer(page);
    await page.getByRole("button", { name: "Open beside the page" }).click();
    await expect.poll(() => assistantForm(page)).toBe("panel");
    const row = page.locator(".transcript-row").first();
    const [speaker, words] = await Promise.all([row.locator(".transcript-speaker").boundingBox(), row.locator(".transcript-text").boundingBox()]);
    expect(words!.y).toBeGreaterThan(speaker!.y + speaker!.height - 1);
    // Nothing in the answer runs past the panel's edge.
    const overflow = await page.locator(".assistant-thread").evaluate((thread) => {
      const right = thread.getBoundingClientRect().right;
      return [...thread.querySelectorAll("*")].filter((element) => element.getBoundingClientRect().right > right + 0.5 && !element.closest(".sr-only")).length;
    });
    expect(overflow).toBe(0);
  });
});

test.describe("After the first answer", () => {
  test("A1 the conversation survives a reload; a reload mid-answer leaves it stopped, not stuck", async ({ page }) => {
    await fresh(page);
    await ask(page, FIRST_QUESTION);
    await expect(latestTurn(page)).toHaveAttribute("data-phase", "streaming", { timeout: 10_000 });
    await page.reload();
    await page.locator(INPUT).click();
    await expect(latestTurn(page)).toHaveAttribute("data-phase", "stopped");
    await expect(page.getByRole("button", { name: /Ask again/ })).toBeVisible();
  });

  test("A2 history: the open row is marked without 'Open now'; actions show on hover; the list scrolls", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 520 });
    await fresh(page);
    const now = Date.now();
    const turn = (index: number) => ({ id: `t${index}`, prompt: `Question ${index}`, askedOn: { name: "home" }, phase: "done", steps: [], suggestions: [], text: "Answer", startedAt: now - index * 1e5, endedAt: now - index * 1e5 });
    await page.evaluate(
      (saved) => localStorage.setItem("aria.assistant.v1", JSON.stringify(saved)),
      { version: 1, currentId: "c0", conversations: Array.from({ length: 6 }, (_, index) => ({ id: `c${index}`, title: `A long conversation title number ${index} about Harborview objections and pricing`, updatedAt: now - index * 1e5, turns: [turn(index)] })) },
    );
    await page.reload();
    await page.locator(INPUT).click();
    await page.locator("#assistant-history-button").click();
    const current = page.locator('.conversation-open[aria-current="true"]');
    await expect(current).toBeFocused();
    await expect(page.locator(".conversation-list")).not.toContainText("Open now");
    const actions = page.locator(".conversation-row").nth(1).locator(".conversation-actions");
    await expect(actions).toHaveCSS("opacity", "0");
    await page.locator(".conversation-row").nth(1).hover();
    await expect(actions).toHaveCSS("opacity", "1");
    const list = page.locator(".history-popover .conversation-list");
    await list.evaluate((element) => (element.scrollTop = 0));
    await list.hover();
    await page.mouse.wheel(0, 400);
    await expect.poll(() => list.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  });

  test("A3 a cut-off title shows its whole text in a tooltip", async ({ page }) => {
    await fresh(page, "#/calls/c2");
    await ask(page, "How did Marcus do on this call?");
    await waitForAnswer(page);
    await page.locator("#assistant-title").hover();
    await expect(page.locator(".assistant-tooltip")).toHaveText("How did Marcus do on this call? — Harborview Port Authority · Discovery");
    await page.mouse.move(5, 5);
    await expect(page.locator(".assistant-tooltip")).toHaveCount(0);
  });

  test("A4 an answer keeps coming in another conversation, marked Answering, then New answer", async ({ page }) => {
    await fresh(page);
    await ask(page, FIRST_QUESTION);
    await page.getByRole("button", { name: "New conversation" }).click();
    await page.locator("#assistant-history-button").click();
    await expect(page.locator(".conversation-meta").first()).toContainText("Answering");
    await expect(page.locator(".conversation-meta").first()).toContainText("New answer", { timeout: 25_000 });
    await expect(page.locator("#assistant-history-button")).toHaveAttribute("data-dot", "unread");
    await page.locator(".conversation-open").first().click();
    await expect(latestTurn(page)).toHaveAttribute("data-phase", "done");
  });

  test("A5 deleting a row moves focus to the next row, never to the page", async ({ page }) => {
    await fresh(page);
    await ask(page, FIRST_QUESTION);
    await waitForAnswer(page);
    await page.getByRole("button", { name: "New conversation" }).click();
    await ask(page, "Which calls should I review first?");
    await waitForAnswer(page);
    await page.locator("#assistant-history-button").click();
    await page.locator(".conversation-row").first().getByRole("button", { name: /^Delete/ }).click();
    await expect(page.locator(".conversation-row")).toHaveCount(1);
    await expect(page.locator(".conversation-open").first()).toBeFocused();
  });
});

test.describe("Baseline", () => {
  test("B1 every control in the open assistant is reachable by Tab and shows a focus ring", async ({ page }) => {
    await fresh(page);
    await ask(page, FIRST_QUESTION);
    await waitForAnswer(page);
    const seen = new Set<string>();
    for (let index = 0; index < 40; index++) {
      await page.keyboard.press("Tab");
      const focused = await page.evaluate(() => {
        const element = document.activeElement as HTMLElement | null;
        if (!element?.closest(".assistant")) return null;
        const style = getComputedStyle(element);
        const ring = style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0;
        const composerRing = !!element.closest(".assistant-composer") && getComputedStyle(element.closest(".assistant-composer")!).outlineStyle !== "none";
        return { name: element.getAttribute("aria-label") ?? element.textContent?.trim().slice(0, 40) ?? element.tagName, ring: ring || composerRing };
      });
      if (!focused) continue;
      expect(focused.ring, `focus ring on ${focused.name}`).toBe(true);
      seen.add(focused.name);
    }
    for (const name of ["Good answer", "Bad answer", "New conversation", "Open beside the page"]) expect([...seen]).toContain(name);
  });

  test("B2 reduced motion: no morph, no pulsing; the move into the panel is still announced", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await fresh(page, "#/calls/c2");
    await ask(page, "How did Marcus do on this call?");
    await expect(page.locator(".step-dot").first()).toHaveCSS("animation-name", "none");
    await waitForAnswer(page);
    await page.getByRole("button", { name: "Open beside the page" }).click();
    expect(await page.evaluate(() => document.documentElement.dataset.assistantMorphing)).toBeUndefined();
    await expect.poll(() => announced(page)).toContain("moved beside the page");
  });

  test("B3 the full journey has no console errors", async ({ page }) => {
    const errors = trackErrors(page);
    await fresh(page);
    await ask(page, FIRST_QUESTION);
    await waitForAnswer(page);
    await page.locator(".coaching-card .source-chip").first().click();
    await expect(page.locator('.transcript-row[data-active="true"]')).toBeFocused();
    await page.locator(".suggestions button").first().click();
    await waitForAnswer(page);
    await page.keyboard.press("Escape");
    expect(errors).toEqual([]);
  });
});
