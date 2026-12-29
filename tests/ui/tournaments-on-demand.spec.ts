import { expect, test } from "@playwright/test";

// The tournaments screen is a file of its own, fetched when it is first opened. It must arrive, fail and work offline as
// the career and rain screens do.
const isScreen = (url: string) => /\/assets\/TournamentsApp-[^/]+\.js$/.test(new URL(url).pathname);
const heading = { name: "Tournaments", level: 1 } as const;

test.describe("without the offline copy", () => {
  test.use({ serviceWorkers: "block" });

  test("it is fetched when first opened, takes the focus, and the back button returns to the title", async ({ page }) => {
    const asked: string[] = [];
    page.on("request", (r) => { if (isScreen(r.url())) asked.push(r.url()); });
    await page.goto("/#title");
    await expect(page.getByTestId("title-screen")).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(asked).toEqual([]);
    await page.locator('a[href="#tournaments"]').first().focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", heading)).toBeFocused();
    expect(asked).toHaveLength(1);
    await expect(page).toHaveTitle(/Tournaments/);
    await page.goBack();
    await expect(page.getByTestId("title-screen")).toBeVisible();
    await page.goForward();
    await expect(page.getByRole("heading", heading)).toBeVisible();
    expect(asked).toHaveLength(1);
  });

  test("if it cannot be fetched the screen says so and there is a way back", async ({ page }) => {
    await page.route((url) => isScreen(url.href), (route) => route.abort());
    await page.goto("/#tournaments");
    await expect(page.getByTestId("screen-failed")).toBeVisible();
    await expect(page.getByRole("button", { name: "Reload the page" })).toBeVisible();
    await page.goto("/#title");
    await expect(page.getByTestId("title-screen")).toBeVisible();
  });
});

test.describe("with the offline copy", () => {
  test.use({ serviceWorkers: "allow" });

  test("it opens for the first time with no network", async ({ context, page }) => {
    await page.goto("/#title");
    await page.waitForFunction(() => Boolean(window.__lcxxviOfflineCoordinator?.getState().offlineReady), undefined, { timeout: 30_000 });
    await page.reload();
    await page.waitForFunction(() => Boolean(navigator.serviceWorker?.controller), undefined, { timeout: 15_000 });
    await context.setOffline(true);
    try {
      await page.goto("/#tournaments");
      await expect(page.getByRole("heading", heading)).toBeVisible({ timeout: 30_000 });
    } finally {
      await context.setOffline(false);
    }
  });
});
