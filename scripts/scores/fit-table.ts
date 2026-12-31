/**
 * The fixed points of LC_PLAYER_SCORE_V1 (docs/pavilion/step13/PLAYER_SCORES_AND_SELECTION.md, section 2): where the players
 * of the two shipped three-tier worlds sit in each role, in hundredths of a job rating. Prints the table that is written
 * into apps/web/src/world/player-score.ts by hand. It is run once: the table is frozen, and never follows a save.
 * Run: node --import tsx scripts/scores/fit-table.ts
 */
import { summarizeT20SkillAverages } from "@lcxxvi/simulation";
import { abilitiesWorld, byTier, tieredWorld } from "./populations.js";
import { jobRating, SCORE_ROLES } from "../../apps/web/src/world/player-score.js";

const PLACES = [[0, 4], [0.05, 13], [0.1, 20], [0.25, 35], [0.5, 52], [0.75, 68], [0.9, 80], [0.95, 86], [0.98, 91]] as const;
const players = [tieredWorld, abilitiesWorld()].flatMap((w) => byTier(w).flatMap((t) => t.players));
for (const role of SCORE_ROLES) {
  const raw = players.filter((p) => p.role === role).map((p) => jobRating(role, summarizeT20SkillAverages(p.skills.T20))).sort((a, b) => a - b);
  console.log(role, raw.length, JSON.stringify(PLACES.map(([q, score]) => [raw[Math.round(q * (raw.length - 1))], score])), "highest", raw.at(-1));
}
