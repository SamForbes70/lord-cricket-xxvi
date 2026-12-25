import { expect, test, type Page } from "@playwright/test";

// Stage 12 (docs/ROADMAP_AND_AI_GUIDE.md): Scenario Challenges start part-way through an engine-played match, the
// opponent is the tactical captain, and the result is scored once into personal bests kept apart from any career.

async function playToEnd(page: Page) {
  const decision = page.locator("#decision");
  for (let steps = 0; (await decision.getAttribute("data-phase")) !== "COMPLETE"; steps += 1) {
    expect(steps).toBeLessThan(400);
    await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
    const phase = await decision.getAttribute("data-phase");
    if (phase === "COMPLETE") break;
    const candidate = page.locator("button[data-candidate]:enabled").first();
    const finishOver = page.getByRole("button", { name: "Finish over", exact: true });
    // A routine pick (Pavilion B2) can make this choice between the count and the click; the loop then reads the new phase.
    if ((phase === "AWAITING_BATTER" || phase === "AWAITING_BOWLER") && (await candidate.count()) > 0) await candidate.click({ timeout: 2_000 }).catch(() => undefined);
    else if (phase === "READY" && (await finishOver.isEnabled().catch(() => false))) await finishOver.click();
    // Otherwise the tactical captain is choosing for its own side; give it a moment.
    else await page.waitForTimeout(200);
    await expect(page.getByRole("alert")).toHaveCount(0);
  }
}

test("Stage 12 scenario challenge starts at its checkpoint, plays to a result and records a personal best", async ({ page }) => {
  test.setTimeout(240_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));

  await page.goto("/#scenarios");
  const list = page.getByRole("list", { name: "Scenario challenges" });
  await expect(list.locator("> li")).toHaveCount(12, { timeout: 30_000 });
  await expect(page.getByTestId("scenario-engine-t20-death-overs-chase")).toHaveAttribute("data-engine", "calibrated-t20-03");
  // Rollout step 2: every T20 challenge, the tied ones too, is played on calibrated-t20-03; other formats are not.
  await expect(page.getByTestId("scenario-engine-t20-super-over-decider")).toHaveAttribute("data-engine", "calibrated-t20-03");
  // ADR 047: the one-day challenges are played on calibrated-odi-01 (tests/ui/rollout-odi-remaining.spec.ts).
  await expect(page.getByTestId("scenario-engine-odi-cup-final-chase")).toHaveAttribute("data-engine", "calibrated-odi-01");
  await expect(page.getByTestId("scenario-record-t20-death-overs-chase")).toHaveText("Not attempted yet.");
  // C8B (ADR 036): the calibrated T20 labels follow the measured win rate; two moved from Hard to Standard.
  for (const [id, label] of [["t20-death-overs-chase", "Standard"], ["t20-super-over-decider", "Standard"], ["t20-tail-end-chase", "Elite"], ["t20-defend-55", "Standard"], ["t20-defend-19", "Elite"], ["t20-six-to-defend", "Elite"]] as const) {
    await expect(page.getByTestId(`scenario-${id}`)).toHaveAttribute("data-difficulty", label.toUpperCase());
    await expect(page.getByTestId(`scenario-${id}`).locator(".scenario-difficulty")).toHaveText(label);
  }

  await page.getByRole("button", { name: "Play Death-overs chase" }).click();
  await expect(page).toHaveURL(/#exhibition$/);
  const banner = page.getByTestId("scenario-banner");
  await expect(banner).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId("scenario-objective")).toHaveText("Objective: Score 23 from the last 24 balls with 5 wickets in hand.");
  // Rollout step 2: this challenge is now LC_SCENARIO_CHALLENGE_V2 on calibrated-t20-03, from a new seed whose checkpoint
  // keeps the original's 23 needed from 24 balls with 5 wickets in hand.
  await expect(banner).toContainText("Northlight Ridge are 70 for 5 after 16 overs");
  await expect(page.getByTestId("scorestrip")).toHaveAttribute("data-match-engine", "calibrated-t20-03");
  // The player's opponent is the tactical captain, and the player cannot take it over.
  await expect(page.locator("#ai-opponent-select")).toHaveValue("team-06");
  await expect(page.locator("#ai-opponent-select")).toBeDisabled();
  await expect(page.getByTestId("ai-opponent-note")).toHaveText("In a scenario the opposition is always the computer captain.");
  await expect(page.locator("#decision")).not.toHaveAttribute("data-phase", "COMPLETE");

  await playToEnd(page);
  const outcome = page.getByTestId("scenario-outcome");
  await expect(outcome).toHaveText(/Challenge (completed|failed)\.$/, { timeout: 30_000 });
  const outcomeText = (await outcome.textContent())!;
  const completed = outcomeText.endsWith("Challenge completed.");

  // The result is durable: a reload shows the same scored outcome rather than scoring again.
  await page.reload();
  await expect(page.getByTestId("scenario-outcome")).toHaveText(outcomeText, { timeout: 60_000 });

  await page.getByRole("link", { name: "Back to scenarios" }).click();
  await expect(page.getByTestId("scenario-record-t20-death-overs-chase")).toContainText(
    `Attempts 1 · completed ${completed ? 1 : 0}`,
    { timeout: 30_000 },
  );
  await expect(page.getByTestId("scenario-record-t20-death-overs-chase")).toContainText(completed ? "last: Completed" : "last: Failed");
  await expect(page.getByTestId("scenario-record-t20-tail-end-chase")).toHaveText("Not attempted yet.");
  expect(pageErrors).toEqual([]);
});

test("Stage 12 red-ball scenario starts in the fourth innings and replaces an open exhibition", async ({ page }) => {
  test.setTimeout(180_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  // An ordinary exhibition is open first; the scenario replaces it on screen.
  await page.goto("/#exhibition");
  await expect(page.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled({ timeout: 30_000 });
  await page.getByRole("button", { name: "Confirm XIs and start" }).click();
  await expect(page.locator("#decision")).toHaveAttribute("data-phase", "TOSS", { timeout: 30_000 });

  await page.goto("/#scenarios");
  await page.getByRole("button", { name: "Play Bowl them out" }).click();
  await expect(page.getByTestId("scenario-objective")).toHaveText("Objective: Take 7 wickets before Larchwood score 63.", { timeout: 90_000 });
  await expect(page.locator("#ai-opponent-select")).toHaveValue("team-07");
  await expect(page.locator("#decision")).not.toHaveAttribute("data-phase", "COMPLETE");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.getByTestId("scenario-outcome")).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});

for (const challenge of [
  // Rollout step 2: the V2 (calibrated-t20-03) checkpoints of these two challenges.
  { title: "Death-overs chase", startingScore: "70/5", plan: "Attack the boundary" },
  { title: "Nineteen to defend", startingScore: "56/4", plan: "Hold the channel" },
]) {
  test(`Close finish: ${challenge.title} applies a captain's plan, reports the passage and replays the checkpoint`, async ({page}) => {
    test.setTimeout(180_000);
    await page.goto("/#scenarios");
    await page.getByRole("button", {name: "Play " + challenge.title, exact:true}).click();
    const panel = page.getByRole("region", {name:"Captain’s highlights"});
    await expect(page.getByTestId("scorestrip")).toContainText(challenge.startingScore);
    if (challenge.title === "Nineteen to defend") {
      await page.locator("button[data-candidate]:enabled").first().click();
    }
    // The match screen holds a plan clicked during the computer side's automatic step and applies it afterwards.
    // Before that fix a click could land on buttons disabled for the step and be lost (run 44839086294's trace showed
    // the button carrying `disabled` at the click). Should a click still be lost, click again, but only while no
    // passage has started, so a long passage is never followed by a second one.
    const planButton = panel.getByRole("button", {name:new RegExp(challenge.plan)});
    const started = panel.getByRole("button", {name:"Stop after this ball"}).or(panel.getByRole("status"));
    await expect(async () => {
      if ((await started.count()) === 0) await planButton.click({timeout: 2_000});
      await expect(started.first()).toBeVisible({timeout: 3_000});
    }).toPass({timeout: 30_000});
    // The report appears when the passage ends: up to two overs stepped at 150 ms each, plus worker time.
    await expect(panel.getByRole("status")).toContainText(new RegExp(challenge.plan + ".*from \\d+ balls?\\. Boundaries:"), {timeout: 60_000});
    await playToEnd(page);
    await expect(panel).toContainText("What would you try differently?");
    await panel.getByRole("button", {name:"Play again"}).click();
    await expect(page.getByTestId("scorestrip")).toContainText(challenge.startingScore);
    await expect(page.getByTestId("scenario-outcome")).toHaveCount(0);
    await expect(panel.getByRole("status")).toHaveCount(0);
  });
}

test("The captain can stop a passage, use manual controls and resume against a match-aware opponent", async ({page}) => {
  await page.goto("/#scenarios");
  await page.getByRole("button", {name:"Play Death-overs chase",exact:true}).click();
  const station = page.getByRole("region", {name:"Match pace"});
  await station.getByLabel("Opposition difficulty").selectOption("advanced");
  await station.getByRole("button", {name:/Attack the boundary/}).click();
  await station.getByRole("button", {name:"Stop after this ball"}).click();
  await expect(station.getByRole("status")).toContainText(/from \d+ balls?\./);
  await station.getByRole("button", {name:"Return to manual pace"}).click();
  await expect(station.getByRole("region", {name:"Captain’s highlights"})).toHaveCount(0);
  await station.getByRole("button", {name:"Play captain’s highlights"}).click();
  await station.getByRole("link", {name:"Choose delegated decisions"}).click();
  await expect(page.locator("#captain-delegation")).toHaveAttribute("open","");
  await expect(page.getByLabel("Team the computer captain helps")).not.toHaveValue(await page.getByLabel("Computer captain", { exact: true }).inputValue());
});
