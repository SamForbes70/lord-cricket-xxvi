/**
 * Players who play like their namesakes (docs/pavilion/step13/PLAYER_LIKENESS_DESIGN.md, section 6): new three-tier
 * careers with the abilities list against today's, on the same seeds. The pass marks, measures and seeds are in
 * `player-likeness-marks.json`, committed before the result run.
 *
 *   node --import tsx scripts/names/player-likeness-soak.ts ratings
 *   node --import tsx scripts/names/player-likeness-soak.ts play --group result --from 1 --to 12 [--part season] [--arm new] --output <rows.jsonl>
 *   node --import tsx scripts/names/player-likeness-soak.ts judge <rows.jsonl> [<more.jsonl>]
 *
 * With `--v27`, `play` plays a new world state V27 career as the game starts it (third name layer, third star pack, the new
 * engine, all on auto) and `--arm` only labels the rows: it is how two revisions are compared on the same seeds, the older
 * one's rows as `today`. `clubs <teamId,...> <rows.jsonl>...` then gives those clubs' results and the spread in each tier.
 *
 * `play` skips a seed, arm and part already in its output file, so it can be stopped and started again. `ratings` and `judge`
 * exit 1 when a mark fails. Nothing is written to the repository.
 */
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import type { Player, WorldPack } from "@lcxxvi/contracts";
import { PERSISTENT_WORLD_STATE_V24_VERSION, PERSISTENT_WORLD_STATE_V27_VERSION, tierFixturePlayed, type PersistentWorldStateV24, type PersistentWorldStateV27, type TieredMatchDayState, type TieredSeasonCompletion } from "@lcxxvi/contracts/tiered";
import { adviseTieredPressV1 } from "@lcxxvi/ai";
import { captainReviews } from "@lcxxvi/ai/review-captain";
import { isBowlingCapable, rankedEleven } from "@lcxxvi/data";
import { TIERED_FEATURED_PACK_V2, TIERED_FEATURED_PACK_V2_CANONICAL_SHA256, TIERED_WEATHER_CONFIG_V1, T20_TIERED_LEAGUE_COMPETITION } from "@lcxxvi/data/tiered";
import {
  buildLifecycleRosterPack, createRosterT20Session, executeRosterT20Command, fixtureAutopilotStepV2, GAMEPLAY_T20_MODEL_HASH, GAMEPLAY_T20_MODEL_ID,
  selectSeasonXIV2, type T20Session,
} from "@lcxxvi/simulation";
import * as sim from "@lcxxvi/simulation/tiered";
import { tieredCareer } from "../../tests/helpers/tiered-t20-06.js";

const { marks } = JSON.parse(readFileSync(new URL("./player-likeness-marks.json", import.meta.url), "utf8")) as { marks: Record<string, number> };
const argValue = (flag: string) => { const i = process.argv.indexOf(flag); return i >= 0 ? process.argv[i + 1] : undefined; };
const read = (name: string) => new Uint8Array(readFileSync(new URL(`../../packages/data/worlds/${name}`, import.meta.url)));
const { world, nationPack } = sim.verifyTieredWorldBytes(
  read("fictional-tiers-24-01.json"), JSON.parse(Buffer.from(read("fictional-tiers-24-01.manifest.json")).toString("utf8")), read("fictional-nations-08-01.json"),
);
const list = sim.verifyTieredAbilitiesBytes(read("namesake-abilities-24-01.json"), world);
const TIERS = T20_TIERED_LEAGUE_COMPETITION.initialTiers.map((t) => [...t.teamIds]) as [string[], string[], string[]];
const ARMS = ["today", "new"] as const;
type Arm = (typeof ARMS)[number];
/** One seed and arm is played in two commands, so that each is short: its season, and its cross-tier matches. */
const PARTS = ["season", "cross"] as const;
type Part = (typeof PARTS)[number];

const newStart = (baseSeed: string) => sim.withTieredAbilities({ base: world, effective: world, editedTraitIds: new Set(), abilities: list, baseSeed });
const todayWorld = sim.withTieredFeaturedPlayers({ base: world, effective: world, editedTraitIds: new Set() }).world;

const mean = (v: readonly number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const sd = (v: readonly number[], less = 0) => Math.sqrt(v.reduce((a, b) => a + (b - mean(v)) ** 2, 0) / (v.length - less));
const r = (v: number, places = 2) => Number(v.toFixed(places));
let failed = false;
const verdict = (ok: boolean) => { if (!ok) failed = true; return ok ? "PASS" : "FAIL"; };

type Format = keyof Player["skills"];
const FORMATS = ["T20", "ODI", "RED_BALL"] as const satisfies readonly Format[];
const BATTING = ["timing", "power", "defence", "rotation", "vsPace", "vsSpin"] as const;
const BOWLING = ["control", "movement", "variation"] as const;
const total = (p: Player, f: Format, names: readonly (keyof Player["skills"]["T20"])[]) => names.reduce((a, n) => a + p.skills[f][n], 0);
const squadOf = (w: WorldPack, teamId: string) => { const by = new Map(w.players.map((p) => [p.playerId, p])); return w.teams.find((t) => t.teamId === teamId)!.squadIds.map((id) => by.get(id)!); };
const scores = (f: Format) => ({
  batting: (p: Player) => total(p, f, ["timing", "power", "defence", "rotation"]), bowling: (p: Player) => total(p, f, BOWLING),
  tieBreak: (a: Player, b: Player) => (a.playerId < b.playerId ? -1 : 1),
});
const SPIN = new Set(["OFF_SPIN", "LEG_SPIN", "SLOW_LEFT_ARM", "LEFT_ARM_WRIST"]);

function levels(w: WorldPack, tier: readonly string[], f: Format, pick: (squad: Player[], f: Format) => readonly string[]) {
  const clubs = tier.map((id) => {
    const squad = squadOf(w, id);
    const xi = pick(squad, f).map((x) => squad.find((p) => p.playerId === x)!);
    const batters = xi.map((p) => total(p, f, ["timing", "power", "defence", "rotation"])).map((v, i) => [v, xi[i]!] as const).sort((a, b) => b[0] - a[0]).slice(0, 7);
    return {
      batting: mean(batters.map(([, p]) => total(p, f, BATTING) / 6)),
      bowling: mean(xi.filter(isBowlingCapable).map((p) => total(p, f, BOWLING) / 3).sort((a, b) => b - a).slice(0, 5)),
    };
  });
  return Object.fromEntries((["batting", "bowling"] as const).map((k) => [k, { level: mean(clubs.map((c) => c[k])), gap: sd(clubs.map((c) => c[k])) }])) as Record<"batting" | "bowling", { level: number; gap: number }>;
}

function ratings() {
  const plain = (squad: Player[], f: Format) => { const s = scores(f); return rankedEleven(squad, s.batting, s.bowling, s.tieBreak).playerIds; };
  const listOnly = { ...world, players: world.players.map((p) => ({ ...p, ...list.get(p.playerId) })) };
  const start = newStart("lcxxvi-likeness-tune-01");
  const positions = sim.tieredSelectionPositions(start.abilities, start.featuredPlayers);
  const positioned = (squad: Player[], f: Format) => { const s = scores(f); return sim.positionedEleven(squad, s, s.batting, positions).playerIds; };
  for (const [label, a, b, pickB, judged] of [["list alone", world, listOnly, plain, true], ["as a career starts", todayWorld, start.world, positioned, false]] as const) {
    TIERS.forEach((tier, t) => { for (const f of FORMATS) {
      const [today, now] = [levels(a, tier, f, plain), levels(b, tier, f, pickB)];
      for (const k of ["batting", "bowling"] as const) {
        const ok = Math.abs(now[k].level - today[k].level) <= marks.bestElevenLevel! && now[k].gap - today[k].gap <= marks.clubGapAboveToday!;
        console.log(`${label} | tier ${t + 1} ${f} ${k} | level ${r(today[k].level)} -> ${r(now[k].level)} | club gap ${r(today[k].gap)} -> ${r(now[k].gap)} | ${judged ? verdict(ok) : ok ? "within" : "outside"}`);
      }
    } });
  }
  for (const [role, names] of [["BATTER", BATTING], ["BOWLER", [...BOWLING, "stamina"]]] as const) TIERS.forEach((tier, t) => { for (const f of FORMATS) {
    const spread = (w: WorldPack) => { const all = tier.flatMap((id) => squadOf(w, id)).filter((p) => p.role === role); return mean(names.map((n) => sd(all.map((p) => p.skills[f][n])))); };
    const [x, y] = [spread(world), spread(listOnly)];
    console.log(`spread | tier ${t + 1} ${f} ${role} | ${r(x)} -> ${r(y)} | ${verdict(Math.abs(y - x) <= marks.ratingSpread!)}`);
  } });
  // Every club alone and with each guest in its ready place.
  let elevens = 0;
  const bad: string[] = [];
  const guestIds = TIERED_FEATURED_PACK_V2.guests.map((g) => g.featuredId);
  const withoutGuests = start.featuredPlayers!.players.filter((p) => !guestIds.includes(p.featuredId));
  TIERS.forEach((tier, t) => tier.forEach((teamId, c) => { for (const guest of [null, ...TIERED_FEATURED_PACK_V2.guests]) {
    const place = TIERED_FEATURED_PACK_V2.guestPlaces[t]![c]!;
    const w = sim.withTieredAbilities({ base: world, effective: world, editedTraitIds: new Set(), abilities: list, baseSeed: "", guestPlaces: guest ? [{ featuredId: guest.featuredId, playerId: place }] : [] }).world;
    const at = sim.tieredSelectionPositions(start.abilities, { featuredPackId: TIERED_FEATURED_PACK_V2.featuredPackId, featuredPackCanonicalSha256: TIERED_FEATURED_PACK_V2_CANONICAL_SHA256, players: [...withoutGuests, ...(guest ? [{ featuredId: guest.featuredId, playerId: place }] : [])] });
    const squad = squadOf(w, teamId);
    for (const f of FORMATS) {
      const s = scores(f);
      const { playerIds, keeperId } = sim.positionedEleven(squad, s, s.batting, at);
      const bowlers = squad.filter((p) => playerIds.includes(p.playerId) && p.playerId !== keeperId && isBowlingCapable(p));
      const spinners = bowlers.filter((p) => SPIN.has(p.bowlingStyle!)).length;
      elevens += 1;
      const faults = [
        new Set(playerIds).size !== 11 && "not eleven", squad.find((p) => p.playerId === keeperId)!.role !== "KEEPER" && "keeper", at.isReserveKeeper(keeperId) && "reserve keeps",
        bowlers.length < 6 && "bowlers", spinners < 1 && "no spin", bowlers.length - spinners < 2 && "pace", guest?.alwaysPlays && !playerIds.includes(place) && "guest left out",
      ].filter(Boolean);
      if (faults.length > 0) bad.push(`${teamId} ${f} ${guest?.featuredId ?? "alone"}: ${faults.join(", ")}`);
    }
  } }));
  console.log(`legal elevens | ${elevens - bad.length} of ${elevens} | ${verdict(bad.length === 0)}`);
  for (const b of bad) console.log(`  ${b}`);
}

/** For working on the rule, not judged: `finish` is each tier's clubs from first to last with their points, `callUps` the international call-ups by club. */
type Row = Readonly<{ seed: string; arm: Arm; champions: string[]; finish?: (string | number)[][]; callUps?: Readonly<Record<string, number>>; table?: TableRow[][]; season: { innings: number; runs: number; wickets: number; legalBalls: number }[]; cross: { upperWins: number; decided: number; matches: number }[]; seconds: number }>;
type TableRow = Readonly<{ teamId: string; rank: number; wins: number; losses: number; points: number }>;
type PartRow = Partial<Row> & Readonly<{ seed: string; arm: Arm; part: Part; seconds: number }>;

const figuresOf = (completions: readonly TieredSeasonCompletion[]) => {
  const innings = completions.filter(tierFixturePlayed).flatMap((c) => c.scorecard.innings);
  const sum = (k: "runs" | "wickets" | "legalBalls") => innings.reduce((a, i) => a + i[k], 0);
  return { innings: innings.length, runs: sum("runs"), wickets: sum("wickets"), legalBalls: sum("legalBalls") };
};

/** One season of a career as the game starts it. The club the user has is in tier 2 and is played by the computer. */
function playSeedV27(seed: string, arm: Arm, part: Part): PartRow {
  const started = Date.now();
  const opening = tieredCareer({ version: PERSISTENT_WORLD_STATE_V27_VERSION, names: "V3", seed, controlledTeamId: "team-12" }) as unknown as PersistentWorldStateV27;
  const done = (figures: Partial<Row>): PartRow => ({ seed, arm, part, ...figures, seconds: Math.round((Date.now() - started) / 1000) });
  if (part === "cross") return done({ cross: playCross(seed, opening as never, sim.tieredSelectionPositions(opening.abilities!, opening.featuredPlayers)) });
  let state = opening as unknown as sim.TieredCareerSaveState;
  while (!sim.isTieredSeasonFinished(state)) {
    const steps = sim.playTieredWorldToNextMatchDaySteps({ state, nationPack, pressOfficer: adviseTieredPressV1, reviewCaptain: captainReviews } as never);
    for (let s = steps.next(); ; s = steps.next()) if (s.done) { state = s.value.state as sim.TieredCareerSaveState; break; }
  }
  const { tierCompletions } = (state as unknown as TieredMatchDayState).progress;
  const tables = TIERS.map((ids, t) => sim.tierTable(ids, tierCompletions[t] as readonly TieredSeasonCompletion[]));
  const table = tables.map((t) => [...t].sort((a, b) => a.rank - b.rank).map(({ teamId, rank, wins, losses, points }) => ({ teamId, rank, wins, losses, points })));
  return done({ champions: table.map((t) => t[0]!.teamId), table, season: tierCompletions.map((c) => figuresOf(c as readonly TieredSeasonCompletion[])) });
}

function playSeed(seed: string, arm: Arm, part: Part): PartRow {
  const started = Date.now();
  const start = arm === "new" ? newStart(seed) : null;
  const positions = start ? sim.tieredSelectionPositions(start.abilities, start.featuredPlayers) : undefined;
  const opening = sim.createNewTieredWorldState({
    worldId: "world-likeness-soak", careerId: "career-likeness-soak", baseSeed: seed, startDate: "2027-03-01", world: start ? start.world : world, nationPack, controlledTeamId: null,
    worldStateVersion: PERSISTENT_WORLD_STATE_V24_VERSION, nameLayer: "V2", featuredPlayers: arm === "today",
  }).state as unknown as PersistentWorldStateV24;
  const input: sim.TieredSeasonInput = {
    worldId: "world-likeness-soak", careerId: "career-likeness-soak", seasonNumber: 1, seasonSeed: opening.currentSeasonSeed, startDate: "2027-03-01", world: opening.lifecycle.activeWorld, nationPack,
    tiers: TIERS, managedTeamId: null, ledgerNationality: Object.fromEntries(opening.nationalityLedger.map((e) => [e.playerId, e.nationId])),
    morale: { state: opening.morale as sim.TieredMoraleState, calendarYear: 2027 }, weather: TIERED_WEATHER_CONFIG_V1, internationalCaptain: "LC_FIXTURE_CAPTAIN_V3", ...(positions ? { positions } : {}),
  };
  const done = (figures: Partial<Row>): PartRow => ({ seed, arm, part, ...figures, seconds: Math.round((Date.now() - started) / 1000) });
  if (part === "cross") return done({ cross: playCross(seed, opening, positions) });
  const steps = sim.tieredSeasonDaySteps(input);
  let step = steps.next();
  while (!step.done) step = steps.next();
  const season = step.value.tierCompletions.map(figuresOf);
  return done({ champions: step.value.tables.map((t) => t.find((x) => x.rank === 1)!.teamId), finish: step.value.tables.map((t) => [...t].sort((x, y) => x.rank - y.rank).flatMap((x) => [x.teamId, x.points])), callUps: step.value.callUpsByClub, season });
}

/** The cross-tier round robin, everyone fit, on the grounds of the season's own fixtures. */
function playCross(seed: string, opening: PersistentWorldStateV24, positions: sim.TieredSelectionPositions | undefined): Row["cross"] {
  const pack = buildLifecycleRosterPack(opening.lifecycle.activeWorld, "likeness-round-robin", 1, 0);
  const grounds = new Map(opening.currentSeason.tiers.flatMap((t) => t.schedule.fixtures.map((f) => [f.homeTeamId, f.groundId] as const)));
  const eleven = new Map(TIERS.flat().map((teamId) => {
    const squad = squadOf(pack.world, teamId).map((player) => ({ player, condition: { fatigueBp: 0, availability: "AVAILABLE" as const, battingReadiness: 0, bowlingReadiness: 0 } }));
    return [teamId, positions ? sim.selectSeasonXIV4(teamId, squad, positions) : selectSeasonXIV2(teamId, squad)] as const;
  }));
  return [0, 1].map((upper) => {
    let upperWins = 0, decided = 0, matches = 0;
    for (const a of TIERS[upper]!) for (const b of TIERS[upper + 1]!) for (const [home, away] of [[a, b], [b, a]] as const) {
      let session = createRosterT20Session(pack, {
        gameId: "likeness", matchId: `likeness-${home}-${away}`, seed: `${seed}:${home}:${away}`, format: "T20",
        selection: { groundId: grounds.get(home)!, teams: [eleven.get(home)!, eleven.get(away)!] },
      }, { modelId: GAMEPLAY_T20_MODEL_ID, modelHash: GAMEPLAY_T20_MODEL_HASH });
      for (let n = 0; session.core.phase !== "COMPLETE"; n += 1) {
        if (n >= 1400) throw new Error("COMMAND_LIMIT");
        session = executeRosterT20Command(session, fixtureAutopilotStepV2(session as unknown as T20Session)).session;
      }
      matches += 1;
      const result = session.core.result!;
      if (result.kind === "WIN") { decided += 1; if (result.winnerTeamId === a) upperWins += 1; }
    }
    return { upperWins, decided, matches };
  });
}

function play() {
  const group = argValue("--group") ?? "tune";
  const output = argValue("--output");
  const done = new Set(output && existsSync(output) ? readFileSync(output, "utf8").trim().split("\n").filter(Boolean).map((l) => { const x = JSON.parse(l) as PartRow; return `${x.seed}|${x.arm}|${x.part}`; }) : []);
  for (let n = Number(argValue("--from") ?? 1); n <= Number(argValue("--to") ?? 1); n += 1) for (const arm of ARMS) for (const part of PARTS) {
    if (argValue("--part") !== undefined && argValue("--part") !== part) continue;
    if (argValue("--arm") !== undefined && argValue("--arm") !== arm) continue;
    const seed = `lcxxvi-likeness-${group}-${String(n).padStart(2, "0")}`;
    if (done.has(`${seed}|${arm}|${part}`)) continue;
    const row = JSON.stringify((process.argv.includes("--v27") ? playSeedV27 : playSeed)(seed, arm, part));
    console.log(row);
    if (output) appendFileSync(output, `${row}\n`);
  }
}

function judge(paths: readonly string[]) {
  const parts = paths.flatMap((p) => readFileSync(p, "utf8").trim().split("\n").map((l) => JSON.parse(l) as PartRow));
  const rows = parts.filter((x) => x.part === "season").map((x) => {
    const cross = parts.filter((y) => y.part === "cross" && y.seed === x.seed && y.arm === x.arm);
    if (cross.length !== 1) throw new Error(`${x.seed} ${x.arm}: ${cross.length} cross-tier rows`);
    return { ...x, cross: cross[0]!.cross } as Row;
  });
  const seeds = [...new Set(rows.map((x) => x.seed))].sort();
  const of = (seed: string, arm: Arm) => { const found = rows.filter((x) => x.seed === seed && x.arm === arm); if (found.length !== 1) throw new Error(`${seed} ${arm}: ${found.length} rows`); return found[0]!; };
  console.log(`${seeds.length} seeds: ${seeds[0]} to ${seeds.at(-1)}`);
  /** The whole difference and a 95% interval from leaving out one seed at a time. */
  const compare = (figure: (chosen: readonly string[], arm: Arm) => number, change: (today: number, now: number) => number) => {
    const at = (chosen: readonly string[]) => change(figure(chosen, "today"), figure(chosen, "new"));
    const parts = seeds.map((s) => at(seeds.filter((x) => x !== s)));
    const half = 1.96 * Math.sqrt((seeds.length - 1) * sd(parts) ** 2);
    return { today: figure(seeds, "today"), now: figure(seeds, "new"), change: at(seeds), low: at(seeds) - half, high: at(seeds) + half };
  };
  const show = (label: string, x: ReturnType<typeof compare>, unit: string, mark: number) =>
    console.log(`${label} | ${r(x.today)} -> ${r(x.now)} | ${r(x.change)} ${unit} (95% ${r(x.low)} to ${r(x.high)}) | mark ${mark} | ${verdict(Math.abs(x.change) <= mark)}`);
  const sum = (chosen: readonly string[], f: (s: string) => number) => chosen.reduce((a, s) => a + f(s), 0);
  const percent = (a: number, b: number) => 100 * (b / a - 1);
  for (const t of [0, 1, 2]) {
    const ratio = (top: "runs" | "wickets", under: "innings" | "legalBalls", times = 1) => (chosen: readonly string[], arm: Arm) => times * sum(chosen, (s) => of(s, arm).season[t]![top]) / sum(chosen, (s) => of(s, arm).season[t]![under]);
    show(`tier ${t + 1} runs an innings`, compare(ratio("runs", "innings"), percent), "%", marks.seasonFiguresPercent!);
    show(`tier ${t + 1} wickets an innings`, compare(ratio("wickets", "innings"), percent), "%", marks.seasonFiguresPercent!);
    show(`tier ${t + 1} runs an over`, compare(ratio("runs", "legalBalls", 6), percent), "%", marks.seasonFiguresPercent!);
  }
  for (const c of [0, 1]) show(`tier ${c + 1} beats tier ${c + 2}, share`, compare((chosen, arm) => 100 * sum(chosen, (s) => of(s, arm).cross[c]!.upperWins) / sum(chosen, (s) => of(s, arm).cross[c]!.decided), (a, b) => b - a), "points", marks.crossTierWinSharePoints!);
  for (const t of [0, 1, 2]) {
    const counts = (arm: Arm) => { const n = new Map<string, number>(); for (const s of seeds) n.set(of(s, arm).champions[t]!, (n.get(of(s, arm).champions[t]!) ?? 0) + 1); return [...n].sort((a, b) => b[1] - a[1]); };
    const top = counts("new")[0]!;
    console.log(`tier ${t + 1} titles | today ${counts("today").map((x) => x.join(" ")).join(", ")} | new ${counts("new").map((x) => x.join(" ")).join(", ")} | ${verdict(seeds.length >= 20 && top[1] / seeds.length <= marks.mostTitlesShare!)}`);
  }
}

/** Recorded, not judged: some clubs' results, and how far apart the clubs of each tier finish. The change is of each seed's own pair, with a 95% interval. */
function clubs(teamIds: readonly string[], paths: readonly string[]) {
  const rows = paths.flatMap((p) => readFileSync(p, "utf8").trim().split("\n").map((l) => JSON.parse(l) as PartRow)).filter((x) => x.part === "season");
  const seeds = [...new Set(rows.map((x) => x.seed))].sort();
  const tableOf = (seed: string, arm: Arm) => { const found = rows.filter((x) => x.seed === seed && x.arm === arm); if (found.length !== 1) throw new Error(`${seed} ${arm}: ${found.length} rows`); return found[0]!.table!; };
  console.log(`${seeds.length} seeds: ${seeds[0]} to ${seeds.at(-1)}`);
  const show = (label: string, figure: (tables: TableRow[][]) => number) => {
    const today = seeds.map((s) => figure(tableOf(s, "today"))), now = seeds.map((s) => figure(tableOf(s, "new"))), change = now.map((v, i) => v - today[i]!);
    const half = 1.96 * sd(change, 1) / Math.sqrt(seeds.length);
    console.log(`${label} | ${r(mean(today))} -> ${r(mean(now))} | ${r(mean(change))} (95% ${r(mean(change) - half)} to ${r(mean(change) + half)})`);
  };
  for (const id of teamIds) {
    const t = TIERS.findIndex((ids) => ids.includes(id)), row = (tables: TableRow[][]) => tables[t]!.find((x) => x.teamId === id)!;
    show(`${id} matches won, % of decided`, (x) => 100 * row(x).wins / (row(x).wins + row(x).losses));
    show(`${id} finishing place`, (x) => row(x).rank);
    show(`${id} first, % of seasons`, (x) => (row(x).rank === 1 ? 100 : 0));
    if (t > 0) show(`${id} promoted, % of seasons`, (x) => (row(x).rank <= 2 ? 100 : 0));
    if (t < 2) show(`${id} relegated, % of seasons`, (x) => (row(x).rank >= 7 ? 100 : 0));
  }
  for (const t of [0, 1, 2]) {
    show(`tier ${t + 1} spread of points between clubs (standard deviation)`, (x) => sd(x[t]!.map((c) => c.points)));
    show(`tier ${t + 1} points, first less last`, (x) => x[t]![0]!.points - x[t]!.at(-1)!.points);
    for (const arm of ARMS) console.log(`tier ${t + 1} promoted or first two, ${arm} | ${TIERS[t]!.map((id) => `${id} ${seeds.filter((s) => tableOf(s, arm)[t]!.slice(0, 2).some((c) => c.teamId === id)).length}`).join(", ")}`);
  }
}

const mode = process.argv[2];
if (mode === "ratings") ratings();
else if (mode === "play") play();
else if (mode === "judge") judge(process.argv.slice(3));
else if (mode === "clubs") clubs(process.argv[3]!.split(","), process.argv.slice(4));
else throw new Error("Give ratings, play, judge or clubs.");
process.exit(failed ? 1 : 0);
