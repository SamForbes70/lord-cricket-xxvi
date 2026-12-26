import { expect, test, type Page } from "@playwright/test";
import { openMatchTab } from "../helpers/match-tabs.js";
import { serveUnreleasedBuild, wayInFiles } from "../helpers/unreleased-build.js";

/**
 * ADR 051: a calibrated-t20-05 match through the real page, match worker and saved games. The model is not released, so the
 * match comes from a test build (tests/helpers/unreleased-build.ts) that the game itself cannot become; the second test holds
 * the game's own build to that. Nothing here pins a result.
 */
test.use({ serviceWorkers: "block" });

type Reply = { modelId: string | null; revision: number; phase: string | null; balls: number };
declare global { interface Window { __reply: Reply } }
/** Notes the last view the match worker sent the page. */
const watchWorker = (page: Page) => page.addInitScript(() => {
  const RealWorker = window.Worker;
  window.Worker = class extends RealWorker {
    constructor(url: string | URL, options?: WorkerOptions) {
      super(url, options);
      this.addEventListener("message", (e: MessageEvent) => {
        const reply = e.data as { revision?: number; view?: { modelId?: string; phase: string; innings: ({ innings: { legalBalls: number } } | null)[] } | null } | null;
        if (reply?.view) window.__reply = { modelId: reply.view.modelId ?? null, revision: reply.revision ?? -1, phase: reply.view.phase, balls: reply.view.innings.reduce((n, l) => n + (l?.innings.legalBalls ?? 0), 0) };
      });
    }
  };
});
const reply = (page: Page) => page.evaluate(() => window.__reply);
const decision = (page: Page) => page.locator("#decision");
const settled = (page: Page) => expect(decision(page)).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });

/** A custom exhibition, played to its first ball with the player's own side bowling. */
async function startBowling(page: Page, base: string): Promise<void> {
  await page.goto(`${base}/#exhibition`);
  await expect(page.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled({ timeout: 30_000 });
  await page.getByRole("button", { name: "Confirm XIs and start" }).click();
  await expect(decision(page)).toHaveAttribute("data-phase", "TOSS", { timeout: 30_000 });
  const heading = decision(page).getByRole("heading", { level: 2 });
  const mine = (await heading.textContent())!.replace(/: call the toss$/i, "");
  await decision(page).getByRole("button", { name: "Call heads" }).click();
  await expect(decision(page)).toHaveAttribute("data-phase", "AWAITING_INNINGS", { timeout: 30_000 });
  const winner = (await heading.textContent())!.replace(/ won the toss.*$/i, "");
  await decision(page).getByRole("button", { name: winner.toLowerCase() === mine.toLowerCase() ? "Bowl first" : "Bat first" }).click();
  await toReady(page);
}
/** Takes the first pick offered until a ball can be bowled. */
async function toReady(page: Page): Promise<void> {
  for (let n = 0; n < 8; n += 1) {
    await settled(page);
    if ((await decision(page).getAttribute("data-phase")) === "READY") return;
    await decision(page).locator("button[data-candidate]:enabled").first().click();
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
  const served = await serveUnreleasedBuild(), errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  try {
    expect(wayInFiles(served.dist).length).toBeGreaterThan(0);
    await watchWorker(page);
    await startBowling(page, served.url);
    expect((await reply(page)).modelId).toBe("calibrated-t20-05");

    // An order that forbids a length: no short balls from anyone in the side.
    await openMatchTab(page, "Tactics");
    const orders = page.getByTestId("standing-orders");
    await orders.getByTestId("orders-editor").locator("summary").click();
    const shortBalls = orders.getByTestId("short-ball-select");
    for (let n = 0; n < (await shortBalls.count()); n += 1) await shortBalls.nth(n).selectOption("NONE");
    await orders.getByTestId("orders-apply").click();
    await expect(orders.getByTestId("active-orders")).toContainText("no short balls", { timeout: 30_000 });

    for (let over = 0; over < 3; over += 1) await finishOver(page);
    await toReady(page);
    const played = await reply(page);
    expect(played.balls).toBeGreaterThanOrEqual(18);
    await expect(page.getByTestId("save-status")).toContainText("Saved", { timeout: 30_000 });
    const rows = await savedEvents(page), balls = recorded(rows, "BALL_RECORDED");
    expect(balls.length).toBeGreaterThanOrEqual(18);
    expect(balls.length).toBe(recorded(rows, "DELIVERY_RECORDED").length);
    for (const ball of balls) { expect(ball).toMatch(/"chosenBy":"BOWLER"/); expect(ball).not.toMatch(/"meant":\{[^}]*"SHORT"/); }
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
  } finally { await served.close(); }
});

test("the game's own build has no way in: a new exhibition is calibrated-t20-04 and records no balls", async ({ page, baseURL }) => {
  expect(wayInFiles("apps/web/dist")).toEqual([]);
  await watchWorker(page);
  await startBowling(page, baseURL!);
  expect((await reply(page)).modelId).toBe("calibrated-t20-04");
  await finishOver(page);
  const rows = await savedEvents(page);
  expect(recorded(rows, "DELIVERY_RECORDED").length).toBeGreaterThanOrEqual(6);
  expect(recorded(rows, "BALL_RECORDED")).toEqual([]);
});
