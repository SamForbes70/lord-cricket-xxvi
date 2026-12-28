/** How much of a match is heard, and which sections run out of recorded lines: `npx tsx scripts/voices/measure.ts`. */
import type { Format } from "@lcxxvi/contracts";
import { projectLivelyCommentary, renderColourLine, SPOKEN_POOL, voiceKey } from "../../packages/projections/dist/colour/projector.js";
import { contextFor, feedFor, playMatch } from "../../tests/helpers/lively-matches.js";
const known = new Set(Object.values(SPOKEN_POOL).flat().flatMap(({ line }) => renderColourLine(line, {}).map(voiceKey)));
for (const [format, count] of [["T20", 12], ["ODI", 4], ["RED_BALL", 2]] as [Format, number][]) {
  let all = 0, heard = 0, words = 0, moments = 0, momentsHeard = 0;
  const silent: Record<string, number> = {};
  for (let i = 0; i < count; i += 1) {
    const match = playMatch(format, i);
    for (const x of projectLivelyCommentary(feedFor(match), { ...contextFor(match), spoken: true }).values()) {
      const said = x.speeches.every((speech) => known.has(voiceKey(speech)));
      all += 1; if (x.weight === "MOMENT") moments += 1;
      if (said) { heard += 1; words += x.speeches.reduce((n, s) => n + s.text.split(" ").length, 0); if (x.weight === "MOMENT") momentsHeard += 1; }
      else silent[x.kind] = (silent[x.kind] ?? 0) + 1;
    }
  }
  console.log(format, "exchanges a match", Math.round(all / count), "heard", `${Math.round(100 * heard / all)}%`, "moments heard", `${Math.round(100 * momentsHeard / moments)}%`, "minutes of talk", (words / 184 / count).toFixed(1), JSON.stringify(Object.fromEntries(Object.entries(silent).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, n]) => [k, +(n / count).toFixed(1)]))));
}
