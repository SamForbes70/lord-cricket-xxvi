import { expect, test } from "@playwright/test";

// Player Editor stage E2a (docs/pavilion/editor/STAGE_E2A_BUILD.md): open a player from the exhibition set-up's pencil,
// edit a rating and the name, undo and redo, save, reload, offer the set to an exhibition, then restore the player.
test("the player editor edits, saves, survives a reload and restores", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await page.goto("/#exhibition");
  const pencil = page.getByRole("link", { name: "Edit Ulen Elmcroft in the player editor" });
  await expect(pencil).toBeVisible({ timeout: 30_000 });
  await pencil.click();
  await expect(page).toHaveURL(/#player-editor$/);
  const detail = page.locator(".pe-detail");
  await expect(detail.getByRole("heading", { name: /Ulen Elmcroft/ })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("player-editor-mode")).toContainText("Mode: Realism");

  const defence = page.locator("#pe-T20-defence");
  const before = await defence.inputValue();
  // 75 keeps p001's defence within Realism's 37 points of its one-day (42) and red-ball (68) values.
  await defence.fill("75");
  await expect(defence).toHaveValue("75");
  await expect(detail.locator(".pe-marker")).toHaveText("Edited");
  await expect(detail.getByRole("table")).toContainText("T20 Defence");

  await page.getByRole("tab", { name: "Identity" }).click();
  const name = page.getByLabel("Display name");
  await name.fill("The Wall");
  await expect(detail.getByRole("heading", { name: /The Wall/ })).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(name).toHaveValue("Ulen Elmcroft");
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(name).toHaveValue("The Wall");

  // Height and weight can be typed one digit at a time, though "1" and "18" are out of range on their own.
  const height = page.getByLabel("Height (cm)");
  await height.pressSequentially("185");
  await expect(height).toHaveValue("185");
  const weight = page.getByLabel("Weight (kg)");
  await weight.pressSequentially("999");
  await weight.blur();
  await expect(page.locator(".pe-identity").getByRole("alert")).toHaveText("Not saved: type a whole number from 35 to 180.");
  await weight.fill("");
  await weight.pressSequentially("82");
  await expect(weight).toHaveValue("82");
  await expect(page.locator(".pe-identity").getByRole("alert")).toHaveCount(0);

  await page.getByLabel("Name of this set").fill("Spec set");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByTestId("player-editor-message")).toContainText('Saved "Spec set"');
  await expect(page.locator(".pe-dirty")).toHaveText("All changes saved");

  // At phone width the editor fits without sideways scrolling.
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.setViewportSize({ width: 1366, height: 768 });

  await page.reload();
  await expect(page.getByLabel("Edit set", { exact: true })).toHaveValue(/^es-[a-f0-9]{16}$/, { timeout: 30_000 });
  await page.getByLabel("Edited only").check();
  const rows = page.locator(".pe-players li");
  await expect(rows).toHaveCount(1);
  await rows.first().getByRole("button").click();
  await expect(detail.getByRole("heading", { name: /The Wall/ })).toBeVisible();
  await expect(page.locator("#pe-T20-defence")).toHaveValue("75");
  await page.getByRole("tab", { name: "Identity" }).click();
  await expect(page.getByLabel("Height (cm)")).toHaveValue("185");
  await expect(page.getByLabel("Weight (kg)")).toHaveValue("82");
  await page.getByRole("tab", { name: "Batting" }).click();

  // The exhibition set-up offers the saved set: ability edits play as an imported roster (owner item 182), or the names alone.
  await page.goto("/#exhibition");
  await page.getByLabel("Player edit set").selectOption({ label: "Spec set (Realism)" });
  await page.getByRole("button", { name: "Use player edits" }).click();
  await expect(page.getByTestId("edit-set-picker")).toContainText("plays as an imported roster");
  await page.getByRole("button", { name: "Use its names only" }).click();
  await expect(page.getByTestId("edit-set-note")).toContainText('Names from "Spec set" are ready');
  await expect(page.getByTestId("setup-squad").first()).toContainText("The Wall");

  await page.goto("/#player-editor");
  await page.getByLabel("Edited only").check();
  await page.locator(".pe-players li").first().getByRole("button").click();
  await page.getByRole("button", { name: "Restore this player" }).click();
  await expect(page.locator("#pe-T20-defence")).toHaveValue(before);
  // Restoring a player keeps identity text, so the height and weight are cleared by hand.
  await page.getByRole("tab", { name: "Identity" }).click();
  await page.getByLabel("Height (cm)").fill("");
  await page.getByLabel("Weight (kg)").fill("");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByTestId("player-editor-message")).toContainText("Saved");
  await page.reload();
  await expect(page.getByLabel("Edit set", { exact: true })).toHaveValue(/^es-/, { timeout: 30_000 });
  await page.getByLabel("Edited only").check();
  await expect(page.locator(".pe-players li")).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});
