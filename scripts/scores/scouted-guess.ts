/**
 * Owner item 414: how close the best guess of a scouted score comes to the true score, and whether the middle of a
 * range gives the true rating away. Read only; run with `npx tsx scripts/scores/scouted-guess.ts`.
 *
 * Every player of the shipped three-tier world is scouted 20 times at each width a club can have, by the game's own
 * range rule, and the guess is worked out from the ratings line alone, as the page does. It is compared with two other
 * guesses: the score at the middle of each rating's range, and 52, the middle player, for everybody.
 */
import { SCOUTED_RATINGS, placeScoutedRange, trueScoutedRatings } from "@lcxxvi/simulation/tiered";
import { playerScore, scoreOf, scoreOfLine } from "../../apps/web/src/world/player-score.js";
import { ratingsText } from "../../apps/web/src/tiered/tiered-views.js";
import { tieredWorld } from "./populations.js";

let x = 0x9e3779b9;
/** A fixed xorshift stream: the same figures on every run. */
const draw = () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return x >>> 0; };
const share = (n: number, of: number) => `${((100 * n) / of).toFixed(1)}%`;

for (const [label, width] of [["Basic, unseen", 20], ["Good, unseen", 14], ["Elite, unseen, or Basic at its narrowest", 8], ["Elite at its narrowest", 4], ["Elite target at its narrowest", 2]] as const) {
  let n = 0, miss = 0, exact = 0, near = 0, spread = 0, ratingMiss = 0, ratingExact = 0, ratings = 0, outside = 0, below = 0, above = 0, middles = 0, same = 0;
  for (const p of tieredWorld.players) for (let i = 0; i < 20; i += 1) {
    const truth = trueScoutedRatings(p);
    const seen = Object.fromEntries(SCOUTED_RATINGS.map((r) => [r, placeScoutedRange(null, truth[r], width, draw())])) as Parameters<typeof ratingsText>[0]["ratings"];
    for (const r of SCOUTED_RATINGS) {
      const off = truth[r] - seen[r][0];
      ratings += 1; ratingMiss += Math.abs(off - width / 2); if (off === width / 2) ratingExact += 1;
      if (off < width / 2) below += 1; else if (off > width / 2) above += 1;
    }
    const s = scoreOfLine(p.role, ratingsText({ exact: false, ratings: seen }));
    if (s === null || typeof s === "number") throw new Error("not a scouted score");
    const t = playerScore(p);
    n += 1; miss += Math.abs(s.guess - t); spread += s.high - s.low;
    const mid = (r: (typeof SCOUTED_RATINGS)[number]) => (seen[r][0] + seen[r][1]) / 2;
    middles += Math.abs(scoreOf(p.role, { batting: mid("batting"), bowling: mid("bowling"), fielding: mid("fielding"), keeping: mid("keeping") }) - t); same += Math.abs(52 - t);
    if (s.guess === t) exact += 1;
    if (Math.abs(s.guess - t) <= 5) near += 1;
    if (s.guess < s.low || s.guess > s.high || t < s.low || t > s.high) outside += 1;
  }
  console.log(`${label} (${width} wide): rating misses its middle by ${(ratingMiss / ratings).toFixed(1)}, on it ${share(ratingExact, ratings)}, below ${share(below, ratings)}, above ${share(above, ratings)}; ` +
    `score guess misses by ${(miss / n).toFixed(1)} (middles ${(middles / n).toFixed(1)}, always 52 ${(same / n).toFixed(1)}), exact ${share(exact, n)}, within 5 ${share(near, n)}, range ${(spread / n).toFixed(0)} wide, outside ${outside}`);
}
