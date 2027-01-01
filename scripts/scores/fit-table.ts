/**
 * The fixed points of LC_PLAYER_SCORE_V1 (docs/pavilion/step13/PLAYER_SCORES_AND_SELECTION.md, sections 2 and 8), in hundredths
 * of a job rating. Up to the middle player they are where the players of the two shipped three-tier worlds sit in each role;
 * above it, where the players of a world five seasons on do, because all-rounders and keepers grow a good deal in a career.
 * Prints the table that is written into apps/web/src/world/player-score.ts by hand. Run once: the table is frozen.
 * Run: node --import tsx scripts/step5/tiered-career-run.ts --seasons 5 --output <file> --final-world <world>.json
 *      node --import tsx scripts/scores/fit-table.ts <world>.json
 */
import { summarizeT20SkillAverages } from "@lcxxvi/simulation";
import { populations } from "./populations.js";
import { jobRating, SCORE_ROLES } from "../../apps/web/src/world/player-score.js";

const all = populations(process.argv[2]!), players = (from: typeof all) => from.flatMap((p) => p.tiers.flatMap((t) => t.players));
for (const role of SCORE_ROLES) {
  const points = (from: typeof all, places: readonly (readonly [number, number])[]) => {
    const raw = players(from).filter((p) => p.role === role).map((p) => jobRating(role, summarizeT20SkillAverages(p.skills.T20))).sort((a, b) => a - b);
    return places.map(([q, score]) => [raw[Math.round(q * (raw.length - 1))], score]);
  };
  console.log(role, JSON.stringify([...points(all.slice(0, 2), [[0, 4], [0.05, 13], [0.1, 20], [0.25, 35], [0.5, 52]]), ...points(all.slice(4), [[0.75, 78], [0.9, 88], [0.98, 94]])]));
}
