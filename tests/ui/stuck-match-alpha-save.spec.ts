import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { openMatchTab } from "../helpers/match-tabs.js";

// docs/pavilion/STUCK_MATCH_AND_BREAK_GLASS.md. The fixture is a T20 exhibition exported from the alpha-2026-11-19
// build (main ff8284a) at the moment it froze: the second team played by the computer captain in its match-aware and
// club-style (captain's highlights) modes, part way through an over in which it had already changed its bowling plan.
// Its next plan change carried a field the command schema refuses; the worker answered under the id "invalid", the
// page ignored the reply and stayed on "Applying…" with every control disabled, and a reload froze it again at once.
// This build must resume that save and play on against the same computer captain.
const FIXTURE = resolve(import.meta.dirname, "../fixtures/stuck-match/alpha-2026-11-19-frozen-t20.lcxxvi");

test("a match the alpha build froze on resumes and plays on against the same computer captain", async ({ page }) => {
  test.setTimeout(240_000);
  await page.addInitScript(() => localStorage.setItem("lcxxvi-captain-challenge", "match-aware"));
  await page.goto("/#exhibition");
  await expect(page.getByLabel("Import saved game")).toBeEnabled({ timeout: 30_000 });
  await page.getByLabel("Import saved game").setInputFiles(FIXTURE);
  const decision = page.locator("#decision");
  await expect(decision).toHaveAttribute("data-phase", "READY", { timeout: 30_000 });
  // The same opponent and modes as when it froze: the second team is the computer captain, with captain's highlights.
  await openMatchTab(page, "Settings");
  await page.locator("#ai-opponent-select").selectOption({ index: 2 });
  await page.getByRole("button", { name: /Play captain/ }).click();
  await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
  const start = Number(await decision.getAttribute("data-revision"));
  for (let over = 0; over < 3; over += 1) {
    const before = Number(await decision.getAttribute("data-revision"));
    const phase = await decision.getAttribute("data-phase");
    if (phase === "COMPLETE") break;
    if (phase === "READY") await page.getByRole("button", { name: "Finish over", exact: true }).click();
    else await page.locator("button[data-candidate]:enabled").first().click();
    await expect.poll(async () => Number(await decision.getAttribute("data-revision")), { timeout: 60_000 }).toBeGreaterThan(before);
    await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
  }
  expect(Number(await decision.getAttribute("data-revision"))).toBeGreaterThan(start);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.getByTestId("slow-reply-notice")).toHaveCount(0);
});
