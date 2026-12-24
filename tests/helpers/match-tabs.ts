import { expect, type Page } from "@playwright/test";

export type MatchTabName = "Ground" | "Report" | "Tactics" | "Field" | "Scorecard" | "Commentary" | "Analysis" | "Settings" | "Saves";

/** Opens a tab of the one-screen match the way a player does, unless it is already open. */
export async function openMatchTab(page: Page, name: MatchTabName): Promise<void> {
  const tab = page.getByTestId("match-tabs").getByRole("tab", { name, exact: true });
  if ((await tab.getAttribute("aria-selected")) !== "true") await tab.click();
  await expect(tab).toHaveAttribute("aria-selected", "true");
}

/** Opens every tab the match has now, in order, for checks that read what is on screen: each tab hides the others. */
export async function inEveryMatchTab(page: Page, check: (name: MatchTabName) => Promise<void>): Promise<void> {
  const names = await page.getByTestId("match-tabs").getByRole("tab").evaluateAll((tabs) =>
    tabs.map((tab) => Array.from(tab.childNodes).filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent).join("").trim()));
  expect(names.length).toBeGreaterThanOrEqual(8);
  for (const name of names as MatchTabName[]) {
    await openMatchTab(page, name);
    await check(name);
  }
}
