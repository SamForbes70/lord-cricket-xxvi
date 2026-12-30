import { expect, test, type Locator, type Page } from "@playwright/test";
import { inEveryMatchTab, openMatchTab } from "../helpers/match-tabs.js";
import { acceptReviews } from "../helpers/accept-reviews.js";

test.beforeEach(({ page }) => acceptReviews(page));

/**
 * The match on one screen (owner's playability brief, task 2): a whole T20 without the page scrolling, by mouse and by
 * keyboard alone at 1366 by 768; the score, plan and advance buttons always in view at 390 by 844; and the match keys
 * left alone where the player is typing or choosing. These show the controls are in reach. They say nothing about fun.
 */
const decisionOf = (page: Page) => page.locator("#decision");
const settled = async (page: Page) => {
  await expect(decisionOf(page)).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
  await expect(page.getByRole("button", { name: "Stop simulation" })).toHaveCount(0, { timeout: 60_000 });
};
const phaseOf = (page: Page) => decisionOf(page).getAttribute("data-phase");

/**
 * The overs in the finished match, each innings rounded up. The match is drawn afresh each time and can be very short (13
 * all out has happened), so the presses are held to the overs bowled: no press here plays more than one over.
 */
async function oversBowled(page: Page): Promise<number> {
  const scores = await page.getByRole("list", { name: "Final scores" }).innerText();
  const overs = [...scores.matchAll(/\((\d+(?:\.\d)?) overs?\)/g)].map((found) => Math.ceil(Number(found[1])));
  expect(overs, scores).toHaveLength(2);
  return overs[0]! + overs[1]!;
}

/** The page is one screen tall and has not moved. */
async function expectNoScroll(page: Page, step: string) {
  const size = await page.evaluate(() => ({ y: scrollY, x: scrollX, height: document.scrollingElement!.scrollHeight, view: innerHeight }));
  expect(size, step).toEqual({ y: 0, x: 0, height: size.view, view: size.view });
}

/** All of the control is in the window and nothing covers its middle or its edges, a scrolled panel's cut-off included. */
async function expectWhollyVisible(control: Locator, step: string) {
  const seen = await control.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const hit = (x: number, y: number) => { const top = document.elementFromPoint(x, y); return !!top && (el.contains(top) || top.contains(el) && top.closest("fieldset, button") === el.closest("fieldset, button")); };
    const inside = r.width > 0 && r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth;
    const x = r.left + r.width / 2;
    return { inside, middle: hit(x, r.top + r.height / 2), top: hit(x, r.top + 3), bottom: hit(x, r.bottom - 3) };
  });
  expect(seen, step).toEqual({ inside: true, middle: true, top: true, bottom: true });
}

/** Runs the check with a four line summary of the last passage in the highlights panel, then puts the panel back as it was. */
async function withLongReport(page: Page, check: () => Promise<void>) {
  const words = "Talor Elmholt to bowl: 12 runs, 0 wickets from 6 balls. Boundaries: 2. Singles: 2. 19.3 · Dropped chance off Talor Elmholt. 1 run from the ball. Talor Elmholt has bowled out. Innings closed. Aster Harbour need 121 to win from 120 balls.";
  const before = await page.locator(".close-finish").evaluate((panel, text) => {
    const shown = panel.querySelector<HTMLElement>(".passage-report");
    if (shown) { const was = shown.firstChild!.nodeValue; shown.firstChild!.nodeValue = text; return was; }
    const added = Object.assign(document.createElement("p"), { className: "passage-report", textContent: text });
    added.dataset.added = "true";
    panel.querySelector(".action-row")!.parentElement!.before(added);
    return null;
  }, words);
  await check();
  await page.locator(".close-finish").evaluate((panel, was) => {
    const report = panel.querySelector<HTMLElement>(".passage-report")!;
    if (report.dataset.added) report.remove(); else report.firstChild!.nodeValue = was;
  }, before);
}

async function quickMatch(page: Page, routinePicks: "on" | "off") {
  await page.goto("/#title");
  await page.evaluate((value) => localStorage.setItem("lcxxvi-routine-picks", value), routinePicks);
  await page.getByRole("button", { name: /Quick match/i }).click();
  await expect(decisionOf(page)).toBeVisible({ timeout: 30_000 });
  await settled(page);
}

/** The offered choice for a decision that is not a delivery: the recommended one, or the first that can be picked. */
async function offered(page: Page): Promise<Locator> {
  const decision = decisionOf(page);
  switch (await phaseOf(page)) {
    case "TOSS": return decision.getByRole("button", { name: "Call heads" });
    case "AWAITING_INNINGS": return decision.getByRole("button", { name: "Bat first" });
    default: {
      const recommended = decision.locator("[data-candidate][data-recommended]:enabled");
      return (await recommended.count()) > 0 ? recommended.first() : decision.locator("[data-candidate]:enabled").first();
    }
  }
}

async function playToReady(page: Page) {
  for (let n = 0; n < 12 && (await phaseOf(page)) !== "READY"; n += 1) {
    await (await offered(page)).click();
    await settled(page);
  }
  await expect(decisionOf(page)).toHaveAttribute("data-phase", "READY");
}

const ballsBowled = (page: Page) => page.locator('[data-testid="why-button"]').count();

test("a full T20 is played by mouse at 1366 by 768 and the page never scrolls", async ({ page }) => {
  test.setTimeout(420_000);
  await quickMatch(page, "off");
  const decision = decisionOf(page);
  let steps = 0;
  const press = async (control: Locator, step: string) => {
    await expectWhollyVisible(control, step);
    await control.click();
    await settled(page);
    await expectNoScroll(page, `after ${step}`);
    steps += 1;
  };
  await expectNoScroll(page, "on arrival");
  const plansUsed = new Set<string>();
  const advanceAt: number[] = [];
  for (let n = 0; n < 400; n += 1) {
    const phase = await phaseOf(page);
    if (phase === "COMPLETE") break;
    if (phase !== "READY") { await press(await offered(page), `${phase} ${n}`); continue; }
    advanceAt.push((await decision.getByRole("button", { name: "Next delivery", exact: true }).boundingBox())!.y);
    // A plan for each new spell or batter, one over ball by ball in each innings, then an over at a time.
    const side = await page.getByTestId("plan-buttons").getAttribute("data-side");
    // The first time each side is ready a plan is always changed: a short innings can pass between two sevenths.
    const firstForSide = !plansUsed.has(side!);
    const plan = page.getByTestId("plan-buttons").getByRole("button", firstForSide ? { pressed: false } : {}).nth(firstForSide ? 0 : n % 5);
    if (firstForSide || (n % 7 === 0 && (await plan.getAttribute("aria-pressed")) !== "true")) {
      plansUsed.add(side!);
      await press(plan, `plan ${n}`);
      if ((await phaseOf(page)) !== "READY") continue;
    }
    for (const zone of ["scorestrip", "active", "last-six"]) await expectWhollyVisible(page.getByTestId(zone), `${zone} ${n}`);
    // A match moment (wicket, boundary) may cover the top of the drawing for a few seconds, never the score or a control.
    await expect(page.getByTestId("match-canvas-surface")).toBeInViewport({ ratio: 1 });
    await press(decision.getByRole("button", { name: n < 16 ? "Next delivery" : "Finish over", exact: true }), `ball ${n}`);
  }
  await expect(decision).toHaveAttribute("data-phase", "COMPLETE");
  expect(steps).toBeGreaterThanOrEqual(await oversBowled(page));
  expect([...plansUsed].sort()).toEqual(["BATTING", "BOWLING"]);
  // A button under the pointer lifts by a pixel.
  expect(Math.max(...advanceAt) - Math.min(...advanceAt), "Next delivery stays in one place whenever play is ready").toBeLessThanOrEqual(1.5);
  // Nothing is offered that a finished match cannot use.
  await expect(page.getByRole("button", { name: /Play captain/ })).toHaveCount(0);
  await expect(page.getByLabel("Opposition difficulty")).toHaveCount(0);
  // Full time: the report has the ground's place, and the next steps are in view.
  await expect(page.getByRole("tab", { name: "Report", exact: true })).toHaveAttribute("aria-selected", "true");
  await expectWhollyVisible(decision.getByRole("button", { name: "Scorecard and match report" }), "full time");
  await press(decision.getByRole("button", { name: "Scorecard and match report" }), "scorecard at full time");
  await expect(page.getByRole("heading", { name: "Scorecard", exact: true })).toBeVisible();
});

test("a full T20 is played by keyboard alone at 1366 by 768 and the page never scrolls", async ({ page }) => {
  test.setTimeout(420_000);
  await page.goto("/#title");
  await page.evaluate(() => localStorage.setItem("lcxxvi-routine-picks", "off"));
  /** Tab to the first control the test accepts, check it is in view, and press Enter. */
  const tabTo = async (accept: (el: Element | null) => boolean, step: string, most = 20) => {
    const source = `(${accept.toString()})(document.activeElement)`;
    for (let n = 0; n <= most; n += 1) {
      if (await page.evaluate(source)) {
        const focused = page.locator(":focus");
        if (step !== "title") await expectWhollyVisible(focused, step);
        await page.keyboard.press("Enter");
        return;
      }
      await page.keyboard.press("Tab");
    }
    throw new Error(`${step}: not reached in ${most} Tab presses`);
  };
  await expect(page.getByRole("button", { name: /Quick match/i })).toBeVisible({ timeout: 30_000 });
  await tabTo((el) => /quick match/i.test(el?.textContent ?? "") && el?.tagName === "BUTTON", "title", 40);
  const decision = decisionOf(page);
  await expect(decision).toBeVisible({ timeout: 30_000 });
  await settled(page);
  const next = decision.getByRole("button", { name: "Next delivery", exact: true });
  let steps = 0;
  for (let n = 0; n < 400; n += 1) {
    const phase = await phaseOf(page);
    if (phase === "COMPLETE") break;
    if (phase === "TOSS") await tabTo((el) => el?.textContent?.trim() === "Call heads", "toss");
    else if (phase === "AWAITING_INNINGS") await tabTo((el) => el?.textContent?.trim() === "Bat first", "innings");
    else if (phase !== "READY") await tabTo((el) => el?.matches("[data-candidate]") === true, `${phase} ${n}`);
    else {
      if (n % 7 === 0) {
        // By its key: a bowling side also has "Call a ball" there, and a plan the bowler has no ball for is off.
        const plan = page.getByTestId("plan-buttons").locator(`button[aria-keyshortcuts="${(n % 5) + 1}"]`);
        await expectWhollyVisible(plan, `plan ${n}`);
        if (await plan.isEnabled()) {
          await page.keyboard.press(String((n % 5) + 1));
          await settled(page);
          await expect(plan).toHaveAttribute("aria-pressed", "true");
        }
      }
      await expectWhollyVisible(next, `ball ${n}`);
      if (n < 16) {
        const before = await ballsBowled(page);
        await page.keyboard.press("Space");
        await expect.poll(() => ballsBowled(page)).toBe(before + 1);
      } else {
        const revision = await decision.getAttribute("data-revision");
        await page.keyboard.press("o");
        await expect(decision).not.toHaveAttribute("data-revision", revision!, { timeout: 30_000 });
      }
    }
    await settled(page);
    await expectNoScroll(page, `after ${phase} ${n}`);
    steps += 1;
  }
  await expect(decision).toHaveAttribute("data-phase", "COMPLETE");
  expect(steps).toBeGreaterThanOrEqual(await oversBowled(page));
  await page.keyboard.press("s");
  await expect(page.getByRole("heading", { name: "Scorecard", exact: true })).toBeVisible();
  await expectNoScroll(page, "scorecard at full time");
});

test("on a phone a chase's first bowler is picked from six whole cards, with the longest words the game has", async ({ browser, baseURL }) => {
  test.setTimeout(300_000);
  let page!: Page;
  const chasing = async () => (await page.getByTestId("scorestrip").getAttribute("data-stage")) === "chase";
  // The player bowls second when the toss is won, so a match is started for a new visitor until it is: a lost toss is known at
  // once, and eight in a row have happened. A second match for the same visitor would open with the note about the first,
  // which is not what this test is about.
  for (let match = 0; match < 40; match += 1) {
    page = await (await browser.newContext({ baseURL: baseURL!, viewport: { width: 390, height: 844 } })).newPage();
    await acceptReviews(page);
    await page.addInitScript(() => localStorage.setItem("lcxxvi-scenes", "off"));
    await quickMatch(page, "off");
    await (await offered(page)).click();
    await settled(page);
    if ((await phaseOf(page)) !== "AWAITING_INNINGS") { await page.context().close(); continue; }
    for (let n = 0; n < 80 && !(await chasing()); n += 1) {
      if ((await phaseOf(page)) !== "READY") await (await offered(page)).click();
      else await decisionOf(page).getByRole("button", { name: "Finish over", exact: true }).click();
      await settled(page);
    }
    expect(await chasing()).toBe(true);
    if ((await phaseOf(page)) === "AWAITING_BOWLER") break;
    await page.context().close();
  }
  const decision = decisionOf(page);
  await expect(decision).toHaveAttribute("data-phase", "AWAITING_BOWLER");
  // The players are drawn afresh, so the screen is made the fullest seen: six to choose from, two lines of reason.
  const cards = decision.locator("[data-candidate]:enabled");
  await decision.locator(".candidates").evaluate((list) => {
    const all = Array.from(list.querySelectorAll<HTMLElement>("[data-candidate]:enabled")).map((b) => b.parentElement!);
    const recommended = all.find((card) => card.querySelector("[data-recommended]"))!;
    const plain = all.find((card) => card !== recommended)!;
    for (let n = all.length; n < 6; n += 1) all.at(-1)!.after(plain.cloneNode(true));
    for (const card of all.slice(6)) card.remove();
    for (const card of all) card.removeAttribute("data-wide");
    const line = recommended.querySelector(".recommended-line")!;
    const why = line.querySelector(".recommended-why") ?? line.appendChild(Object.assign(document.createElement("span"), { className: "recommended-why" }));
    why.textContent = "your fastest bowler opens";
  });
  // A required rate of two figures puts the target on a line of its own.
  await page.getByTestId("scorestrip").locator(".target p").first().evaluate((p) => { p.textContent = "200 needed · 120 balls left · Required rate 10.00"; });
  await expect(cards).toHaveCount(6);
  await expectWhollyVisible(page.getByTestId("scorestrip"), "score");
  for (const [n, card] of (await cards.all()).entries()) await expectWhollyVisible(card, `card ${n + 1} of 6`);
  await expectNoScroll(page, "the first bowler of a chase");
  await page.context().close();
});

test("on a phone the score, plan and advance buttons stay in view through an innings", async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 390, height: 844 });
  // On a phone a replay fills the screen for a few seconds, by design (filmed-scenes.spec.ts tests it); this test is about what is under it.
  await page.addInitScript(() => localStorage.setItem("lcxxvi-scenes", "off"));
  await quickMatch(page, "off");
  const decision = decisionOf(page);
  let innings = 0;
  let sawShowAll = false;
  // The match is drawn afresh each time, and a side batting first can lose no wicket at all (168 for 0 has happened), so no
  // one is picked after the openers. The list is then looked at when the second innings asks for its first bowler.
  for (let n = 0; n < 200 && (innings === 0 || !sawShowAll); n += 1) {
    const phase = await phaseOf(page);
    if (phase === "READY") {
      await expectNoScroll(page, `${phase} ${n}`);
      await expectWhollyVisible(page.getByTestId("scorestrip"), `score, ${phase} ${n}`);
      for (const button of await page.getByTestId("plan-buttons").getByRole("button").all()) await expectWhollyVisible(button, `plan, ${phase} ${n}`);
      for (const name of ["Next delivery", "Finish over"]) await expectWhollyVisible(decision.getByRole("button", { name, exact: true }), `${name}, ${phase} ${n}`);
    }
    if ((phase === "AWAITING_BATTER" || phase === "AWAITING_BOWLER") && !sawShowAll && n > 4) {
      // Whichever side the toss gave the player: only those who can be picked are listed; the others, each with the reason, are one press away.
      const candidates = decision.locator("[data-candidate]");
      await expect(decision.locator("[data-candidate]:disabled")).toHaveCount(0);
      const first = await candidates.count();
      await decision.getByRole("button", { name: /^Show all/ }).click();
      await expect(candidates).toHaveCount(11);
      expect(first).toBeLessThan(11);
      await expect(decision.locator("[data-candidate]:disabled").first()).toBeAttached();
      await decision.getByRole("button", { name: "Show fewer" }).click();
      await expect(candidates).toHaveCount(first);
      sawShowAll = true;
    }
    if (/^AWAITING_BA|^AWAITING_BO/.test(phase!)) {
      // The buttons that cannot be used until the pick give way to the names.
      await expect(page.getByTestId("advance-controls")).toBeHidden();
      await expectWhollyVisible(page.getByTestId("scorestrip"), `score, ${phase} ${n}`);
      const names = await decision.locator("[data-candidate]:enabled").all();
      for (const name of names.slice(0, 6)) await expectWhollyVisible(name, `pick, ${phase} ${n}`);
      await expectNoScroll(page, `${phase} ${n}`);
    }
    if (phase !== "READY") await (await offered(page)).click();
    else await decision.getByRole("button", { name: n < 12 ? "Next delivery" : "Finish over", exact: true }).click();
    await settled(page);
    if (innings === 0 && /Innings 2/.test((await page.getByTestId("scorestrip").textContent()) ?? "")) {
      innings = 1;
      // The second innings opens with a pick, the openers or the first bowler, and the score bar now holds the target as well.
      await expect(decision).toHaveAttribute("data-phase", /^AWAITING_BA|^AWAITING_BO/);
      await expectWhollyVisible(page.getByTestId("scorestrip"), "score, second innings");
      for (const name of (await decision.locator("[data-candidate]:enabled").all()).slice(0, 6)) await expectWhollyVisible(name, "pick, second innings");
      await expectNoScroll(page, "second innings");
    }
  }
  // Every tab fits the width: its panel scrolls down only, and the page not at all.
  await inEveryMatchTab(page, async (name) => {
    const panel = page.locator(`#match-panel-${name.toLowerCase()}`);
    expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth), `${name} panel width`).toBeLessThanOrEqual(0);
    await expectNoScroll(page, `${name} tab`);
  });
  expect(innings).toBe(1);
  expect(sawShowAll).toBe(true);
});

test("captain's highlights at 1366 by 768: every choice is wholly in view on arrival, from the toss to full time", async ({ page }) => {
  test.setTimeout(300_000);
  await quickMatch(page, "off");
  await page.getByRole("button", { name: /Play captain/ }).click();
  await settled(page);
  const decision = decisionOf(page);
  const station = page.getByRole("region", { name: "Match pace" });
  const choices = station.locator(".action-row button");
  const seen = new Set<string>();
  for (let n = 0; n < 300; n += 1) {
    const phase = (await phaseOf(page))!;
    if (phase === "COMPLETE") break;
    await expectNoScroll(page, `highlights ${phase} ${n}`);
    if (phase === "AWAITING_BATTER" || phase === "AWAITING_BOWLER" || phase === "READY") {
      const offeredNow = await choices.all();
      expect(offeredNow.length, `highlights ${phase} ${n}`).toBeGreaterThan(0);
      for (const choice of offeredNow) await expectWhollyVisible(choice, `highlights choice, ${phase} ${n}`);
      for (const name of await decision.locator("[data-candidate]").all()) await expectWhollyVisible(name, `pick, ${phase} ${n}`);
      // The match is drawn afresh each time, so a long summary of the last passage is put there at every pick, not waited for.
      if (phase !== "READY") {
        await withLongReport(page, async () => {
          for (const name of await decision.locator("[data-candidate]").all()) await expectWhollyVisible(name, `pick under a long summary, ${phase} ${n}`);
        });
      }
      seen.add(phase);
    }
    if (phase === "READY") {
      await expectWhollyVisible(decision.getByRole("button", { name: "Next delivery", exact: true }), `highlights ball ${n}`);
      // A passage first, then an over at a time.
      if (n < 6) await choices.last().click();
      else await decision.getByRole("button", { name: "Finish over", exact: true }).click();
    } else if (phase === "AWAITING_BATTER" || phase === "AWAITING_BOWLER") await choices.nth(n % (await choices.count())).click();
    else await (await offered(page)).click();
    await expect(station.getByRole("button", { name: "Stop after this ball" })).toHaveCount(0, { timeout: 60_000 });
    await settled(page);
  }
  await expect(decision).toHaveAttribute("data-phase", "COMPLETE");
  expect([...seen].sort()).toEqual(["AWAITING_BATTER", "AWAITING_BOWLER", "READY"]);
  await expect(page.getByRole("button", { name: "Return to manual pace" })).toHaveCount(0);
  await expect(page.getByLabel("Opposition difficulty")).toHaveCount(0);
  await expectNoScroll(page, "highlights full time");
});

test("on a phone the guide leaves the plan and advance buttons it points at in view", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#title");
  await page.getByRole("button", { name: /Guided first match/ }).click();
  await expect(decisionOf(page)).toBeVisible({ timeout: 30_000 });
  await settled(page);
  await expectWhollyVisible(decisionOf(page).getByRole("button", { name: "Call heads" }), "guided toss");
  await playToReady(page);
  await expect(page.getByTestId("guided-coach")).toBeInViewport({ ratio: 1 });
  await expectWhollyVisible(page.getByTestId("scorestrip"), "guided score");
  for (const button of await page.getByTestId("plan-buttons").getByRole("button").all()) await expectWhollyVisible(button, "guided plan");
  for (const name of ["Next delivery", "Finish over"]) await expectWhollyVisible(decisionOf(page).getByRole("button", { name, exact: true }), `guided ${name}`);
  await expectNoScroll(page, "guided");
  await page.getByRole("button", { name: "End the guide" }).click();
  await expect(page.getByRole("button", { name: /Play captain/ })).toBeVisible();
});

test("the match keys do nothing while the player types or chooses, and Space on a focused button acts once", async ({ page }) => {
  test.setTimeout(180_000);
  await quickMatch(page, "on");
  await playToReady(page);
  const decision = decisionOf(page);
  const next = decision.getByRole("button", { name: "Next delivery", exact: true });
  const before = await ballsBowled(page);
  const revision = await decision.getAttribute("data-revision");
  const selected = page.getByRole("tab", { selected: true });

  // A select, a tick box, and a text field put in the match screen (it has no text field of its own today).
  await openMatchTab(page, "Settings");
  await page.evaluate(() => {
    const field = document.createElement("input");
    field.type = "text"; field.setAttribute("aria-label", "Test text field");
    document.getElementById("match-panel-settings")!.append(field);
  });
  const textField = page.getByLabel("Test text field");
  for (const control of [page.getByLabel("Text scale"), page.getByTestId("routine-picks").getByRole("checkbox"), textField]) {
    await control.focus();
    for (const key of control === textField ? ["Space", "o", "1", "5", "f", "s"] : ["o", "f", "s"]) await page.keyboard.press(key);
  }
  await expect(textField).toHaveValue(" o15fs");
  await expect(selected).toHaveText("Settings");
  // The way out's own panel, open: its keys are its own.
  await page.getByRole("button", { name: "Leave and go to title" }).click();
  await page.locator(".leave-title-panel button").first().focus();
  for (const key of ["o", "s", "1"]) await page.keyboard.press(key);
  await expect(selected).toHaveText("Settings");
  await page.locator(".leave-title-panel").getByRole("button", { name: /stay|keep|cancel|back/i }).first().click();
  // A key held with Control belongs to the browser.
  await decision.getByRole("heading").first().focus();
  await page.keyboard.press("Control+o");
  await expect(decision).toHaveAttribute("data-revision", revision!);
  expect(await ballsBowled(page)).toBe(before);

  // Space on Next delivery itself: one press, one ball.
  await next.focus();
  await page.keyboard.press("Space");
  await expect.poll(() => ballsBowled(page)).toBe(before + 1);
  await settled(page);
  await page.waitForTimeout(500);
  expect(await ballsBowled(page)).toBe(before + 1);

  // Held down past the reply, when the button is ready again and letting go could press it: still one ball. The same
  // after a mouse click on the button, when the match key answers instead of the button.
  await playToReady(page); // a wicket may have asked for a batter
  await next.focus();
  await page.keyboard.press("Space", { delay: 900 });
  await page.waitForTimeout(500);
  await settled(page);
  expect(await ballsBowled(page)).toBe(before + 2);
  await playToReady(page);
  await next.click();
  await expect.poll(() => ballsBowled(page)).toBe(before + 3);
  await settled(page);
  await playToReady(page);
  await page.keyboard.press("Space", { delay: 900 });
  await page.waitForTimeout(500);
  await settled(page);
  expect(await ballsBowled(page)).toBe(before + 4);

  // F and S open their tabs and close them again; the shortcuts can be switched off.
  await page.keyboard.press("f");
  await expect(selected).toHaveText("Field");
  await page.keyboard.press("s");
  await expect(selected).toHaveText("Scorecard");
  await page.keyboard.press("s");
  await expect(selected).toHaveText("Ground");
  await openMatchTab(page, "Settings");
  await page.getByLabel("Keyboard shortcuts").selectOption("off");
  await decision.getByRole("heading").first().focus();
  await page.keyboard.press("s");
  await expect(selected).toHaveText("Settings");
  await expect(next).not.toHaveAttribute("aria-keyshortcuts", /.*/);
});

for (const viewport of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
  test(`the ball banner shows in full above the score at ${viewport.width} by ${viewport.height}`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize(viewport);
    await quickMatch(page, "on");
    await playToReady(page);
    const moment = page.getByTestId("match-moment");
    for (let n = 0; n < 60 && (await moment.count()) === 0; n += 1) {
      if ((await phaseOf(page)) === "READY") await decisionOf(page).getByRole("button", { name: "Next delivery", exact: true }).click();
      else await (await offered(page)).click();
      await settled(page);
    }
    await expect(moment).toBeVisible();
    await moment.hover();
    await expect.poll(async () => moment.evaluate((banner) => {
      const stage = banner.closest(".match-stage")!.getBoundingClientRect();
      const box = banner.getBoundingClientRect();
      const text = banner.querySelector(".moment-text")!.getBoundingClientRect();
      return box.bottom <= stage.bottom + 1 && text.top >= box.top && text.bottom <= box.bottom;
    })).toBe(true);
  });
}
