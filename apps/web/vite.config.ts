import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { defineConfig, type Plugin } from "vite";

function collectDistFiles(dir: string, rootDir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) found.push(...collectDistFiles(full, rootDir));
    else found.push("/" + relative(rootDir, full).replace(/\\/g, "/"));
  }
  return found.sort();
}

function offlineAssetsPlugin(): Plugin {
  return {
    name: "lcxxvi-offline-assets",
    closeBundle() {
      const outDir = join(process.cwd(), "apps/web/dist");
      // Vite resolves build.outDir relative to root ("apps/web") unless overridden.
      let targetDir = outDir;
      try {
        statSync(join(targetDir, "index.html"));
      } catch {
        targetDir = join(process.cwd(), "dist");
      }
      try {
        statSync(join(targetDir, "index.html"));
      } catch {
        return;
      }
      const files = collectDistFiles(targetDir, targetDir).filter(
        p => p !== "/sw.js" && p !== "/offline-manifest.json",
      );
      const hash = createHash("sha256");
      for (const f of files) {
        hash.update(f);
        hash.update(readFileSync(join(targetDir, f.slice(1))));
      }
      const buildId = hash.digest("hex").slice(0, 16);
      // Most of the commentators' recordings are fetched when they are wanted, not stored with the game
      // (docs/pavilion/step13/SPOKEN_COMMENTARY.md). They count towards the build id like every other file.
      const stored = files.filter(f => !/^\/assets\/voices-more-\d+-[^/]+\.bin$/.test(f));
      const manifest = {
        manifestVersion: "LC_OFFLINE_ASSET_MANIFEST_V1",
        buildId,
        supportedEngines: ["LC_T20_MATCH_V1", "LC_T20_MATCH_V4", "LC_T20_MATCH_V5", "LC_T20_MATCH_V6", "LC_ODI_MATCH_V1", "LC_ODI_MATCH_V2", "LC_RED5_MATCH_V1", "LC_RED5_MATCH_V2"],
        recoveryBuildPath: "/engineering.html",
        assets: ["/", ...stored],
      };
      writeFileSync(
        join(targetDir, "offline-manifest.json"),
        JSON.stringify(manifest, null, 2) + "\n",
      );
      // In the worker's fetch handler: caches.match() alone searches every retained cache, oldest first, so an older
      // build's page kept being served after an update and the player never got the new build
      // (docs/pavilion/STUCK_MATCH_AND_BREAK_GLASS.md). ignoreVary: each path is kept once, for every request, so a
      // server's Vary header (vite preview sends "Vary: Origin") must not hide the copy. These notes are here and not in
      // the worker because its comments are downloaded with the game. A request for part of a file goes straight to the
      // server: a cache cannot keep a part, and the page keeps those itself (src/match/voice-clips.ts). A file there is no
      // room to keep is still served.
      const swSource = `// Auto-generated deterministic offline shell for Lord Penwright KC Cricket 2027 (${buildId})
const CACHE_PREFIX = "lcxxvi-offline-";
const CACHE_NAME = CACHE_PREFIX + ${JSON.stringify(buildId)};
const MAX_RETAINED_ENGINE_CACHES = 2;
const PRECACHE_URLS = ${JSON.stringify(["/offline-manifest.json", ...manifest.assets])};

self.addEventListener("install", event => {
  // Never call skipWaiting() automatically: updates are offered outside active transactions.
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(PRECACHE_URLS))
  );
});

self.addEventListener("activate", event => {
  event.waitUntil((
    async () => {
      const keys = (await caches.keys()).filter(k => k.startsWith(CACHE_PREFIX)).sort();
      if (keys.length > MAX_RETAINED_ENGINE_CACHES) {
        const stale = keys.slice(0, keys.length - MAX_RETAINED_ENGINE_CACHES).filter(k => k !== CACHE_NAME);
        await Promise.all(stale.map(k => caches.delete(k)));
      }
      await self.clients.claim();
    }
  )());
});

self.addEventListener("message", event => {
  if (event.data && event.data.type === "LCXXVI_APPLY_SAFE_UPDATE") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || req.headers.has("range")) return;
  event.respondWith((
    async () => {
      // This build's own copy first; older retained copies are only an offline fallback.
      const own = await caches.open(CACHE_NAME);
      const options = { ignoreSearch: req.mode === "navigate", ignoreVary: true };
      const cached = await own.match(req, options);
      if (cached) return cached;
      try {
        const net = await fetch(req);
        if (net && net.ok && url.pathname.startsWith("/assets/")) {
          own.put(req, net.clone()).catch(() => undefined);
        }
        return net;
      } catch (err) {
        const older = await caches.match(req, options);
        if (older) return older;
        if (req.mode === "navigate") {
          const page = url.pathname === "/engineering.html" ? "/engineering.html" : "/index.html";
          const fallback = (await own.match(page, options)) ?? (await caches.match(page, options));
          if (fallback) return fallback;
        }
        throw err;
      }
    }
  )());
});
`;
      writeFileSync(join(targetDir, "sw.js"), swSource);
    },
  };
}

/**
 * The game's packages are entered through one file each, so without this every module of a package went into every worker,
 * used or not (ADR 052). A module nobody imports a name from does nothing when it loads, except the one that sets zod up for
 * the page's security policy, which stays with the two files that load it. A module that is used keeps all of its own checks,
 * the model registry's hashes among them.
 */
const PACKAGE_MODULE = /\/packages\/[a-z]+\/dist\//, SETS_UP = /\/packages\/contracts\/dist\/(index|core|zod-browser-csp)\.js$/;
const unusedLeftOut = (which: RegExp) => ({ treeshake: { moduleSideEffects: (id: string) => !which.test(id) || !PACKAGE_MODULE.test(id) || SETS_UP.test(id) } });

export default defineConfig({
  root: "apps/web",
  plugins: [offlineAssetsPlugin()],
  // Stage 7A.0 (owner decision 62 of 7 December 2026): the three-tier career's worker loads its export and import code
  // on demand, which needs ES module workers (an IIFE worker cannot be split). Every worker is already created with
  // `type: "module"`.
  worker: { format: "es", rollupOptions: unusedLeftOut(PACKAGE_MODULE) },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      // The page itself: only the three-tier modules, which its worker runs. The rest would only move between the page's files.
      ...unusedLeftOut(/\/dist\/tiered/),
      input: {
        main: "apps/web/index.html",
        engineering: "apps/web/engineering.html",
      },
    },
  },
  server: { host: "127.0.0.1" },
});
