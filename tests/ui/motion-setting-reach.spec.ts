import { expect, test, type Locator, type Page } from "@playwright/test";

// The Settings page's Reduced motion setting (motion-setting.ts) reaches the title screen, Scenarios, Tournaments and
// the Rain and player reviews screen as well as the career screens: with it on, and the system not asking for reduced
// motion, none of those screens fades in, and nothing on them has an animation or a transition. Before this change they
// followed only the system setting (CP13 remaining work).

type MotionReport = {
  /** Animations the browser holds for the screen and everything in it, running or not. */
  animations: number;
  /** The screen's own computed animation name. */
  rootAnimation: string;
  /** Elements in the screen whose computed animation or transition has a duration. */
  moving: string[];
  /** Buttons and links measured. */
  controls: number;
};

async function measure(screen: Locator): Promise<MotionReport> {
  return screen.evaluate((root) => {
    const seconds = (value: string) =>
      value.split(",").map((part) => {
        const text = part.trim();
        return text.endsWith("ms") ? Number.parseFloat(text) / 1000 : Number.parseFloat(text);
      });
    const moving: string[] = [];
    const elements = [root, ...Array.from(root.querySelectorAll("*"))];
    for (const element of elements) {
      for (const pseudo of [null, "::before", "::after"]) {
        const style = getComputedStyle(element, pseudo);
        const animated = style.animationName !== "none" && seconds(style.animationDuration).some((value) => value > 0);
        const transitioned = seconds(style.transitionDuration).some((value) => value > 0);
        if (animated || transitioned) {
          const name = element.getAttribute("data-testid") ?? element.className.toString().slice(0, 40);
          moving.push(`${element.tagName.toLowerCase()}${pseudo ?? ""} ${name}: ${animated ? style.animationName : style.transitionProperty}`);
        }
      }
    }
    return {
      animations: root.getAnimations({ subtree: true }).length,
      rootAnimation: getComputedStyle(root).animationName,
      moving,
      controls: root.querySelectorAll("button, a").length,
    };
  });
}

async function expectStill(screen: Locator, label: string) {
  await expect(screen).toBeVisible({ timeout: 30_000 });
  const report = await measure(screen);
  expect(report.controls, `${label}: controls measured`).toBeGreaterThan(0);
  expect(report.rootAnimation, `${label}: the screen's fade`).toBe("none");
  expect(report.moving, `${label}: elements with motion`).toEqual([]);
  expect(report.animations, `${label}: animations`).toBe(0);
}

/** Each screen the setting newly reaches, as the player opens it. */
const SCREENS: { label: string; hash: string; open: (page: Page) => Locator }[] = [
  { label: "title", hash: "#title", open: (page) => page.getByTestId("title-screen") },
  { label: "Scenarios", hash: "#scenarios", open: (page) => page.getByTestId("scenarios-screen") },
  { label: "Tournaments", hash: "#tournaments", open: (page) => page.getByTestId("tournaments-screen") },
  { label: "Rain and player reviews", hash: "#rain", open: (page) => page.getByTestId("rain-screen") },
];

test("the Settings page's Reduced motion stops the fades and transitions on the title, Scenarios, Tournaments and Rain", async ({ page }) => {
  test.setTimeout(240_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  // The system is not asking for reduced motion: only the game's own setting is on.
  await page.emulateMedia({ reducedMotion: "no-preference" });

  // Control: with the setting off, the title screen fades in and its buttons have transitions, so the measure sees motion.
  await page.goto("/#title");
  const title = page.getByTestId("title-screen");
  await expect(title).toBeVisible({ timeout: 30_000 });
  const before = await measure(title);
  expect(before.rootAnimation).toBe("fl-fade-in");
  expect(before.moving.length).toBeGreaterThan(0);

  // The player turns the setting on where it lives, the Settings page (no career needed).
  await page.goto("/#settings");
  const setting = page.getByRole("checkbox", { name: "Reduced motion" });
  await expect(setting).toBeVisible({ timeout: 30_000 });
  await expect(setting).not.toBeChecked();
  await setting.check();
  await expect(page.getByTestId("settings-screen")).toContainText(
    "Reduced motion applies to the career screens, the title screen, Scenarios, Tournaments and Rain and player reviews",
  );
  await expect.poll(() => page.evaluate(() => localStorage.getItem("lcxxvi-career-motion"))).toBe("reduced");

  for (const screen of SCREENS) {
    await page.goto(`/${screen.hash}`);
    await expectStill(screen.open(page), screen.label);
  }

  // The rain screen's match view too, once a match is started from it.
  await page.getByRole("button", { name: "Start match" }).click();
  await expect(page.getByRole("heading", { name: "T20 exhibition: rain" })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId("rain-controls")).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
  await expectStill(page.getByTestId("rain-screen"), "Rain match");

  // Moving between screens in the page (not a reload) keeps the setting.
  await page.getByRole("button", { name: "Back to rain matches" }).click();
  await expectStill(page.getByTestId("rain-screen"), "rain matches after the match");
  await page.getByRole("link", { name: "Title screen" }).click();
  await expectStill(page.getByTestId("title-screen"), "title after leaving the rain match");
  await page.getByRole("link", { name: /Scenarios/ }).first().click();
  await expectStill(page.getByTestId("scenarios-screen"), "Scenarios from the title");

  // Turning it off again brings the fade back.
  await page.goto("/#settings");
  await page.getByRole("checkbox", { name: "Reduced motion" }).uncheck();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("lcxxvi-career-motion"))).toBe("full");
  await page.goto("/#tournaments");
  await expect(page.getByTestId("tournaments-screen")).toBeVisible({ timeout: 30_000 });
  expect((await measure(page.getByTestId("tournaments-screen"))).rootAnimation).toBe("fl-fade-in");
  expect(pageErrors).toEqual([]);
});

test("the system's reduced motion request still stops the same screens with the game's setting off", async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const screen of SCREENS) {
    await page.goto(`/${screen.hash}`);
    const root = screen.open(page);
    await expect(root).toBeVisible({ timeout: 30_000 });
    // The game's setting is not on, so the class is absent: the stylesheets' own media rules do the work.
    await expect(root).not.toHaveClass(/reduced-motion/);
    const report = await measure(root);
    expect(report.rootAnimation, `${screen.label}: the screen's fade`).toBe("none");
    expect(report.animations, `${screen.label}: animations`).toBe(0);
  }
});
