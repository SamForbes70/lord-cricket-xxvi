import { expect, type Page } from "@playwright/test";

export type MatchTabName = "Ground" | "Report" | "Tactics" | "Field" | "Scorecard" | "Commentary" | "Analysis" | "Settings" | "Saves";

/** Opens a tab of the one-screen match the way a player does, unless it is already open. */
export async function openMatchTab(page: Page, name: MatchTabName): Promise<void> {
  const tab = page.getByTestId("match-tabs").getByRole("tab", { name, exact: true });
  if ((await tab.getAttribute("aria-selected")) !== "true") await tab.click();
  await expect(tab).toHaveAttribute("aria-selected", "true");
}
