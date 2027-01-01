import { expect, type Page } from "@playwright/test";
import { v27CareerFile } from "./tiered-v27-career.js";

/** Browser tests of world state V27 careers: the file is made by the real game and imported as a player would import one. */
export async function openV27Career(page: Page, seed: string, o: { names?: boolean; storage?: Record<string, string> } = {}): Promise<void> {
  const file = await v27CareerFile({ seed, names: o.names ?? false });
  await page.addInitScript((storage) => { for (const [k, v] of Object.entries(storage)) if (localStorage.getItem(k) === null) localStorage.setItem(k, v); }, o.storage ?? {});
  await page.goto("/#tiered-career");
  await expect(page.getByTestId("tiered-club-team-17")).toBeEnabled({ timeout: 60_000 });
  await page.getByTestId("tiered-import").setInputFiles({ name: "reviews.lcxxvi-world", mimeType: "application/zip", buffer: Buffer.from(file) });
  await expect(page.getByTestId("tiered-status")).toContainText("Season 1 (2027), tier 3.", { timeout: 60_000 });
}
export async function playOwnMatch(page: Page): Promise<void> {
  await page.getByTestId("tiered-play-match").click();
  await expect(page).toHaveURL(/#exhibition$/, { timeout: 60_000 });
}
export const asking = (page: Page) => page.getByRole("heading", { name: "Review or accept?" });
/**
 * Plays the player's side with the screen's own buttons until `stop` holds or the match ends, and says which. `press` is the button
 * used when there is nothing to choose; a review is answered with `answer`. It counts nothing: how many commands a button sends is not its business.
 */
export async function playOn(page: Page, press: string, o: { stop?: () => Promise<boolean>; answer?: "Review" | "Accept" } = {}): Promise<"STOPPED" | "COMPLETE"> {
  const decision = page.locator("#decision"), until = Date.now() + 600_000;
  for (;;) {
    expect(Date.now(), "the match must move on").toBeLessThan(until);
    // A review's film holds the panel busy until it has been seen or skipped.
    const skip = page.getByTestId("review-skip");
    if (await asking(page).isVisible()) {
      if (await o.stop?.()) return "STOPPED";
      await page.getByTestId("review-prompt").getByRole("button", { name: new RegExp(o.answer ?? "Accept") }).click({ timeout: 2_000 }).catch(() => undefined); // The question may still be drawn just after it was answered.
      continue;
    }
    if ((await decision.getAttribute("aria-busy")) !== "false") { if (await skip.isVisible()) await skip.click({ timeout: 2_000 }).catch(() => undefined); await page.waitForTimeout(50); continue; }
    if (await o.stop?.()) return "STOPPED";
    const phase = await decision.getAttribute("data-phase");
    if (phase === "COMPLETE") return "COMPLETE";
    const target = phase === "TOSS" ? decision.getByRole("button", { name: "Call heads" })
      : phase === "AWAITING_INNINGS" ? decision.getByRole("button", { name: "Bat first" })
      : phase === "AWAITING_BATTER" || phase === "AWAITING_BOWLER" ? decision.locator("button[data-candidate]:enabled").first()
      : decision.getByRole("button", { name: press, exact: true });
    await target.click({ timeout: 2_000 }).catch(() => undefined);
    await page.waitForTimeout(50);
  }
}
