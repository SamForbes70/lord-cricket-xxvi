/**
 * Which clubs, and which skills, win matches: many head-to-heads of fit elevens at the season's own grounds, through the
 * fixture autopilot careers use (docs/pavilion/step13/PLAYER_LIKENESS_DESIGN.md, section 6). A quick gauge for working on
 * the rule. It judges nothing: `player-likeness-soak.ts` does, on other seeds.
 *
 *   node --import tsx scripts/names/player-likeness-gauge.ts --arm new --from 1 --to 4 --pairs 11,12 [--nudge 6] [--list <abilities.json>] --output <rows.jsonl>
 *
 * Only the tuning seeds `lcxxvi-likeness-tune-NN` can be played. `--pairs 11` is every club of tier 1 against every other,
 * home and away; `12` is tier 1 against tier 2. `--nudge 6` moves each skill of a club's whole eleven up or down by 6, a
 * separate toss for every seed, club and skill, so one set of matches shows what each skill is worth. The elevens are
 * picked before the nudge. A seed already in the output file is skipped.
 */
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import type { Player } from "@lcxxvi/contracts";
import { PERSISTENT_WORLD_STATE_V24_VERSION, type PersistentWorldStateV24 } from "@lcxxvi/contracts/tiered";
import { T20_TIERED_LEAGUE_COMPETITION, validateTieredAbilities } from "@lcxxvi/data/tiered";
import {
  buildLifecycleRosterPack, createRosterT20Session, executeRosterT20Command, fixtureAutopilotStepV2, GAMEPLAY_T20_MODEL_HASH, GAMEPLAY_T20_MODEL_ID, selectSeasonXIV2, type T20Session,
} from "@lcxxvi/simulation";
import * as sim from "@lcxxvi/simulation/tiered";

const arg = (flag: string, otherwise: string) => { const i = process.argv.indexOf(flag); return i >= 0 ? process.argv[i + 1]! : otherwise; };
const read = (name: string) => new Uint8Array(readFileSync(new URL(`../../packages/data/worlds/${name}`, import.meta.url)));
const { world, nationPack } = sim.verifyTieredWorldBytes(
  read("fictional-tiers-24-01.json"), JSON.parse(Buffer.from(read("fictional-tiers-24-01.manifest.json")).toString("utf8")), read("fictional-nations-08-01.json"),
);
const listFile = arg("--list", "");
const list = listFile ? validateTieredAbilities(JSON.parse(readFileSync(listFile, "utf8")), world) : sim.verifyTieredAbilitiesBytes(read("namesake-abilities-24-01.json"), world);
const TIERS = T20_TIERED_LEAGUE_COMPETITION.initialTiers.map((t) => [...t.teamIds]);
const SKILLS = ["defence", "timing", "power", "rotation", "vsPace", "vsSpin", "control", "movement", "variation", "stamina", "catching", "groundFielding", "throwing", "keeping"] as const;
const arm = arg("--arm", "new");
const nudge = Number(arg("--nudge", "0"));
const pairs = arg("--pairs", "11,22,33").split(",");
const output = arg("--output", "");
const rowKey = (x: { seed: string; arm: string; pair: string }) => `${x.seed}|${x.arm}|${x.pair}`;
const done = new Set(output && existsSync(output) ? readFileSync(output, "utf8").trim().split("\n").filter(Boolean).map((l) => rowKey(JSON.parse(l))) : []);

for (let n = Number(arg("--from", "1")); n <= Number(arg("--to", "1")); n += 1) {
  const seed = `lcxxvi-likeness-tune-${String(n).padStart(2, "0")}`;
  const todo = pairs.filter((pair) => !done.has(rowKey({ seed, arm, pair })));
  if (todo.length === 0) continue;
  const start = arm === "new" ? sim.withTieredAbilities({ base: world, effective: world, editedTraitIds: new Set(), abilities: list, baseSeed: seed }) : null;
  const positions = start && sim.tieredSelectionPositions(start.abilities, start.featuredPlayers);
  const opening = sim.createNewTieredWorldState({
    worldId: "world-likeness-gauge", careerId: "career-likeness-gauge", baseSeed: seed, startDate: "2027-03-01", world: start ? start.world : world, nationPack, controlledTeamId: null,
    worldStateVersion: PERSISTENT_WORLD_STATE_V24_VERSION, nameLayer: "V2", featuredPlayers: arm === "today",
  }).state as unknown as PersistentWorldStateV24;
  const active = opening.lifecycle.activeWorld;
  const byId = new Map(active.players.map((p) => [p.playerId, p]));
  const grounds = new Map(opening.currentSeason.tiers.flatMap((t) => t.schedule.fixtures.map((f) => [f.homeTeamId, f.groundId] as const)));
  const eleven = new Map(active.teams.map((t) => {
    const squad = t.squadIds.map((id) => ({ player: byId.get(id)!, condition: { fatigueBp: 0, availability: "AVAILABLE" as const, battingReadiness: 0, bowlingReadiness: 0 } }));
    return [t.teamId, positions ? sim.selectSeasonXIV4(t.teamId, squad, positions) : selectSeasonXIV2(t.teamId, squad)] as const;
  }));
  const up = (teamId: string) => SKILLS.map((k) => (createHash("sha256").update(`${seed}|${teamId}|${k}`).digest()[0]! % 2 ? 1 : -1));
  const teamOf = new Map(active.teams.flatMap((t) => t.squadIds.map((id) => [id, t.teamId] as const)));
  const nudged = (p: Player): Player => {
    const signs = up(teamOf.get(p.playerId)!);
    return { ...p, skills: { ...p.skills, T20: { ...p.skills.T20, ...Object.fromEntries(SKILLS.map((k, i) => [k, Math.max(1, Math.min(99, p.skills.T20[k] + nudge * signs[i]!))])) } } };
  };
  const pack = buildLifecycleRosterPack(nudge === 0 ? active : { ...active, players: active.players.map((p) => (teamOf.has(p.playerId) ? nudged(p) : p)) }, "likeness-gauge", 1, 0);
  for (const pair of todo) {
    const [upper, lower] = [TIERS[Number(pair[0]) - 1]!, TIERS[Number(pair[1]) - 1]!];
    const games: [home: string, away: string][] = upper === lower ? upper.flatMap((a) => upper.filter((b) => b !== a).map((b): [string, string] => [a, b])) : upper.flatMap((a) => lower.flatMap((b): [string, string][] => [[a, b], [b, a]]));
    const started = Date.now();
    const matches = games.map(([home, away]) => {
      let session = createRosterT20Session(pack, {
        gameId: "likeness", matchId: `gauge-${home}-${away}`, seed: `${seed}:gauge:${home}:${away}`, format: "T20",
        selection: { groundId: grounds.get(home)!, teams: [eleven.get(home)!, eleven.get(away)!] },
      }, { modelId: GAMEPLAY_T20_MODEL_ID, modelHash: GAMEPLAY_T20_MODEL_HASH });
      for (let i = 0; session.core.phase !== "COMPLETE"; i += 1) {
        if (i >= 1400) throw new Error("COMMAND_LIMIT");
        session = executeRosterT20Command(session, fixtureAutopilotStepV2(session as unknown as T20Session)).session;
      }
      const result = session.core.result!;
      return [home, away, result.kind === "WIN" ? result.winnerTeamId : null, ...session.core.innings.map(({ innings: i }) => [i.battingTeamId, i.runs, i.wickets, i.legalBalls])];
    });
    const row = JSON.stringify({ seed, arm, pair, nudge, ups: nudge === 0 ? null : Object.fromEntries([...new Set([...upper, ...lower])].map((t) => [t, up(t)])), seconds: Math.round((Date.now() - started) / 1000), matches });
    console.log(`${seed} ${arm} ${pair}: ${matches.length} matches`);
    if (output) appendFileSync(output, `${row}\n`);
  }
}
