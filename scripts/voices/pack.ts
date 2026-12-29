/**
 * Packs the recorded clips for the game: `npx tsx scripts/voices/pack.ts <clips dir>`. Needs ffmpeg with libopus.
 * Writes apps/web/src/voices: *.bin, index.json and packs.ts. See docs/pavilion/step13/SPOKEN_COMMENTARY.md.
 */
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { SPOKEN_POOL, renderColourLine, voiceKey, type ColourSpeech } from "../../packages/projections/dist/colour/projector.js";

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
    await run("ffmpeg", ["-loglevel", "error", "-i", wav(job[1]), "-c:a", "libopus", "-b:a", "22k", "-application", "voip", "-frame_duration", "60", "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact", join(work, `${job[0]}.ogg`)]);
}));
const packs: Buffer[][] = [[]], index: Record<string, number[]> = {};
let size = 0;
// A clip already packed keeps its place and a new one goes last, so the files a player already has stay the same.
const at = join(out, "index.json"), old = existsSync(at) ? (JSON.parse(readFileSync(at, "utf8")) as typeof index) : {};
const kept = Object.keys(old).filter((key) => wanted.has(key)).sort((a, b) => old[a]![0]! - old[b]![0]! || old[a]![1]! - old[b]![1]!);
for (const key of new Set([...kept, ...wanted.keys()])) {
  const bytes = readFileSync(join(work, `${key}.ogg`));
  if (size + bytes.length > PACK_BYTES) { packs.push([]); size = 0; }
  index[key] = [packs.length - 1, size, bytes.length];
  packs.at(-1)!.push(bytes);
  size += bytes.length;
}
mkdirSync(out, { recursive: true });
for (const old of readdirSync(out)) if (/\.bin$|^index\.json$|^packs\.ts$/.test(old)) rmSync(join(out, old));
packs.forEach((pack, at) => writeFileSync(join(out, `voices-${at}.bin`), Buffer.concat(pack)));
writeFileSync(join(out, "index.json"), JSON.stringify(index));
writeFileSync(join(out, "packs.ts"), `/** Written by scripts/voices/pack.ts. */\nexport const PACK_URLS: readonly string[] = [\n${packs.map((_, at) => `  new URL("./voices-${at}.bin", import.meta.url).href,`).join("\n")}\n];\n`);
rmSync(work, { recursive: true });
console.log(`${wanted.size} clips, ${packs.length} packs, ${packs.flat().reduce((n, b) => n + b.length, 0)} bytes`);
