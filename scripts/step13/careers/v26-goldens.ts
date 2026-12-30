/**
 * Mark C8 of docs/decisions/ADR-054-CAREERS-ON-T20-05.md: a career made before world state V27 stays the same, byte for byte.
 *
 *   npx tsc -b && npx vite-node scripts/step13/careers/v26-goldens.ts --write   (once, before any V27 code)
 *   npx tsc -b && npx vite-node scripts/step13/careers/v26-goldens.ts           (every later check; exit code 1 on a difference)
 *
 * One V26 career plays season 1: the player's own first match through the match screen's path, everything else on auto, from the
 * store at every match day. It holds the hash of the save, the kept matches and the digests after each match day, the closed
 * season's record, the next opening, and the export at four points. V25 and V24 careers are held at their opening, first match day and export.
 * MEASUREMENT ONLY: nothing in the game imports this file.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { setImmediate } from "node:timers";
import { canonicalJson } from "@lcxxvi/contracts";
import { PERSISTENT_WORLD_STATE_V24_VERSION, PERSISTENT_WORLD_STATE_V25_VERSION, PERSISTENT_WORLD_STATE_V26_VERSION, type TieredAuctionDecision, type TieredMatchDayState } from "@lcxxvi/contracts/tiered";
import { adviseTieredPressV1 as pressOfficer } from "@lcxxvi/ai";
import { MemoryTieredWorldStore, TieredWorldRepository } from "@lcxxvi/persistence/tiered";
import { exportPortableCurrentStreamed, portableArchiveVersion } from "@lcxxvi/persistence/tiered-portable";
import { createRosterT20Session, executeRosterT20Command, fixtureAutopilotStepV3, type T20Session } from "@lcxxvi/simulation";
import { runTieredAuction } from "@lcxxvi/simulation/auction";
import * as sim from "@lcxxvi/simulation/tiered";
import { ABILITIES, NATIONS, TIERED_WORLD } from "../../../tests/helpers/tiered-t20-06.js";

const FILE = new URL("../../../docs/pavilion/step13/v26-career-goldens.json", import.meta.url);
const AT = "2027-03-01T00:00:00.000Z", OWNER = "owner-goldens", SEED = "lcxxvi-careers-v26-golden-01", CLUB = "team-06";
const turn = () => new Promise<void>((resolve) => { setImmediate(resolve); });
const sha = (value: unknown) => createHash("sha256").update(value instanceof Uint8Array ? value : canonicalJson(value)).digest("hex");
type Advance = Awaited<ReturnType<typeof sim.playTieredWorldToNextMatchDayAsync>>;
type Commit = Parameters<TieredWorldRepository["commit"]>[0];

const create = (worldStateVersion: string) => sim.createNewTieredWorldState({
  worldId: "world-goldens", careerId: `career-${SEED}`, baseSeed: SEED, startDate: "2027-03-01", world: TIERED_WORLD, nationPack: NATIONS, controlledTeamId: CLUB, worldStateVersion, nameLayer: "V2",
  ...(worldStateVersion === PERSISTENT_WORLD_STATE_V24_VERSION ? {} : { abilities: ABILITIES }),
} as never);

/** A career in its own store, which every step reads back. */
async function career(version: string) {
  const made = create(version), repo = new TieredWorldRepository(new MemoryTieredWorldStore());
  if (!(await repo.acquireLease("s", OWNER, 1_000))) throw new Error("LEASE");
  let revision: number | null = null, now = 1_000;
  const commit = async (state: sim.TieredCareerSaveState, rest: Partial<Commit>) => {
    await repo.commit({ saveId: "s", kind: "AUTO", title: "Goldens", ownerId: OWNER, updatedAt: AT, expectedRevision: revision, state, now: (now += 1), ...rest } as Commit);
    revision = state.revision;
  };
  const load = async () => (await repo.load("s"))!.state as sim.TieredCareerSaveState;
  const exported = async () => { const file = await exportPortableCurrentStreamed(repo, "s", AT); return { version: portableArchiveVersion(file), bytes: file.byteLength, sha256: sha(file) }; };
  await commit(made.state as unknown as sim.TieredCareerSaveState, { rosterPacks: [made.seasonPack] as never });
  return { made, commit, load, exported };
}
const dayOf = (d: Advance) => [(d.state as TieredMatchDayState).progress.lastPlayedDate, sha(d.state), sha(d.archives)] as const;

/** The player's match as the match screen gives it back: played to the end, then through JSON. */
function ownMatch(state: sim.TieredCareerSaveState) {
  const setup = sim.prepareTieredUserMatch({ state, nationPack: NATIONS, pressOfficer } as never)!;
  let s = createRosterT20Session(setup.rosterPack, { gameId: setup.gameId, matchId: setup.matchId, seed: setup.matchSeed, format: "T20", selection: { groundId: setup.groundId, teams: setup.selections } }, { modelId: setup.modelId, modelHash: setup.modelHash } as never);
  while (s.core.phase !== "COMPLETE") s = executeRosterT20Command(s, fixtureAutopilotStepV3(s as unknown as T20Session)).session;
  return { fixtureId: sim.tieredUserMatchFixtureId(state)!, session: JSON.parse(JSON.stringify(s)) as unknown };
}

async function season(version: string) {
  const c = await career(version), out: Record<string, unknown> = { opening: sha(await c.load()), openingExport: await c.exported() }, days: unknown[] = [];
  let own: string | null = null;
  for (let state = await c.load(); !sim.isTieredSeasonFinished(state); state = await c.load()) {
    const washed = sim.tieredUserMatchWashedOut(state);
    const userMatch: ReturnType<typeof ownMatch> | undefined = own === null && !washed && sim.tieredUserMatchFixtureId(state) !== null ? ownMatch(state) : undefined;
    const next = await sim.playTieredWorldToNextMatchDayAsync({ state, nationPack: NATIONS, pressOfficer, ...(userMatch ? { userMatch } : {}) } as never, turn);
    if (userMatch) own = userMatch.fixtureId;
    await c.commit(next.state, { archives: next.archives, rosterPacks: next.rosterPacks } as never);
    days.push(dayOf(next));
    if (days.length === 1) out.firstDayExport = await c.exported();
  }
  out.ownMatch = own; out.days = days; out.finishedExport = await c.exported();
  const state = (await c.load()) as TieredMatchDayState;
  const setup = sim.previewTieredRenewals({ state, nationPack: NATIONS, pressOfficer });
  const renewals = { decisions: setup.candidates.map((x) => [x.player.playerId, x.suggestedKeep ? x.preferredTermSeasons : 0] as [string, number]) };
  const decisions: TieredAuctionDecision[] = [], close = { state, nationPack: NATIONS, renewals, pressOfficer };
  const auction = sim.previewTieredAuction({ ...close, auction: { run: runTieredAuction, decisions } }).setup;
  while (!runTieredAuction(auction, decisions).complete) decisions.push("D");
  const closed = sim.closeTieredWorldSeason({ ...close, auction: { run: runTieredAuction, decisions } });
  out.record = closed.completedRecord.recordSha256; out.nextOpening = sha(closed.state);
  await c.commit(closed.state as unknown as sim.TieredCareerSaveState, { completedRecords: [closed.completedRecord], digestSets: [closed.digestSet] } as never);
  out.nextOpeningExport = await c.exported();
  return out;
}
async function firstDay(version: string) {
  const c = await career(version), next = await sim.playTieredWorldToNextMatchDayAsync({ state: await c.load(), nationPack: NATIONS, pressOfficer } as never, turn);
  const opening = sha(await c.load());
  await c.commit(next.state, { archives: next.archives, rosterPacks: next.rosterPacks } as never);
  return { opening, day: dayOf(next), export: await c.exported() };
}

const began = Date.now();
const found = { seed: SEED, club: CLUB, v24: await firstDay(PERSISTENT_WORLD_STATE_V24_VERSION), v25: await firstDay(PERSISTENT_WORLD_STATE_V25_VERSION), v26: await season(PERSISTENT_WORLD_STATE_V26_VERSION) };
const text = `${JSON.stringify(found, null, 1)}\n`;
console.log(`${(found.v26.days as unknown[]).length} match days, ${Math.round((Date.now() - began) / 1000)} s`);
if (process.argv.includes("--write")) writeFileSync(FILE, text);
else if (readFileSync(FILE, "utf8") === text) console.log("PASS: the same bytes as before");
else {
  const held = JSON.parse(readFileSync(FILE, "utf8")) as typeof found;
  for (const part of ["v24", "v25"] as const) if (canonicalJson(held[part]) !== canonicalJson(found[part])) console.log(`DIFFERENT: ${part}`);
  for (const [key, value] of Object.entries(found.v26)) if (canonicalJson(held.v26[key] ?? null) !== canonicalJson(value ?? null)) console.log(`DIFFERENT: v26 ${key}`);
  process.exitCode = 1;
}
