/// <reference types="vite/client" />
/**
 * Fetching the commentators' recordings (docs/pavilion/step13/SPOKEN_COMMENTARY.md): some are stored with the game, the rest
 * are fetched one clip at a time and kept. What cannot be had is read and not heard, and no word already said changes.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Format } from "@lcxxvi/contracts";
import { SPOKEN_POOL, continueLivelyCommentary, lineKey, projectLivelyCommentary, renderColourLine, voiceKey } from "@lcxxvi/projections/colour";
import { contextFor, feedFor, playMatch } from "../helpers/lively-matches.js";

vi.mock("../../apps/web/src/voices/index.json?url", () => ({ default: "/assets/index.json" }));
vi.mock("../../apps/web/src/voices/packs.js", () => ({ STORED_PACKS: 1, PACK_URLS: ["/assets/voices-0.bin", "/assets/voices-more-0.bin"] }));

// Every other line of the pool is stored; the rest are to be fetched.
const lines = Object.values(SPOKEN_POOL).flat(), storedKeys = new Set(lines.filter((_, at) => at % 2 === 0).flatMap(({ line }) => renderColourLine(line, {}).map(voiceKey)));
const index: Record<string, [number, number, number]> = {}, sizes = [0, 0];
const clipOf = (key: string) => `OggS ${key} ${"x".repeat(key.charCodeAt(0) % 7)}`;
const packs = ["", ""];
for (const key of new Set(lines.flatMap(({ line }) => renderColourLine(line, {}).map(voiceKey)))) {
  const pack = storedKeys.has(key) ? 0 : 1, clip = clipOf(key);
  index[key] = [pack, sizes[pack]!, clip.length];
  packs[pack] += clip;
  sizes[pack]! += clip.length;
}
const storedLines = new Set(lines.filter(({ line }) => renderColourLine(line, {}).every((s) => storedKeys.has(voiceKey(s)))).map(({ line }) => lineKey(line)));
const fetchedLine = lines.find(({ line }) => renderColourLine(line, {}).every((s) => !storedKeys.has(voiceKey(s))))!, storedLine = lines.find(({ line }) => storedLines.has(lineKey(line)))!;
const speeches = (line: string) => renderColourLine(line, {});
const text = (clips: ArrayBuffer[] | null) => clips?.map((clip) => new TextDecoder().decode(clip)) ?? null;
const right = (line: string) => speeches(line).map((s) => clipOf(voiceKey(s)));

const settings = new Map<string, string>(), cached = new Map<string, Response>();
let asked: string[], away: boolean, whole: boolean, full: boolean;
beforeEach(() => {
  settings.clear(); cached.clear();
  asked = []; away = false; whole = false; full = false;
  vi.stubGlobal("localStorage", { getItem: (k: string) => settings.get(k) ?? null, setItem: (k: string, v: string) => { settings.set(k, v); } });
  vi.stubGlobal("caches", { open: () => Promise.resolve({
    keys: () => Promise.resolve([...cached.keys()].map((path) => ({ url: `http://game${path}` }))),
    delete: ({ url }: { url: string }) => Promise.resolve(cached.delete(new URL(url).pathname)),
    match: (name: string) => Promise.resolve(cached.get(name)?.clone()),
    put: (name: string, response: Response) => full ? Promise.reject(new Error("QuotaExceededError")) : Promise.resolve(void cached.set(name, response)),
  }) });
  vi.stubGlobal("fetch", (url: string, init?: { headers?: Record<string, string> }) => {
    const range = /^bytes=(\d+)-(\d+)$/.exec(init?.headers?.["Range"] ?? "");
    asked.push(url + (range ? "#part" : ""));
    if (url.endsWith(".json")) return Promise.resolve(new Response(JSON.stringify(index)));
    const pack = url.includes("more") ? 1 : 0;
    if (pack === 1 && away) return Promise.reject(new TypeError("Failed to fetch"));
    return Promise.resolve(range && !whole ? new Response(packs[pack]!.slice(Number(range[1]), Number(range[2]) + 1), { status: 206 }) : new Response(packs[pack]));
  });
});
/** A page of its own: the modules hold what has been fetched and the match on the screen. */
async function page() {
  vi.resetModules();
  return { ...(await import("../../apps/web/src/match/voice-clips.js")), ...(await import("../../apps/web/src/match/voices-at-hand.js")) };
}

describe("the clips", () => {
  it("come from the stored files whole, and from the others one at a time", async () => {
    const { clipsFor } = await page();
    expect(text(await clipsFor(speeches(storedLine.line)))).toEqual(right(storedLine.line));
    expect(asked).toEqual(["/assets/index.json", "/assets/voices-0.bin"]);
    expect(text(await clipsFor(speeches(fetchedLine.line)))).toEqual(right(fetchedLine.line));
    expect(asked.slice(2)).toEqual(speeches(fetchedLine.line).map(() => "/assets/voices-more-0.bin#part"));
  });
  it("are cut out of the whole file when the server sends that", async () => {
    whole = true;
    expect(text(await (await page()).clipsFor(speeches(fetchedLine.line)))).toEqual(right(fetchedLine.line));
  });
  it("are kept once heard, and heard again with no connection", async () => {
    await (await page()).clipsFor(speeches(fetchedLine.line));
    await vi.waitFor(() => expect(cached.size).toBe(new Set(right(fetchedLine.line)).size));
    away = true;
    expect(text(await (await page()).clipsFor(speeches(fetchedLine.line)))).toEqual(right(fetchedLine.line));
  });
  it("are heard all the same when there is no room to keep them, and those no longer in the index are thrown out", async () => {
    full = true;
    cached.set("/voices-kept/gone-1", new Response("OggS"));
    expect(text(await (await page()).clipsFor(speeches(fetchedLine.line)))).toEqual(right(fetchedLine.line));
    expect(cached.size).toBe(0);
  });
  it("cannot be had: nothing is heard, nothing fails, and the stored lines come first from the next ball on, until they can", async () => {
    const one = await page(), atHand = one.atHandFor("m", 7);
    away = true;
    expect(await one.clipsFor(speeches(fetchedLine.line))).toBeNull();
    expect(atHand.turns).toEqual([8]);
    expect(atHand.lines).toEqual(storedLines);
    // After a reload the match knows the same; another match does not.
    const two = await page();
    expect(two.atHandFor("m", 9)).toEqual(atHand);
    away = false;
    expect(await two.clipsFor(speeches(storedLine.line))).not.toBeNull();
    await vi.waitFor(() => expect(two.atHandFor("m", 9).turns).toEqual([8, 10]));
    expect(two.atHandFor("other", 1).turns).toEqual([]);
  });
});

describe.each(["T20", "ODI"] as Format[])("a %s match whose connection goes and comes back", (format) => {
  it("keeps every word already said, makes do with what is stored, and reads the same afterwards", () => {
    const match = playMatch(format, 0), feed = feedFor(match), context = { ...contextFor(match), spoken: true };
    const turns: number[] = [], atHand = { lines: storedLines, turns };
    const third = Math.floor(feed.length / 3), gone = feed[third]!.sequence, back = feed[2 * third]!.sequence;
    const always = projectLivelyCommentary(feed, context);
    let talk = continueLivelyCommentary(null, feed.slice(0, third), { ...context, atHand });
    const said = new Map(talk.exchanges);
    turns.push(gone);
    talk = continueLivelyCommentary(talk, feed.slice(0, 2 * third), { ...context, atHand });
    for (const [at, x] of said) expect(talk.exchanges.get(at)).toEqual(x);
    turns.push(back);
    talk = continueLivelyCommentary(talk, feed, { ...context, atHand });
    // Opened again, it is worked out from the start.
    expect(new Map(projectLivelyCommentary(feed, { ...context, atHand }))).toEqual(new Map(talk.exchanges));
    const between = (all: typeof always) => [...all.values()].filter((x) => x.sequence >= gone && x.sequence < back);
    const heard = (all: typeof always) => between(all).filter((x) => storedLines.has(x.lineKey)).length / between(all).length;
    expect(heard(talk.exchanges)).toBeGreaterThan(heard(always) + 0.15);
  }, 60_000);
});
