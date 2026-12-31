import { defineConfig } from "@playwright/test";
import { chromiumLocalPortsArgs } from "./scripts/chromium-local-ports-args.mjs";
import { chromiumNetLogArgs } from "./scripts/chromium-netlog-args.mjs";
// Diagnostic for the intermittent hosted Windows net::ERR_CONNECTION_FAILED
// (docs/verification-pass07a/WINDOWS_CONNECTION_FAILED_2026-11-26.md): when the acceptance runner sets
// LCXXVI_CHROMIUM_NETLOG_DIR (hosted Windows only), Chromium writes a NetLog there. Unset, nothing changes.
const chromiumArgs = [...chromiumLocalPortsArgs(), ...chromiumNetLogArgs("career-worker")];
// Run only on an approved host where Playwright can launch its own browser and visit localhost.
export default defineConfig({
  testDir: "tests/m6g", timeout: 120_000, retries: 0, workers: 1,
  use: { baseURL: "http://127.0.0.1:4173", headless: true, viewport: { width: 1366, height: 768 } },
  projects: [
    { name: "chromium", use: { browserName: "chromium", ...(chromiumArgs.length ? { launchOptions: { args: chromiumArgs } } : {}) } },
    // As in playwright.ui.config.ts: Firefox test contexts do not install the offline copy, whose deletion when a
    // context closes holds the next context's storage (docs/pavilion/FIREFOX_CAREER_BOOT_STALL.md).
    { name: "firefox", use: { browserName: "firefox", serviceWorkers: "block" } },
  ],
  // The same `vite preview` as before, through the wrapper that can log the server's exit and liveness.
  webServer: { command: "node scripts/ui-preview-server.mjs --port=4173", url: "http://127.0.0.1:4173", reuseExistingServer: false },
  reporter: "list",
});
