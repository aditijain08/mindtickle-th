import { expect, test } from "@playwright/test";
import { ask, FIRST_QUESTION, fresh, INPUT, latestTurn, waitForAnswer } from "./helpers";

// Phone (Pixel 7, touch). Test case ids match docs/test-cases.md.

test.describe("Phone", () => {
  test("M1 the pill runs edge to edge; its text matches the conversation's 15px", async ({ page }) => {
    await fresh(page);
    const box = (await page.locator(".assistant").boundingBox())!;
    const width = page.viewportSize()!.width;
    expect(box.x).toBeCloseTo(12, 0);
    expect(box.x + box.width).toBeCloseTo(width - 12, 0);
    await expect(page.locator(INPUT)).toHaveCSS("font-size", "15px");
  });

  test("M2 open is a bottom sheet: half for suggestions, full (modal) for an answer; Escape steps down", async ({ page }) => {
    await fresh(page);
    await page.locator(INPUT).tap();
    await expect(page.locator(".assistant")).toHaveAttribute("data-form", "sheet");
    await expect(page.locator(".assistant")).toHaveAttribute("data-sheet", "half");
    await ask(page, FIRST_QUESTION);
    await expect(page.locator(".assistant")).toHaveAttribute("data-sheet", "full");
    // Full height is modal: the page behind is inert.
    expect(await page.locator(".main").evaluate((main) => (main as HTMLElement).inert)).toBe(true);
    await waitForAnswer(page);
    await page.keyboard.press("Escape");
    await expect(page.locator(".assistant")).toHaveAttribute("data-sheet", "half");
    expect(await page.locator(".main").evaluate((main) => (main as HTMLElement).inert)).toBe(false);
    await page.keyboard.press("Escape");
    await expect(page.locator(".assistant")).toHaveAttribute("data-form", "collapsed");
  });

  test("M3 opening a source drops the sheet to half height, with the line visible above it", async ({ page }) => {
    await fresh(page);
    await ask(page, FIRST_QUESTION);
    await waitForAnswer(page);
    await page.locator(".coaching-card .source-chip").first().tap();
    await expect(page.locator(".assistant")).toHaveAttribute("data-sheet", "half");
    const row = page.locator('.transcript-row[data-active="true"]');
    await expect(row).toBeVisible();
    // The line scrolls (smoothly) into the room above the half sheet.
    await expect
      .poll(async () => {
        const line = (await row.boundingBox())!;
        const sheet = (await page.locator(".assistant").boundingBox())!;
        return line.y >= 0 && line.y + line.height <= sheet.y + 1;
      })
      .toBe(true);
  });

  test("M4 every control is at least 40px to tap, and nothing scrolls sideways", async ({ page }) => {
    await fresh(page, "#/calls/c2");
    await ask(page, "How did Marcus do on this call?");
    await waitForAnswer(page);
    const small = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>(".assistant button, .assistant a")]
        .filter((element) => {
          const box = element.getBoundingClientRect();
          // The sheet handle spans the full width, so its 28px height is still an easy target.
          // The minimize button is kept only for screen readers and the keyboard on a phone (1px, out of sight).
          if (element.classList.contains("sheet-handle") || element.classList.contains("minimize-button")) return false;
          return box.width > 0 && (box.width < 40 || box.height < 32);
        })
        .map((element) => element.getAttribute("aria-label") ?? element.className),
    );
    expect(small).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test("M7 the keyboard only comes up to type: tapping the pill, a suggestion or the pill again doesn't focus the input", async ({ page }) => {
    await fresh(page);
    const input = page.locator(INPUT);
    const typing = () => page.evaluate((selector) => document.activeElement === document.querySelector(selector), INPUT);
    // Tapping the pill opens the suggestions, with no keyboard over them.
    await input.tap();
    await expect(page.locator(".assistant")).toHaveAttribute("data-sheet", "half");
    expect(await typing()).toBe(false);
    // Tapping a suggestion asks it; the answer is read, not typed over.
    await page.locator(".suggestion").first().tap();
    await expect(page.locator(".assistant")).toHaveAttribute("data-sheet", "full");
    expect(await typing()).toBe(false);
    await waitForAnswer(page);
    // Minimised, then the pill tapped again: the conversation comes back, still no keyboard.
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await expect(page.locator(".assistant")).toHaveAttribute("data-form", "collapsed");
    await input.tap();
    await expect(page.locator(".assistant")).toHaveAttribute("data-open", "true");
    expect(await typing()).toBe(false);
    // A tap on the open input is the one that types.
    await input.tap();
    expect(await typing()).toBe(true);
  });

  test("M8 a tap outside the sheet puts it away; expanding it doesn't raise the keyboard", async ({ page }) => {
    await fresh(page);
    const sheet = page.locator(".assistant");
    const typing = () => page.evaluate((selector) => document.activeElement === document.querySelector(selector), INPUT);
    await page.locator(INPUT).tap();
    await page.locator(".suggestion").first().tap();
    await waitForAnswer(page);
    // Full sheet: a tap on the dimmed page behind it puts it away.
    await page.touchscreen.tap(page.viewportSize()!.width / 2, 20);
    await expect(sheet).toHaveAttribute("data-form", "collapsed");
    // Back, shrunk to half, then a tap on the page above it: put away again.
    await page.locator(INPUT).tap();
    await page.locator(".sheet-handle").tap();
    await expect(sheet).toHaveAttribute("data-sheet", "half");
    await page.touchscreen.tap(page.viewportSize()!.width / 2, 100);
    await expect(sheet).toHaveAttribute("data-form", "collapsed");
    // Expanding from half to full lands on the sheet, not the input.
    await page.locator(INPUT).tap();
    await page.locator(".sheet-handle").tap();
    await page.locator(".sheet-handle").tap();
    await expect(sheet).toHaveAttribute("data-sheet", "full");
    expect(await typing()).toBe(false);
  });

  test("M9 the sheet drags by its handle: up to expand, down to step down and put away", async ({ page }) => {
    await fresh(page);
    const sheet = page.locator(".assistant");
    await page.locator(INPUT).tap();
    await page.locator(".suggestion").first().tap();
    await waitForAnswer(page);
    const drag = async (dy: number) => {
      // Let the last settle finish gliding, so the handle is where it will stay.
      await page.waitForTimeout(500);
      const box = (await page.locator(".sheet-handle").boundingBox())!;
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x, y + dy, { steps: 12 });
      await page.mouse.up();
    };
    const height = page.viewportSize()!.height;
    await drag(height * 0.3); // full, dragged down past the middle: half
    await expect(sheet).toHaveAttribute("data-sheet", "half");
    await drag(-height * 0.35); // half, dragged up: full
    await expect(sheet).toHaveAttribute("data-sheet", "full");
    await drag(height * 0.3);
    await expect(sheet).toHaveAttribute("data-sheet", "half");
    await drag(height * 0.4); // half, dragged to the bottom: put away
    await expect(sheet).toHaveAttribute("data-form", "collapsed");
  });

  test("M10 typing takes the full height; tapping an example puts the keyboard away, then drops to half", async ({ page }) => {
    await fresh(page);
    const sheet = page.locator(".assistant");
    await page.locator(INPUT).tap();
    await expect(sheet).toHaveAttribute("data-sheet", "half");
    await page.locator(INPUT).tap(); // the tap that types
    await expect(sheet).toHaveAttribute("data-sheet", "full");
    await page.locator(INPUT).blur();
    await expect(sheet).toHaveAttribute("data-sheet", "half");
    await ask(page, FIRST_QUESTION);
    await waitForAnswer(page);
    await page.locator(INPUT).tap();
    await page.locator(INPUT).tap();
    await expect(page.locator(INPUT)).toBeFocused();
    await page.locator(".coaching-card .source-chip").first().tap();
    await expect(page.locator(INPUT)).not.toBeFocused();
    await expect(sheet).toHaveAttribute("data-sheet", "half");
    await expect(page.locator('.transcript-row[data-active="true"]')).toBeVisible();
  });

  test("M11 selected text is offered by the pill, not a menu by the selection; tapping it asks straight away, no keyboard", async ({ page }) => {
    await fresh(page, "#/calls/c2");
    const input = page.locator(INPUT);
    // Select a transcript line, as a long-press would.
    await page.evaluate(() => {
      const text = document.querySelector(".transcript-row p") ?? document.querySelector(".transcript-row")!;
      const range = document.createRange();
      range.selectNodeContents(text);
      const selection = window.getSelection()!;
      selection.removeAllRanges();
      selection.addRange(range);
    });
    // The pill names the question it will ask.
    await expect(input).toHaveAttribute("placeholder", /^Explain this moment: “/);
    await expect(page.locator(".selection-ask")).toHaveCount(0); // the browser's own menu has that spot
    await expect(page.locator(".touch-ask")).toBeVisible(); // "Ask Aria AI", just above the pill
    await input.tap();
    await expect(page.locator(".assistant")).toHaveAttribute("data-sheet", "full");
    await expect(page.locator(".turn-prompt").first()).toContainText("Explain this moment");
    await expect(input).not.toBeFocused();
    await waitForAnswer(page);
    // Put away: nothing is selected any more, so the pill no longer offers it.
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await expect(page.locator(".assistant")).toHaveAttribute("data-form", "collapsed");
    await expect(input).not.toHaveAttribute("placeholder", /“/);
  });

  test("M12 opening with nothing to pick from (no suggestions) puts Jordan in the input, keyboard up", async ({ page }) => {
    await fresh(page);
    const input = page.locator(INPUT);
    const sheet = page.locator(".assistant");
    await input.tap();
    await page.locator(".suggestion").first().tap();
    // Stopped part-way: no follow-up suggestions, only the input to ask again.
    await expect(latestTurn(page).locator(".answer-text")).not.toBeEmpty();
    await page.keyboard.press("Escape");
    await expect(latestTurn(page)).toHaveAttribute("data-phase", "stopped");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await expect(sheet).toHaveAttribute("data-form", "collapsed");
    await input.tap();
    await expect(sheet).toHaveAttribute("data-open", "true");
    await expect(input).toBeFocused();
  });

  test("M13 tooltips don't show by themselves on touch; press and hold shows one", async ({ page }) => {
    await fresh(page);
    await page.locator(INPUT).tap();
    await page.locator(".suggestion").first().tap();
    await waitForAnswer(page);
    const history = page.locator("#assistant-history-button");
    await history.focus(); // focus moved by the app (as after closing the history)
    await page.waitForTimeout(700);
    await expect(page.locator(".assistant-tooltip")).toHaveCount(0);
    const box = (await history.boundingBox())!;
    const at = { pointerType: "touch", pointerId: 7, isPrimary: true, bubbles: true, clientX: box.x + 5, clientY: box.y + 5 };
    await history.dispatchEvent("pointerdown", at);
    await page.waitForTimeout(700);
    await expect(page.locator(".assistant-tooltip")).toBeVisible();
    await history.dispatchEvent("pointerup", at);
    await expect(page.locator(".assistant-tooltip")).toHaveCount(0, { timeout: 4000 });
  });

  test("M14 \"Ask Aria AI\" for selected text opens with the quote and its questions, no keyboard", async ({ page }) => {
    await fresh(page, "#/calls/c2");
    await page.evaluate(() => {
      const text = document.querySelector(".transcript-row p") ?? document.querySelector(".transcript-row")!;
      const range = document.createRange();
      range.selectNodeContents(text);
      getSelection()!.removeAllRanges();
      getSelection()!.addRange(range);
    });
    await page.locator(".touch-ask").tap();
    await expect(page.locator(".assistant")).toHaveAttribute("data-form", "sheet");
    await expect(page.locator(".context-chip[data-kind='quote']")).toBeVisible();
    await expect(page.locator(".suggestion").first()).toBeVisible();
    await expect(page.locator(INPUT)).not.toBeFocused();
    await expect(page.locator(".touch-ask")).toHaveCount(0);
  });

  test("M15 after a citation drops the sheet to half, the conversation keeps that citation in view", async ({ page }) => {
    await fresh(page);
    await page.locator(INPUT).tap();
    await page.locator(".suggestion").first().tap();
    await waitForAnswer(page);
    const chip = page.locator(".coaching-card .source-chip").last();
    await chip.scrollIntoViewIfNeeded();
    await chip.tap();
    await expect(page.locator(".assistant")).toHaveAttribute("data-sheet", "half");
    await expect
      .poll(async () => {
        const box = (await chip.boundingBox())!;
        const view = (await page.locator(".assistant-thread").boundingBox())!;
        return box.y >= view.y - 1 && box.y + box.height <= view.y + view.height + 1;
      })
      .toBe(true);
  });

  test("M17 before any question, the half sheet drags up to full and back", async ({ page }) => {
    await fresh(page);
    const sheet = page.locator(".assistant");
    await page.locator(INPUT).tap();
    await expect(sheet).toHaveAttribute("data-sheet", "half");
    const drag = async (dy: number) => {
      await page.waitForTimeout(500);
      const box = (await page.locator(".sheet-handle").boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + dy, { steps: 12 });
      await page.mouse.up();
    };
    await drag(-page.viewportSize()!.height * 0.35);
    await expect(sheet).toHaveAttribute("data-sheet", "full");
    await drag(page.viewportSize()!.height * 0.3);
    await expect(sheet).toHaveAttribute("data-sheet", "half");
  });
});
