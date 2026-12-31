import { expect, test, type Page } from "@playwright/test";
import { dryStart } from "./tiered-career-helpers.js";
import { acceptReviews } from "../helpers/accept-reviews.js";

test.beforeEach(({ page }) => acceptReviews(page));

/**
 * Cricket facts wherever a player is chosen (owner's playability brief, task 3): the batter and bowler picks of a quick
 * match, played ordinarily and as highlights, and a three-tier career's selection room and match day, at 1366 by 768
 * and 390 by 844. These show the facts are there and readable without opening another screen. They say nothing about fun.
 */
const SIZES = [{ name: "1366 by 768", width: 1366, height: 768 }, { name: "390 by 844", width: 390, height: 844 }] as const;
const decisionOf = (page: Page) => page.locator("#decision");
const settled = async (page: Page) => {
  await expect(decisionOf(page)).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
  await expect(page.getByRole("button", { name: "Stop simulation" })).toHaveCount(0, { timeout: 60_000 });
};
const REASON = /^(next in the batting order|your strongest bowler now|your fastest bowler opens|best of those with overs left|best for the (last five|first ten|middle|last ten) overs|better bowlers kept for later|better bowlers need a rest|pace suits the newer ball|spin suits the worn pitch)$/;

/** Every choice that can be made, as a player and a screen reader get it. */
const cards = (page: Page) => decisionOf(page).locator("[data-candidate]:enabled").evaluateAll((els) => els.map((el) => {
  const described = document.getElementById(el.getAttribute("aria-describedby") ?? "");
  const cut = Array.from(el.querySelectorAll(".fact, .recommended-line, .pick-top")).some((x) => x.scrollWidth > x.clientWidth + 1 || x.getBoundingClientRect().right > el.getBoundingClientRect().right);
  return { id: el.getAttribute("data-candidate")!, text: described?.textContent ?? "", recommended: el.hasAttribute("data-recommended"), why: el.querySelector("[data-testid=recommended-why]")?.textContent ?? null, cut };
}));

type Played = { batter: number; bowler: number };

/** Plays on to `until`, checking every pick on the way; the recommended choice is taken each time. */
async function playPicks(page: Page, seen: Played, until: (seen: Played) => boolean, own: { hiddenStriker?: boolean; recent?: boolean } = {}) {
  const decision = decisionOf(page);
  for (let n = 0; n < 120 && !until(seen); n += 1) {
    const phase = (await decision.getAttribute("data-phase"))!;
    if (phase === "COMPLETE") break;
    if (phase === "AWAITING_BATTER" || phase === "AWAITING_BOWLER") {
      const context = page.getByTestId("pick-context");
      const list = await cards(page);
      expect(list.length).toBeGreaterThan(0);
      expect(list.filter((c) => c.cut), `words cut off, ${phase} ${n}`).toEqual([]);
      const chosen = list.find((c) => c.recommended);
      expect(chosen?.why, `${phase} ${n}`).toMatch(REASON);
      expect(list.filter((c) => c.why)).toHaveLength(1);
      if (phase === "AWAITING_BATTER") {
        await expect(context).toContainText(/^(Bowling now: .+ (Pace|Spin): .+\.|Next bowler not known yet\.)/);
        const facing = /(Pace|Spin): /.exec((await context.textContent())!)?.[1]?.toLowerCase();
        for (const c of list) {
          expect(c.text).toMatch(/(Left|Right)/);
          expect(c.text).toMatch(/Power \d+ · Defence \d+/);
          expect(c.text).toMatch(/(Better|Weaker|Even:) v (pace|spin) \d+, (pace|spin) \d+/);
          // The first rating named is the one against the bowler now on.
          if (facing) expect(c.text).toMatch(new RegExp(`(Better|Weaker|Even:) v ${facing} `));
          expect(c.text).toMatch(own.recent ? /(Last: |No scores this season)/ : /^(?!.*Last:)/);
        }
        seen.batter += 1;
      } else {
        await expect(context).toContainText(own.hiddenStriker ? /^On strike: .+\. Your scouts have no ratings v pace or spin\./ : /^On strike: .+, \d+ v pace, \d+ v spin\./);
        for (const c of list) {
          expect(c.text).toMatch(/(Pace|Spin)/);
          expect(c.text).toMatch(/Control \d+ · Movement \d+/);
          expect(c.text).toMatch(/\d+ overs? left · (yet to bowl|\d+\/\d+ today)/);
          expect(c.text).toMatch(own.hiddenStriker ? /Batter (\d+ off \d+ v (pace|spin)|yet to face (pace|spin))/ : /Batter (weaker v|stronger v|even v)/);
        }
        seen.bowler += 1;
      }
      const size = await page.evaluate(() => ({ height: document.scrollingElement!.scrollHeight, view: innerHeight, y: scrollY }));
      expect(size, `${phase} ${n}`).toEqual({ height: size.view, view: size.view, y: 0 });
      if (chosen) await decision.locator(`[data-candidate="${chosen.id}"]`).click();
    } else if (phase === "TOSS") await decision.getByRole("button", { name: "Call heads" }).click();
    else if (phase === "AWAITING_INNINGS") await decision.getByRole("button", { name: "Bat first" }).click();
    else await decision.getByRole("button", { name: "Finish over", exact: true }).click();
    await settled(page);
  }
}

for (const size of SIZES) {
  for (const highlights of [false, true]) {
    test(`a quick match at ${size.name}${highlights ? ", highlights" : ""}: every pick carries its facts, the match-up and one reason`, async ({ page }) => {
      test.setTimeout(300_000);
      await page.setViewportSize(size);
      await page.goto("/#title");
      await page.evaluate(() => localStorage.setItem("lcxxvi-routine-picks", "off"));
      await page.getByRole("button", { name: /Quick match/i }).click();
      await expect(decisionOf(page)).toBeVisible({ timeout: 30_000 });
      await settled(page);
      if (highlights) { await page.getByRole("button", { name: /Play captain/ }).click(); await settled(page); }
      const seen: Played = { batter: 0, bowler: 0 };
      await playPicks(page, seen, (s) => s.batter >= 4 && s.bowler >= 4);
      // Two openers are certain; how many wickets follow is the match's own affair.
      expect(seen.batter).toBeGreaterThanOrEqual(2);
      expect(seen.bowler).toBeGreaterThanOrEqual(4);
    });
  }
}

test("on a phone, Show fewer goes back to the top of the list, where the recommended player is", async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#title");
  await page.evaluate(() => localStorage.setItem("lcxxvi-routine-picks", "off"));
  await page.getByRole("button", { name: /Quick match/i }).click();
  await settled(page);
  const decision = decisionOf(page);
  const more = decision.getByRole("button", { name: /^Show all/ });
  for (let n = 0; n < 60 && !(await more.isVisible()); n += 1) await playPicks(page, { batter: 0, bowler: 0 }, (s) => s.batter + s.bowler > 0);
  await more.click();
  const list = decision.locator(".candidates");
  await list.evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await decision.getByRole("button", { name: "Show fewer" }).click();
  await expect.poll(() => list.evaluate((el) => el.scrollTop)).toBe(0);
});

test.describe("three-tier career", () => {
  // Stage 9B: the career must meet no wash-out here (see tiered-career-helpers.ts).
  test.use({ serviceWorkers: "block" });

  for (const size of SIZES) {
    test(`the selection room and the match at ${size.name}: the same facts, sortable, with the batting order and recorded scores`, async ({ page }) => {
      test.setTimeout(900_000);
      await page.setViewportSize(size);
      await dryStart(page);
      await page.goto("/#tiered-career");
      await page.evaluate(() => localStorage.setItem("lcxxvi-routine-picks", "off"));
      const club = page.getByTestId("tiered-club-team-17");
      await expect(club).toBeEnabled({ timeout: 60_000 });
      await club.click();
      const squad = page.getByTestId("tiered-squad");
      await expect(page.getByTestId("tiered-xi-count")).toContainText("11 of 11 picked.", { timeout: 60_000 });
      const rows = squad.locator(":scope > li");
      // The list loads as its own chunk, and count() does not wait for it.
      await expect(rows.nth(15)).toBeVisible();
      const count = await rows.count();
      expect(count).toBeGreaterThan(15);

      // Who bowls pace is on the row and counted above; every row has the batting facts, and no scores before a match.
      await expect(page.getByTestId("tiered-attack")).toContainText(/^Bowlers in this eleven: \d pace, \d spin\.$/);
      for (const text of await rows.allTextContents()) {
        expect(text).toMatch(/(Left|Right)-hand bat \d+: /);
        expect(text).toMatch(/v pace \d+, v spin \d+, power \d+, defence \d+\./);
        expect(text).toContain("Scores: none this season");
        expect(text).toMatch(/(Pace: (left|right)-arm (fast|medium)(, part-time)?|Spin: .+) \d+: control \d+, movement \d+, variation \d+, stamina \d+\.|Does not bowl/);
        // How tired the player starts the match, said once.
        expect(text).toContain("Freshness. Fresh. Starts the next match with full stamina.");
      }
      expect(await rows.filter({ hasText: "Pace: " }).count()).toBeGreaterThan(0);

      // Sorting: by a number, then by the batting order, one to eleven.
      const sort = page.getByTestId("tiered-squad-sort");
      await sort.selectOption("vsSpin");
      const spin = (await rows.allTextContents()).map((t) => Number(/v spin (\d+)/.exec(t)![1]));
      expect(spin).toEqual([...spin].sort((a, b) => b - a));
      expect(new Set(spin).size).toBeGreaterThan(3);
      await sort.selectOption("order");
      await expect(page.getByTestId("tiered-bats")).toHaveCount(11);
      expect(await page.getByTestId("tiered-bats").allTextContents()).toEqual(Array.from({ length: 11 }, (_, i) => `Bats ${i + 1}`));
      // Sorting picks nobody and drops nobody.
      await expect(page.getByTestId("tiered-xi-count")).toContainText("11 of 11 picked.");
      expect(await page.evaluate(() => document.scrollingElement!.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

      await page.getByTestId("tiered-play-match").click();
      await expect(page).toHaveURL(/#exhibition$/, { timeout: 60_000 });
      await settled(page);
      const seen: Played = { batter: 0, bowler: 0 };
      // The user's own picks only: the other club's batter on strike shows no ratings.
      await playPicks(page, seen, (s) => s.batter >= 3 && s.bowler >= 3, { hiddenStriker: true, recent: true });
      expect(seen.batter).toBeGreaterThanOrEqual(2);
      expect(seen.bowler).toBeGreaterThanOrEqual(3);
      const decision = decisionOf(page);
      for (let n = 0; n < 200 && (await decision.getAttribute("data-phase")) !== "COMPLETE"; n += 1) {
        const phase = await decision.getAttribute("data-phase");
        if (/^AWAITING_B/.test(phase!)) await decision.locator("[data-candidate]:enabled").first().click();
        else await decision.getByRole("button", { name: "Finish match", exact: true }).click();
        await settled(page);
      }
      await page.getByRole("button", { name: "Return result to career" }).click();
      await expect(page.getByTestId("tiered-status")).toContainText("Saved after the matches of", { timeout: 240_000 });

      // After a recorded match the room shows what was made in it.
      await expect(page.getByTestId("tiered-xi-count")).toBeVisible({ timeout: 60_000 });
      await expect(rows.filter({ hasText: /Scores: \d+\*?/ }).first()).toBeVisible();
      await expect(rows.filter({ hasText: /Figures: \d+\/\d+/ }).first()).toBeVisible();
    });
  }
});
