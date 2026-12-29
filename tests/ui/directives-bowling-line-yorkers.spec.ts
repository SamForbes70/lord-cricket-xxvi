import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { openMatchTab } from "../helpers/match-tabs.js";
import { acceptReviews, untilExplained } from "../helpers/accept-reviews.js";

test.beforeEach(({ page }) => acceptReviews(page));

/**
 * ADR 049 (docs/decisions/ADR-049-DIRECTIVES-BOWLING-LINE-DEATH-YORKERS.md): the bowling-line (off stump) and
 * death-yorker standing orders in a new T20 exhibition (calibrated-t20-05). The player's side bowls first, sets both
 * orders from the keyboard, sees them in force, sees the off line applied to the first ball's plan and named in the
 * delivery inspector, and exports the match as LC_ARCHIVE_V16_T20_MOMENTS with its journal. The leg line
 * is not offered. No console error.
 */
test("ADR 049: off line and death yorkers, applied, explained and exported", async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on("console", (message) => { if (message.type() === "error") consoleErrors.push(message.text()); });
  page.on("pageerror", (error) => consoleErrors.push(String(error)));

  await page.goto("/#exhibition");
  await expect(page.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled({ timeout: 30_000 });
  await page.getByRole("button", { name: "Confirm XIs and start" }).click();
  const decision = page.locator("#decision");
  await expect(decision).toHaveAttribute("data-phase", "TOSS");
  // The side calling the toss is the player's own; make it bowl first, whichever way the coin falls.
  const playerSide = (await decision.getByRole("heading", { level: 2 }).textContent())!.replace(/: call the toss$/i, "");
  await decision.getByRole("button", { name: "Call heads" }).click();
  await expect(decision).toHaveAttribute("data-phase", "AWAITING_INNINGS", { timeout: 30_000 });
  const tossWinner = (await decision.getByRole("heading", { level: 2 }).textContent())!.replace(/ won the toss.*$/i, "");
  await decision.getByRole("button", { name: tossWinner.toLowerCase() === playerSide.toLowerCase() ? "Bowl first" : "Bat first" }).click();
  // Pick openers and the first bowler until play is ready. Read the phase only once the panel has settled: straight
  // after a pick the panel is still busy and shows the phase before the pick, so a phase read then can be the bowler
  // pick that is about to become READY, leaving no candidate to click (hosted Windows runs 47990736796, 48208186728).
  for (let n = 0; n < 6; n += 1) {
    await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
    const phase = await decision.getAttribute("data-phase");
    if (phase === "READY") break;
    expect(phase).toMatch(/^AWAITING_(BATTER|BOWLER)$/);
    await decision.locator("button[data-candidate]:enabled").first().click();
  }
  await expect(decision).toHaveAttribute("data-phase", "READY", { timeout: 30_000 });
  await expect(decision).toHaveAttribute("aria-busy", "false");

  const panel = page.getByTestId("standing-orders");
  await openMatchTab(page, "Tactics");
  await expect(panel).toBeVisible();
  const summary = panel.getByTestId("orders-editor").locator("summary");
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(panel.getByTestId("bowling-side-orders")).toBeVisible();
  const line = panel.getByTestId("line-select");
  // Only the off line is offered: the leg line measured clearly worse (ADR 049, A7).
  expect(await line.locator("option").evaluateAll((options) => options.map((o) => (o as HTMLOptionElement).value))).toEqual(["", "OFF"]);
  await line.focus();
  await line.selectOption("OFF");
  await panel.getByTestId("death-yorkers-select").selectOption("ALL");
  const apply = panel.getByTestId("orders-apply");
  await apply.focus();
  await page.keyboard.press("Enter");
  const active = panel.getByTestId("active-orders");
  await expect(active).toContainText("Every bowler: bowl the off-stump line", { timeout: 30_000 });
  await expect(active).toContainText("Pace bowlers, overs 16 to 20: every ball a yorker");

  // One ball: the off line is applied to the player's bowling plan before it.
  await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
  await decision.getByRole("button", { name: "Next delivery", exact: true }).click();
  await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
  await expect(panel.getByTestId("orders-applied").locator("li").first())
    .toContainText("Bowling plan: Bowling line: Line off stump (would have been stumps): Bowl the off-stump line", { timeout: 30_000 });

  await untilExplained(page, async () => {
    for (let n = 0; n < 20 && !(await decision.getByRole("button", { name: "Next delivery", exact: true }).isEnabled().catch(() => false)); n += 1) {
      await decision.locator("button[data-candidate]:enabled").first().click({ timeout: 2_000 }).catch(() => undefined);
      await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
    }
    await decision.getByRole("button", { name: "Next delivery", exact: true }).click();
    await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
  });
  // The inspector names the order behind the ball's plan.
  const why = page.getByTestId("why-button").first();
  await openMatchTab(page, "Commentary");
  await why.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Why did that happen?" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByTestId("inspector-check")).toContainText("this ball comes out exactly the same", { timeout: 30_000 });
  const orders = dialog.getByTestId("inspector-directives");
  await expect(orders).toContainText("your standing order (Bowling line)");
  await expect(orders).toContainText("Line off stump (would have been stumps): Bowl the off-stump line");
  await page.screenshot({ path: test.info().outputPath("inspector-bowling-line.png"), fullPage: false });
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  await openMatchTab(page, "Saves");
  // A new exhibition is captained by V9: its orders travel in LC_DIRECTIVE_JOURNAL_V5, which V16 holds with its moment.
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export current" }).click();
  const exported = (await (await download).path())!;
  const bytes = readFileSync(exported);
  expect(bytes.includes(Buffer.from("LC_ARCHIVE_V19_T20_REVIEWS"))).toBe(true);
  expect(bytes.includes(Buffer.from("directive-journal.json"))).toBe(true);
  const context = await page.context().browser()!.newContext();
  try {
    const imported = await context.newPage();
    await imported.goto("/#exhibition");
    await expect(imported.getByLabel("Import saved game")).toBeEnabled({ timeout: 30_000 });
    await imported.getByLabel("Import saved game").setInputFiles(exported);
    await expect(imported.locator("#decision")).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
    await expect(imported.getByRole("alert")).toHaveCount(0);
    await expect(imported.getByTestId("standing-orders").getByTestId("active-orders")).toContainText("Every bowler: bowl the off-stump line", { timeout: 30_000 });
  } finally {
    await context.close();
  }

  expect(consoleErrors).toEqual([]);
});
