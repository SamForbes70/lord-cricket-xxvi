import { defineConfig } from "@playwright/test";
import { chromiumLocalPortsArgs } from "./scripts/chromium-local-ports-args.mjs";
import { chromiumNetLogArgs } from "./scripts/chromium-netlog-args.mjs";
const executablePath = process.env.LCXXVI_CHROMIUM_PATH;
// Diagnostic for the intermittent hosted Windows net::ERR_CONNECTION_FAILED
// (docs/verification-pass07a/WINDOWS_CONNECTION_FAILED_2026-11-26.md): when the acceptance runner sets
// LCXXVI_CHROMIUM_NETLOG_DIR (hosted Windows only), Chromium writes a NetLog there. Unset, nothing changes.
const args = [...(executablePath ? ["--no-sandbox"] : []), ...chromiumLocalPortsArgs(), ...chromiumNetLogArgs("m4-worker")];
export default defineConfig({
  testDir: "./tests/m4",
  outputDir: "test-results-m4",
  timeout: 180000,
  expect: { timeout: 15000 },
  workers: 1,
  projects: [
    {
      name: "chromium-m4",
      use: {
        browserName: "chromium",
        ...(executablePath || args.length ? { launchOptions: { ...(executablePath ? { executablePath } : {}), args } } : {}),
      },
    },
  ],
  use: {
    baseURL: "http://127.0.0.1:4190",
    headless: true,
    viewport: { width: 1366, height: 768 },
    trace: "retain-on-failure",
  },
  webServer: {
    // The same Vite development server as before (`vite --config apps/web/vite.config.ts --host 127.0.0.1 --port 4190
    // --strictPort`), through the wrapper that can log the server's exit and liveness (LCXXVI_PREVIEW_SERVER_LOG).
    command: "node scripts/ui-preview-server.mjs --dev --port=4190",
    url: "http://127.0.0.1:4190",
    reuseExistingServer: false,
  },
  reporter: [
    ["list"],
    ["json", { outputFile: "docs/verification-pass09/m4-browser-results.json" }],
  ],
});
