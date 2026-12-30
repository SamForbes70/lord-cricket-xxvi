import { expect, test } from "@playwright/test";
import { openMatchTab } from "../helpers/match-tabs.js";
import { acceptReviews } from "../helpers/accept-reviews.js";

test.beforeEach(({ page }) => acceptReviews(page));

/** Project Pavilion B2: the computer makes routine batter and bowler picks; key moments stay with the player. */
test("routine picks are made for the player, key moments are asked, and the switch is remembered", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/#title");
  await page.getByRole("button", { name: /Quick match/ }).click();
  const decision = page.locator("#decision");
  await expect(decision).toHaveAttribute("data-phase", "TOSS", { timeout: 60_000 });
  // The player answers for both sides here, so the toss and the bat-or-bowl choice are always theirs.
  await openMatchTab(page, "Settings");
  await page.locator("#ai-opponent-select").selectOption("");
  const routine = decision.getByTestId("routine-picks");
  const toggle = routine.getByRole("checkbox", { name: /routine batter and bowler picks/ });
  await expect(toggle).toBeChecked();
  // The side calling the toss is the player's own; make sure that side bowls first, whichever way the coin falls.
  // Its bowler for the second over of the first innings is then always a routine pick: no chase, not the opening over,
  // not the first over after the powerplay and not the death. A side that bats first can go a whole match without a
  // routine pick: in hosted run 46460264249 its one wicket fell in the death overs and every bowler it chose in the
  // chase was a key moment (191 to win, a tight chase from the first ball), so no note ever came.
  const playerSide = (await decision.getByRole("heading", { level: 2 }).textContent())!.replace(/: call the toss$/i, "");
  await decision.getByRole("button", { name: "Call heads" }).click();
  await expect(decision).toHaveAttribute("data-phase", "AWAITING_INNINGS");
  const tossWinner = (await decision.getByRole("heading", { level: 2 }).textContent())!.replace(/ won the toss.*$/i, "");
  await decision.getByRole("button", { name: tossWinner.toLowerCase() === playerSide.toLowerCase() ? "Bowl first" : "Bat first" }).click();
  // The other side's openers are the player's to choose here too (manual decisions for both teams), but they are not
  // the player's own side's choice, so no key moment is shown for them. Choosing the opening bowler is a key moment.
  const key = routine.getByTestId("routine-key");
  await expect(decision).toHaveAttribute("data-phase", "AWAITING_BATTER");
  for (let n = 0; n < 4 && (await decision.getAttribute("data-phase")) === "AWAITING_BATTER"; n += 1) {
    await expect(key).toHaveCount(0);
    await decision.locator("button[data-candidate]:enabled").first().click();
    await expect(decision).toHaveAttribute("aria-busy", "false");
  }
  await expect(decision).toHaveAttribute("data-phase", "AWAITING_BOWLER");
  await expect(key).toHaveText("Key moment: who opens the bowling. Your choice.");
  // Play on, answering whatever is asked, until a routine pick has been made for the player.
  // The note shows in the decision panel: in the routine box, or on the advance hint's line when play can go on.
  const note = decision.getByTestId("routine-note");
  for (let n = 0; n < 120 && (await note.count()) === 0; n += 1) {
    await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
    const enabled = decision.locator("button[data-candidate]:enabled");
    if ((await enabled.count()) > 0) await enabled.first().click();
    else if (await decision.getByRole("button", { name: "Finish over", exact: true }).isEnabled().catch(() => false))
      await decision.getByRole("button", { name: "Finish over", exact: true }).click();
    else await page.waitForTimeout(200);
  }
  await expect(note).toHaveText(/^Routine pick: .+ (bowls the next over|comes in to bat)\.$/);
  await expect(note).toHaveAttribute("role", "status");
  // Turning it off is kept in this browser only.
  await toggle.uncheck();
  expect(await page.evaluate(() => localStorage.getItem("lcxxvi-routine-picks"))).toBe("off");
  await page.reload();
  await expect(page.locator("#decision").getByTestId("routine-picks").getByRole("checkbox")).not.toBeChecked({ timeout: 60_000 });
});
