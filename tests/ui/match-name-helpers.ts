import { expect, type Page } from "@playwright/test";

/** Names found by trying them in order: the runner comes on after ball 14 of the first match and never in the second. */
export const WITH = "57ea00000000000000000087", WITHOUT = "57ea00000000000000000000";

/** Starts an exhibition match with this name. Its results are random as usual: only the name is given. The spec must block service workers, as for `dryStart`. */
export async function matchNamed(page: Page, token: string) {
  await page.route(/\/assets\/match\.worker[^/]*\.js$/, async (route) => {
    const response = await route.fetch();
    const patch = `\n;{const real=crypto.getRandomValues.bind(crypto);crypto.getRandomValues=(a)=>{if(a instanceof Uint8Array&&a.length===12){a.set(${JSON.stringify(token)}.match(/../g).map((x)=>parseInt(x,16)));return a;}return real(a);};}\n`;
    await route.fulfill({ response, body: `${await response.text()}${patch}` });
  });
  await page.goto("/#exhibition");
  await expect(page.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled({ timeout: 30_000 });
  await page.getByRole("button", { name: "Confirm XIs and start" }).click();
  await page.getByRole("button", { name: "Call heads" }).click();
  await page.getByRole("button", { name: "Bat first" }).click();
}

/**
 * Bowls the next ball with the keyboard. A replay can open between the button taking the keyboard and the press: Enter
 * then skips the replay and bowls nothing, as it should. Only then is it pressed again, once the replay has gone.
 */
export async function pressNextDelivery(page: Page): Promise<void> {
  const next = page.locator("#decision").getByRole("button", { name: "Next delivery", exact: true }), said = page.getByTestId("match-announcer"), scene = page.getByTestId("scene");
  const before = (await said.textContent()) ?? "";
  for (let tries = 0; tries < 3; tries += 1) {
    await next.focus();
    const skips = await page.evaluateHandle(() => {
      const seen = { scene: false };
      // The scene takes the press for itself, and may already have gone by the time this hears of it.
      window.addEventListener("keydown", (e) => { seen.scene = e.defaultPrevented || document.querySelector("[data-testid=scene]") !== null; }, { capture: true, once: true });
      return seen;
    });
    await page.keyboard.press("Enter");
    if (!(await skips.evaluate((seen) => seen.scene))) break;
    await expect(scene).toHaveCount(0);
  }
  await expect(said).not.toHaveText(before, { timeout: 30_000 });
}
