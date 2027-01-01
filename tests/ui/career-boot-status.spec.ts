import { expect, test } from "@playwright/test";

/**
 * docs/pavilion/FIREFOX_CAREER_BOOT_STALL.md: the browser holds this page's storage (as Firefox does while it deletes
 * a closed test context's site data). The test holds every IndexedDB open until it releases them, and records any
 * local storage call made meanwhile: in Firefox such a call stops the whole page, with nothing drawn, for as long as
 * the browser holds its storage. The career screen must stay drawn, say what it is waiting for and for how long, offer
 * a reload after a while, and carry on once storage answers.
 */
test("the career screen says what it is waiting for while the browser holds its storage", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await page.addInitScript(() => {
    const w = window as unknown as {
      __lcHeldOpens: number;
      __lcStorageWhileHeld: string[];
      __lcReleaseStorage: () => void;
    };
    const realOpen = IDBFactory.prototype.open;
    let held = true;
    const waiting: Array<() => void> = [];
    w.__lcHeldOpens = 0;
    w.__lcStorageWhileHeld = [];
    w.__lcReleaseStorage = () => {
      held = false;
      for (const start of waiting.splice(0)) start();
    };
    IDBFactory.prototype.open = function (this: IDBFactory, ...args: [string, number?]) {
      if (!held) return realOpen.apply(this, args);
      w.__lcHeldOpens += 1;
      type Handler = ((event: Event) => void) | null;
      const stand = {
        onsuccess: null as Handler,
        onerror: null as Handler,
        onupgradeneeded: null as Handler,
        onblocked: null as Handler,
        real: null as IDBOpenDBRequest | null,
        get result() {
          return this.real!.result;
        },
        get error() {
          return this.real!.error;
        },
        get readyState() {
          return this.real ? this.real.readyState : "pending";
        },
        get transaction() {
          return this.real ? this.real.transaction : null;
        },
      };
      waiting.push(() => {
        const real = realOpen.apply(this, args);
        stand.real = real;
        real.onupgradeneeded = (event) => stand.onupgradeneeded?.(event);
        real.onsuccess = (event) => stand.onsuccess?.(event);
        real.onerror = (event) => stand.onerror?.(event);
        real.onblocked = (event) => stand.onblocked?.(event);
      });
      return stand as unknown as IDBOpenDBRequest;
    };
    for (const name of ["getItem", "setItem", "removeItem"] as const) {
      const real = Storage.prototype[name] as (...args: unknown[]) => unknown;
      (Storage.prototype as unknown as Record<string, unknown>)[name] = function (this: Storage, ...args: unknown[]) {
        if (held && this === window.localStorage) w.__lcStorageWhileHeld.push(`${name}(${String(args[0])})`);
        return real.apply(this, args);
      };
    }
  });
  await page.clock.install();
  await page.goto("/#career");

  // Drawn at once, with the plain loading line, while every IndexedDB open waits.
  await expect(page.getByText("Loading Lord Penwright KC Cricket 2027…")).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __lcHeldOpens: number }).__lcHeldOpens)).toBeGreaterThan(0);
  await expect(page.getByTestId("career-boot-step")).toHaveCount(0);

  await page.clock.runFor(4_000);
  await expect(page.getByTestId("career-boot-step")).toContainText("Waiting for this browser's saved game storage to open");
  await expect(page.getByTestId("career-boot-step")).toContainText("seconds so far");
  await expect(page.getByTestId("career-boot-slow")).toHaveCount(0);

  await page.clock.runFor(12_000);
  await expect(page.getByTestId("career-boot-slow")).toContainText("This is taking longer than it should");
  await expect(page.getByTestId("career-boot-slow")).toContainText("This screen changes nothing itself");
  await expect(page.getByRole("button", { name: "Reload" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Aster Harbour/i })).toHaveCount(0);

  // No local storage call while storage was held: in Firefox it would have stopped the page with nothing drawn.
  expect(await page.evaluate(() => (window as unknown as { __lcStorageWhileHeld: string[] }).__lcStorageWhileHeld)).toEqual([]);

  await page.evaluate(() => (window as unknown as { __lcReleaseStorage: () => void }).__lcReleaseStorage());
  await page.clock.runFor(1_000);
  await expect(page.getByRole("button", { name: /Aster Harbour/i })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("career-boot-status")).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});
