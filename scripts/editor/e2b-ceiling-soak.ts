/**
 * Player Editor stage E2b (docs/pavilion/editor/STAGE_E2B_BUILD.md section 4; owner item 194): the measurement item 194
 * asks for before merge. Three three-tier careers on world state V19 are played side by side from the same base seed and
 * managed club, season by season, on auto (the managed club keeps the players the computer's rule keeps, drops out of
 * every auction lot, and its press conferences are answered by the assistant):
 *
 * - `unedited`: the shipped world, lifecycle V3 (today's rule: every rating 18 to 86 at each close);
 * - `empty`: a Realism edit set with no edits at all, so the same world but lifecycle V4 with the 95 ceiling for every
 *   player (item 194). Seeds, schedules and the first season are the same as `unedited`'s, so every difference after
 *   the first close comes from the ceiling;
 * - `edited`: a Realism edit set with a few ratings raised to 90 to 95, one created player, one tier swap and one
 *   player's traits fixed; also the 95 ceiling.
 *
 * After each close it records, per career: ratings above 86 (all players, and players the set did not edit), the
 * highest rating, each tier's mean T20 skill sum (timing, power, defence, rotation, control, movement, variation) of
 * its clubs' best 11, the champion of each tier; and, between `unedited` and `empty`, how many of the same players have
 * any rating that differs and how many ratings differ. Each career's opening is checked through the load checks.
 *
 *   NODE_OPTIONS=--max-old-space-size=6144 node --import tsx scripts/editor/e2b-ceiling-soak.ts \
 *     [--seasons 10] [--seed lcxxvi-e2b-soak-a] [--managed team-12] [--output <rows.jsonl>]
 *
 * Nothing is written to the repository. Exit 1 on any failed check.
 */
import { appendFileSync, readFileSync } from "node:fs";
import {
  PERSISTENT_WORLD_STATE_V19_VERSION, type TieredAuctionDecision, type TieredMatchDayState, type TieredOpeningState, type WorldEditSetV1,
} from "@lcxxvi/contracts/tiered";
import type { WorldPack } from "@lcxxvi/contracts";
import { TIERED_WORLD_PINS } from "@lcxxvi/data/tiered";
import { adviseTieredPressV1 } from "@lcxxvi/ai";
import { runTieredAuction } from "@lcxxvi/simulation/auction";
import { clonePlayerIntoSquad, newPlayerEditSet, PLAYER_EDIT_FORMATS, setPlayerEditField, setPlayerEditTraits, type PlayerEditPath } from "@lcxxvi/simulation";
import * as sim from "@lcxxvi/simulation/tiered";
import type { TieredCareerSaveState } from "@lcxxvi/simulation/tiered";
import { validateTieredCareerSaveState } from "@lcxxvi/persistence/tiered";

const argValue = (flag: string) => { const i = process.argv.indexOf(flag); return i >= 0 ? process.argv[i + 1] : undefined; };
const seasons = Number(argValue("--seasons") ?? "10");
const seed = argValue("--seed") ?? "lcxxvi-e2b-soak-a";
const managed = argValue("--managed") ?? "team-12";
const output = argValue("--output");

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const { world, nationPack } = sim.verifyTieredWorldBytes(
  new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
  JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
  new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
);
const officer = adviseTieredPressV1;
const AT = "2026-12-19T00:00:00.000Z";
let failed = false;
const fail = (message: string) => { failed = true; console.error(message); };
const turn = async () => { await new Promise<void>((resolve) => setImmediate(resolve)); };

// ----- The two sets ------------------------------------------------------------------------------------------------
const fresh = () => newPlayerEditSet({ editSetId: "es-00000000e2b50a01", label: "E2b soak set", base: world, baseWorldCanonicalSha256: TIERED_WORLD_PINS.worldCanonicalSha256, mode: "REALISM", now: AT });
type Set = ReturnType<typeof fresh>;
function rating(set: Set, id: string, key: string, value: number): Set {
  let next = set;
  for (const format of PLAYER_EDIT_FORMATS) next = setPlayerEditField(next, world, id, `skills.${format}.${key}` as PlayerEditPath, value, AT);
  return next;
}
const t20Sum = (p: WorldPack["players"][number]) => { const s = p.skills.T20!; return s.timing + s.power + s.defence + s.rotation + s.control + s.movement + s.variation; };
const byRole = (role: string) => [...world.players].filter((p) => p.role === role).sort((a, b) => t20Sum(b) - t20Sum(a));
// The best batter and bowler of the base world, and a young batter, raised to 90 to 95 in a few ratings.
const topBatter = byRole("BATTER")[0]!;
const topBowler = byRole("BOWLER")[0]!;
const youngBatter = [...byRole("BATTER")].sort((a, b) => (a.birthDate < b.birthDate ? 1 : -1))[0]!;
let players = fresh();
players = rating(players, topBatter.playerId, "timing", 95);
players = rating(players, topBatter.playerId, "power", 92);
players = rating(players, topBowler.playerId, "control", 95);
players = rating(players, topBowler.playerId, "movement", 90);
players = rating(players, youngBatter.playerId, "timing", 90);
const replaced = world.teams.find((t) => t.teamId === "team-20")!.squadIds.at(-1)!;
players = clonePlayerIntoSquad(players, world, topBatter.playerId, replaced, AT);
players = setPlayerEditTraits(players, topBowler.playerId, "22222", AT);
const edited: WorldEditSetV1 = sim.sealWorldEditSet({ ...sim.worldEditSetCore(sim.wrapPlayerEditSet(players)), tierSwaps: [{ teamIdA: "team-03", teamIdB: "team-16" }] });
const empty: WorldEditSetV1 = sim.wrapPlayerEditSet(fresh());
for (const [name, set] of [["edited", edited], ["empty", empty]] as const) {
  const errors = sim.checkWorldEditSet(world, set, nationPack).errors;
  if (errors.length > 0) throw new Error(`${name}: ${errors.map((e) => `${e.code} ${e.targetId} ${e.message}`).join("; ")}`);
}
const editedIds = new Set(sim.ratingEditedPlayerIds(world, edited.players));

// ----- Play ----------------------------------------------------------------------------------------------------------
const career = { worldId: "world-e2b-soak", careerId: "career-e2b-soak", baseSeed: seed, startDate: "2027-03-01", world, nationPack, controlledTeamId: managed, worldStateVersion: PERSISTENT_WORLD_STATE_V19_VERSION } as const;
const careers: { name: string; opening: TieredOpeningState }[] = [
  { name: "unedited", opening: sim.createNewTieredWorldState(career).state },
  { name: "empty", opening: sim.createNewTieredWorldState({ ...career, worldEditSet: empty }).state },
  { name: "edited", opening: sim.createNewTieredWorldState({ ...career, worldEditSet: edited }).state },
];

async function playSeason(opening: TieredOpeningState): Promise<TieredMatchDayState> {
  let state: TieredCareerSaveState = opening;
  while (!sim.isTieredSeasonFinished(state)) {
    state = (await sim.playTieredWorldToNextMatchDayAsync({ state, nationPack, pressOfficer: officer }, turn)).state;
    const open = sim.tieredSavePress(state, officer)?.press?.open ?? null;
    if (open) state = sim.answerTieredPress(state, null, officer);
  }
  return state as TieredMatchDayState;
}
function close(finished: TieredMatchDayState) {
  const setup = sim.previewTieredRenewals({ state: finished, nationPack, pressOfficer: officer });
  const renewals = { decisions: setup.candidates.map((c) => [c.player.playerId, c.suggestedKeep ? c.preferredTermSeasons : 0] as [string, number]) };
  const decisions: TieredAuctionDecision[] = [];
  for (;;) {
    const { run } = sim.previewTieredAuction({ state: finished, nationPack, auction: { run: runTieredAuction, decisions }, renewals, pressOfficer: officer });
    if (run.complete) break;
    decisions.push("D");
  }
  return sim.closeTieredWorldSeason({ state: finished, nationPack, auction: { run: runTieredAuction, decisions }, renewals, pressOfficer: officer });
}

const KEYS = ["timing", "power", "defence", "rotation", "vsPace", "vsSpin", "control", "movement", "variation", "stamina", "catching", "groundFielding", "throwing", "keeping"] as const;
function measure(opening: TieredOpeningState) {
  const w = opening.lifecycle.activeWorld;
  let above86 = 0, above86Unedited = 0, playersAbove86 = 0, uneditedPlayersAbove86 = 0, max = 0, maxUnedited = 0;
  for (const p of w.players) {
    let any = false;
    for (const f of PLAYER_EDIT_FORMATS) for (const k of KEYS) {
      const v = p.skills[f]![k];
      max = Math.max(max, v);
      if (!editedIds.has(p.playerId)) maxUnedited = Math.max(maxUnedited, v);
      if (v > 86) { above86 += 1; any = true; if (!editedIds.has(p.playerId)) above86Unedited += 1; }
    }
    if (any) { playersAbove86 += 1; if (!editedIds.has(p.playerId)) uneditedPlayersAbove86 += 1; }
  }
  const byId = new Map(w.players.map((p) => [p.playerId, p]));
  const top11 = opening.currentSeason.tiers.map((tier) => {
    const sums = tier.teamIds.map((id) => w.teams.find((t) => t.teamId === id)!.squadIds.map((pid) => t20Sum(byId.get(pid)!)).sort((a, b) => b - a).slice(0, 11).reduce((a, b) => a + b, 0));
    return Math.round(sums.reduce((a, b) => a + b, 0) / sums.length);
  });
  const allT20 = w.players.map(t20Sum).sort((a, b) => a - b);
  return { players: w.players.length, ratingsAbove86: above86, ratingsAbove86Unedited: above86Unedited, playersAbove86, uneditedPlayersAbove86, maxRating: max, maxRatingUnedited: maxUnedited,
    t20Sum: { mean: Math.round(allT20.reduce((a, b) => a + b, 0) / allT20.length), p90: allT20[Math.floor(allT20.length * 0.9)], max: allT20.at(-1) }, tierTop11Mean: top11 };
}
function pairDiff(a: TieredOpeningState, b: TieredOpeningState) {
  const bById = new Map(b.lifecycle.activeWorld.players.map((p) => [p.playerId, p]));
  let samePlayers = 0, playersDiffering = 0, ratingsDiffering = 0, maxGap = 0;
  for (const p of a.lifecycle.activeWorld.players) {
    const q = bById.get(p.playerId);
    if (!q) continue;
    samePlayers += 1;
    let any = false;
    for (const f of PLAYER_EDIT_FORMATS) for (const k of KEYS) {
      const d = Math.abs(p.skills[f]![k] - q.skills[f]![k]);
      if (d > 0) { ratingsDiffering += 1; any = true; maxGap = Math.max(maxGap, d); }
    }
    if (any) playersDiffering += 1;
  }
  return { samePlayers, playersDiffering, ratingsDiffering, maxGap };
}

const start = { season: 0, ...Object.fromEntries(careers.map((c) => [c.name, measure(c.opening)])) };
console.log(JSON.stringify(start));
if (output) appendFileSync(output, `${JSON.stringify(start)}\n`);
for (let season = 1; season <= seasons; season += 1) {
  const row: Record<string, unknown> = { season };
  for (const c of careers) {
    const started = Date.now();
    const finished = await playSeason(c.opening);
    const closed = close(finished);
    const next = closed.state;
    await validateTieredCareerSaveState(JSON.parse(JSON.stringify(next))).catch((reason) => fail(`${c.name} season ${season}: load check: ${reason instanceof Error ? reason.message : String(reason)}`));
    if (next.worldStateVersion !== PERSISTENT_WORLD_STATE_V19_VERSION) fail(`${c.name} season ${season}: opening is ${next.worldStateVersion}`);
    row[c.name] = { ...measure(next), champions: closed.completedRecord.tiers.map((t) => t.championTeamId), seconds: Math.round((Date.now() - started) / 1000) };
    c.opening = next;
  }
  row.uneditedVsEmpty = pairDiff(careers[0]!.opening, careers[1]!.opening);
  row.uneditedVsEdited = pairDiff(careers[0]!.opening, careers[2]!.opening);
  console.log(JSON.stringify(row));
  if (output) appendFileSync(output, `${JSON.stringify(row)}\n`);
}
console.log(JSON.stringify({ summary: true, seed, managed, seasons, editedPlayerIds: [...editedIds], editedSetSha256: edited.worldEditSetSha256, failed }));
process.exit(failed ? 1 : 0);
