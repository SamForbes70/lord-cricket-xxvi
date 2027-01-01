import { expect, test, type Page } from "@playwright/test";
import { dryStart } from "./tiered-career-helpers.js";

/**
 * The faults a play-through of the three-tier career found (24 December 2026):
 * - a finished match let go of the match screen: other matches start, and the other careers show no error;
 * - the wait while the result is added says so, and a press then never plays the next match day for the player;
 * - Home leads with "Play match", says when the computer would play it, and shows each player's ratings;
 * - every press that takes time shows a status at once, and a disabled main button looks disabled;
 * - the club list labels on Squad are readable.
 */
type Settler = "ok" | "hold" | "fail";
type Stub = Window & { __settler?: Settler; __release?: () => void };

/** Puts the worker that reads a finished match under the test's control: at once, held until released, or failing. */
async function controlSettler(page: Page) {
  await page.addInitScript(() => {
    const w = window as Stub;
    const Native = window.Worker;
    window.Worker = class extends Native {
      private readonly settles: boolean;
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.settles = options?.name === "tiered-settle";
      }
      override postMessage(message: unknown, transfer?: unknown) {
        const send = () => {
          if (this.settles && w.__settler === "fail") this.onerror?.(new ErrorEvent("error"));
          else super.postMessage(message, transfer as Transferable[]);
        };
        if (this.settles && w.__settler === "hold") w.__release = send;
        else send();
      }
    };
  });
}

/** Plays the user's side with the match screen's own controls ("Finish match" when the user has no decision). */
async function playToEnd(page: Page) {
  const decision = page.locator("#decision");
  for (let steps = 0; ; steps++) {
    expect(steps).toBeLessThan(400);
    await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
    const phase = await decision.getAttribute("data-phase");
    if (phase === "COMPLETE") return;
    const revision = await decision.getAttribute("data-revision");
    const target = phase === "TOSS" ? decision.getByRole("button", { name: "Call heads" })
      : phase === "AWAITING_INNINGS" ? decision.getByRole("button", { name: "Bat first" })
      : phase === "AWAITING_BATTER" || phase === "AWAITING_BOWLER" ? decision.locator("button[data-candidate]:enabled").first()
      : decision.getByRole("button", { name: "Finish match", exact: true });
    if ((await target.count()) > 0 && (await target.isEnabled())) await target.click();
    else await expect.poll(async () => decision.getAttribute("data-revision"), { timeout: 60_000 }).not.toBe(revision);
  }
}

const go = (page: Page, hash: string) => page.evaluate((h) => { window.location.hash = h; }, hash);
const matchKeys = (page: Page) => page.evaluate(() => ["lcxxvi-career-match-launch", "lcxxvi-career-match-result"].filter((key) => sessionStorage.getItem(key) !== null));

// The career must meet no wash-out here (see tiered-career-helpers.ts).
test.use({ serviceWorkers: "block" });

test("a finished three-tier match is added once, plays nothing else, and lets other matches start", async ({ page }) => {
  test.setTimeout(900_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await controlSettler(page);
  await dryStart(page);
  await page.goto("/#tiered-career");
  await expect(page.getByTestId("tiered-club-team-17")).toBeEnabled({ timeout: 60_000 });
  await page.getByTestId("tiered-club-team-17").click();
  const status = page.getByTestId("tiered-status");
  await expect(status).toContainText("Season 1 (2027), tier 3.", { timeout: 60_000 });
  await page.getByTestId("tiered-play-match").click();
  await expect(page).toHaveURL(/#exhibition$/, { timeout: 60_000 });
  await playToEnd(page);
  expect(await matchKeys(page)).toEqual(["lcxxvi-career-match-launch", "lcxxvi-career-match-result"]);

  // The finished match waits for its own career: the other two careers leave it alone and show no error.
  for (const hash of ["#career", "#roster-career"]) {
    await go(page, hash);
    await expect(page.locator(hash === "#career" ? "main.career-shell[aria-busy='false'], main.career-shell:not([aria-busy])" : "main").first()).toBeVisible({ timeout: 60_000 });
    await page.waitForTimeout(3_000);
    await expect(page.locator("[role=alert]")).toHaveCount(0);
    expect(await matchKeys(page)).toEqual(["lcxxvi-career-match-launch", "lcxxvi-career-match-result"]);
  }

  // While the match is read the page says so, and nothing that changes the career can be pressed.
  await page.evaluate(() => { (window as Stub).__settler = "hold"; });
  await go(page, "#tiered-career");
  await expect(status).toBeVisible({ timeout: 60_000 });
  await expect.poll(() => page.evaluate(() => typeof (window as Stub).__release), { timeout: 60_000 }).toBe("function");
  await expect(page.getByTestId("tiered-progress")).toHaveText("Adding your match result...");
  await expect(page.getByTestId("tiered-progress")).toHaveAttribute("role", "status");
  const results = page.getByTestId("tiered-nav-results");
  const waitingTop = await results.evaluate((el) => Math.round(el.getBoundingClientRect().top + window.scrollY));
  // The message is over the page, so the section buttons stay where they are when it goes and a press is not lost.
  expect(await page.evaluate(() => {
    const line = document.querySelector<HTMLElement>("[data-testid=tiered-progress]")!, button = document.querySelector("[data-testid=tiered-nav-results]")!;
    line.style.display = "none";
    const top = Math.round(button.getBoundingClientRect().top + window.scrollY);
    line.style.display = "";
    return top;
  })).toBe(waitingTop);
  await expect(page.getByTestId("tiered-progress")).toBeInViewport({ ratio: 1 });
  const advance = page.getByTestId("tiered-advance");
  for (const id of ["tiered-advance", "tiered-play-match", "tiered-play-next", "tiered-export", "tiered-open-saves"]) await expect(page.getByTestId(id)).toBeDisabled();
  await advance.dispatchEvent("click");

  // It cannot be read this time: the match and its link are kept.
  await page.evaluate(() => { const w = window as Stub; w.__settler = "fail"; w.__release!(); });
  await expect(page.getByTestId("tiered-problem")).toBeVisible({ timeout: 60_000 });
  await expect(status).toContainText("The season starts on Mon 1 March 2027.");
  const launch = (await page.evaluate(() => sessionStorage.getItem("lcxxvi-career-match-launch")))!;
  expect(launch).not.toBeNull();

  // The next press adds the result and stops there: the computer does not go on to play the player's next match.
  await page.evaluate(() => { (window as Stub).__settler = "ok"; });
  await advance.click();
  await expect(page.getByTestId("tiered-abandoned")).toHaveText("Your match result is in. Nothing else was played.", { timeout: 240_000 });
  await expect(status).toContainText("Saved after the matches of Mon 1 March 2027.");
  await expect(page.getByTestId("tiered-next-fixture")).toContainText("Round 2 on Thu 4 March 2027");
  // The report of the day says who played it, with both scores.
  await expect(page.getByTestId("tiered-day-result")).toContainText("You played this match.");
  await expect(page.getByTestId("tiered-day-innings").getByRole("heading", { level: 4 })).toHaveCount(2);
  await expect(page.getByTestId("tiered-problem")).toHaveCount(0);
  expect(await matchKeys(page)).toEqual([]);

  // Another match can start, and the eight-team career opens clean.
  await go(page, "#title");
  await page.getByRole("button", { name: /Quick match/ }).click();
  await expect(page.locator("#decision")).toHaveAttribute("data-phase", "TOSS", { timeout: 60_000 });
  await expect(page.getByTestId("set-aside-note")).toHaveCount(0);
  await expect(page.getByText("Scheduled career match", { exact: true })).toHaveCount(0);

  // A page that closed after the career took the result, before the link's page copy went, puts itself right.
  await page.evaluate((raw) => sessionStorage.setItem("lcxxvi-career-match-launch", raw), launch);
  await go(page, "#tiered-career");
  await expect(status).toContainText("Saved after the matches of Mon 1 March 2027.", { timeout: 60_000 });
  await expect.poll(() => matchKeys(page), { timeout: 60_000 }).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test("Home leads with the player's match, answers every press at once and reads clearly", async ({ page }) => {
  test.setTimeout(600_000);
  await dryStart(page);
  await page.goto("/#tiered-career");
  await expect(page.getByTestId("tiered-club-team-17")).toBeEnabled({ timeout: 60_000 });
  await page.getByTestId("tiered-club-team-17").click();
  await expect(page.getByTestId("tiered-status")).toContainText("Season 1 (2027), tier 3.", { timeout: 60_000 });

  // The new career opens at the top of the page, wherever the club was in the list.
  await expect(page.getByRole("heading", { level: 2, name: "Home" })).toBeFocused();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);

  const next = page.getByRole("region", { name: "Next fixture" });
  const play = next.getByRole("button", { name: "Play match", exact: true });
  await expect(play).toHaveClass(/primary/);
  const advance = page.getByTestId("tiered-advance");
  await expect(advance).toHaveText("Let the computer play your match");
  await expect(advance).not.toHaveClass(/primary/);

  // The picker shows what the Squad screen shows of the club's own players: role and ratings.
  const row = page.getByTestId("tiered-squad").locator("li").first();
  const id = (await row.getAttribute("data-testid"))!.replace("tiered-squad-", "");
  await row.getByRole("button", { name: /^More about / }).click();
  const picker = await row.innerText();
  await page.getByTestId("tiered-nav-squad").click();
  const cells = page.getByTestId("tiered-squad-table").locator("tbody tr").filter({ has: page.locator(`#tiered-player-link-squad-${id}`) }).locator("td");
  expect(picker).toContain(await cells.nth(1).innerText());
  expect(picker).toContain(await cells.nth(4).innerText());

  // The club list's labels keep whole words on a line.
  for (const width of [1366, 390]) {
    await page.setViewportSize({ width, height: 768 });
    for (const label of await page.getByTestId("tiered-name-layer").locator("dt").all()) expect((await label.boundingBox())!.width).toBeGreaterThan(90);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  }
  await page.setViewportSize({ width: 1366, height: 768 });

  // The press is answered before the worker says anything, and the main button looks disabled while it is.
  await page.getByTestId("tiered-nav-home").click();
  await expect(play).toBeEnabled();
  const seen = await page.evaluate(() => {
    const main = document.querySelector<HTMLElement>("[data-testid=tiered-play-next]")!;
    const before = getComputedStyle(main).backgroundImage;
    document.querySelector<HTMLElement>("[data-testid=tiered-advance]")!.click();
    return new Promise<{ before: string; after: string; status: string | null }>((resolve) => setTimeout(() => resolve({
      before, after: getComputedStyle(main).backgroundImage, status: document.querySelector("[data-testid=tiered-progress]")?.textContent ?? null,
    }), 0));
  });
  expect(seen.before).toContain("gradient");
  expect(seen.after).toBe("none");
  expect(seen.status).toBe("Playing the next match day...");
  await expect(page.getByTestId("tiered-status")).toContainText("Saved after the matches of Mon 1 March 2027.", { timeout: 240_000 });
});
