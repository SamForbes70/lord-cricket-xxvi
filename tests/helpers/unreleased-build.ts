import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { build, preview } from "vite";

const ROOT = resolve(import.meta.dirname, "../..");
/** The one place the way in exists in built code: the option the match worker passes only in the test build. */
export const wayInFiles = (dist: string): string[] =>
  (readdirSync(join(dist, "assets")) as string[]).filter((file) => file.endsWith(".js") && /playInstead\s*:/.test(readFileSync(join(dist, "assets", file), "utf8")));

/**
 * Builds the page as `vite.config.ts` does, but with `UNRELEASED_BUILD` true (apps/web/src/match/unreleased-build.ts), into a
 * temporary folder, and serves it from this process. The game's own build, its configuration and its folder are not touched, and
 * the offline copy is left out. Run `npx tsc -b` first, as for every browser test.
 */
export async function serveUnreleasedBuild(): Promise<{ url: string; dist: string; close: () => Promise<void> }> {
  const dist = mkdtempSync(join(tmpdir(), "lcxxvi-unreleased-"));
  const shared = { configFile: false, root: join(ROOT, "apps/web"), logLevel: "warn" } as const;
  await build({ ...shared, define: { __LCXXVI_UNRELEASED_BUILD__: "true" }, worker: { format: "es" }, build: { outDir: dist, emptyOutDir: true } });
  const server = await preview({ ...shared, build: { outDir: dist }, preview: { host: "127.0.0.1", port: 0 } });
  const { port } = server.httpServer.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`, dist,
    close: async () => {
      await new Promise<void>((done) => { server.httpServer.close(() => done()); (server.httpServer as { closeAllConnections?: () => void }).closeAllConnections?.(); });
      rmSync(dist, { recursive: true, force: true });
    },
  };
}
