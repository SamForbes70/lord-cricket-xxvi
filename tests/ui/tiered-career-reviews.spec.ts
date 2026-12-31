import { expect, test, type Page } from "@playwright/test";
import { openMatchTab } from "../helpers/match-tabs.js";
import { nextLaunch, playLaunch, runtimeOn, startLaunch, v22Of, v27CareerFile } from "../helpers/tiered-v27-career.js";
import { asking, openV27Career, playOn, playOwnMatch } from "../helpers/tiered-v27-page.js";

/**
 * ADR 054 on the page: a three-tier career whose matches have umpires, reviews and bowlers who choose the ball. The career is made
 * by the real game and imported as a file, because the game does not start one yet (layer 5). Nothing here counts commands.
 */
test.use({ serviceWorkers: "block" });
const SEED = "lcxxvi-v27-play-14", QUIET = { "lcxxvi-scenes": "off", "lcxxvi-review-time": "none" };
const prompt = (page: Page) => page.getByTestId("review-prompt"), left = (page: Page) => page.getByTestId("reviews-left"), decision = (page: Page) => page.locator("#decision");
const problems = (page: Page) => { const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message)); return errors; };
const toAReview = async (page: Page) => expect(await playOn(page, "Finish over", { stop: () => asking(page).isVisible() }), "this match has a review for the player's side").toBe("STOPPED");
/** Every message from a worker is searched for the other club's true ratings, as tiered-career-stage7b-close-leaks.spec.ts does. */
async function watchLeaks(page: Page) {
  await page.addInitScript(() => {
    const found: string[] = [], Native = window.Worker;
    (window as unknown as { __leaks: string[] }).__leaks = found;
    const scan = (value: unknown, path: string, depth: number) => {
      if (depth > 40 || value === null || typeof value !== "object" || ArrayBuffer.isView(value) || value instanceof ArrayBuffer) return;
      for (const [key, v] of Object.entries(value)) {
        if (["rosterPack", "skills", "completedSession"].includes(key) && v !== undefined && v !== null) found.push(`${path}.${key}`);
        // What the cameras saw may leave the worker only once the answer is in.
        if (key === "pending" && v !== null && typeof v === "object" && "evidence" in v) found.push(`${path}.pending.evidence`);
        scan(v, `${path}.${key}`, depth + 1);
      }
    };
    window.Worker = class extends Native {
      constructor(url: string | URL, options?: WorkerOptions) { super(url, options); this.addEventListener("message", (e: MessageEvent) => scan(e.data, options?.name ?? "worker", 0)); }
    };
  });
}
const leaks = (page: Page) => page.evaluate(() => (window as unknown as { __leaks: string[] }).__leaks);

test("a career match has umpires, waits for the player's review through a reload, and its result is kept with its reviews", async ({ page }) => {
  test.setTimeout(900_000);
  const errors = problems(page);
  await watchLeaks(page);
  await openV27Career(page, SEED, { storage: QUIET });
  await playOwnMatch(page);
  const card = page.getByTestId("umpires-today");
  await expect(card.getByRole("listitem")).toHaveCount(3, { timeout: 60_000 });
  await expect(page.getByText("Reviews left").first()).toBeHidden();

  // The question, and nothing that answers it. The same one after a reload.
  await toAReview(page);
  const question = await prompt(page).innerText();
  expect(question).toMatch(/Given (NOT )?OUT|Not out/i);
  await expect(page.locator("body")).not.toContainText(/ball tracking|got it wrong/i);
  await page.reload();
  await expect(asking(page)).toBeVisible({ timeout: 60_000 });
  expect(await prompt(page).innerText()).toBe(question);

  // The answer. A career's match has no file of its own (owner item 65): the page says so, and nothing is lost.
  await prompt(page).getByRole("button", { name: /Review/ }).click();
  await expect(decision(page)).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
  await expect(page.getByTestId("review-lines")).toBeVisible();
  const reviews = await left(page).innerText();
  await openMatchTab(page, "Saves");
  await page.getByRole("button", { name: "Export current" }).click();
  await expect(page.getByRole("alert")).toContainText("A three-tier career match is kept in its career's export");
  await page.reload();
  await expect(left(page)).toHaveText(reviews, { timeout: 60_000 });
  await openMatchTab(page, "Ground");

  expect(await playOn(page, "Finish match", { answer: "Accept" })).toBe("COMPLETE");
  await openMatchTab(page, "Analysis");
  await openMatchTab(page, "Scorecard");
  await openMatchTab(page, "Commentary");
  await expect(page.getByTestId("why-button").first()).toBeVisible();
  await decision(page).getByRole("button", { name: "Continue to career" }).click();
  const report = page.getByText("You played this match.");
  await expect(report.first()).toBeVisible({ timeout: 240_000 });

  // The kept match in the career's replay viewer says how many reviews there were.
  await page.getByTestId("tiered-nav-results").click();
  await page.locator("tr.managed-fixture").getByRole("button", { name: /View replay/ }).click();
  await expect(page.getByText(/\d+ reviews? taken\. (\d+|No) decisions? changed\./)).toBeVisible({ timeout: 60_000 });
  expect(await leaks(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test("a career exported while its match waits for a review opens in a fresh browser, and the match can be played there", async ({ page, browser, baseURL }) => {
  test.setTimeout(600_000);
  await openV27Career(page, SEED, { storage: QUIET });
  await playOwnMatch(page);
  await toAReview(page);
  await page.evaluate(() => { window.location.hash = "#tiered-career"; });
  await page.getByTestId("tiered-export").click({ timeout: 60_000 });
  const [file] = await Promise.all([page.waitForEvent("download", { timeout: 60_000 }), page.getByRole("link", { name: /^Download / }).click({ timeout: 60_000 })]);
  // Back to the match: it still waits for the same answer.
  await page.evaluate(() => { window.location.hash = "#exhibition"; });
  await expect(asking(page)).toBeVisible({ timeout: 60_000 });
  const context = await browser.newContext({ baseURL: baseURL!, serviceWorkers: "block" }), fresh = await context.newPage();
  await fresh.goto("/#tiered-career");
  await expect(fresh.getByTestId("tiered-club-team-17")).toBeEnabled({ timeout: 60_000 });
  await fresh.getByTestId("tiered-import").setInputFiles(await file.path());
  await expect(fresh.getByTestId("tiered-status")).toContainText("Season 1 (2027), tier 3.", { timeout: 60_000 });
  await playOwnMatch(fresh);
  await expect(fresh.getByTestId("umpires-today")).toBeVisible({ timeout: 60_000 });
  await context.close();
});

test("a file of the match alone, made while it waits for a review, opens on the question", async ({ page }) => {
  test.setTimeout(600_000);
  const { runtime } = runtimeOn(), view = await runtime.importCareer(await v27CareerFile({ seed: SEED }), () => undefined), l = await nextLaunch(runtime, view.userMatch!.suggested);
  const waiting = playLaunch(startLaunch(l), { user: l.managedTeamId!, until: (s) => s.core.reviews.pending?.reviewTeamId === l.managedTeamId });
  await page.addInitScript((storage) => { for (const [k, v] of Object.entries(storage)) localStorage.setItem(k, v); }, QUIET);
  await page.goto("/#exhibition");
  await expect(page.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled({ timeout: 60_000 });
  await page.getByLabel("Import saved game").setInputFiles({ name: "own-match.lcxxvi", mimeType: "application/zip", buffer: Buffer.from(await v22Of(waiting).file(l.rosterPack)) });
  await expect(asking(page)).toBeVisible({ timeout: 60_000 });
  await prompt(page).getByRole("button", { name: /Accept/ }).click();
  await expect(asking(page)).toHaveCount(0);
  await expect(decision(page)).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
});

test("an unusual moment stops a career match, counts, and is told in the match report and the career's replay", async ({ page }, info) => {
  test.setTimeout(900_000);
  await openV27Career(page, "lcxxvi-v27-moment-45", { storage: { "lcxxvi-review-time": "none" } });
  await playOwnMatch(page);
  // Ball by ball, because play that runs on does not stop for a picture. The page asks for the drawings only when one is due.
  let due = false;
  page.on("request", (r) => { if (/UnusualPlayer/.test(r.url())) due = true; });
  expect(await playOn(page, "Next delivery", { stop: async () => due })).toBe("STOPPED");
  await expect(page.getByTestId("scene-canvas")).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: info.outputPath("moment.png") });
  await page.getByTestId("scene-skip").click();
  await expect(page.getByTestId("scene")).toHaveCount(0);
  expect(await playOn(page, "Finish match")).toBe("COMPLETE");
  const told = /^The sprinklers stopped play\. It was after the \d+th over of the first innings\./;
  await openMatchTab(page, "Report");
  await expect(page.getByTestId("moment-line")).toHaveText(told);
  await decision(page).getByRole("button", { name: "Continue to career" }).click();
  await expect(page.getByText("You played this match.").first()).toBeVisible({ timeout: 240_000 });
  await page.getByTestId("tiered-nav-results").click();
  await page.locator("tr.managed-fixture").getByRole("button", { name: /View replay/ }).click();
  await expect(page.getByText(told)).toBeVisible({ timeout: 60_000 });
});

test("the career goes on: the computer's match of the next day, the tables and the season's figures", async ({ page }) => {
  test.setTimeout(600_000);
  const errors = problems(page);
  await openV27Career(page, SEED);
  for (let day = 0; day < 2; day += 1) {
    const before = await page.getByTestId("tiered-status").innerText();
    await page.getByTestId("tiered-advance").click();
    await expect(page.getByTestId("tiered-status")).not.toHaveText(before, { timeout: 240_000 });
    await expect(page.getByTestId("tiered-advance")).toBeEnabled({ timeout: 240_000 });
  }
  for (const section of ["tables", "results", "internationals", "squad", "contracts", "scouting", "history"]) {
    await page.getByTestId(`tiered-nav-${section}`).click();
    await expect(page.getByRole("alert")).toHaveCount(0);
  }
  await page.getByTestId("tiered-nav-results").click();
  await page.getByRole("button", { name: /View replay/ }).first().click();
  await expect(page.getByText(/reviews? taken\./)).toBeVisible({ timeout: 60_000 });
  expect(errors).toEqual([]);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test("the three umpires are all in view, and nothing is wider than the screen", async ({ page }) => {
    test.setTimeout(240_000);
    await openV27Career(page, SEED, { names: true });
    await playOwnMatch(page);
    const rows = page.getByTestId("umpires-today").getByRole("listitem");
    await expect(rows).toHaveCount(3, { timeout: 60_000 });
    for (const row of await rows.all()) await expect(row).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
});
