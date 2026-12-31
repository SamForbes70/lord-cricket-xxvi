/**
 * The commentators' recordings. scripts/voices/pack.ts makes them: files with many short clips in each, and an index of where
 * each clip is. The first files are stored with the game for offline play and are fetched whole. From the others only the
 * clip that is wanted is fetched, and it is kept in the browser once it has been, if there is room.
 */
import indexUrl from "../voices/index.json?url";
import { PACK_URLS, STORED_PACKS } from "../voices/packs.js";
import type { ColourExchange } from "./lively-talk.js";
import { makingDo, voicesBack, voicesLost } from "./voices-at-hand.js";

type Place = readonly [pack: number, from: number, bytes: number];
/** Clip key to pack, first byte and length. */
type Index = Readonly<Record<string, Place>>;

/** Cleared by "Reset game data" (reset-game-data.ts). Not named like the offline copies, which the service worker clears out. */
const KEPT = "lcxxvi-voices-kept";
/** Room always left for saved matches and careers, which share the browser's allowance. */
const ROOM_LEFT = 100_000_000;
/** The clip's length is in its name, so a line recorded again or packed at another quality is fetched again. */
const keptAs = (key: string, place: Place): string => `/voices-kept/${key}-${place[2]}`;

const once = <T>(load: () => Promise<T>): (() => Promise<T>) => {
  let kept: Promise<T> | null = null;
  // A failed fetch is forgotten, so the next exchange tries again.
  return () => (kept ??= load().catch((error: unknown) => { kept = null; throw error; }));
};
const get = async (url: string, headers: Record<string, string> = {}): Promise<Response> => {
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error(`Voices: ${response.status}`);
  return response;
};
const index = once(async () => (await (await get(indexUrl)).json()) as Index);
const packs = PACK_URLS.map((url) => once(async () => (await get(url)).arrayBuffer()));

/** The browser's store of clips, or null where it has none. Clips no longer in the index are thrown out first. */
const store = once(async (): Promise<Cache | null> => {
  try {
    const cache = await caches.open(KEPT), known = await index();
    const current = new Set(Object.entries(known).map(([key, place]) => keptAs(key, place)));
    for (const request of await cache.keys()) if (!current.has(new URL(request.url).pathname)) await cache.delete(request);
    return cache;
  } catch {
    return null;
  }
});
async function keep(name: string, clip: ArrayBuffer): Promise<void> {
  try {
    const { usage = 0, quota = Infinity } = (await navigator.storage?.estimate?.()) ?? {};
    if (quota - usage > ROOM_LEFT) await (await store())?.put(name, new Response(clip));
  } catch {
    /* no room: it is fetched again next time */
  }
}

const isClip = (bytes: ArrayBuffer, length: number): boolean =>
  bytes.byteLength === length && String.fromCharCode(...new Uint8Array(bytes, 0, 4)) === "OggS";
/** Part of a pack. A server that knows nothing of parts sends it whole, and the clip is cut out here. */
async function part([pack, from, length]: Place): Promise<ArrayBuffer> {
  const response = await get(PACK_URLS[pack]!, { Range: `bytes=${from}-${from + length - 1}` });
  const bytes = await response.arrayBuffer(), clip = response.status === 206 ? bytes : bytes.slice(from, from + length);
  if (!isClip(clip, length)) throw new Error("Voices: not the clip that was asked for");
  return clip;
}
async function clip(key: string, place: Place): Promise<ArrayBuffer> {
  if (place[0] < STORED_PACKS) return (await packs[place[0]]!()).slice(place[1], place[1] + place[2]);
  const name = keptAs(key, place), kept = await (await store())?.match(name).then((found) => found?.arrayBuffer(), () => undefined);
  if (kept && isClip(kept, place[2])) return kept;
  const fetched = await part(place);
  void keep(name, fetched.slice(0));
  voicesBack();
  return fetched;
}

/** Every line that can be heard without fetching anything. */
async function storedLines(): Promise<string[]> {
  const [known, { SPOKEN_POOL, lineKey, renderColourLine, voiceKey }] = await Promise.all([index(), import("./lively-talk.js")]);
  return Object.values(SPOKEN_POOL).flat().filter(({ line }) => renderColourLine(line, {}).every((speech) => (known[voiceKey(speech)]?.[0] ?? Infinity) < STORED_PACKS)).map(({ line }) => lineKey(line));
}
/** Asks for one small clip, to find out whether they can be fetched again. */
async function tryAgain(): Promise<void> {
  const place = Object.values(await index()).find(([pack]) => pack >= STORED_PACKS);
  if (place) await part(place).then(voicesBack);
}

/** The recordings of these speeches, in order, or null when any of them was never recorded or cannot be had just now. */
export async function clipsFor(speeches: ColourExchange["speeches"]): Promise<ArrayBuffer[] | null> {
  try {
    const [known, { voiceKey }] = await Promise.all([index(), import("./lively-talk.js")]);
    const keys = speeches.map(voiceKey), places = keys.map((key) => known[key]);
    if (places.some((place) => !place)) return null;
    const clips = await Promise.all(places.map((place, at) => clip(keys[at]!, place!)));
    if (makingDo()) void tryAgain().catch(() => undefined);
    return clips;
  } catch {
    // The words are on the screen. From the next ball on, the commentators choose what can be heard.
    await storedLines().then(voicesLost, () => undefined);
    return null;
  }
}
