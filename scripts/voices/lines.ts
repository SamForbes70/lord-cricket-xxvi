/**
 * Every speech the commentators say the same way each time, for recording: `npx tsx scripts/voices/lines.ts > lines.json`.
 * With `quirks` after it, those about the thirteen new cricketers too, which are recorded now and packed once a match uses them.
 * With `adult` after it, those for adults (owner request 23) and no others, which have not been recorded.
 */
import { QUIRK_LINES } from "../../packages/projections/dist/colour/pool-quirks.js";
import { ADULT_POOL, SPOKEN_POOL, renderColourLine } from "../../packages/projections/dist/colour/projector.js";
const speeches = new Map<string, { speaker: string; text: string }>();
for (const lines of Object.values(process.argv[2] === "adult" ? ADULT_POOL : SPOKEN_POOL)) for (const { line } of lines) for (const speech of renderColourLine(line, {})) speeches.set(`${speech.speaker}:${speech.text}`, speech);
if (process.argv[2] === "quirks") for (const { lines } of Object.values(QUIRK_LINES)) for (const line of lines.trim().split("\n")) for (const speech of renderColourLine(line, {})) speeches.set(`${speech.speaker}:${speech.text}`, speech);
console.log(JSON.stringify([...speeches.values()]));
