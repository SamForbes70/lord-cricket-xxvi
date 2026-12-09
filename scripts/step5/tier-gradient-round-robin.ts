/**
 * Plan step 5, stage 2 (docs/design/MULTI_TIER_WORLD_AND_INTERNATIONALS.md, section 4.1): the strength-gradient round
 * robin of the three-tier world. Not a game path; nothing here is persisted.
 *
 * For each pair of tiers (1 v 2, 1 v 3, 2 v 3) every club of one tier plays every club of the other twice, once at each
 * home ground: 8 x 8 x 2 = 128 matches a pair, 384 in all. Each match is a roster T20 match on the career gameplay
 * model (`GAMEPLAY_T20_MODEL_ID`, calibrated-t20-03), both elevens picked by career fixture policy V2
 * (`selectSeasonXIV2`, fresh players: fatigue 0, readiness 0) and played by its autopilot (`fixtureAutopilotStepV2`),
 * exactly as a computer-run career fixture is. Match seeds are recorded strings:
 * `${ROUND_ROBIN_SEED}:${homeTeamId}:${awayTeamId}`.
 *
 * Target (design, section 4.1): a tier 1 club beats a tier 3 club in about 60 to 70 of 100 matches.
 *
 *   node --import tsx scripts/step5/tier-gradient-round-robin.ts [--world <pack.json>] [--output <result.json>]
 *
 * Output is a small JSON summary (wins, ties and no results per pairing, and the rate per 100 decided matches with a
 * 95% interval). Raw match records are not written.
 */
import { readFileSync, writeFileSync } from "node:fs";
import type { WorldPack } from "@lcxxvi/contracts";
import {
  buildLifecycleRosterPack, createRosterT20Session, executeRosterT20Command, fixtureAutopilotStepV2, GAMEPLAY_T20_MODEL_HASH,
  GAMEPLAY_T20_MODEL_ID, selectSeasonXIV2, type T20Session,
} from "@lcxxvi/simulation";

export const ROUND_ROBIN_SEED = "lcxxvi-step5-tier-gradient-v1";
const argValue = (flag: string) => { const i = process.argv.indexOf(flag); return i >= 0 ? process.argv[i + 1] : undefined; };
const worldPath = argValue("--world") ?? "packages/data/worlds/fictional-tiers-24-01.json";
const manifestPath = argValue("--manifest") ?? worldPath.replace(/\.json$/, ".manifest.json");
const outputPath = argValue("--output");

const sourceText = readFileSync(worldPath, "utf8");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as { worldCanonicalSha256: string; initialTiers: { tierId: string; teamIds: string[] }[]; homeGroundIds: Record<string, string>; tierSkillOffsets: unknown };
// The roster pack a career builds from its world (season 1, registration revision 0).
const pack = buildLifecycleRosterPack(JSON.parse(sourceText) as WorldPack, "step5-gradient", 1, 0);
const byId = new Map(pack.world.players.map((player) => [player.playerId, player]));
const model = { modelId: GAMEPLAY_T20_MODEL_ID, modelHash: GAMEPLAY_T20_MODEL_HASH };

function eleven(teamId: string) {
  const team = pack.world.teams.find((item) => item.teamId === teamId)!;
  return selectSeasonXIV2(teamId, team.squadIds.map((id) => ({
    player: byId.get(id)!,
    condition: { fatigueBp: 0, availability: "AVAILABLE" as const, battingReadiness: 0, bowlingReadiness: 0 },
  })));
}

function play(homeTeamId: string, awayTeamId: string): "HOME" | "AWAY" | "TIE" | "NO_RESULT" {
  const seed = `${ROUND_ROBIN_SEED}:${homeTeamId}:${awayTeamId}`;
  let session = createRosterT20Session(pack, {
    gameId: "step5-gradient", matchId: `gradient-${homeTeamId}-${awayTeamId}`, seed, format: "T20",
    selection: { groundId: manifest.homeGroundIds[homeTeamId]!, teams: [eleven(homeTeamId), eleven(awayTeamId)] },
  }, model);
  for (let steps = 0; session.core.phase !== "COMPLETE"; steps++) {
    if (steps >= 1400) throw new Error("GRADIENT_COMMAND_LIMIT");
    session = executeRosterT20Command(session, fixtureAutopilotStepV2(session as unknown as T20Session)).session;
  }
  const result = session.core.result!;
  if (result.kind === "WIN") return result.winnerTeamId === homeTeamId ? "HOME" : "AWAY";
  return result.kind === "TIE" ? "TIE" : "NO_RESULT";
}

const tier = (id: string) => manifest.initialTiers.find((item) => item.tierId === id)!.teamIds;
const wilson = (wins: number, n: number) => {
  if (n === 0) return null;
  const z = 1.96, p = wins / n, d = 1 + z * z / n;
  const centre = (p + z * z / (2 * n)) / d, half = (z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))) / d;
  return [Math.round((centre - half) * 1000) / 10, Math.round((centre + half) * 1000) / 10];
};
const pairings = [["tier-1", "tier-2"], ["tier-1", "tier-3"], ["tier-2", "tier-3"]] as const;
const results = [];
const started = Date.now();
for (const [upper, lower] of pairings) {
  let upperWins = 0, lowerWins = 0, ties = 0, noResults = 0, upperHomeWins = 0, upperHomeMatches = 0;
  for (const a of tier(upper)) for (const b of tier(lower)) for (const [home, away] of [[a, b], [b, a]] as const) {
    const outcome = play(home, away);
    if (outcome === "TIE") ties++;
    else if (outcome === "NO_RESULT") noResults++;
    else if ((outcome === "HOME") === (home === a)) upperWins++;
    else lowerWins++;
    if (home === a) { upperHomeMatches++; if (outcome === "HOME") upperHomeWins++; }
  }
  const decided = upperWins + lowerWins;
  results.push({ upperTier: upper, lowerTier: lower, matches: decided + ties + noResults, upperWins, lowerWins, ties, noResults,
    upperWinsPer100Decided: Math.round(1000 * upperWins / decided) / 10, upperWinRate95Interval: wilson(upperWins, decided),
    upperHomeWins, upperHomeMatches });
  console.error(`${upper} v ${lower}: ${upperWins}-${lowerWins} (ties ${ties}, no result ${noResults}) after ${Math.round((Date.now() - started) / 1000)} s`);
}
const summary = {
  reportVersion: "LC_STEP5_TIER_GRADIENT_ROUND_ROBIN_V1", roundRobinSeed: ROUND_ROBIN_SEED,
  seedRule: "`${roundRobinSeed}:${homeTeamId}:${awayTeamId}`", worldCanonicalSha256: manifest.worldCanonicalSha256,
  tierSkillOffsets: manifest.tierSkillOffsets, modelId: model.modelId, modelHash: model.modelHash,
  selectionPolicy: "LC_SEASON_XI_BASELINE_V2 (fatigue 0, readiness 0)", autopilot: "fixtureAutopilotStepV2",
  matchesPerPairing: 128, results,
};
const text = JSON.stringify(summary, null, 2) + "\n";
if (outputPath) writeFileSync(outputPath, text);
process.stdout.write(text);
