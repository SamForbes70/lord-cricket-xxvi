import type { Page } from "@playwright/test";

/**
 * For specs that play a random T20 match and are about something else: whatever review comes is accepted at once, and a review's
 * film is skipped, as a player in a hurry would (ADR 053). It presses only what the page offers. match-reviews.spec.ts tests reviews.
 */
export async function acceptReviews(page: Page): Promise<void> {
  await page.addInitScript(() => {
    setInterval(() => {
      const accept = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-testid=review-prompt] button")).find((b) => /Accept/.test(b.textContent ?? ""));
      (accept ?? document.querySelector<HTMLButtonElement>("[data-testid=review-skip]"))?.click();
    }, 50);
  });
}
