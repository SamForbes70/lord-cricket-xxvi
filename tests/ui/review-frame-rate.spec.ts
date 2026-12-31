import { cpus } from "node:os";
import { expect, test } from "@playwright/test";
import { ODI, openSave, waitingAt } from "../helpers/review-saves.js";

/**
 * Pass mark U10 (docs/pavilion/step13/T20_V6_PASS_MARKS.md): frames a second of the review scene at phone size. It writes down what it
 * measured and the machine, and does not judge: the mark is for a named machine with nothing else running, and a shared one has no fixed speed.
 */
test.use({ serviceWorkers: "block", viewport: { width: 390, height: 844 } });
for (const [format, save] of [["T20", () => waitingAt(4, 2)], ["one-day", () => ODI.waitingAt(2, 0)]] as const) test(`the frame rate of a ${format} review on a phone is measured`, async ({ page, browserName }, info) => {
  test.setTimeout(240_000);
  await openSave(page, save(), { storage: { "lcxxvi-review-time": "none" } });
  await expect(page.getByRole("heading", { name: "Review or accept?" })).toBeVisible({ timeout: 60_000 });
  await page.evaluate(() => {
    const seen: { at: number; shot: string }[] = []; (window as unknown as { seen: typeof seen }).seen = seen;
    const tick = (at: number) => { const c = document.querySelector<HTMLElement>('[data-testid="review-canvas"]'); if (c) seen.push({ at, shot: `${c.dataset.shot} (${c.dataset.detail})` }); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  await page.keyboard.press("1");
  await expect(page.getByTestId("review-show")).toHaveCount(0, { timeout: 120_000 });
  const seen = await page.evaluate(() => (window as unknown as { seen: { at: number; shot: string }[] }).seen);
  // Frames the browser gave, from the first after the choice to the last of the film; and the same for each shot.
  const rate = (rows: typeof seen) => ((rows.length - 1) * 1000) / (rows.at(-1)!.at - rows[0]!.at), told = seen.filter((r) => !/asking|undefined/.test(r.shot));
  const shots = [...new Set(told.map((r) => r.shot))].map((shot) => ({ shot, fps: Math.round(rate(told.filter((r) => r.shot === shot)) * 10) / 10 }));
  const line = JSON.stringify({ format, browser: browserName, machine: `${cpus()[0]!.model}, ${cpus().length} cores`, whole: Math.round(rate(told) * 10) / 10, frames: told.length, shots });
  info.annotations.push({ type: "U10", description: line }); console.log(line);
  expect(told.length).toBeGreaterThan(0);
});
