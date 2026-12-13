/**
 * Plan step 5, stage 5E (docs/pavilion/step5/STAGE5E_SAVE_SIZE.md): a world state V10 career gives the same game as a
 * world state V9 career. For one seed and club, the V9 career is played in memory and the V10 career from a store
 * (loaded, played and committed each match day, closed and committed each season, as the app does). Season 2 plays the
 * club's own tier fixtures as user matches (the policy's eleven, played to the end by the fixture autopilot); the other
 * seasons are on auto. Compared, each match day: the season progress (canonical JSON hash) and the kept archives; each
 * season: `careerSeasonSha256`, the record's `recordSha256` and canonical JSON hash, the digest set's hash, and the next
 * opening without its version id and state hash (and its lifecycle, economy and career projection hashes).
 *
 *   node --import tsx scripts/step5/tiered-save-size-determinism.ts --seed <seed> --managed <team> --seasons 3 --out <file.json>
 *
 * Exit 1 when anything differs. Writes only the `--out` file (keep it out of the repository).
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { canonicalJson } from "@lcxxvi/contracts";
import { PERSISTENT_WORLD_STATE_V10_VERSION, PERSISTENT_WORLD_STATE_V9_USER_MATCHES_VERSION } from "@lcxxvi/contracts/tiered";
import { MemoryTieredWorldStore, TieredWorldRepository, type TieredCareerSaveState, type TieredMatchEventArchive } from "@lcxxvi/persistence/tiered";
import { createRosterT20Session, executeRosterT20Command, fixtureAutopilotStepV2 } from "@lcxxvi/simulation";
import {
  closeTieredWorldSeason, createNewTieredWorldState, isTieredMatchDayState, isTieredSeasonFinished, playTieredWorldToNextMatchDayAsync, prepareTieredUserMatch,
  verifyTieredWorldBytes, type TieredWorldSeasonAdvance,
} from "@lcxxvi/simulation/tiered";

const argValue = (flag: string) => { const i = process.argv.indexOf(flag); return i >= 0 ? process.argv[i + 1] : undefined; };
const SEED = argValue("--seed") ?? "lcxxvi-step5-proof-v1";
const MANAGED = argValue("--managed") ?? "team-12";
const SEASONS = Number(argValue("--seasons") ?? "3");
const USER_SEASON = Number(argValue("--user-season") ?? "2");
const OUT = argValue("--out");
const SAVE_ID = "determinism";
const OWNER = "stage5e";
const IDS = SEED.includes("stage3b")
  ? { worldId: "world-step5-stage3b", careerId: "career-step5-stage3b" }
  : { worldId: "world-step5-proof", careerId: "career-step5-proof" };

const { world, nationPack } = verifyTieredWorldBytes(
  new Uint8Array(readFileSync("packages/data/worlds/fictional-tiers-24-01.json")),
  JSON.parse(readFileSync("packages/data/worlds/fictional-tiers-24-01.manifest.json", "utf8")),
  new Uint8Array(readFileSync("packages/data/worlds/fictional-nations-08-01.json")),
);
const sha = (value: unknown) => createHash("sha256").update(canonicalJson(value)).digest("hex");
const turn = () => new Promise<void>((resolve) => setImmediate(resolve));
const body = (state: TieredCareerSaveState) => { const { worldStateVersion: _v, stateSha256: _h, ...rest } = state as { worldStateVersion: string; stateSha256: string }; void _v; void _h; return rest; };
const differences: string[] = [];
const same = (a: unknown, b: unknown, what: string) => { if (canonicalJson(a) !== canonicalJson(b)) differences.push(what); };

/** The user's match for the day (season `USER_SEASON` only): the policy's eleven, played to the end by the autopilot. */
function userMatchOf(state: TieredCareerSaveState, season: number) {
  if (season !== USER_SEASON) return undefined;
  const setup = prepareTieredUserMatch({ state, nationPack });
  if (!setup) return undefined;
  let session = createRosterT20Session(setup.rosterPack, {
    gameId: setup.gameId, matchId: setup.matchId, seed: setup.matchSeed, format: "T20", selection: { groundId: setup.groundId, teams: setup.selections },
  }, { modelId: setup.modelId, modelHash: setup.modelHash } as never);
  while (session.core.phase !== "COMPLETE") session = executeRosterT20Command(session, fixtureAutopilotStepV2(session as never)).session;
  return { fixtureId: setup.fixtureId, session: JSON.parse(JSON.stringify(session)) as unknown };
}

const archiveIds = (archives: readonly TieredMatchEventArchive[]) => archives.map((a) => `${(a as { fixtureId?: string }).fixtureId ?? (a as { internationalFixtureId?: string }).internationalFixtureId}:${sha(a).slice(0, 16)}`);
const seasonDigest = (a: TieredWorldSeasonAdvance) => ({
  careerSeasonSha256: a.careerSeason.careerSeasonSha256, recordSha256: a.completedRecord.recordSha256, recordCanonicalSha256: sha(a.completedRecord),
  digestSetSha256: sha(a.digestSet), nextOpeningBodySha256: sha(body(a.state)),
  lifecycleSha256: a.state.lifecycle.lifecycleSha256, economySha256: a.state.economy.economySha256, projectionSha256: a.state.careerProjection.projectionSha256,
});

const started = Date.now();
const career = { ...IDS, baseSeed: SEED, startDate: "2027-03-01", world, nationPack, controlledTeamId: MANAGED } as const;
const v9 = createNewTieredWorldState({ ...career, worldStateVersion: PERSISTENT_WORLD_STATE_V9_USER_MATCHES_VERSION });
const v10 = createNewTieredWorldState({ ...career, worldStateVersion: PERSISTENT_WORLD_STATE_V10_VERSION });
same(body(v9.state), body(v10.state), "the new careers differ apart from the version id");
const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
const lease = async () => { if (!(await repo.acquireLease(SAVE_ID, OWNER, Date.now()))) throw new Error("lease"); };
await lease();
await repo.commit({ saveId: SAVE_ID, kind: "AUTO", title: "Stage 5E", expectedRevision: null, state: v10.state, ownerId: OWNER, now: Date.now(), updatedAt: "2027-03-01T00:00:00.000Z", rosterPacks: [v10.seasonPack] });
let memory: TieredCareerSaveState = v9.state as TieredCareerSaveState;
const seasons: unknown[] = [];
for (let season = 1; season <= SEASONS; season += 1) {
  let days = 0;
  let userMatches = 0;
  for (;;) {
    const loaded = (await repo.load(SAVE_ID))!;
    if (loaded.recovered) differences.push(`season ${season}: the store recovered`);
    if (isTieredSeasonFinished(loaded.state)) break;
    days += 1;
    const persistedUser = userMatchOf(loaded.state, season);
    const memoryUser = userMatchOf(memory, season);
    same(persistedUser?.fixtureId ?? null, memoryUser?.fixtureId ?? null, `season ${season} day ${days}: user fixture`);
    if (persistedUser) userMatches += 1;
    const p = await playTieredWorldToNextMatchDayAsync({ state: loaded.state, nationPack, ...(persistedUser ? { userMatch: persistedUser } : {}) }, async () => { await turn(); });
    const m: Awaited<ReturnType<typeof playTieredWorldToNextMatchDayAsync>> = await playTieredWorldToNextMatchDayAsync({ state: memory, nationPack, ...(memoryUser ? { userMatch: memoryUser } : {}) }, async () => { await turn(); });
    same(sha(p.state.progress), sha(m.state.progress), `season ${season} day ${days}: progress`);
    same(archiveIds(p.archives), archiveIds(m.archives), `season ${season} day ${days}: kept archives`);
    await lease();
    await repo.commit({
      saveId: SAVE_ID, kind: "AUTO", title: "Stage 5E", expectedRevision: loaded.state.revision, state: p.state, ownerId: OWNER, now: Date.now(),
      updatedAt: `${p.state.progress.lastPlayedDate}T00:00:00.000Z`, archives: p.archives, rosterPacks: p.rosterPacks,
    });
    memory = m.state;
  }
  const last = (await repo.load(SAVE_ID))!.state;
  if (!isTieredMatchDayState(last) || !isTieredMatchDayState(memory)) throw new Error("not at a match day");
  const pc = closeTieredWorldSeason({ state: last, nationPack });
  const mc = closeTieredWorldSeason({ state: memory, nationPack });
  await lease();
  await repo.commit({
    saveId: SAVE_ID, kind: "AUTO", title: "Stage 5E", expectedRevision: last.revision, state: pc.state, ownerId: OWNER, now: Date.now(),
    updatedAt: `${pc.state.currentSeason.careerState.startDate}T00:00:00.000Z`, completedRecords: [pc.completedRecord], digestSets: [pc.digestSet],
  });
  const reloaded = (await repo.load(SAVE_ID))!.state;
  if (reloaded.stateSha256 !== pc.state.stateSha256 || reloaded.worldStateVersion !== PERSISTENT_WORLD_STATE_V10_VERSION) differences.push(`season ${season}: the reloaded V10 opening is not the committed one`);
  const persisted = seasonDigest(pc);
  const unpersisted = seasonDigest(mc);
  same(persisted, unpersisted, `season ${season}: season digest`);
  seasons.push({ season, matchDays: days, userMatches, v10Persisted: persisted, v9Memory: unpersisted, equal: canonicalJson(persisted) === canonicalJson(unpersisted) });
  process.stderr.write(`${SEED} season ${season}: ${days} days, ${userMatches} user matches, ${persisted.careerSeasonSha256.slice(0, 12)} equal ${canonicalJson(persisted) === canonicalJson(unpersisted)}\n`);
  memory = mc.state;
}
const result = { seed: SEED, managed: MANAGED, seasons: SEASONS, userSeason: USER_SEASON, wallMs: Date.now() - started, differences, seasonsCompared: seasons, verdict: differences.length === 0 ? "PASS" : "FAIL" };
if (OUT) writeFileSync(OUT, `${JSON.stringify(result, null, 1)}\n`);
process.stderr.write(`${SEED}: ${result.verdict}, ${differences.length} differences, ${Math.round(result.wallMs / 1000)} s\n`);
if (differences.length > 0) process.exitCode = 1;
