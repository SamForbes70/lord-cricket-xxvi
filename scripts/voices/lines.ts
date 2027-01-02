/**
 * Every speech the commentators say the same way each time, for recording: `npx tsx scripts/voices/lines.ts > lines.json`.
 * With `quirks` after it, those about the thirteen new cricketers too. With `--brighton`, the Brighton Dads and Lads lines
 * instead (owner request 22), once with each name the game gives a redhead.
 * With `adult`, those for adults (owner request 23) instead, and the older lines they change, as changed.
 */
import { QUIRK_LINES } from "../../packages/projections/dist/colour/pool-quirks.js";
import { ADULT_POOL, BRIGHTON_POOL, RECORDED_REDS, SPOKEN_POOL, adultLine, renderColourLine } from "../../packages/projections/dist/colour/projector.js";
const speeches = new Map<string, { speaker: string; text: string }>();
const add = (line: string) => { for (const red of RECORDED_REDS) for (const speech of renderColourLine(line, { red })) speeches.set(`${speech.speaker}:${speech.text}`, speech); };
for (const lines of Object.values(process.argv.includes("--brighton") ? BRIGHTON_POOL : process.argv.includes("adult") ? ADULT_POOL : SPOKEN_POOL)) for (const { line } of lines) add(line);
if (process.argv.includes("adult")) {
  const older = Object.values(SPOKEN_POOL).flat().map(({ line }) => line), recorded = new Set(older.flatMap((line) => line.split(" | ")));
  for (const line of older) if (adultLine(line) !== line) for (const part of adultLine(line).split(" | ")) if (!recorded.has(part)) add(part);
}
if (process.argv.includes("quirks")) for (const { lines } of Object.values(QUIRK_LINES)) for (const line of lines.trim().split("\n")) add(line);
console.log(JSON.stringify([...speeches.values()]));
