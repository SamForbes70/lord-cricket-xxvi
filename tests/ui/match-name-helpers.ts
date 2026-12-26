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
