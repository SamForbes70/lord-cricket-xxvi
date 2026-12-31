import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { SPOKEN_POOL, renderColourLine, voiceKey } from "../../packages/projections/dist/colour/projector.js";
// The server the Windows zip runs on; the zip holds every file of apps/web/dist (scripts/package-game.mjs).
import { startStaticServer } from "../../tools/windows/static-server.mjs";

// Spoken commentary from the game's own folder, as the Windows zip serves it: every line has a recording there, and this
// browser can play it (docs/pavilion/step13/SPOKEN_COMMENTARY.md).
const DIST = "apps/web/dist", PORT = 4197;

test("every line the commentators can say aloud is in the built game's folder, and plays", async ({ page }) => {
  test.setTimeout(300_000);
  const files = readdirSync(`${DIST}/assets`), wanted = new Set(Object.values(SPOKEN_POOL).flat().flatMap(({ line }) => renderColourLine(line, {}).map(voiceKey)));
  const numbered = (pattern: RegExp) => files.filter((name) => pattern.test(name)).sort((a, b) => Number(/-(\d+)-/.exec(a)![1]) - Number(/-(\d+)-/.exec(b)![1]));
  const stored = numbered(/^voices-\d+-.*\.bin$/), more = numbered(/^voices-more-\d+-.*\.bin$/), packs = [...stored, ...more];
  const index = JSON.parse(readFileSync(`${DIST}/assets/${files.find((name) => /^index-.*\.json$/.test(name))!}`, "utf8")) as Record<string, [number, number, number]>;
  expect([...wanted].filter((key) => !index[key])).toEqual([]);

  // Offline, the game has the stored recordings and not the rest.
  const { assets } = JSON.parse(readFileSync(`${DIST}/offline-manifest.json`, "utf8")) as { assets: string[] };
  expect(assets.filter((path) => path.endsWith(".bin")).sort()).toEqual(stored.map((name) => `/assets/${name}`).sort());

  const server = startStaticServer({ root: DIST, port: PORT });
  try {
    await expect.poll(async () => (await page.request.get(`http://127.0.0.1:${PORT}/`)).ok()).toBe(true);
    await page.goto(`http://127.0.0.1:${PORT}/offline-manifest.json`);
    let played = 0;
    for (const [at, name] of packs.entries()) {
      const places = [...wanted].map((key) => index[key]!).filter(([pack]) => pack === at).map(([, from, bytes]) => [from, bytes] as const);
      const result = await page.evaluate(async ({ url, places }) => {
        // Asked for as the game asks (voice-clips.ts): the server may send the part or the whole.
        const [first, length] = places[0]!, asked = await fetch(url, { headers: { Range: `bytes=${first}-${first + length - 1}` } });
        const whole = asked.status === 206 ? await (await fetch(url)).arrayBuffer() : await asked.arrayBuffer();
        const context = new OfflineAudioContext(1, 48_000, 48_000), silent: number[] = [];
        for (const [from, bytes] of places) if (!((await context.decodeAudioData(whole.slice(from, from + bytes))).duration > 0.2)) silent.push(from);
        return { ok: asked.ok, silent };
      }, { url: `/assets/${name}`, places });
      expect(result, name).toEqual({ ok: true, silent: [] });
      played += places.length;
    }
    expect(played).toBe(wanted.size);
  } finally {
    server.close();
  }
});
