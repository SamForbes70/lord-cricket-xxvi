import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { openMatchTab } from "../helpers/match-tabs.js";
import { expectNoIdentifiers } from "../helpers/plain-words.js";
import { acceptReviews, untilExplained } from "../helpers/accept-reviews.js";

test.beforeEach(({ page }) => acceptReviews(page));

/**
 * P1 item 3, stage 1: standing orders (docs/design/TACTICAL_DIRECTIVES.md, apps/web/src/match/StandingOrdersPanel.tsx).
 * The player sets orders from the tactics area, plays balls, sees the orders applied to their plans and named in the
 * delivery inspector ("Why?"), and finds them again after a reload. Keyboard opens the editor and applies it; nothing
 * animates with or without reduced motion; no console error.
 */

async function startToReady(page: Page) {
  await page.goto("/#exhibition");
  await expect(page.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled({ timeout: 30_000 });
  await page.getByRole("button", { name: "Confirm XIs and start" }).click();
  await expect(page.locator("#decision")).toHaveAttribute("data-phase", "TOSS");
  await page.getByRole("button", { name: "Call heads" }).click();
  await expect(page.locator("#decision")).toHaveAttribute("data-phase", "AWAITING_INNINGS", { timeout: 30_000 });
  await page.getByRole("button", { name: "Bat first" }).click();
  for (let pick = 0; pick < 3; pick++) {
    await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
    await page.locator("#decision button[data-candidate]:not([disabled])").first().click();
  }
  await expect(page.locator("#decision")).toHaveAttribute("data-phase", "READY", { timeout: 30_000 });
  await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false");
}

async function bowl(page: Page, balls: number) {
  const decision = page.locator("#decision");
  for (let ball = 0; ball < balls; ball += 1) {
    await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
    for (let n = 0; n < 20; n += 1) {
      if (await decision.getByRole("button", { name: "Next delivery", exact: true }).isEnabled().catch(() => false)) break;
      await decision.locator("button:not([disabled])").first().click();
      await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
    }
    await decision.getByRole("button", { name: "Next delivery", exact: true }).click();
  }
  await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
}

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`P1 standing orders: set, applied before each ball, shown in the inspector (${reducedMotion} motion)`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    const consoleErrors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") consoleErrors.push(message.text());
    });
    page.on("pageerror", (error) => consoleErrors.push(String(error)));

    await startToReady(page);
    const panel = page.getByTestId("standing-orders");
    await openMatchTab(page, "Tactics");
    await expect(panel).toBeVisible();
    await expect(panel.getByTestId("active-orders-empty")).toBeVisible();

    // Keyboard: open the editor from its summary.
    const summary = panel.getByTestId("orders-editor").locator("summary");
    await summary.focus();
    await page.keyboard.press("Enter");
    await expect(panel.getByTestId("orders-editor")).toHaveAttribute("open", "");

    // Every batter an Anchor (aggression 1 in the powerplay, where the plan by hand is 2), every bowler flat out
    // (maximum effort, where the plan by hand is normal): whichever side this match's toss put the player on, an order
    // changes the very next ball's plan.
    const tempo = panel.getByTestId("tempo-select");
    for (let n = 0; n < await tempo.count(); n += 1) await tempo.nth(n).selectOption("ANCHOR");
    const spells = panel.locator('select[aria-label^="Spell plan for"]');
    expect(await spells.count()).toBeGreaterThanOrEqual(5);
    for (let n = 0; n < await spells.count(); n += 1) await spells.nth(n).selectOption("FLAT_OUT");
    // See their strongest bowler off (-1): with Anchor's 1 that stays different from the hand plan of 2. (A target's +1
    // against the fifth bowler would bring an Anchor back to 2, the plan already in force, and nothing would change.)
    await panel.getByRole("combobox", { name: "See a bowler off" }).selectOption("STRONGEST");
    // A short ball on ball 1 from the first bowler: one an over, the compiler's cap.
    await panel.getByTestId("short-ball-select").first().selectOption("ONE");
    await panel.locator('select[aria-label$="short ball"]').first().selectOption("1");
    const apply = panel.getByTestId("orders-apply");
    await expect(apply).toBeEnabled();
    await apply.focus();
    await page.keyboard.press("Enter");
    await expect(panel.getByTestId("active-orders").locator("li").first()).toContainText(/Anchor|See off|spell/, { timeout: 30_000 });
    await expect(panel.getByTestId("active-orders")).toContainText("See off their strongest bowler: -1 aggression");
    await expect(panel.getByTestId("active-orders")).toContainText("spell maximum, maximum, maximum");
    await expect(panel.getByTestId("orders-apply")).toBeDisabled();

    await bowl(page, 2);
    const applied = panel.getByTestId("orders-applied");
    await expect(applied.locator("li").first()).toContainText(/Tempo: Aggression 1 \(would have been 2\)|See a bowler off: Aggression 0|Spell plan: Effort maximum \(would have been normal\)/, { timeout: 30_000 });
    // The panel defines no animation. With reduced motion nothing in it animates; without, only the shared controls'
    // short state transitions may run (from the site stylesheet), and none of them repeats.
    const running = await panel.evaluate((el) => el.getAnimations({ subtree: true }).map((a) => ({
      kind: a.constructor.name, iterations: (a.effect?.getComputedTiming().iterations ?? 1) as number })));
    if (reducedMotion === "reduce") expect(running).toEqual([]);
    else for (const a of running) { expect(a.kind).toBe("CSSTransition"); expect(Number.isFinite(a.iterations)).toBe(true); }
    await page.screenshot({ path: test.info().outputPath(`standing-orders-${reducedMotion}.png`), fullPage: false });
    await panel.screenshot({ path: test.info().outputPath(`standing-orders-panel-${reducedMotion}.png`) });

    await untilExplained(page, () => bowl(page, 1));
    // The inspector names the order behind the last ball's plan.
    const why = page.getByTestId("why-button").first();
    await openMatchTab(page, "Commentary");
    await why.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: "Why did that happen?" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByTestId("inspector-check")).toContainText("this ball comes out exactly the same", { timeout: 30_000 });
    const orders = dialog.getByTestId("inspector-directives");
    await expect(orders).toBeVisible();
    await expect(orders).toContainText(/your standing order \((Tempo|Spell plan)\)/);
    await expect(orders.locator("li[data-directive]").first()).toBeVisible();
    expect(await dialog.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
    await orders.scrollIntoViewIfNeeded();
    await page.screenshot({ path: test.info().outputPath(`inspector-orders-${reducedMotion}.png`), fullPage: false });
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    // The orders are saved with the match: after a reload they are still in force and still applied.
    await page.reload();
    await expect(page.locator("#decision")).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
    await expect(page.getByTestId("standing-orders").getByTestId("active-orders")).toContainText("See off their strongest bowler", { timeout: 30_000 });
    await openMatchTab(page, "Tactics");
    await expect(page.getByTestId("standing-orders").getByTestId("orders-applied").locator("li").first()).toBeVisible();

    await openMatchTab(page, "Saves");
    // ADR 043: with standing orders set, the export carries them in directive-journal.json. ADR 051: a new T20 exhibition
    // with the world's clubs is on calibrated-t20-05, and its computer side is captain V9: its orders travel only in
    // LC_ARCHIVE_V16_T20_MOMENTS (ADR 053). Importing it (in a fresh browser context) gives back the match
    // with its orders in force.
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export current" }).click();
    const exported = (await (await download).path())!;
    const manifest = await import("node:fs").then((fs) => fs.readFileSync(exported));
    expect(Buffer.from(manifest).includes(Buffer.from("LC_ARCHIVE_V19_T20_REVIEWS"))).toBe(true);
    expect(Buffer.from(manifest).includes(Buffer.from("directive-journal.json"))).toBe(true);
    const context = await page.context().browser()!.newContext();
    try {
      const imported = await context.newPage();
      await imported.goto("/#exhibition");
      await expect(imported.getByLabel("Import saved game")).toBeEnabled({ timeout: 30_000 });
      await imported.getByLabel("Import saved game").setInputFiles(exported);
      await expect(imported.locator("#decision")).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
      await expect(imported.getByRole("alert")).toHaveCount(0);
      await expect(imported.getByTestId("standing-orders").getByTestId("active-orders")).toContainText("See off their strongest bowler", { timeout: 30_000 });
    } finally {
      await context.close();
    }

    expect(consoleErrors).toEqual([]);
  });
}

/**
 * One-day standing orders, stage 1 (docs/design/ONE_DAY_STANDING_ORDERS.md): batting orders in a new one-day exhibition,
 * by the one-day phases, with the note that a set tempo stands until the last over; applied, explained, kept over a
 * reload, and exported in LC_ARCHIVE_V20_ODI_REVIEWS (ADR 052) with their journal. Before any order it has none.
 */
test("one-day standing orders: batting only, applied, explained, kept and exported", async ({ page, browser }) => {
  const consoleErrors: string[] = [];
  page.on("console", (message) => { if (message.type() === "error") consoleErrors.push(message.text()); });
  page.on("pageerror", (error) => consoleErrors.push(String(error)));
  const exportMatch = async (from: Page) => {
    await openMatchTab(from, "Saves");
    const download = from.waitForEvent("download");
    await from.getByRole("button", { name: "Export current" }).click();
    return (await (await download).path())!;
  };

  await page.goto("/#exhibition");
  await expect(page.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled({ timeout: 30_000 });
  await page.getByLabel("Format", { exact: true }).selectOption("ODI");
  await page.getByRole("button", { name: "Confirm XIs and start" }).click();
  const decision = page.locator("#decision");
  await expect(decision).toHaveAttribute("data-phase", "TOSS", { timeout: 60_000 });
  // The side calling the toss is the player's own; make it bat first, whichever way the coin falls.
  const playerSide = (await decision.getByRole("heading", { level: 2 }).textContent())!.replace(/: call the toss$/i, "");
  await decision.getByRole("button", { name: "Call heads" }).click();
  await expect(decision).toHaveAttribute("data-phase", "AWAITING_INNINGS", { timeout: 30_000 });
  const tossWinner = (await decision.getByRole("heading", { level: 2 }).textContent())!.replace(/ won the toss.*$/i, "");
  await decision.getByRole("button", { name: tossWinner.toLowerCase() === playerSide.toLowerCase() ? "Bat first" : "Bowl first" }).click();
  for (let n = 0; n < 6; n += 1) {
    await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
    const phase = await decision.getAttribute("data-phase");
    if (phase === "READY") break;
    expect(phase).toMatch(/^AWAITING_(BATTER|BOWLER)$/);
    await decision.locator("button[data-candidate]:enabled").first().click();
  }
  await expect(decision).toHaveAttribute("data-phase", "READY", { timeout: 30_000 });
  await expect(decision).toHaveAttribute("aria-busy", "false");
  const withoutOrders = await exportMatch(page);
  const before = readFileSync(withoutOrders);
  expect(before.includes("LC_ARCHIVE_V20_ODI_REVIEWS")).toBe(true);
  expect(before.includes("directive-journal.json")).toBe(false);

  const panel = page.getByTestId("standing-orders");
  await openMatchTab(page, "Tactics");
  await expect(panel.getByTestId("one-day-orders-note")).toContainText("A tempo you set stands until the last over, even in a chase or a collapse.");
  await panel.getByTestId("orders-editor").locator("summary").first().focus();
  await page.keyboard.press("Enter");
  // Batting orders only.
  await expect(panel.getByRole("group", { name: "Batting: each batter" })).toBeVisible();
  await expect(panel.getByRole("group", { name: "Bowling: each bowler" })).toHaveCount(0);
  await expect(panel.getByTestId("bowling-side-orders")).toHaveCount(0);
  // The full approved set, each order with its measured trade-off (docs/design/ONE_DAY_STANDING_ORDERS_BUILD.md).
  await expect(panel.getByTestId("order-trade-offs").getByRole("listitem")).toHaveCount(10);
  await expectNoIdentifiers(page, "one-day standing orders");
  const tempo = panel.getByTestId("tempo-select");
  expect(await tempo.first().locator("option").evaluateAll((options) => options.map((o) => (o as HTMLOptionElement).value))).toEqual(["", "ANCHOR", "FLOATER", "FINISHER", "CUSTOM"]);
  const strike = panel.locator('select[aria-label^="Strike for"]');
  expect(await strike.first().locator("option").evaluateAll((options) => options.map((o) => (o as HTMLOptionElement).value))).toEqual(["", "ROTATE", "PROTECT", "FARM"]);
  // Every batter an Anchor: aggression 1 in overs 1 to 10, where the hand plan is 2.
  for (let n = 0; n < await tempo.count(); n += 1) await tempo.nth(n).selectOption("ANCHOR");
  await strike.first().selectOption("ROTATE");
  await strike.nth(1).selectOption("PROTECT");
  await strike.nth(2).selectOption("FARM");
  await tempo.nth(5).selectOption("FINISHER");
  await tempo.nth(6).selectOption("CUSTOM");
  await panel.getByRole("combobox", { name: /^Overs 41 to 50$|Overs 41 to 50/ }).selectOption("4");
  await panel.getByTestId("target-select").selectOption("FIFTH");
  await panel.getByRole("combobox", { name: "See a bowler off" }).selectOption("STRONGEST");
  await panel.getByTestId("orders-apply").focus();
  await page.keyboard.press("Enter");
  await expect(panel.getByTestId("active-orders")).toContainText("Anchor (1, 2, 3); rotate the strike", { timeout: 30_000 });
  for (const line of ["Anchor (1, 2, 3); protect the wicket", "farm the strike", "Finisher (2, 3, 4)", "custom tempo (1, 2, 4)", "Target their fifth bowler: +1", "See off their strongest bowler: -1"])
    await expect(panel.getByTestId("active-orders")).toContainText(line);

  await bowl(page, 2);
  await expect(panel.getByTestId("orders-applied").locator("li").first())
    .toContainText(/Tempo: Aggression 1 \(would have been 2\): .*overs 1 to 10/, { timeout: 30_000 });
  await panel.screenshot({ path: test.info().outputPath("one-day-standing-orders.png") });

  await untilExplained(page, () => bowl(page, 1));
  await openMatchTab(page, "Commentary");
  await page.getByTestId("why-button").first().click();
  const dialog = page.getByRole("dialog", { name: "Why did that happen?" });
  await expect(dialog.getByTestId("inspector-check")).toContainText("this ball comes out exactly the same", { timeout: 30_000 });
  await expect(dialog.getByTestId("inspector-directives")).toContainText("your standing order (Tempo)");
  await expect(dialog.getByTestId("inspector-directives")).toHaveAttribute("data-rules", "LC_ODI_DIRECTIVE_COMPILER_V1");
  await expectNoIdentifiers(page, "the reasons for a one-day ball");
  await page.keyboard.press("Escape");

  await page.reload();
  await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
  await expect(page.getByTestId("standing-orders").getByTestId("active-orders")).toContainText("Anchor (1, 2, 3); rotate the strike", { timeout: 30_000 });

  const exported = await exportMatch(page);
  const bytes = readFileSync(exported);
  expect(bytes.includes("LC_ARCHIVE_V20_ODI_REVIEWS")).toBe(true);
  expect(bytes.includes("LC_DIRECTIVE_JOURNAL_V3")).toBe(true);
  const context = await browser.newContext();
  try {
    const imported = await context.newPage();
    await acceptReviews(imported);
    await imported.goto("/#exhibition");
    await expect(imported.getByLabel("Import saved game")).toBeEnabled({ timeout: 30_000 });
    await imported.getByLabel("Import saved game").setInputFiles(exported);
    await expect(imported.getByTestId("standing-orders").getByTestId("active-orders")).toContainText("Anchor (1, 2, 3); rotate the strike", { timeout: 30_000 });
    await expect(imported.getByRole("alert")).toHaveCount(0);

    // Owner decision 263: the file saved before any order was given has none after import, even with orders in the match
    // open before it, and is saved again without them.
    await openMatchTab(imported, "Saves");
    await imported.getByLabel("Import saved game").setInputFiles(withoutOrders);
    await expect(imported.getByTestId("standing-orders")).toHaveCount(0, { timeout: 30_000 });
    await expect(imported.locator("#decision")).toHaveAttribute("data-phase", "READY", { timeout: 30_000 });
    await bowl(imported, 1);
    const again = readFileSync(await exportMatch(imported));
    expect(again.includes("LC_ARCHIVE_V20_ODI_REVIEWS")).toBe(true);
    expect(again.includes("directive-journal.json")).toBe(false);
  } finally {
    await context.close();
  }
  expect(consoleErrors).toEqual([]);
});
