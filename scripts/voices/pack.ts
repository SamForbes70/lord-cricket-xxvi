/**
 * Packs the recorded clips for the game: `npx tsx scripts/voices/pack.ts <clips dir>`. Needs ffmpeg with libopus.
 * Writes apps/web/src/voices: *.bin, index.json and packs.ts. See docs/pavilion/step13/SPOKEN_COMMENTARY.md.
 *
 * voices-N.bin is stored with the game for offline play: the clips that were stored before, and no others. Every newer clip
 * goes in voices-more-N.bin and is fetched when it is wanted.
 */
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { SPOKEN_POOL, renderColourLine, voiceKey, type ColourSpeech } from "../../packages/projections/dist/colour/projector.js";

/** The sound quality of every clip. Change it here and run this again; nothing else knows it. */
const BIT_RATE = "16k";

const run = promisify(execFile), clips = process.argv[2]!, out = "apps/web/src/voices", PACK_BYTES = 1_250_000;
const wanted = new Map<string, ColourSpeech>();
for (const lines of Object.values(SPOKEN_POOL)) for (const { line } of lines) for (const speech of renderColourLine(line, {})) {
  const key = voiceKey(speech), other = wanted.get(key);
  if (other && (other.text !== speech.text || other.speaker !== speech.speaker)) throw new Error(`Two speeches share ${key}`);
  wanted.set(key, speech);
}
const work = mkdtempSync(join(tmpdir(), "voices-")), jobs = [...wanted];
const wav = (s: ColourSpeech) => join(clips, `${createHash("sha256").update(`${s.speaker}:${s.text}`).digest("hex").slice(0, 12)}.wav`);
await Promise.all([0, 1, 2].map(async () => {
  for (let job = jobs.pop(); job; job = jobs.pop())
    await run("ffmpeg", ["-loglevel", "error", "-i", wav(job[1]), "-c:a", "libopus", "-b:a", BIT_RATE, "-application", "voip", "-frame_duration", "60", "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact", join(work, `${job[0]}.ogg`)]);
}));
const index: Record<string, number[]> = {};
// A clip already packed keeps its place and a new one goes last, so the files a player already has stay the same.
const at = join(out, "index.json"), old = existsSync(at) ? (JSON.parse(readFileSync(at, "utf8")) as typeof index) : {};
const kept = Object.keys(old).filter((key) => wanted.has(key)).sort((a, b) => old[a]![0]! - old[b]![0]! || old[a]![1]! - old[b]![1]!);
const before = existsSync(join(out, "packs.ts")) ? Number(/STORED_PACKS = (\d+)/.exec(readFileSync(join(out, "packs.ts"), "utf8"))![1]) : Infinity;
const isStored = (key: string) => old[key]![0]! < before;
const stored = kept.filter(isStored), more = [...new Set([...kept, ...wanted.keys()])].filter((key) => !stored.includes(key));
function fill(keys: readonly string[], first: number): Buffer[] {
  const packs: Buffer[][] = [];
  let size = Infinity;
  for (const key of keys) {
    const bytes = readFileSync(join(work, `${key}.ogg`));
    if (size + bytes.length > PACK_BYTES) { packs.push([]); size = 0; }
    index[key] = [first + packs.length - 1, size, bytes.length];
    packs.at(-1)!.push(bytes);
    size += bytes.length;
  }
  return packs.map((pack) => Buffer.concat(pack));
}
const storedPacks = fill(stored, 0), morePacks = fill(more, storedPacks.length);
const files: [string, Buffer][] = [...storedPacks.map((pack, at): [string, Buffer] => [`voices-${at}.bin`, pack]), ...morePacks.map((pack, at): [string, Buffer] => [`voices-more-${at}.bin`, pack])];
mkdirSync(out, { recursive: true });
for (const old of readdirSync(out)) if (/\.bin$|^index\.json$|^packs\.ts$/.test(old)) rmSync(join(out, old));
for (const [name, bytes] of files) writeFileSync(join(out, name), bytes);
writeFileSync(join(out, "index.json"), JSON.stringify(index));
writeFileSync(join(out, "packs.ts"), `/** Written by scripts/voices/pack.ts. */\n/** The first packs are stored with the game; clips in the rest are fetched one by one when wanted. */\nexport const STORED_PACKS = ${storedPacks.length};\nexport const PACK_URLS: readonly string[] = [\n${files.map(([name]) => `  new URL("./${name}", import.meta.url).href,`).join("\n")}\n];\n`);
rmSync(work, { recursive: true });
const total = (packs: Buffer[]) => packs.reduce((n, pack) => n + pack.length, 0);
console.log(`${BIT_RATE}: ${stored.length} clips stored with the game in ${storedPacks.length} packs, ${total(storedPacks)} bytes; ${more.length} fetched when wanted, from ${morePacks.length} packs, ${total(morePacks)} bytes`);
