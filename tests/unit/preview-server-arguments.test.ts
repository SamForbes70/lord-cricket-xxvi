/** Checks the command line of the diagnostic Vite server wrapper (scripts/ui-preview-server.mjs). */
import { describe, it, expect } from "vitest";
import { previewServerArguments } from "../../scripts/preview-server-arguments.mjs";

describe("preview server wrapper arguments", () => {
  it("runs the same Vite commands the browser suites ran before", () => {
    // playwright.ui.config.ts: vite preview on 4180.
    expect(previewServerArguments([], {})).toEqual({ host: "127.0.0.1", port: 4180, dev: false,
      viteArgs: ["preview", "--config", "apps/web/vite.config.ts", "--host", "127.0.0.1", "--port", "4180", "--strictPort"] });
    // playwright.m4.config.ts: the development server on 4190.
    expect(previewServerArguments(["--dev", "--port=4190"], {}).viteArgs).toEqual(["--config", "apps/web/vite.config.ts", "--host", "127.0.0.1", "--port", "4190", "--strictPort"]);
    // playwright.m6g.portable.config.ts: vite preview on 4173.
    expect(previewServerArguments(["--port=4173"], { LCXXVI_PREVIEW_PORT: "4185" }).port).toBe(4173);
    // The capture scripts still choose a port through the environment.
    expect(previewServerArguments([], { LCXXVI_PREVIEW_PORT: "4185" }).port).toBe(4185);
  });
  it("rejects an unknown argument or an impossible port", () => {
    expect(() => previewServerArguments(["--host=0.0.0.0"], {})).toThrow("UNKNOWN_PREVIEW_SERVER_ARGUMENT");
    expect(() => previewServerArguments(["--port=70000"], {})).toThrow("PREVIEW_SERVER_PORT");
    expect(() => previewServerArguments([], { LCXXVI_PREVIEW_PORT: "x" })).toThrow("PREVIEW_SERVER_PORT");
  });
});
