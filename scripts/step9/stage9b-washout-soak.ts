/**
 * Plan step 9, stage 9B (docs/pavilion/step9/STAGE9B_WASHOUT_PLAN.md section 8.4; owner item 206, Q12): a multi-season
 * soak of a three-tier career with wash-outs (world state V20), paired with a world state V19 career from the same base
 * seed. It plays as `scripts/step8/stage8c-press-soak.ts` does: match day by match day on auto, press conferences left to
 * the assistant, the managed club keeping the players the computer's rule keeps and dropping out of every auction lot;
 * each season is closed twice from the same decisions, which must give the same opening byte for byte.
 *
 * Each match day is committed to a store in memory as the game commits it. After every season the career is exported,
 * imported into a new store through every check (the wash-out draws included) and reloaded; the reloaded state's hash
 * must be the played one's. The next season is played from the imported copy.
 *
 * Checked every season (exit 1 on any failure): each fixture is a wash-out exactly when its draw says so; every club has
 * played 14; a wash-out adds no player's match; squad limits; no balance below 0; in the first season of a pair, every
 * fixture on the days before the first wash-out is the same in both careers.
 * Recorded, not tuned: wash-outs by tier, club and forecast band; titles and movement places decided by 1 point or less;
 * item 153's refusals and champions; season-end morale; press counts and promises; the smallest squad available; export
 * size and season time. The summary flags any club outside a 99.9% binomial band over the run.
 *
 *   NODE_OPTIONS=--max-old-space-size=6144 node --import tsx scripts/step9/stage9b-washout-soak.ts \
 *     [--seasons 20] [--seed lcxxvi-stage8a-soak-a] [--managed team-12] [--no-pair] [--version 20|19|17 --upgrade-at N]
 *     [--layer | --edited] [--output <rows.jsonl>] [--checkpoint <prefix>] [--resume <prefix> --from N]
 *
 * `--version 19 --upgrade-at N` adds wash-outs at season N's opening; `--version 17` first takes 8C's upgrade and E2b's
 * label step at the same opening. Both are played without a pair. `--layer` is a name layer career and `--edited` one
 * from a Realism edit set (three ratings raised, two clubs swapped between tiers). `--checkpoint` writes each career's
 * newest export to `<prefix>-<career>.lcxxvi-world`; `--resume <prefix> --from N` continues from those files.
 * Nothing is written to the repository.
 */
import { appendFileSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { canonicalJson } from "@lcxxvi/contracts";
import {
  PERSISTENT_WORLD_STATE_V17_VERSION, PERSISTENT_WORLD_STATE_V18_VERSION, PERSISTENT_WORLD_STATE_V19_VERSION, PERSISTENT_WORLD_STATE_V20_VERSION, tierFixturePlayed,
  type PersistentWorldStateV17, type PersistentWorldStateV18, type PersistentWorldStateV19, type TieredAuctionDecision, type TieredForecastBand, type TieredMatchDayState,
  type TieredOpeningState, type TieredSeasonCompletion, type WorldEditSetV1,
} from "@lcxxvi/contracts/tiered";
import { isBowlingCapable } from "@lcxxvi/data";
import { TIERED_WORLD_PINS } from "@lcxxvi/data/tiered";
import { adviseTieredPressV1 } from "@lcxxvi/ai";
import { newPlayerEditSet, PLAYER_EDIT_FORMATS, setPlayerEditField, type PlayerEditPath } from "@lcxxvi/simulation";
import { runTieredAuction } from "@lcxxvi/simulation/auction";
import * as sim from "@lcxxvi/simulation/tiered";
import type { TieredCareerSaveState } from "@lcxxvi/simulation/tiered";
import { MemoryTieredWorldStore, TieredWorldRepository } from "@lcxxvi/persistence/tiered";
import { exportPortableCurrentStreamed, importPortableStreamed } from "@lcxxvi/persistence/tiered-portable";

const argValue = (flag: string) => { const i = process.argv.indexOf(flag); return i >= 0 ? process.argv[i + 1] : undefined; };
const seasons = Number(argValue("--seasons") ?? "20");
const seed = argValue("--seed") ?? "lcxxvi-stage8a-soak-a";
const managed = argValue("--managed") ?? "team-12";
const version = Number(argValue("--version") ?? "20");
const upgradeAt = argValue("--upgrade-at") ? Number(argValue("--upgrade-at")) : null;
const layer = process.argv.includes("--layer");
const useEdits = process.argv.includes("--edited");
const paired = version === 20 && !process.argv.includes("--no-pair");
const output = argValue("--output");
const checkpoint = argValue("--checkpoint");
const resume = argValue("--resume");
const from = Number(argValue("--from") ?? "1");
const worldStateVersion = { 17: PERSISTENT_WORLD_STATE_V17_VERSION, 19: PERSISTENT_WORLD_STATE_V19_VERSION, 20: PERSISTENT_WORLD_STATE_V20_VERSION }[version];
if (!worldStateVersion || (version === 20) !== (upgradeAt === null) || (layer && useEdits) || (version === 17 && useEdits) || (resume !== undefined) !== (argValue("--from") !== undefined)) {
  throw new Error("usage: --version 20, or 19 or 17 with --upgrade-at N; --layer or --edited, not both (--edited needs 19 or 20); --resume with --from");
}

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const { world, nationPack } = sim.verifyTieredWorldBytes(
  new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
  JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
  new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
);
const officer = adviseTieredPressV1;
const AT = "2027-03-01T00:00:00.000Z";
const OWNER = "owner-9b-soak";
const SAVE = "s";
let failed = false;
const fail = (message: string) => { failed = true; console.error(message); };
const emit = (row: unknown) => { console.log(JSON.stringify(row)); if (output) appendFileSync(output, `${JSON.stringify(row)}\n`); };
const turn = async () => { await new Promise<void>((resolve) => setImmediate(resolve)); };

/** A Realism edit set: three batters' timing raised to 90, and a tier 1 and a tier 2 club swapped. */
function editSet(): WorldEditSetV1 {
  let players = newPlayerEditSet({ editSetId: "es-0000000009b50a01", label: "Stage 9B soak set", base: world, baseWorldCanonicalSha256: TIERED_WORLD_PINS.worldCanonicalSha256, mode: "REALISM", now: AT });
  for (const p of world.players.filter((x) => x.role === "BATTER").slice(0, 3)) {
    for (const format of PLAYER_EDIT_FORMATS) players = setPlayerEditField(players, world, p.playerId, `skills.${format}.timing` as PlayerEditPath, 90, AT);
  }
  const set = sim.sealWorldEditSet({ ...sim.worldEditSetCore(sim.wrapPlayerEditSet(players)), tierSwaps: [{ teamIdA: "team-03", teamIdB: "team-16" }] });
  const { errors } = sim.checkWorldEditSet(world, set, nationPack);
  if (errors.length > 0) throw new Error(errors.map((e) => e.message).join("; "));
  return set;
}
const edits = useEdits ? editSet() : null;

/** One career: its store, and its state at the coming season's opening. */
type Career = { name: string; repo: TieredWorldRepository; opening: TieredOpeningState; clock: number };
const importInput = (now: number) => ({
  saveId: SAVE, title: "Stage 9B soak", ownerId: OWNER, now, updatedAt: AT, checkWorldEdit: () => undefined,
  checkWashouts: { record: sim.assertTieredRecordWashouts, state: sim.assertTieredSaveWashouts },
});
async function importCareer(name: string, bytes: Uint8Array): Promise<Career> {
  const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
  const { state } = await importPortableStreamed(repo, bytes, importInput(1_000));
  return { name, repo, opening: state as TieredOpeningState, clock: 1_000 };
}
const checkpointFile = (prefix: string, name: string) => `${prefix}-${name}.lcxxvi-world`;
async function start(name: string, startVersion: string): Promise<Career> {
  if (resume !== undefined) return importCareer(name, new Uint8Array(readFileSync(checkpointFile(resume, name))));
  const made = sim.createNewTieredWorldState({
    worldId: "world-stage8a-soak", careerId: "career-stage8a-soak", baseSeed: seed, startDate: "2027-03-01", world, nationPack, controlledTeamId: managed, worldStateVersion: startVersion,
    ...(layer ? { nameLayer: true } : {}), ...(edits ? { worldEditSet: edits } : {}),
  } as never) as ReturnType<typeof sim.createNewTieredWorldState>;
  const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
  if (!(await repo.acquireLease(SAVE, OWNER, 1_000))) throw new Error("lease");
  await repo.commit({ saveId: SAVE, kind: "AUTO", title: "Stage 9B soak", expectedRevision: null, state: made.state, ownerId: OWNER, now: 1_000, updatedAt: AT, rosterPacks: [made.seasonPack], ...(edits ? { worldEditSet: edits } : {}) });
  return { name, repo, opening: made.state as TieredOpeningState, clock: 1_000 };
}

/** Plays a season day by day, each day committed to the store as the game commits it. */
async function playSeason(career: Career): Promise<TieredMatchDayState> {
  let state: TieredCareerSaveState = career.opening;
  while (!sim.isTieredSeasonFinished(state)) {
    const step: Awaited<ReturnType<typeof sim.playTieredWorldToNextMatchDayAsync>> = await sim.playTieredWorldToNextMatchDayAsync({ state, nationPack, pressOfficer: officer }, turn);
    career.clock += 1;
    await career.repo.acquireLease(SAVE, OWNER, career.clock);
    await career.repo.commit({ saveId: SAVE, kind: "AUTO", title: "Stage 9B soak", expectedRevision: state.revision, state: step.state, ownerId: OWNER, now: career.clock, updatedAt: AT, archives: step.archives, rosterPacks: step.rosterPacks });
    state = step.state;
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
  const once = () => sim.closeTieredWorldSeason({ state: finished, nationPack, auction: { run: runTieredAuction, decisions: [...decisions] }, renewals, pressOfficer: officer });
  const closed = once();
  return { closed, replayIdentical: once().state.stateSha256 === closed.state.stateSha256 };
}

/** The upgrade at an opening: each step twice the same, the old state unchanged, the finished seasons' references kept. */
async function upgrade(career: Career, season: number): Promise<void> {
  const old = career.opening;
  const before = canonicalJson(old);
  const steps = (): TieredOpeningState => {
    let s = old;
    if (s.worldStateVersion === PERSISTENT_WORLD_STATE_V17_VERSION) s = sim.migrateTieredWorldStateV17ToV18(s as PersistentWorldStateV17);
    if (s.worldStateVersion === PERSISTENT_WORLD_STATE_V18_VERSION) s = sim.migrateTieredWorldStateV18ToV19(s as PersistentWorldStateV18);
    return sim.migrateTieredWorldStateV19ToV20(s as PersistentWorldStateV19);
  };
  const up = steps();
  const identical = canonicalJson(steps()) === canonicalJson(up);
  const oldUnchanged = canonicalJson(old) === before;
  const kept = canonicalJson(up.completedSeasons) === canonicalJson(old.completedSeasons) && canonicalJson(up.lifecycle) === canonicalJson(old.lifecycle) && canonicalJson(up.economy) === canonicalJson(old.economy);
  if (!identical || !oldUnchanged || !kept) fail(`upgrade at ${season}: identical ${identical}, old unchanged ${oldUnchanged}, kept ${kept}`);
  career.clock += 1;
  await career.repo.acquireLease(SAVE, OWNER, career.clock);
  await career.repo.commit({ saveId: SAVE, kind: "AUTO", title: "Stage 9B soak", expectedRevision: old.revision, state: up, ownerId: OWNER, now: career.clock, updatedAt: AT });
  career.opening = up;
  emit({ upgradedAt: season, from: old.worldStateVersion, to: up.worldStateVersion, identical, oldUnchanged, kept, stateSha256: up.stateSha256 });
}

const BANDS: readonly TieredForecastBand[] = ["FAIR", "UNSETTLED", "WET"];
type Totals = {
  seasons: number; washouts: number; fixtures: number; byTier: number[]; byClub: Record<string, number>; clubFixtures: number; bands: Record<string, [fixtures: number, washouts: number]>;
  closeTitles: number; closePlaces: number; places: number; refusals: number; champions: string[]; promisesMade: number; promisesExcused: number; morale: number[]; minAvailable: number;
};
const totalsOf: Record<string, Totals> = {};
const newTotals = (): Totals => ({
  seasons: 0, washouts: 0, fixtures: 0, byTier: [0, 0, 0], byClub: {}, clubFixtures: 0, bands: Object.fromEntries(BANDS.map((b) => [b, [0, 0] as [number, number]])),
  closeTitles: 0, closePlaces: 0, places: 0, refusals: 0, champions: [], promisesMade: 0, promisesExcused: 0, morale: [], minAvailable: 99,
});

async function season(career: Career, number: number): Promise<readonly TieredSeasonCompletion[]> {
  const totals = (totalsOf[career.name] ??= newTotals());
  const started = Date.now();
  const opening = career.opening;
  const weather = sim.tieredSaveWeather(opening);
  const finished = await playSeason(career);
  const playedSeconds = Math.round((Date.now() - started) / 1000);
  const { closed, replayIdentical } = close(finished);
  if (!replayIdentical) fail(`${career.name} season ${number}: the replayed close gave a different opening`);
  const next = closed.state as TieredOpeningState;
  const record = closed.completedRecord;
  career.clock += 1;
  await career.repo.acquireLease(SAVE, OWNER, career.clock);
  await career.repo.commit({ saveId: SAVE, kind: "AUTO", title: "Stage 9B soak", expectedRevision: finished.revision, state: next, ownerId: OWNER, now: career.clock, updatedAt: AT, completedRecords: [record], digestSets: [closed.digestSet] });

  const byTier = record.tiers.map((t) => t.completedMatches as readonly TieredSeasonCompletion[]);
  const all = byTier.flat();
  const wet = all.filter((c) => !tierFixturePlayed(c));
  for (const c of all) if (tierFixturePlayed(c) === (weather !== null && sim.tieredFixtureWashedOut(weather, c.fixtureId))) fail(`${career.name} season ${number}: ${c.fixtureId} does not match its draw`);
  for (const t of record.tiers) if (t.table.some((r) => r.played !== 14)) fail(`${career.name} season ${number}: a club did not play 14`);
  const playerMatches = sim.tierSeasonPlayers(all.filter(tierFixturePlayed)).reduce((n, p) => n + p.matches, 0);
  if (playerMatches !== (168 - wet.length) * 22) fail(`${career.name} season ${number}: ${playerMatches} player matches for ${wet.length} wash-outs`);
  const bands: Record<string, [number, number]> = Object.fromEntries(BANDS.map((b) => [b, [0, 0]]));
  if (weather) for (const c of all) { const b = bands[sim.tieredFixtureForecast(weather, c.fixtureId)]!; b[0] += 1; if (!tierFixturePlayed(c)) b[1] += 1; }

  // Titles and movement places decided by 1 point or less.
  const points = record.tiers.map((t) => [...t.table].sort((a, b) => a.rank - b.rank).map((r) => r.points));
  const titleMargin = points[0]![0]! - points[0]![1]!;
  const placeMargins = [points[0]![5]! - points[0]![6]!, points[1]![1]! - points[1]![2]!, points[1]![5]! - points[1]![6]!, points[2]![1]! - points[2]![2]!];

  const byId = new Map(next.lifecycle.activeWorld.players.map((p) => [p.playerId, p]));
  for (const t of next.lifecycle.activeWorld.teams) {
    const squad = t.squadIds.map((id) => byId.get(id)!);
    if (squad.length < 18 || squad.length > 22 || !squad.some((p) => p.role === "KEEPER") || squad.filter(isBowlingCapable).length < 5) fail(`${career.name} season ${number}: ${t.teamId} squad below its floor (${squad.length})`);
  }
  if (next.economy.cash.balances.some((b) => b.balanceK < 0)) fail(`${career.name} season ${number}: a balance below 0`);
  if (next.worldStateVersion !== opening.worldStateVersion) fail(`${career.name} season ${number}: the opening is ${next.worldStateVersion}`);

  const refusals = next.economy.ledger.filter((e) => e.seasonNumber === number + 1 && e.summary.includes("refused a renewal")).length;
  // Counted after the last conference, which the close leaves to the assistant in the same way.
  const now = sim.tieredSavePress(sim.tieredSavePress(finished, officer)?.press?.open ? sim.answerTieredPress(finished, null, officer) : finished, officer);
  const people = finished.opening.lifecycle.activeWorld.players;
  const morale = now ? Math.round((people.reduce((t, p) => t + now.tracker.moraleOf(p.playerId), 0) / people.length) * 10) / 10 : null;
  const topics: Record<string, number> = {};
  for (const e of now?.press?.log ?? []) for (const q of e.questions) topics[q.topic] = (topics[q.topic] ?? 0) + 1;
  const minAvailable = Math.min(...Object.values(finished.progress.minimumAvailableByClub));

  // Export, import through every check, reload: the played state, byte for byte. The next season plays on from the copy.
  const exportedAt = Date.now();
  const bytes = await exportPortableCurrentStreamed(career.repo, SAVE, AT);
  const copy = await importCareer(career.name, bytes);
  const reloaded = await copy.repo.load(SAVE);
  const reloadIdentical = copy.opening.stateSha256 === next.stateSha256 && canonicalJson(reloaded!.state) === canonicalJson(next);
  if (!reloadIdentical) fail(`${career.name} season ${number}: the imported career is not the played one`);
  career.repo = copy.repo;
  career.opening = reloaded!.state as TieredOpeningState;
  career.clock = copy.clock;
  if (checkpoint) { const file = checkpointFile(checkpoint, career.name); writeFileSync(`${file}.tmp`, bytes); renameSync(`${file}.tmp`, file); }

  totals.seasons += 1;
  if (weather) {
    totals.washouts += wet.length;
    totals.fixtures += all.length;
    totals.clubFixtures += 14;
    byTier.forEach((list, i) => { totals.byTier[i]! += list.filter((c) => !tierFixturePlayed(c)).length; });
    for (const c of wet) for (const id of [c.homeTeamId, c.awayTeamId]) totals.byClub[id] = (totals.byClub[id] ?? 0) + 1;
    for (const b of BANDS) { totals.bands[b]![0] += bands[b]![0]; totals.bands[b]![1] += bands[b]![1]; }
  }
  totals.closeTitles += titleMargin <= 1 ? 1 : 0;
  totals.closePlaces += placeMargins.filter((m) => m <= 1).length;
  totals.places += placeMargins.length;
  totals.refusals += refusals;
  totals.champions.push(record.championTeamId);
  totals.promisesMade += now?.press?.counts.promisesMade ?? 0;
  totals.promisesExcused += now?.press?.counts.promisesExcused ?? 0;
  if (morale !== null) totals.morale.push(morale);
  totals.minAvailable = Math.min(totals.minAvailable, minAvailable);
  emit({
    career: career.name, season: number, version: opening.worldStateVersion, recordVersion: record.completedSeasonVersion, washouts: wet.length, byTier: byTier.map((l) => l.filter((c) => !tierFixturePlayed(c)).length),
    managedWashouts: wet.filter((c) => c.homeTeamId === managed || c.awayTeamId === managed).length, bands, champion: record.championTeamId, titleMargin, placeMargins, refusals, seasonEndMorale: morale,
    conferences: now?.press?.log.length ?? 0, oneQuestion: now?.press?.counts.oneQuestion ?? 0, topics, promises: { made: now?.press?.counts.promisesMade ?? 0, kept: now?.press?.counts.promisesKept ?? 0, excused: now?.press?.counts.promisesExcused ?? 0, broken: now?.press?.counts.promisesBroken ?? 0 },
    minAvailable, exportBytes: bytes.byteLength, replayIdentical, reloadIdentical, playedSeconds, checkSeconds: Math.round((Date.now() - exportedAt) / 1000), openingSha256: next.stateSha256,
    maxRssMiB: Math.round(process.resourceUsage().maxRSS / 1024),
  });
  return all;
}

const careers: Career[] = [await start(`v${version}`, worldStateVersion)];
if (paired) careers.push(await start("v19-pair", PERSISTENT_WORLD_STATE_V19_VERSION));
for (let number = from; number <= seasons; number += 1) {
  if (upgradeAt === number) await upgrade(careers[0]!, number);
  const played: (readonly TieredSeasonCompletion[])[] = [];
  for (const career of careers) played.push(await season(career, number));
  if (paired && number === 1) {
    const firstWet = played[0]!.filter((c) => !tierFixturePlayed(c)).map((c) => c.matchDayDate).sort()[0] ?? "9999";
    const pair = new Map(played[1]!.map((c) => [c.fixtureId, c.sourceCompletionSha256]));
    const before = played[0]!.filter((c) => c.matchDayDate < firstWet);
    const same = before.every((c) => pair.get(c.fixtureId) === c.sourceCompletionSha256);
    if (!same) fail("season 1: a fixture before the first wash-out differs between the pair");
    emit({ pairedUntil: firstWet, fixturesBefore: before.length, same });
  }
}

/** The smallest and largest counts inside a two-sided 99.9% binomial band. */
function binomialBand(n: number, p: number): [number, number] {
  let term = (1 - p) ** n, below = 0, low = 0, high = n;
  let lowSet = false;
  for (let k = 0; k <= n; k += 1) {
    if (!lowSet && below + term > 0.0005) { low = k; lowSet = true; }
    below += term;
    if (1 - below < 0.0005) { high = k; break; }
    term = (term * (n - k) * p) / ((k + 1) * (1 - p));
  }
  return [low, high];
}
for (const [name, t] of Object.entries(totalsOf)) {
  const band = t.clubFixtures > 0 ? binomialBand(t.clubFixtures, 0.05) : null;
  const titles: Record<string, number> = {};
  for (const c of t.champions) titles[c] = (titles[c] ?? 0) + 1;
  emit({
    summary: true, career: name, seed, version: name === "v19-pair" ? 19 : version, upgradeAt, layer, edited: useEdits, from, seasons: t.seasons, washouts: t.washouts, fixtures: t.fixtures, rate: t.fixtures ? t.washouts / t.fixtures : null, byTier: t.byTier,
    byClub: t.byClub, clubBand999: band, clubsOutside: band ? world.teams.map((x) => x.teamId).filter((id) => (t.byClub[id] ?? 0) < band[0] || (t.byClub[id] ?? 0) > band[1]) : [], managedWashouts: t.byClub[managed] ?? 0,
    bands: t.bands, closeTitles: t.closeTitles, closePlaces: t.closePlaces, places: t.places, refusals: t.refusals, champions: t.champions, titles, team05Titles: titles["team-05"] ?? 0,
    promisesMade: t.promisesMade, promisesExcused: t.promisesExcused, seasonEndMorale: t.morale.length ? Math.round((t.morale.reduce((a, b) => a + b, 0) / t.morale.length) * 10) / 10 : null, minAvailable: t.minAvailable, failed,
  });
}
process.exit(failed ? 1 : 0);
