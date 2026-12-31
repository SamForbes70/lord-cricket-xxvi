/**
 * What a bowler who starts a match tired gives away, and what a point of bowling skill is worth, so that the two can be put on one
 * scale (docs/pavilion/step13/REST_TIRED_PLAYERS.md). A look, made before the marks: the tiredness is put in by tiredness-cost.config.ts.
 *
 *   npx vite-node --config scripts/step13/careers/tiredness-cost.config.ts scripts/step13/careers/tiredness-cost.ts <matches> <first> <rows.jsonl>
 *   npx vite-node scripts/step13/careers/tiredness-cost.ts summary <rows.jsonl>...
 *
 * MEASUREMENT ONLY. Every bowler of both sides is changed alike, and each match is played once each way from one seed.
 */
import { appendFileSync, readFileSync } from "node:fs";
import { captainReviews } from "@lcxxvi/ai/review-captain";
import { buildLifecycleRosterPack, projectT20Scorecard } from "@lcxxvi/simulation";
import * as sim from "@lcxxvi/simulation/tiered";
import { NATIONS, tieredCareer } from "../../../tests/helpers/tiered-t20-06.js";

const WAYS = [["tired", 0], ["tired", 1000], ["tired", 2000], ["tired", 3000], ["tired", 4500], ["tired", 6000], ["skill", -5], ["skill", -10], ["skill", -20]] as const;
/** Balls, runs, wickets of pace bowlers and of spinners, both sides together. */
type Row = Readonly<{ match: number; way: string; pace: readonly number[]; spin: readonly number[]; runs: number; allOut: number }>;

function play(matches: number, first: number, out: string) {
  const state = tieredCareer({ version: "LC_PERSISTENT_WORLD_STATE_V27_REVIEWS", names: true, seed: "tiredness-cost-look" });
  const world = state.lifecycle.activeWorld, at = sim.tieredSavePositions(state as never)!;
  void NATIONS;
  const bowl = (points: number) => ({ ...world, players: world.players.map((p) => (p.bowlingStyle === null ? p : { ...p, skills: { ...p.skills, T20: { ...p.skills.T20,
    control: Math.max(1, p.skills.T20.control + points), movement: Math.max(1, p.skills.T20.movement + points), variation: Math.max(1, p.skills.T20.variation + points) } } })) });
  const packs = new Map([0, -5, -10, -20].map((n) => [n, buildLifecycleRosterPack(bowl(n) as never, "world-t20-06", 1, 0)]));
  const byId = new Map(world.players.map((p) => [p.playerId, p])), clubs = world.teams;
  const eleven = new Map(clubs.map((t) => [t.teamId, sim.selectSeasonXIV4(t.teamId, t.squadIds.map((id) => ({ player: byId.get(id)!, condition: { fatigueBp: 0, availability: "AVAILABLE" as const, battingReadiness: 0, bowlingReadiness: 0 } })), at)]));
  for (let match = first; match < first + matches; match += 1) {
    const tier = match % 3, a = Math.floor(match / 3) % 8, b = (a + 1 + (Math.floor(match / 24) % 7)) % 8, home = clubs[tier * 8 + a]!, away = clubs[tier * 8 + b]!;
    for (const [what, size] of WAYS) {
      (globalThis as { lookTired?: Record<string, number> }).lookTired = what === "tired" ? Object.fromEntries(world.players.filter((p) => p.bowlingStyle !== null).map((p) => [p.playerId, size])) : {};
      const s = sim.playTieredReviewsMatch(packs.get(what === "skill" ? size : 0)!, { gameId: "look", matchId: `tiredness-cost-${match}`, seed: `tiredness-cost-${match}`, groundId: world.grounds[match % world.grounds.length]!.groundId, teams: [eleven.get(home.teamId)!, eleven.get(away.teamId)!] },
        { captain: captainReviews, moment: sim.computerMatchMoment("look", `tiredness-cost-${match}`) });
      const card = projectT20Scorecard(sim.tieredMatchView(s)), sums = { pace: [0, 0, 0], spin: [0, 0, 0] };
      for (const i of card.innings) for (const [id, l] of Object.entries(i.bowling)) { const v = sums[["FAST", "MEDIUM"].includes(byId.get(id)!.bowlingStyle ?? "") ? "pace" : "spin"]; v[0] = v[0]! + l.legalBalls; v[1] = v[1]! + l.runsConceded; v[2] = v[2]! + l.wickets; }
      appendFileSync(out, `${JSON.stringify({ match, way: `${what} ${size}`, ...sums, runs: card.innings.reduce((n, i) => n + i.runs, 0), allOut: Number(card.innings[1]!.wickets === 10) } satisfies Row)}\n`);
    }
  }
}
function summary(files: readonly string[]) {
  const rows = files.flatMap((f) => readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Row)), base = new Map(rows.filter((r) => r.way === "tired 0").map((r) => [r.match, r]));
  for (const [what, size] of WAYS) {
    const mine = rows.filter((r) => r.way === `${what} ${size}`), text = (kind: "pace" | "spin") => {
      const t = [0, 1, 2].map((i) => mine.reduce((n, r) => n + r[kind][i]!, 0));
      return `${kind} ${((t[1]! / t[0]!) * 24).toFixed(2)} runs and ${((t[2]! / t[0]!) * 24).toFixed(3)} wickets a spell of 24`;
    };
    const change = mine.map((r) => r.runs - base.get(r.match)!.runs), mean = change.reduce((a, b) => a + b, 0) / change.length, sd = Math.sqrt(change.reduce((a, b) => a + (b - mean) ** 2, 0) / change.length);
    console.log(`${what} ${size}: ${mine.length} matches; ${text("pace")}; ${text("spin")}; runs a match ${mean >= 0 ? "+" : ""}${mean.toFixed(1)} (give or take ${((1.96 * sd) / Math.sqrt(change.length)).toFixed(1)}); all out second ${((mine.reduce((n, r) => n + r.allOut, 0) / mine.length) * 100).toFixed(1)}%`);
  }
}
const [a, b, c] = process.argv.slice(2);
if (a === "summary") summary(process.argv.slice(3));
else if (a && b && c) play(Number(a), Number(b), c);
