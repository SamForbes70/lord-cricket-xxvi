import { defineConfig } from "@playwright/test";
// Stage 11C (docs/pavilion/step11/STAGE11B_WEBVIEW2_WINDOW.md): the WebView2 window smoke test. Windows only, run by
// the core leg of the hosted Windows CI after tools/windows/build-exe.ps1 builds LordPenwrightKCCricket2027.exe with the WebView2
// SDK. The test starts the EXE itself (no web server here) and connects to its window over the Chrome DevTools
// Protocol, so no browser is downloaded or launched by Playwright.
export default defineConfig({
  testDir: "./tests/webview2",
  outputDir: "test-results/webview2",
  timeout: 600_000,
  expect: { timeout: 30_000 },
  workers: 1,
  retries: 0,
  reporter: [["list"], ["json", { outputFile: "test-results/webview2/webview2-results.json" }]],
});
