/**
 * Keeps Chromium's random local ports off in the browser tests on Windows
 * (docs/verification-pass07a/WINDOWS_CONNECTION_FAILED_2026-11-26.md, "The cause").
 *
 * With its feature TcpPortRandomizationWin, Chromium asks Windows for a random local port on each connection, and Windows
 * 11 and Server 2025 now and then refuse one with error 10055 however few ports are in use. The page then fails to load
 * a file from the test server beside it.
 *
 * Chromium obeys only the last --disable-features it is given, so an argument of our own would replace Playwright's
 * list. This one is Playwright's own list with the feature added, read from the installed version. If that version
 * already names it, or the platform is not Windows, there is nothing to pass and nothing changes.
 */
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const FEATURE = "TcpPortRandomizationWin", SWITCH = "--disable-features=";

/** The features Playwright itself turns off. It has no public name for them, so a version that moves them fails here, by name. */
export function playwrightDisabledFeatures() {
  const require = createRequire(import.meta.url);
  const core = dirname(createRequire(require.resolve("@playwright/test")).resolve("playwright-core/package.json"));
  const { chromiumSwitches } = require(join(core, "lib/server/chromium/chromiumSwitches.js"));
  const own = chromiumSwitches().filter((entry) => entry.startsWith(SWITCH));
  if (own.length !== 1) throw new Error(`PLAYWRIGHT_DISABLED_FEATURES:${own.length}`);
  return own[0].slice(SWITCH.length).split(",");
}

/** Launch arguments for one Chromium, on Windows only. */
export function chromiumLocalPortsArgs(platform = process.platform, features = platform === "win32" ? playwrightDisabledFeatures() : []) {
  return platform !== "win32" || features.includes(FEATURE) ? [] : [SWITCH + [...features, FEATURE].join(",")];
}
