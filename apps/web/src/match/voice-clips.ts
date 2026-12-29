/**
 * The commentators' recordings. scripts/voices/pack.ts makes them: a few files with many short clips in each, and an index
 * of where each clip is. A file is fetched the first time one of its clips is wanted.
 */
import indexUrl from "../voices/index.json?url";
import { PACK_URLS } from "../voices/packs.js";
import type { ColourExchange } from "./lively-talk.js";

/** Clip key to pack, first byte and length. */
type Index = Readonly<Record<string, readonly [pack: number, from: number, bytes: number]>>;

const once = <T>(load: () => Promise<T>): (() => Promise<T>) => {
  let kept: Promise<T> | null = null;
  // A failed fetch is forgotten, so the next exchange tries again.
  return () => (kept ??= load().catch((error: unknown) => { kept = null; throw error; }));
};
const get = async (url: string): Promise<Response> => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Voices: ${response.status}`);
  return response;
};
const index = once(async () => (await (await get(indexUrl)).json()) as Index);
const packs = PACK_URLS.map((url) => once(async () => (await get(url)).arrayBuffer()));

/** The recordings of these speeches, in order, or null when any of them was never recorded. */
export async function clipsFor(speeches: ColourExchange["speeches"]): Promise<ArrayBuffer[] | null> {
  const [known, { voiceKey }] = await Promise.all([index(), import("./lively-talk.js")]);
  const places = speeches.map((speech) => known[voiceKey(speech)]);
  if (places.some((place) => !place)) return null;
  return Promise.all(places.map(async (place) => (await packs[place![0]]!()).slice(place![1], place![1] + place![2])));
}
