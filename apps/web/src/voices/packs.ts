/** Written by scripts/voices/pack.ts. */
/** The first packs are stored with the game; clips in the rest are fetched one by one when wanted. */
export const STORED_PACKS = 8;
export const PACK_URLS: readonly string[] = [
  new URL("./voices-0.bin", import.meta.url).href,
  new URL("./voices-1.bin", import.meta.url).href,
  new URL("./voices-2.bin", import.meta.url).href,
  new URL("./voices-3.bin", import.meta.url).href,
  new URL("./voices-4.bin", import.meta.url).href,
  new URL("./voices-5.bin", import.meta.url).href,
  new URL("./voices-6.bin", import.meta.url).href,
  new URL("./voices-7.bin", import.meta.url).href,
];
