import { expect, test, type Page } from "@playwright/test";
import { playToTheEnd } from "./post-match-helpers.js";
import { inEveryMatchTab, openMatchTab } from "../helpers/match-tabs.js";

/**
 * Display text scan (pavilion/projection-text-cleanup): the main screens a player reads show no en or em dashes and no
 * stored enum spellings ("AWAITING_BOWLER", "GOOD", "STUMPS", "SYNTHETIC_ALPHA"). It reads the rendered text of a quick
 * match in progress (with the tactical assistant's tables open), the same match once complete (result, award,
 * post-match analysis and scorecard, every disclosure open) and the career home screen.
 *
 * Allowed on purpose, and only these:
 * - versioned identifiers of the form LC_..._V<n>, which the "Model and versions" notes and the career footer name so
 *   a report can be matched to a build (for example LC_POST_MATCH_ANALYSIS_V2, LC_T20_TACTICAL_CAPTAIN_V6);
 * - model identifiers in lower case (calibrated-t20-03, synthetic-alpha-01), which the scan does not match anyway;
 * - the result eyebrow "FULL TIME", which is written in capitals as a heading, not a stored length value.
 * The diagnostic and engineering pages are not scanned: they show stored identifiers by design.
 */
const VERSION_ID = /^LC_[A-Z0-9_]+_V\d+$/;
/** Text written in capitals on purpose, removed before the enum word check. */
const CAPITALS_ALLOWED = ["FULL TIME"];
/** Stored single-word values that must appear as words ("Good length", "Stumps", "Normal"). */
const ENUM_WORDS = ["YORKER", "FULL", "GOOD", "SHORT", "STUMPS", "CONSERVE", "NORMAL", "MAXIMUM", "ROTATE", "PROTECT", "COMPLETED", "READY", "TOSS"];

async function openEveryDisclosure(page: Page) {
  await page.locator("details:not([open])").evaluateAll((nodes) => {
    for (const node of nodes) (node as HTMLDetailsElement).open = true;
  });
}

/**
 * The text of every rendered text node, as written in the page rather than as styled: a heading in capitals by CSS
 * is not a stored enum, so innerText, which applies text-transform, is not used.
 */
async function renderedText(page: Page): Promise<string> {
  return page.evaluate(() => {
    const parts: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (!parent || parent.closest("script, style, template")) continue;
      if (parent.getClientRects().length === 0) continue;
      const value = node.nodeValue?.trim();
      if (value) parts.push(value);
    }
    return parts.join("\n");
  });
}

async function expectPlainText(page: Page, screen: string) {
  const text = CAPITALS_ALLOWED.reduce((all, allowed) => all.replaceAll(allowed, ""), await renderedText(page));
  const dashes = [...text.matchAll(/.{0,40}[\u2013\u2014].{0,40}/g)].map((m) => m[0].trim());
  const enumContext = [...text.matchAll(new RegExp(`.{0,40}\\b(${ENUM_WORDS.join("|")})\\b.{0,20}`, "g"))].map((m) => m[0].trim());
  const tokens = [...new Set([...text.matchAll(/\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/g)].map((m) => m[0]))];
  const enumTokens = tokens.filter((token) => !VERSION_ID.test(token));
  const enumWords = [...new Set([...text.matchAll(new RegExp(`\\b(${ENUM_WORDS.join("|")})\\b`, "g"))].map((m) => m[0]))];
  expect.soft(dashes, `${screen}: en or em dashes`).toEqual([]);
  expect.soft(enumTokens, `${screen}: ALL_CAPS_WITH_UNDERSCORE tokens`).toEqual([]);
  expect.soft(enumWords, `${screen}: stored enum words in capitals (${enumContext.join(" | ")})`).toEqual([]);
  // Guard against a scan of an empty page.
  expect(text.length, `${screen}: rendered text`).toBeGreaterThan(200);
}

test("match, post-match and career home text has no dashes or stored enum spellings", async ({ page }) => {
  test.setTimeout(420_000);
  await page.goto("/#title");
  await page.getByRole("button", { name: /Quick match/ }).click();
  await expect(page.getByTestId("scorestrip")).toBeVisible({ timeout: 60_000 });

  // Play the first innings out, then scan the chase in progress: phase, chase context and the first innings' spells.
  const decision = page.locator("#decision");
  let finished = false;
  for (let n = 0; n < 500; n += 1) {
    await expect(decision).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
    const phase = await decision.getAttribute("data-phase");
    const candidate = decision.locator("button[data-candidate]:enabled");
    if (phase === "TOSS") await decision.getByRole("button", { name: "Call heads" }).click({ timeout: 2_000 }).catch(() => undefined);
    else if (phase === "AWAITING_INNINGS") await decision.getByRole("button", { name: "Bat first" }).click({ timeout: 2_000 }).catch(() => undefined);
    else if ((await candidate.count()) > 0) await candidate.first().click({ timeout: 2_000 }).catch(() => undefined);
    else if (phase === "READY" && finished) break;
    else if (phase === "READY") {
      const finish = decision.getByRole("button", { name: "Finish innings", exact: true });
      if (await finish.isEnabled().catch(() => false)) await finish.click({ timeout: 2_000 }).then(() => { finished = true; }).catch(() => undefined);
      else await page.waitForTimeout(200);
    } else await page.waitForTimeout(200);
  }
  expect(finished).toBe(true);
  await openMatchTab(page, "Tactics");
  await expect(page.getByTestId("inmatch-tactical-assistant")).toBeVisible();
  await inEveryMatchTab(page, async (tab) => {
    await openEveryDisclosure(page);
    await expectPlainText(page, `match in progress, ${tab} tab`);
  });

  await playToTheEnd(page);
  await expect(page.getByTestId("post-match-analysis")).toBeVisible();
  await inEveryMatchTab(page, async (tab) => {
    await openEveryDisclosure(page);
    await expectPlainText(page, `completed match, ${tab} tab`);
  });

  await page.goto("/#career");
  await page.getByRole("button", { name: /Aster Harbour/i }).first().click();
  await expect(page.getByRole("navigation", { name: "Career navigation" })).toBeVisible({ timeout: 30_000 });
  await openEveryDisclosure(page);
  await expectPlainText(page, "career home");
});
