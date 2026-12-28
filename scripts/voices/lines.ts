/** Every speech the commentators say the same way each time, for recording: `npx tsx scripts/voices/lines.ts > lines.json`. */
import { SPOKEN_POOL, renderColourLine } from "../../packages/projections/dist/colour/projector.js";
const speeches = new Map<string, { speaker: string; text: string }>();
for (const lines of Object.values(SPOKEN_POOL)) for (const { line } of lines) for (const speech of renderColourLine(line, {})) speeches.set(`${speech.speaker}:${speech.text}`, speech);
console.log(JSON.stringify([...speeches.values()]));
