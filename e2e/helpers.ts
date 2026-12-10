import { expect, type Page } from "@playwright/test";

export const INPUT = "#assistant-prompt";
export const FIRST_QUESTION = "How is Marcus doing on discovery calls this quarter?";

/** Open a page with no saved conversations. */
export async function fresh(page: Page, path = "#/") {
  await page.goto(path);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.locator(INPUT)).toBeVisible();
}

export async function ask(page: Page, question: string) {
  await page.locator(INPUT).click();
  await page.locator(INPUT).fill(question);
  // On touch the keyboard's Enter is a new line: the send button asks.
  if (await page.evaluate(() => matchMedia("(pointer: coarse)").matches)) await page.locator('.assistant-composer button[type="submit"]').click();
  else await page.keyboard.press("Enter");
}

export const latestTurn = (page: Page) => page.locator('.turn[data-latest="true"]');

export async function waitForAnswer(page: Page) {
  await expect(latestTurn(page)).toHaveAttribute("data-phase", "done", { timeout: 25_000 });
}

/** Everything the polite live regions currently say. */
export async function announced(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('[role="status"]')]
      .map((element) => element.textContent?.trim())
      .filter(Boolean)
      .join(" | "),
  );
}

export async function assistantForm(page: Page) {
  return page.locator(".assistant").getAttribute("data-form");
}

/** Collect page errors and console errors; assert none at the end of a test. */
export function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  return errors;
}
