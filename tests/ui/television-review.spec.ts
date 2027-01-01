import { expect, test, type Page } from "@playwright/test";

/**
 * The television review in the exhibitions with player reviews (umpires design, section 2). Every match here is seeded, and
 * the seeds were found by playing matches until one offered the case early: always the first option, over by over.
 */
const LOST = 15, WON = 6, CALL = 29, THEIRS = 7;

async function toReview(page: Page, seed: number, o: { scenes?: string; motion?: string; time?: string } = {}) {
  await page.addInitScript({ content: `(() => { let s = ${seed} >>> 0; crypto.getRandomValues = (a) => { for (let i = 0; i < a.length; i += 1) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; a[i] = s >>> 24; } return a; };
    const o = ${JSON.stringify({ "lcxxvi-scenes": o.scenes, "lcxxvi-career-motion": o.motion, "lcxxvi-review-time": o.time })}; for (const k in o) localStorage.setItem(k, o[k]); })();` });
  await page.goto("/#rain");
  await page.getByRole("checkbox", { name: "Rain", exact: true }).uncheck({ timeout: 30_000 });
  await page.getByRole("checkbox", { name: "Player reviews (DRS)" }).check();
  await page.getByRole("button", { name: "Start match" }).click();
  await expect(page.getByRole("heading", { name: "T20 exhibition: player reviews" })).toBeVisible({ timeout: 60_000 });
  await playOn(page, async () => (await page.getByTestId("review-show").count()) > 0 || (await page.getByTestId("review-lines").count()) > 0);
}
/** Takes the first option until `there`. */
async function playOn(page: Page, there: () => Promise<boolean>) {
  const box = page.getByTestId("rain-controls");
  for (let i = 0; i < 400; i += 1) {
    if (await there()) return;
    const ready = ["Heads", "Bat first", "Finish over"].map((name) => box.getByRole("button", { name, exact: true })).concat(box.locator("button[data-rain-choice]").first());
    for (const b of ready) if (await b.isVisible() && await b.isEnabled()) { await b.click({ timeout: 2000 }).catch(() => undefined); break; }
    await page.waitForTimeout(100);
  }
  throw new Error("The match did not come to a review.");
}
const show = (page: Page) => page.getByTestId("review-show"), steps = (page: Page) => page.getByTestId("review-steps").locator("li"), prompt = (page: Page) => page.getByTestId("review-prompt");
const heading = (page: Page) => page.getByRole("heading", { name: "Review or accept?" });
const atShot = (page: Page, shot: string) => expect(page.getByTestId("review-canvas")).toHaveAttribute("data-shot", shot, { timeout: 60_000 });
/** The check number of the saved match, and its commands: the match itself, apart from everything drawn. */
const saved = (page: Page) => page.evaluate(async () => {
  const ask = <T,>(r: IDBRequest<T>) => new Promise<T>((done, fail) => { r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error); });
  for (const { name } of await indexedDB.databases()) {
    const db = await ask(indexedDB.open(name!));
    const rows = db.objectStoreNames.contains("projections") ? await ask(db.transaction("projections").objectStore("projections").getAll()) as { payload: string }[] : [];
    db.close();
    for (const row of rows) { const r = JSON.parse(row.payload) as { stateSha256?: string; commands?: unknown[]; reviewRulesId?: string }; if (r.reviewRulesId && r.stateSha256) return { sha: r.stateSha256, commands: JSON.stringify(r.commands) }; }
  }
  throw new Error("no saved review match");
});

test.setTimeout(180_000);

test("a review lost: the page keeps the score until the verdict, and the steps are told one at a time", async ({ page }) => {
  const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message));
  await toReview(page, LOST);
  await expect(heading(page)).toBeFocused({ timeout: 30_000 });
  await expect(prompt(page)).toContainText("Given OUT, leg before.");
  await expect(prompt(page)).toContainText("Your batter is sure it was not. Reviews left: 2.");
  // Nothing after the choice is anywhere on the page yet, and nobody is told anything.
  await expect(page.locator("body")).not.toContainText(/ball tracking|edge trace|no-ball/i);
  const before = await page.getByTestId("rain-scoreboard").textContent();
  await page.getByTestId("rain-controls").getByRole("button", { name: "Review", exact: true }).click();
  await atShot(page, "trace");
  // The hidden list of steps grows, and must not push the picture off the screen.
  expect(await show(page).evaluate((e) => [e.scrollTop, e.scrollHeight - e.clientHeight])).toEqual([0, 0]);
  expect(await page.getByTestId("rain-scoreboard").textContent()).toBe(before);
  await atShot(page, "tracking");
  await expect(steps(page).last()).toHaveText("Impact: in line.", { timeout: 20_000 });
  await expect(show(page)).not.toContainText("Wickets:");
  expect(await page.getByTestId("rain-scoreboard").textContent()).toBe(before);
  await expect(page.getByTestId("reviews")).toContainText("No appeals yet.");
  await expect(steps(page).last()).toHaveText("Wickets: hitting.", { timeout: 20_000 });
  await expect(steps(page).last()).toContainText("Stay with your on-field decision.", { timeout: 20_000 });
  await expect(page.getByTestId("reviews-log")).toContainText("reviewed and lost the review");
  await expect(show(page)).toHaveCount(0, { timeout: 40_000 });
  await expect(page.getByTestId("reviews-left")).toContainText("1");
  expect(errors).toEqual([]);
});

test("a review won: the umpire takes back the signal and the review is kept", async ({ page }) => {
  await toReview(page, WON);
  // This match opens with an appeal of ours that the computer answers; then ours.
  if (!(await heading(page).isVisible())) await playOn(page, async () => heading(page).isVisible());
  await expect(prompt(page)).toContainText("Given OUT, caught behind.");
  await page.keyboard.press("1");
  await atShot(page, "signal");
  await expect(show(page)).toContainText("You will need to change your decision.");
  await expect(show(page)).toContainText("Edge trace. A flat line");
  await expect(show(page)).not.toContainText("Ball tracking");
  await expect(steps(page).last()).toContainText("takes back the last signal and gives it not out", { timeout: 20_000 });
  await expect(steps(page).last()).toContainText("Reviews left: 2.", { timeout: 20_000 });
  await expect(show(page)).toHaveCount(0, { timeout: 40_000 });
  await expect(page.getByTestId("reviews-log")).toContainText("the decision was overturned");
});

test("umpire's call has its own card, and the review is kept", async ({ page }) => {
  await toReview(page, CALL);
  await expect(heading(page)).toBeVisible({ timeout: 30_000 });
  await page.keyboard.press("1");
  await atShot(page, "card");
  await expect(steps(page).last()).toHaveText("Umpire's call. The review is kept.");
  await expect(steps(page).last()).toHaveText("The review is kept. Reviews left: 2.", { timeout: 40_000 });
});

test("time running out accepts, a hidden tab stops the clock, and Take your time removes it", async ({ page }) => {
  await toReview(page, LOST);
  await expect(heading(page)).toBeVisible({ timeout: 30_000 });
  const status = prompt(page).getByRole("status"), ring = page.getByTestId("review-ring");
  await expect(status).toHaveText("15 seconds to choose.");
  await page.waitForTimeout(1500);
  const hide = (hidden: boolean) => page.evaluate((h) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => h }); }, hidden);
  await hide(true); await page.waitForTimeout(300); const at = await ring.textContent(); await page.waitForTimeout(3000); expect(await ring.textContent()).toBe(at); await hide(false);
  const take = prompt(page).getByRole("checkbox", { name: "Take your time" });
  await take.check(); await expect(ring).toHaveCount(0); await expect(status).toHaveText("Take your time.");
  await page.waitForTimeout(1000); await take.uncheck(); await expect(ring).toHaveText("15");
  await expect(status).toHaveText("\u201cFive seconds.\u201d", { timeout: 30_000 });
  await expect(show(page)).toHaveCount(0, { timeout: 20_000 });
  await expect(page.getByTestId("reviews-log")).toContainText("given out");
  await expect(page.getByTestId("reviews-log")).not.toContainText(/reviewed and|tracking/i);
});

test("keyboard only: Space, Enter and Escape choose nothing by accident", async ({ page }) => {
  await toReview(page, LOST, { time: "none" });
  await page.keyboard.press("Escape"); // To the choice, never past it.
  await expect(heading(page)).toBeFocused();
  for (const key of ["Space", "Enter", "Escape", "Escape", "3"]) await page.keyboard.press(key);
  await expect(heading(page)).toBeVisible();
  await page.keyboard.press("Tab"); await expect(prompt(page).getByRole("button", { name: "Review", exact: true })).toBeFocused();
  await page.keyboard.press("Tab"); await expect(prompt(page).getByRole("button", { name: "Accept", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(show(page)).toHaveCount(0);
  // The wicket stands and a batter is wanted: the keyboard is on the section, so a stray key picks nobody.
  await expect(page.getByTestId("rain-controls")).toBeFocused();
  await page.keyboard.press("Space"); await expect(page.getByText("Send in a batter:")).toBeVisible();
});

test("reduced motion: one still picture for each step, with a Next button", async ({ page }) => {
  await toReview(page, LOST, { motion: "reduced", time: "none" });
  const next = page.getByRole("button", { name: "Next", exact: true }), told: string[] = [];
  const press = async () => { await next.click(); };
  await expect(steps(page)).toHaveCount(1, { timeout: 30_000 });
  await page.waitForTimeout(2500); await expect(page.getByTestId("review-canvas")).toHaveAttribute("data-shot", "appeal");
  await press(); await press(); await press();
  await expect(heading(page)).toBeFocused(); await page.keyboard.press("1");
  for (let i = 0; i < 20 && (await show(page).count()) > 0; i += 1) { const all = await steps(page).allTextContents(); if (all.at(-1) !== told.at(-1)) told.push(all.at(-1)!); await expect(next).toBeEnabled(); await press(); }
  expect(told.map((t) => t.split(/[.:]/)[0])).toEqual([expect.stringContaining("makes the T sign"), expect.stringContaining("draws a television"), expect.stringContaining("Upstairs"), "No-ball check", "Edge trace", "Ball tracking", "Impact", "Wickets", expect.any(String), expect.stringContaining("stays with out"), "The review is lost"]);
  await expect(show(page)).toHaveCount(0);
});

test("the first review of a match is told at full length, and the next one is shorter", async ({ page }) => {
  await page.addInitScript(() => {
    // The last shot is kept apart from the list, because the list is emptied while a shot is still on the screen.
    const seen: string[] = []; let last = ""; (window as unknown as { shots: string[] }).shots = seen;
    setInterval(() => { const at = document.querySelector<HTMLElement>('[data-testid="review-canvas"]')?.dataset.shot; if (at && last !== at) { last = at; seen.push(at); } }, 30);
  });
  const shots = () => page.evaluate(() => (window as unknown as { shots: string[] }).shots.splice(0));
  await toReview(page, LOST);
  await expect(heading(page)).toBeVisible({ timeout: 30_000 });
  expect(await shots()).toEqual(["appeal", "umpire", "decision", "choice"]);
  await page.keyboard.press("1"); await atShot(page, "booth"); await page.keyboard.press("Escape");
  await expect(show(page)).toHaveCount(0); expect(await shots()).toEqual(["calls", "screen", "booth"]);
  await playOn(page, async () => (await show(page).count()) > 0);
  await atShot(page, "decision");
  await expect(steps(page).last()).toContainText(/is the umpire at the bowler's end\..* gives it (not )?out\./, { timeout: 20_000 });
  // The words of the decision come late in its shot, so the picture behind the choice may already be up. Nothing else may be.
  const again = await shots(); if (again.at(-1) === "choice") again.pop();
  expect(again).toEqual(["appeal", "decision"]);
});

for (const scenes of ["off", "parties"]) {
  test(`scenes ${scenes}: the choice still comes, then three lines and a verdict`, async ({ page }) => {
    await toReview(page, LOST, { scenes });
    await expect(heading(page)).toBeFocused();
    await expect(page.locator("canvas")).toHaveCount(0);
    await page.keyboard.press("1");
    const lines = page.getByTestId("review-lines");
    await expect(lines.locator("li")).toHaveText(["No-ball check: fair delivery.", "Edge trace: a flat line. No edge.", "Ball tracking: pitching, in line; impact, in line; wickets, hitting."]);
    await expect(lines).toContainText("Stay with your on-field decision. OUT. Reviews left: 1.");
  });
}

test("the computer's review is told the same way with scenes off", async ({ page }) => {
  await toReview(page, THEIRS, { scenes: "off" });
  await expect(page.getByTestId("review-lines")).toContainText("Umpire's call. The review is kept.");
});

test("phone: the whole screen, with the buttons across the bottom", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await toReview(page, LOST);
  await expect(heading(page)).toBeVisible({ timeout: 30_000 });
  const box = (await show(page).boundingBox())!; expect(box).toEqual({ x: 0, y: 0, width: 390, height: 844 });
  for (const name of ["Review", "Accept"]) { const b = (await prompt(page).getByRole("button", { name, exact: true }).boundingBox())!; expect(b.y + b.height).toBeGreaterThan(800); expect(b.y + b.height).toBeLessThanOrEqual(844); expect(b.height).toBeGreaterThanOrEqual(44); }
  await page.keyboard.press("1");
  await expect(steps(page).last()).toHaveText("Wickets: hitting.", { timeout: 60_000 });
  const last = (await steps(page).last().boundingBox())!; expect(last.y + last.height).toBeLessThanOrEqual(844);
});

test("the match is the same with scenes on, skipped and off", async ({ browser }) => {
  const ends: { sha: string; commands: string }[] = [];
  for (const way of ["on", "skipped", "off"]) {
    const context = await browser.newContext(), page = await context.newPage();
    // The page names a match after the time it was started, and the check number covers the name, so all three start at one time.
    await page.addInitScript(() => { Date.now = () => 1_798_500_000_000; });
    await toReview(page, LOST, way === "off" ? { scenes: "off" } : {});
    if (way === "skipped") await page.keyboard.press("Escape");
    await expect(heading(page)).toBeVisible({ timeout: 30_000 }); await page.keyboard.press("1");
    if (way === "skipped") { await page.waitForTimeout(500); await page.keyboard.press("Escape"); }
    await expect(show(page)).toHaveCount(0, { timeout: 60_000 });
    await page.getByRole("button", { name: "Simulate to the end" }).click();
    await expect(page.getByTestId("rain-result")).toBeVisible({ timeout: 60_000 });
    ends.push(await saved(page)); await context.close();
  }
  expect(ends[1]).toEqual(ends[0]); expect(ends[2]).toEqual(ends[0]);
});
