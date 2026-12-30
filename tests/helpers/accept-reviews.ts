import { expect, type Page } from "@playwright/test";
import { openMatchTab } from "./match-tabs.js";

/**
 * For specs that play a random T20 match and are about something else: whatever review comes is accepted at once, and a review's
 * film is skipped, as a player in a hurry would (ADR 053). It presses only what the page offers. match-reviews.spec.ts tests reviews.
 *
 * Those specs wait for the decision panel to stop being busy before they read it. While a review is asked the panel can do nothing,
 * so here it also counts as busy until the answer is in; otherwise a spec could read the panel between the question and the answer.
 */
export async function acceptReviews(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const target = window as unknown as { __reviewsAccepted: number };
    target.__reviewsAccepted = 0;
    let answered: Element | null = null;
    new MutationObserver(() => {
      const panel = document.querySelector("#decision");
      if (panel?.getAttribute("aria-busy") === "false" && /review or accept/.test(panel.querySelector("h2")?.textContent ?? "")) panel.setAttribute("aria-busy", "true");
    }).observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["aria-busy"] });
    setInterval(() => {
      const prompt = document.querySelector("[data-testid=review-prompt]");
      const accept = Array.from(prompt?.querySelectorAll("button") ?? []).find((b) => /Accept/.test(b.textContent ?? ""));
      if (accept && !accept.disabled && prompt !== answered) { answered = prompt; target.__reviewsAccepted += 1; accept.click(); }
      if (!accept) document.querySelector<HTMLButtonElement>("[data-testid=review-skip]")?.click();
    }, 50);
  });
}

/** How many reviews have been accepted since the page was loaded. */
export const reviewsAccepted = (page: Page) => page.evaluate(() => (window as unknown as { __reviewsAccepted: number }).__reviewsAccepted);

/** Bowls on until "Why did that happen?" may explain the last ball: after a close appeal that nobody reviewed it says only that there was one. */
export async function untilExplained(page: Page, bowlOne: () => Promise<void>): Promise<void> {
  const dialog = page.getByRole("dialog", { name: "Why did that happen?" });
  for (let balls = 0; balls < 12; balls += 1) {
    await openMatchTab(page, "Commentary");
    await page.getByTestId("why-button").first().click();
    const unavailable = dialog.getByTestId("inspector-unavailable");
    await expect(unavailable.or(dialog.getByTestId("inspector-check"))).toBeVisible({ timeout: 30_000 });
    const held = await unavailable.filter({ hasText: "There was a close appeal and nobody reviewed it" }).count();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await openMatchTab(page, "Ground");
    if (held === 0) return;
    await bowlOne();
  }
  throw new Error("Twelve balls in a row had an appeal that nobody reviewed.");
}
