/**
 * Every speech the commentators say the same way each time, for recording: `npx tsx scripts/voices/lines.ts > lines.json`. With
 * `--brighton`, the Brighton Dads and Lads lines instead (owner request 22), with the redheads' surname where one is named: they are not recorded yet.
 */
import { BRIGHTON_POOL, SPOKEN_POOL, renderColourLine } from "../../packages/projections/dist/colour/projector.js";
const speeches = new Map<string, { speaker: string; text: string }>();
for (const lines of Object.values(process.argv.includes("--brighton") ? BRIGHTON_POOL : SPOKEN_POOL)) for (const { line } of lines) for (const speech of renderColourLine(line, { red: "Penwright" })) speeches.set(`${speech.speaker}:${speech.text}`, speech);
console.log(JSON.stringify([...speeches.values()]));
