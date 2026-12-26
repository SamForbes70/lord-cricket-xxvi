/**
 * Lively commentary (docs/pavilion/step13/LIVELY_COMMENTARY.md): the measurements and the reading copies.
 *   node --import tsx scripts/lively-commentary.ts measure            frequency, repeats and time, by format
 *   node --import tsx scripts/lively-commentary.ts read T20 3         one whole match as the panel shows it, oldest first
 */
import { feedFor, contextFor, playMatch } from "../tests/helpers/lively-matches.js";
import { COLOUR_POOL, SPEAKERS, LivelyCommentary, projectLivelyCommentary } from "@lcxxvi/projections/colour";
import type { Format } from "@lcxxvi/contracts";

const NOTES = new Set(["BATTING_PLAN_CHANGED", "BOWLING_PLAN_CHANGED", "FIELD_CHANGED"]);
const [mode, format = "T20", index = "0"] = process.argv.slice(2);

if (mode === "read") {
  const match = playMatch(format as Format, Number(index));
  const feed = feedFor(match);
  const talk = projectLivelyCommentary(feed, contextFor(match));
  for (const entry of feed) {
    if (!NOTES.has(entry.eventType)) console.log(entry.text);
    for (const speech of talk.get(entry.sequence)?.speeches ?? []) console.log(`      ${SPEAKERS[speech.speaker].name}: ${speech.text}`);
  }
} else {
  const lines = Object.values(COLOUR_POOL).flat();
  console.log(JSON.stringify({ sections: Object.keys(COLOUR_POOL).length, exchanges: lines.length, distinct: new Set(lines).size }));
  for (const [f, count] of [["T20", 30], ["ODI", 8], ["RED_BALL", 4]] as [Format, number][]) {
    let balls = 0, talks = 0, onBalls = 0, repeats = 0, colourMs = 0, feedMs = 0, stepMs = 0, steps = 0;
    const seen: Set<string>[] = [];
    const kinds: Record<string, number> = {};
    for (let i = 0; i < count; i += 1) {
      const match = playMatch(f, i);
      let t = performance.now();
      const feed = feedFor(match);
      feedMs += performance.now() - t;
      t = performance.now();
      const talk = projectLivelyCommentary(feed, contextFor(match));
      colourMs += performance.now() - t;
      const live = new LivelyCommentary(contextFor(match));
      t = performance.now();
      for (const e of feed) live.push(e);
      stepMs += performance.now() - t;
      steps += feed.length;
      const used = new Set<string>();
      for (const e of feed) {
        if (e.eventType === "DELIVERY_RECORDED") balls += 1;
        const x = talk.get(e.sequence);
        if (!x) continue;
        talks += 1;
        if (e.eventType === "DELIVERY_RECORDED") onBalls += 1;
        const kind = x.kind.startsWith("saga") ? "saga" : x.kind;
        kinds[kind] = (kinds[kind] ?? 0) + 1;
        if (used.has(x.lineId)) repeats += 1;
        used.add(x.lineId);
      }
      seen.push(used);
    }
    let shared = 0, pairs = 0;
    for (let i = 1; i < seen.length; i += 1) {
      shared += [...seen[i]!].filter((id) => seen[i - 1]!.has(id)).length / seen[i]!.size;
      pairs += 1;
    }
    console.log(JSON.stringify({
      format: f, matches: count, ballsPerExchange: +(balls / talks).toFixed(2), ballsPerBallExchange: +(balls / onBalls).toFixed(2), exchangesPerMatch: Math.round(talks / count),
      repeatsPerMatch: +(repeats / count).toFixed(2), sharedWithPreviousMatch: +(shared / Math.max(1, pairs)).toFixed(3),
      feedMs: +(feedMs / count).toFixed(1), colourWholeMatchMs: +(colourMs / count).toFixed(1), colourPerEntryMs: +(stepMs / steps).toFixed(4),
    }));
    console.log(JSON.stringify(Object.fromEntries(Object.entries(kinds).sort((a, b) => b[1] - a[1]).map(([k, n]) => [k, +(n / count).toFixed(1)]))));
  }
}
