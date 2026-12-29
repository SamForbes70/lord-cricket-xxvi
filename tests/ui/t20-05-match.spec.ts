import { expect, test, type Page } from "@playwright/test";
import { openMatchTab } from "../helpers/match-tabs.js";
import { acceptReviews } from "../helpers/accept-reviews.js";

test.beforeEach(({ page }) => acceptReviews(page));

/** ADR 051: a calibrated-t20-05 match through the real page, match worker and saved games. Nothing here pins a result. */
test.use({ serviceWorkers: "block" });

type Reply = { modelId: string | null; duel: boolean; revision: number; phase: string | null; balls: number };
declare global { interface Window { __reply: Reply } }
/** Notes the last view the match worker sent the page. */
const watchWorker = (page: Page) => page.addInitScript(() => {
  const RealWorker = window.Worker;
  window.Worker = class extends RealWorker {
    constructor(url: string | URL, options?: WorkerOptions) {
      super(url, options);
      this.addEventListener("message", (e: MessageEvent) => {
        const reply = e.data as { revision?: number; view?: { modelId?: string; phase: string; innings: ({ innings: { legalBalls: number } } | null)[] } | null } | null;
        if (reply?.view) window.__reply = { modelId: reply.view.modelId ?? null, duel: "duel" in reply.view, revision: reply.revision ?? -1, phase: reply.view.phase, balls: reply.view.innings.reduce((n, l) => n + (l?.innings.legalBalls ?? 0), 0) };
      });
    }
  };
});
const reply = (page: Page) => page.evaluate(() => window.__reply);
const decision = (page: Page) => page.locator("#decision");
const settled = (page: Page) => expect(decision(page)).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });

/** A quick match against the computer captain, played to its first ball with the player's side bowling. */
async function startBowling(page: Page): Promise<void> {
  // The toss is not ours to win: when the computer bowls first, no ball has been bowled, so start another match.
  for (let match = 0; match < 12; match += 1) {
    await page.goto("about:blank");
    await page.goto("/#title");
    await page.evaluate(() => localStorage.setItem("lcxxvi-routine-picks", "on"));
    await page.getByRole("button", { name: /Quick match/i }).click();
    await expect(decision(page)).toBeVisible({ timeout: 60_000 });
    await toReady(page);
    if ((await page.getByTestId("plan-buttons").getAttribute("data-side")) === "BOWLING") return;
  }
  throw new Error("the computer bowled first twelve times running");
}
/** Calls the toss, bowls first when it is won, and takes the first pick offered, until a ball can be bowled. */
async function toReady(page: Page): Promise<void> {
  for (let n = 0; n < 12; n += 1) {
    await settled(page);
    if ((await decision(page).getAttribute("data-phase")) === "READY") return;
    const phase = await decision(page).getAttribute("data-phase"), press = (name: string) => decision(page).getByRole("button", { name }).click();
    if (phase === "TOSS") await press("Call heads");
    else if (phase === "AWAITING_INNINGS") await press("Bowl first");
    else await decision(page).locator("[data-candidate]:enabled").first().click();
  }
  await expect(decision(page)).toHaveAttribute("data-phase", "READY");
}
async function finishOver(page: Page): Promise<void> {
  const before = (await reply(page)).balls;
  // A wicket stops the over for the next batter, so this may take more than one press.
  for (let n = 0; n < 8 && Math.floor((await reply(page)).balls / 6) === Math.floor(before / 6); n += 1) {
    await toReady(page);
    await decision(page).getByRole("button", { name: "Finish over", exact: true }).click();
    await settled(page);
  }
  expect((await reply(page)).balls).toBeGreaterThan(before);
}
/** Every stored event row of the saved games, as text: what is on the disc, not what the page was told. */
const savedEvents = (page: Page) => page.evaluate(async () => {
  const wait = <T,>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
  const db = await wait(indexedDB.open("lord-cricket-xxvi"));
  const rows = await wait(db.transaction("events", "readonly").objectStore("events").getAll());
  db.close();
  return rows.map((row) => JSON.stringify(row).replaceAll("\\", ""));
});
const recorded = (rows: string[], type: string) => rows.filter((row) => row.includes(`"${type}"`));

test("a calibrated-t20-05 match is played, saved, reopened and played on through the real worker", async ({ page }) => {
  test.setTimeout(480_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  await watchWorker(page);
  // The set-up offers Moonstone Bay with Halen Orinmere for this match only, and leaves an eleven the person changed alone.
  await page.goto("/#exhibition");
  const side = page.locator(".team-grid .panel").first(), halen = side.locator("label", { hasText: "Halen Orinmere" }).getByRole("checkbox");
  const format = page.getByRole("combobox", { name: "Format", exact: true });
  await expect(page.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled({ timeout: 30_000 });
  await side.getByRole("combobox").first().selectOption({ label: "Moonstone Bay" });
  await expect(halen).toBeChecked();
  await format.selectOption("ODI"); await expect(halen).not.toBeChecked();
  await format.selectOption("T20"); await expect(halen).toBeChecked();
  await halen.uncheck();
  await format.selectOption("ODI"); await format.selectOption("T20");
  await expect(halen).not.toBeChecked();

  await startBowling(page);
  expect(await reply(page)).toMatchObject({ modelId: "calibrated-t20-05", duel: true });

  // An order that forbids a length: no short balls from anyone in the side.
  await openMatchTab(page, "Tactics");
  const orders = page.getByTestId("standing-orders");
  await orders.getByTestId("orders-editor").locator("summary").click();
  const shortBalls = orders.getByTestId("short-ball-select");
  for (let n = 0; n < (await shortBalls.count()); n += 1) await shortBalls.nth(n).selectOption("NONE");
  await orders.getByTestId("orders-apply").click();
  await expect(orders.getByTestId("active-orders")).toContainText("no short balls", { timeout: 30_000 });

  // The screen for the duel, from the real worker: a called ball is bowled next, for one ball, and beats the order when it is short.
  const buttons = page.getByTestId("plan-buttons").locator(".plan-row button");
  await openMatchTab(page, "Ground");
  await page.getByRole("button", { name: "Call a ball" }).click();
  await buttons.first().click();
  const lengths = await buttons.allTextContents(), short = lengths.findIndex((label) => /short/i.test(label));
  await buttons.nth(Math.max(0, short)).click();
  await expect(page.getByTestId("plan-buttons")).toContainText("Next ball:", { timeout: 30_000 });
  await page.getByRole("button", { name: "Next delivery", exact: true }).click();
  await expect.poll(async () => recorded(await savedEvents(page), "BALL_RECORDED").length, { timeout: 30_000 }).toBe(1);
  const first = recorded(await savedEvents(page), "BALL_RECORDED")[0]!;
  expect(first).toMatch(/"chosenBy":"CALLED"/);
  if (short >= 0) expect(first).toMatch(/"meant":\{[^}]*"SHORT"/);
  await expect(page.getByTestId("ball-readout")).toContainText("km/h", { timeout: 30_000 });
  await expect(page.getByTestId("plan-buttons")).not.toContainText("Next ball:");

  for (let over = 0; over < 3; over += 1) await finishOver(page);
  await toReady(page);
  const played = await reply(page);
  expect(played.balls).toBeGreaterThanOrEqual(18);
  await expect(page.getByTestId("save-status")).toContainText("Saved", { timeout: 30_000 });
  const rows = await savedEvents(page), balls = recorded(rows, "BALL_RECORDED");
  expect(balls.length).toBeGreaterThanOrEqual(18);
  expect(balls.length).toBe(recorded(rows, "DELIVERY_RECORDED").length);
  for (const ball of balls.filter((row) => row !== first)) { expect(ball).toMatch(/"chosenBy":"BOWLER"/); expect(ball).not.toMatch(/"meant":\{[^}]*"SHORT"/); }
  expect(recorded(rows, "BOWLING_PLAN_CHANGED").some((row) => row.includes("bowlers-choice.no-short"))).toBe(true);

  // Reopened from the saved game by a new page and a new worker, it is the same match at the same place, and plays on.
  await page.reload();
  await expect(decision(page)).toHaveAttribute("data-phase", "READY", { timeout: 60_000 });
  await settled(page);
  expect(await reply(page)).toEqual(played);
  expect(await savedEvents(page)).toEqual(rows);
  await finishOver(page);
  expect(recorded(await savedEvents(page), "BALL_RECORDED").length).toBeGreaterThan(balls.length);
  expect(errors).toEqual([]);
});

test("a match on an older engine shows none of it and records no balls", async ({ page }) => {
  test.setTimeout(180_000);
  await watchWorker(page);
  await page.goto("/#scenarios");
  await page.getByRole("button", { name: "Play Death-overs chase" }).click();
  await expect(page.getByTestId("scenario-banner")).toBeVisible({ timeout: 60_000 });
  await finishOver(page);
  expect(await reply(page)).toMatchObject({ modelId: "calibrated-t20-03", duel: false });
  await expect(page.getByTestId("ball-readout")).toHaveCount(0);
  const rows = await savedEvents(page);
  expect(recorded(rows, "DELIVERY_RECORDED").length).toBeGreaterThan(0);
  expect(recorded(rows, "BALL_RECORDED")).toEqual([]);
});

test("taking the computer's side over gives its advice before the next ball, and handing it back hides it again", async ({ page }) => {
  test.setTimeout(300_000);
  await startBowling(page);
  const tactics = page.locator(".tactics"), opponent = page.locator("#ai-opponent-select"), computer = await opponent.inputValue();
  expect(computer).not.toBe("");
  const revision = await decision(page).getAttribute("data-revision");
  const aggression = tactics.getByTestId("recommended-aggression"), effort = tactics.getByTestId("recommended-bowling");
  await expect(effort).toHaveCount(1);
  await expect(aggression).toHaveCount(0);
  await openMatchTab(page, "Settings");
  await opponent.selectOption("");
  await settled(page);
  await expect(aggression).toHaveCount(1);
  await expect(effort).toHaveCount(1);
  await expect(decision(page)).toHaveAttribute("data-revision", revision!);
  await opponent.selectOption(computer);
  await settled(page);
  await expect(aggression).toHaveCount(0);
});
