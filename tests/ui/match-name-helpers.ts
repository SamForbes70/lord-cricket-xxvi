import { expect, type Page } from "@playwright/test";

/** Names found by trying them in order: the runner comes on after ball 14 of the first match and never in the second. Neither has an unusual moment. */
export const WITH = "57ea00000000000000000087", WITHOUT = "57ea00000000000000000000";
/** The same way: a hot air balloon lands after the fourth over of the first match, and the lights go out after the fourth over of the second. Neither has the runner. */
export const BALLOON = "57ea00000000000000000ec4", LIGHTS = "57ea000000000000000001b8";
/** And in a five-day match the sprinklers come on after the tenth over of the first innings. */
export const SPRINKLERS = "57ea00000000000000011c61";
/** And in a one-day match burnt toast stops play after the eighth over of the first innings. */
export const ODI_TOAST = "57ea00000000000000002e15";

/** Starts an exhibition match with this name. Its results are random as usual: only the name is given. The spec must block service workers, as for `dryStart`. */
export async function matchNamed(page: Page, token: string, format?: "ODI" | "RED_BALL") {
  await page.route(/\/assets\/match\.worker[^/]*\.js$/, async (route) => {
    const response = await route.fetch();
    const patch = `\n;{const real=crypto.getRandomValues.bind(crypto);crypto.getRandomValues=(a)=>{if(a instanceof Uint8Array&&a.length===12){a.set(${JSON.stringify(token)}.match(/../g).map((x)=>parseInt(x,16)));return a;}return real(a);};}\n`;
    await route.fulfill({ response, body: `${await response.text()}${patch}` });
  });
  await page.goto("/#exhibition");
  await expect(page.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled({ timeout: 30_000 });
  if (format) await page.getByLabel("Format", { exact: true }).selectOption(format);
  await page.getByRole("button", { name: "Confirm XIs and start" }).click();
  await page.getByRole("button", { name: "Call heads" }).click();
  await page.getByRole("button", { name: "Bat first" }).click();
}

/**
 * Bowls the next ball with the keyboard. A replay can open between the button taking the keyboard and the press: Enter
 * then skips the replay (or the umpire's film) and bowls nothing, as it should. Or a film opens as the button is given the keyboard and
 * `acceptReviews` skips it at once: the keyboard is then back on the heading, and the press reaches no button. Only in those cases, where
 * the press cannot have bowled, is it pressed again, once the replay has gone.
 */
export async function pressNextDelivery(page: Page): Promise<void> {
  const next = page.locator("#decision").getByRole("button", { name: "Next delivery", exact: true }), said = page.getByTestId("match-announcer"), scene = page.locator("[data-testid=scene], [data-testid=review-show]");
  const before = (await said.textContent()) ?? "";
  for (let tries = 0; tries < 3; tries += 1) {
    await next.focus();
    const press = await page.evaluateHandle(() => {
      const seen = { missed: false };
      // The scene takes the press for itself, and may already have gone by the time this hears of it.
      window.addEventListener("keydown", (e) => { seen.missed = e.defaultPrevented || document.querySelector("[data-testid=scene], [data-testid=review-show]") !== null || !(e.target as Element).closest("#decision button"); }, { capture: true, once: true });
      return seen;
    });
    await page.keyboard.press("Enter");
    if (!(await press.evaluate((seen) => seen.missed))) break;
    await expect(scene).toHaveCount(0);
  }
  await expect(said).not.toHaveText(before, { timeout: 30_000 });
}

/** Bowls ball by ball, for so many balls or until told to stop. The next ball ends a scene, so nothing is bowled once it has been called. */
export async function bowl(page: Page, most: number, stop: () => boolean = () => false): Promise<void> {
  const decision = page.locator("#decision"), next = decision.getByRole("button", { name: "Next delivery", exact: true });
  for (let balls = 0, step = 0; balls < most && step < most * 5; step += 1) {
    await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
    await page.waitForTimeout(400);
    if (stop()) return;
    if (!(await next.isEnabled({ timeout: 1_000 }).catch(() => false))) { await decision.locator("button:not([disabled])").first().click(); continue; }
    await pressNextDelivery(page);
    balls += 1;
  }
}
