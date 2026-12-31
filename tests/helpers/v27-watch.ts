import { expect, type Page } from "@playwright/test";
import type { MatchMomentSetup } from "@lcxxvi/contracts";
import type { WatchedView } from "./v27-secrets.js";

/**
 * Keeps, in the page, the parts of every match view a worker sends that `v27Leaks` reads. Call it before the page opens; it may
 * stand beside another recorder. Each commentary line is kept once, in the first view that has it: that is when it could tell too much.
 */
export async function watchViews(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const kept: string[] = [], said = new Set<string>(), Native = window.Worker;
    (window as unknown as { __watchedViews: string[] }).__watchedViews = kept;
    window.Worker = class extends Native {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.addEventListener("message", (event: MessageEvent) => {
          const view = (event.data as { view?: Record<string, unknown> & { commentary?: unknown[]; innings?: { innings: { legalBalls: number } }[] } } | null)?.view;
          if (!view || typeof view.phase !== "string" || !view.fatigueBp) return;
          const { phase, fatigueBp, bowlingPlan, duel, moment, names } = view;
          const commentary = (view.commentary ?? []).filter((line) => { const text = JSON.stringify(line), fresh = !said.has(text); said.add(text); return fresh; });
          kept.push(JSON.stringify({ phase, fatigueBp, bowlingPlan, duel, moment, names, commentary, innings: (view.innings ?? []).map((x) => ({ innings: { legalBalls: x.innings.legalBalls } })) }));
        });
      }
    };
  });
}
/** What was kept since the page was last loaded, oldest first. */
export async function watchedViews(page: Page): Promise<WatchedView[]> {
  return (await page.evaluate(() => (window as unknown as { __watchedViews: string[] }).__watchedViews)).map((text) => JSON.parse(text) as WatchedView);
}

/** Test side only: the moment planned for a match, from the match's own save (the page's launch does not name it). */
export function savedMoment(page: Page, matchGameId: string): Promise<MatchMomentSetup> {
  return page.evaluate((saveId) => new Promise((resolve, reject) => {
    const open = indexedDB.open("lord-cricket-xxvi");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const get = open.result.transaction("snapshots", "readonly").objectStore("snapshots").getAll(IDBKeyRange.bound([saveId, 0], [saveId, Number.MAX_SAFE_INTEGER]));
      get.onerror = () => reject(get.error);
      get.onsuccess = () => {
        open.result.close();
        const moments = (get.result as { payload: string }[]).map((row) => (JSON.parse(row.payload) as { setup?: { moment?: never } }).setup?.moment);
        if (moments.length > 0 && moments[0]) resolve(moments[0]); else reject(new Error(`no saved set-up for ${saveId}`));
      };
    };
  }), `auto:${matchGameId}`);
}

/** Opens the card of the other side's bowler who is on: one of three words for their stamina and the fastest ball seen, never a figure for either. */
export async function expectBowlerKept(page: Page, hidden: ReadonlySet<string>): Promise<void> {
  const id = (await watchedViews(page)).at(-1)!.duel!.bowler!.playerId;
  expect(hidden.has(id)).toBe(true);
  await page.getByTestId(`player-spot-bar-${id}`).click();
  const card = page.getByTestId("player-spot-card"), balls = card.getByTestId("bowler-balls");
  await expect(balls).toHaveAttribute("data-own", "false");
  await expect(balls.locator(".bowler-stamina")).toHaveText(/^Stamina: (Fresh|Tiring|Nearly spent)$/);
  await expect(balls).toContainText(/Speed: (not seen yet|fastest seen [\d.]+ km\/h)/);
  await expect(card).not.toContainText(/up to|%/);
  await card.getByRole("button", { name: "Close the player card" }).click();
  await expect(card).toHaveCount(0);
}
