/**
 * Plan step 8, stage 8C (docs/pavilion/step8/STAGE8C_PRESS_DESIGN.md section 11; owner items 172, 173 and 177 to 181):
 * a multi-season soak of a three-tier career with press conferences (world state V18), or of a world state V17 career
 * for comparison (`--version 17`). It plays as `stage8b-traits-soak.ts` does: each season match day by match day on
 * auto; the managed club keeps the players the computer's rule would keep; the auction is held with the managed club
 * dropping out of every lot; the season is closed, then closed again from the same decisions, and the two openings must
 * be the same byte for byte.
 *
 * The managed club's conferences are answered after each match day by the named strategy (`--press`), as the PRESS
 * command does: `assistant` (the assistant's answers), `praise` (A to WIN, LOSS, STAR, FORM, MISFIRE, CAPTAIN and
 * TARGET, the assistant's choice for SLUMP), `critic` (B to LOSS, SLUMP, CAPTAIN and MISFIRE, the assistant's choice
 * elsewhere) or `promise-break` (A to every SLUMP, the assistant's choice elsewhere). [Inference] `promise-break`
 * plays the next match with the computer's eleven, as the page does when the user plays on without choosing one. With
 * `--break-eleven` it plays the design's variant instead: at the managed club's next tier fixture after a promise, the
 * computer's eleven with the subject swapped for the first available squad player of the same kind (keeper or not,
 * bowling-capable or not), played as a user match on the fixture autopilot, so the promise is broken unless the subject
 * is unavailable. Computer clubs answer by their rule.
 *
 * Per season it records item 153's refusals and champions (as 8B's soak), refusals at every club, renewals, auction
 * lots, squad sizes and clubs below the floor, morale at the season end; and, with press: conferences a season by club
 * (at most 14), the managed club's one-question conferences, press lines by code, the Player and Squad caps for every
 * player, promises made, kept, excused and broken, targets set and missed. Each season's finished save is reloaded
 * through the load checks and replayed to the same morale. With `--late N` season N is played twice more: once with
 * every managed conference answered by PRESS with the assistant's answers, once left open for the next ADVANCE, and
 * the two closed openings must be byte-identical but for the revision and its hash (the late-answer rule of design 3.3). With `--version 17
 * --upgrade-at N` the career is upgraded to V18 at season N's opening (twice, which must give the same state, with the
 * old state unchanged), then plays on as V18. With `--version 15 --upgrade-at N` the career first takes 8B's upgrade to
 * V17 at season N's opening, then 8C's to V18 at the same opening (each twice, with the old state unchanged).
 *
 * Each row also carries the next opening's morale hash (`moraleSha256`); a `--layer` career's must equal the fictional
 * career's on the same seed. With `--checkpoint <file>` each season's next opening is written there (overwritten), and
 * `--resume <file> --from N` starts at season N from such a file, for a run stopped by a container restart; the rows of
 * a resumed run continue the file and the summary then covers the resumed seasons only.
 *
 *   NODE_OPTIONS=--max-old-space-size=6144 node --import tsx scripts/step8/stage8c-press-soak.ts \
 *     [--version 18] [--press assistant] [--layer] [--seasons 20] [--seed lcxxvi-stage8a-soak-a] [--managed team-12]
 *     [--upgrade-at N] [--late N] [--break-eleven] [--checkpoint <file>] [--resume <file> --from N] [--output <rows.jsonl>]
 *
 * Nothing is written to the repository. Exit 1 on any failed check.
 */
import { appendFileSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { canonicalJson } from "@lcxxvi/contracts";
import {
  PERSISTENT_WORLD_STATE_V15_VERSION, PERSISTENT_WORLD_STATE_V17_VERSION, PERSISTENT_WORLD_STATE_V18_VERSION, TIERED_PRESS_REASONS, type PersistentWorldStateV15,
  type PersistentWorldStateV17, type TieredAuctionDecision,
  type TieredMatchDayState, type TieredOpeningState,
} from "@lcxxvi/contracts/tiered";
import { isBowlingCapable } from "@lcxxvi/data";
import { adviseTieredPressV1 } from "@lcxxvi/ai";
import { createRosterT20Session, executeRosterT20Command, fixtureAutopilotStepV2 } from "@lcxxvi/simulation";
import { runTieredAuction } from "@lcxxvi/simulation/auction";
import * as sim from "@lcxxvi/simulation/tiered";
import type { TieredCareerSaveState, TieredPressConferenceQuestions, TieredUserMatch, TieredUserMatchSetup } from "@lcxxvi/simulation/tiered";
import { tieredSaveOpening, validateTieredCareerSaveState } from "@lcxxvi/persistence/tiered";

const argValue = (flag: string) => { const i = process.argv.indexOf(flag); return i >= 0 ? process.argv[i + 1] : undefined; };
const version = Number(argValue("--version") ?? "18");
const strategy = argValue("--press") ?? "assistant";
const layer = process.argv.includes("--layer");
const seasons = Number(argValue("--seasons") ?? "20");
const seed = argValue("--seed") ?? "lcxxvi-stage8a-soak-a";
const managed = argValue("--managed") ?? "team-12";
const upgradeAt = argValue("--upgrade-at") ? Number(argValue("--upgrade-at")) : null;
const late = argValue("--late") ? Number(argValue("--late")) : null;
const output = argValue("--output");
const breakEleven = process.argv.includes("--break-eleven");
const checkpoint = argValue("--checkpoint");
const resume = argValue("--resume");
const from = Number(argValue("--from") ?? "1");
const worldStateVersion = { 15: PERSISTENT_WORLD_STATE_V15_VERSION, 17: PERSISTENT_WORLD_STATE_V17_VERSION, 18: PERSISTENT_WORLD_STATE_V18_VERSION }[version];
if (!worldStateVersion || !["assistant", "praise", "critic", "promise-break"].includes(strategy) || (upgradeAt !== null && version === 18) || (version === 15 && upgradeAt === null)
  || (breakEleven && strategy !== "promise-break") || (resume !== undefined) !== (argValue("--from") !== undefined)) {
  throw new Error("usage: --version 15, 17 or 18; --press assistant, praise, critic or promise-break; --upgrade-at with 15 or 17 (15 needs it); --break-eleven with promise-break; --resume with --from");
}
const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const { world, nationPack } = sim.verifyTieredWorldBytes(
  new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
  JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
  new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
);
const career = { worldId: "world-stage8a-soak", careerId: "career-stage8a-soak", baseSeed: seed, startDate: "2027-03-01", world, nationPack, controlledTeamId: managed };
const officer = adviseTieredPressV1;

let failed = false;
const fail = (message: string) => { failed = true; console.error(message); };
const turn = async () => { await new Promise<void>((resolve) => setImmediate(resolve)); };
const stats = (values: number[]) => {
  const v = [...values].sort((a, b) => a - b);
  const at = (q: number) => v[Math.min(v.length - 1, Math.floor(q * v.length))]!;
  const bands = [0, 0, 0, 0, 0];
  for (const x of v) bands[Math.min(4, Math.floor(x / 20))]! += 1;
  return { mean: Math.round((v.reduce((t, x) => t + x, 0) / v.length) * 10) / 10, p10: at(0.1), median: at(0.5), p90: at(0.9), min: v[0], max: v.at(-1), bands };
};
const hasPress = (s: TieredCareerSaveState) => tieredSaveOpening(s).worldStateVersion === PERSISTENT_WORLD_STATE_V18_VERSION;

/** The strategy's answers to the managed club's open conference (null: the assistant's, as the PRESS command's button). */
function answersOf(open: TieredPressConferenceQuestions, mode: string): number[] | null {
  if (mode === "assistant") return null;
  return open.questions.map((q) => {
    const assistant = "ABC".indexOf(officer(q.view));
    if (mode === "praise") return q.topic === "SLUMP" ? assistant : 0;
    if (mode === "critic") return ["LOSS", "SLUMP", "CAPTAIN", "MISFIRE"].includes(q.topic) ? 1 : assistant;
    return q.topic === "SLUMP" ? 0 : assistant;
  });
}

/** A user match played on the fixture autopilot, as `scripts/step5/tiered-proof-soak.ts` plays one. */
function playUserSession(setup: TieredUserMatchSetup): unknown {
  let session = createRosterT20Session(setup.rosterPack, {
    gameId: setup.gameId, matchId: setup.matchId, seed: setup.matchSeed, format: "T20", selection: { groundId: setup.groundId, teams: setup.selections },
  }, { modelId: setup.modelId, modelHash: setup.modelHash } as never);
  while (session.core.phase !== "COMPLETE") session = executeRosterT20Command(session, fixtureAutopilotStepV2(session as never)).session;
  return JSON.parse(JSON.stringify(session));
}

const breaks = { fixtures: 0, subjectInEleven: 0, swapped: 0, noLikeForLike: 0, noSetup: 0 };
/**
 * `--break-eleven`: the managed club's next tier fixture after a promise, played with the computer's eleven minus the
 * subject (swapped like for like), or undefined when the next match day is not that fixture or nothing is promised.
 */
function breakingMatch(state: TieredCareerSaveState): TieredUserMatch | undefined {
  if (!breakEleven || !hasPress(state)) return undefined;
  const subject = sim.tieredSavePress(state, officer)?.press?.promise ?? null;
  const fixtureId = subject === null ? null : sim.tieredUserMatchFixtureId(state);
  if (subject === null || fixtureId === null) return undefined;
  const policy = sim.prepareTieredUserMatch({ state, nationPack, pressOfficer: officer });
  if (policy === null) return undefined;
  breaks.fixtures += 1;
  const xi = policy.suggested.playerIds;
  if (!xi.includes(subject)) return { fixtureId, session: playUserSession(policy) };
  breaks.subjectInEleven += 1;
  const o = tieredSaveOpening(state);
  const players = new Map(o.lifecycle.activeWorld.players.map((p) => [p.playerId, p]));
  const squad = o.lifecycle.activeWorld.teams.find((t) => t.teamId === managed)!.squadIds;
  const unavailable = new Set(policy.unavailableIds);
  const kind = (id: string) => { const p = players.get(id)!; return `${p.role === "KEEPER"}-${isBowlingCapable(p)}`; };
  const into = [...squad].filter((id) => !xi.includes(id) && !unavailable.has(id)).sort().find((id) => kind(id) === kind(subject));
  if (into === undefined) { breaks.noLikeForLike += 1; return { fixtureId, session: playUserSession(policy) }; }
  const changed = sim.prepareTieredUserMatch({ state, nationPack, pressOfficer: officer, playerIds: xi.map((id) => (id === subject ? into : id)) });
  if (changed === null) { breaks.noSetup += 1; return { fixtureId, session: playUserSession(policy) }; }
  breaks.swapped += 1;
  return { fixtureId, session: playUserSession(changed) };
}

/** Plays a season from an opening; `answer` false leaves every managed conference to the next ADVANCE. */
async function playSeason(opening: TieredOpeningState, mode: string, answer: boolean): Promise<TieredMatchDayState> {
  let state: TieredCareerSaveState = opening;
  while (!sim.isTieredSeasonFinished(state)) {
    const userMatch: TieredUserMatch | undefined = mode === "promise-break" ? breakingMatch(state) : undefined;
    state = (await sim.playTieredWorldToNextMatchDayAsync({ state, nationPack, ...(hasPress(state) ? { pressOfficer: officer } : {}), ...(userMatch ? { userMatch } : {}) }, turn)).state;
    if (!answer || !hasPress(state)) continue;
    const open = sim.tieredSavePress(state, officer)?.press?.open ?? null;
    if (open) state = sim.answerTieredPress(state, answersOf(open, mode), officer);
  }
  return state as TieredMatchDayState;
}

function close(finished: TieredMatchDayState) {
  const pressOfficer = hasPress(finished) ? { pressOfficer: officer } : {};
  const setup = sim.previewTieredRenewals({ state: finished, nationPack, ...pressOfficer });
  const renewals = { decisions: setup.candidates.map((c) => [c.player.playerId, c.suggestedKeep ? c.preferredTermSeasons : 0] as [string, number]) };
  const decisions: TieredAuctionDecision[] = [];
  for (;;) {
    const { run } = sim.previewTieredAuction({ state: finished, nationPack, auction: { run: runTieredAuction, decisions }, renewals, ...pressOfficer });
    if (run.complete) break;
    decisions.push("D");
  }
  const closed = sim.closeTieredWorldSeason({ state: finished, nationPack, auction: { run: runTieredAuction, decisions }, renewals, ...pressOfficer });
  const replay = sim.closeTieredWorldSeason({ state: finished, nationPack, auction: { run: runTieredAuction, decisions: [...decisions] }, renewals, ...pressOfficer });
  return { closed, replayIdentical: replay.state.stateSha256 === closed.state.stateSha256 };
}

const moraleVector = (s: TieredCareerSaveState) => {
  const t = sim.tieredSavePress(s, officer)!.tracker;
  return tieredSaveOpening(s).lifecycle.activeWorld.players.map((p) => t.moraleOf(p.playerId));
};

let opening = resume !== undefined
  ? (await validateTieredCareerSaveState(JSON.parse(readFileSync(resume, "utf8")))) as TieredOpeningState
  : sim.createNewTieredWorldState({ ...career, worldStateVersion, ...(layer ? { nameLayer: true } : {}) } as never).state as TieredOpeningState;
const champions: string[] = [];
const totals = {
  refusals: 0, managedRefusals: 0, championRefusals: 0, bottomFourRefusals: 0, renewed: 0, lots: 0, sold: 0, squadFloorBreaks: 0, conferences: 0, managedConferences: 0, oneQuestion: 0,
  promisesMade: 0, promisesKept: 0, promisesExcused: 0, promisesBroken: 0, targetsSet: 0, targetsMissed: 0, capBreaks: 0,
};
const linesByCode: Record<string, number> = Object.fromEntries(TIERED_PRESS_REASONS.map((r) => [r, 0]));
const managedSeasonEndMeans: number[] = [];
const squadSizes: number[] = [];

function upgradeTo18(season: number): void {
  // Stage 8B first for a V15 career (item 161), then 8C at the same opening (item 173).
  if (opening.worldStateVersion === PERSISTENT_WORLD_STATE_V15_VERSION) {
    const before15 = canonicalJson(opening);
    const old15 = opening as PersistentWorldStateV15;
    const up17 = sim.migrateTieredWorldStateV15OrV16ToV17(old15);
    const again17 = sim.migrateTieredWorldStateV15OrV16ToV17(old15);
    if (canonicalJson(up17) !== canonicalJson(again17)) fail(`upgrade to V17 at ${season}: two upgrades differ`);
    if (canonicalJson(opening) !== before15) fail(`upgrade to V17 at ${season}: the old state changed`);
    const drawn = up17.morale.players.every((p) => p[6] === sim.tieredInitialTraits(seed, p[0]));
    if (!drawn) fail(`upgrade to V17 at ${season}: traits are not the career-start draws`);
    const kept15 = canonicalJson(up17.morale.players.map((p) => p.slice(0, 6))) === canonicalJson(old15.morale.players) && canonicalJson(up17.morale.captains) === canonicalJson(old15.morale.captains)
      && canonicalJson(up17.morale.bonds) === canonicalJson(old15.morale.bonds) && canonicalJson(up17.lifecycle) === canonicalJson(old15.lifecycle);
    if (!kept15) fail(`upgrade to V17 at ${season}: morale, captains, bonds or players changed`);
    console.log(JSON.stringify({ upgradedAt: season, from: old15.worldStateVersion, to: up17.worldStateVersion, identical: canonicalJson(up17) === canonicalJson(again17), oldUnchanged: canonicalJson(opening) === before15, drawn, kept: kept15, stateSha256: up17.stateSha256 }));
    if (output) appendFileSync(output, `${JSON.stringify({ upgradedAt: season, from: old15.worldStateVersion, to: up17.worldStateVersion, drawn, kept: kept15, stateSha256: up17.stateSha256 })}\n`);
    opening = up17;
  }
  const before = canonicalJson(opening);
  const old = opening as PersistentWorldStateV17;
  const started = Date.now();
  const up = sim.migrateTieredWorldStateV17ToV18(old);
  const again = sim.migrateTieredWorldStateV17ToV18(old);
  if (canonicalJson(up) !== canonicalJson(again)) fail(`upgrade at ${season}: two upgrades differ`);
  if (canonicalJson(opening) !== before) fail(`upgrade at ${season}: the old state changed`);
  const kept = canonicalJson(up.morale.players) === canonicalJson(old.morale.players) && canonicalJson(up.morale.captains) === canonicalJson(old.morale.captains)
    && canonicalJson(up.morale.bonds) === canonicalJson(old.morale.bonds) && canonicalJson(up.lifecycle) === canonicalJson(old.lifecycle);
  if (!kept) fail(`upgrade at ${season}: morale, captains, bonds or players changed`);
  const line = { upgradedAt: season, from: old.worldStateVersion, to: up.worldStateVersion, upgradeMs: Date.now() - started, identical: canonicalJson(up) === canonicalJson(again), oldUnchanged: canonicalJson(opening) === before, kept, stateSha256: up.stateSha256 };
  console.log(JSON.stringify(line));
  if (output) appendFileSync(output, `${JSON.stringify(line)}\n`);
  opening = up;
}

for (let season = from; season <= seasons; season += 1) {
  if (upgradeAt !== null && season === upgradeAt) upgradeTo18(season);
  const started = Date.now();
  const finished = await playSeason(opening, strategy, true);
  const playedSeconds = (Date.now() - started) / 1000;
  const { closed, replayIdentical } = close(finished);
  if (!replayIdentical) fail(`season ${season}: the replayed close gave a different opening`);
  const next = closed.state;
  const record = closed.completedRecord;
  champions.push(record.championTeamId);

  // The finished save reloaded through the load checks and replayed: the same morale.
  let reloadIdentical: boolean | null = null;
  if (hasPress(finished)) {
    const reloaded = await validateTieredCareerSaveState(JSON.parse(JSON.stringify(finished)));
    reloadIdentical = canonicalJson(moraleVector(reloaded as TieredCareerSaveState)) === canonicalJson(moraleVector(finished));
    if (!reloadIdentical) fail(`season ${season}: the reloaded save replays to a different morale`);
  }
  // The late-answer rule: PRESS with the assistant's answers and the next ADVANCE give the same opening.
  let lateIdentical: boolean | null = null;
  if (late === season && hasPress(opening)) {
    // Each PRESS adds one to the save's revision, and the next opening's revision follows the finished save's, so the
    // openings are compared with the revision and the hash over it left out; every other byte must be the same.
    const bare = (s: TieredOpeningState) => ({ ...s, revision: 0, stateSha256: "" }) as Record<string, unknown>;
    const viaPress = bare(close(await playSeason(opening, "assistant", true)).closed.state);
    const viaAdvance = bare(close(await playSeason(opening, "assistant", false)).closed.state);
    lateIdentical = canonicalJson(viaPress) === canonicalJson(viaAdvance);
    if (!lateIdentical) fail(`season ${season}: answering at the next ADVANCE gave a different opening: ${Object.keys(viaPress).filter((k) => canonicalJson(viaPress[k]) !== canonicalJson(viaAdvance[k])).join(", ")}`);
  }

  const lines = next.economy.ledger.filter((e) => e.seasonNumber === season + 1);
  const refused = lines.filter((e) => e.summary.includes("refused a renewal"));
  const renewed = lines.filter((e) => e.type === "CONTRACT_RENEWED");
  const tier1 = [...record.tiers[0].table].sort((a, b) => a.rank - b.rank);
  const bottomFour = tier1.slice(-4).map((r) => r.teamId);
  const auction = (next as { lastAuction?: { lots: { winnerTeamId: string | null }[] } | null }).lastAuction ?? null;
  const byId = new Map(next.lifecycle.activeWorld.players.map((p) => [p.playerId, p]));
  let floorBreaks = 0;
  const sizes = next.lifecycle.activeWorld.teams.map((t) => {
    const players = t.squadIds.map((id) => byId.get(id)!);
    const keepers = players.filter((p) => p.role === "KEEPER").length;
    const bowlers = players.filter(isBowlingCapable).length;
    if (players.length < 18 || players.length > 22 || keepers < 1 || bowlers < 5) { floorBreaks += 1; fail(`season ${season}: ${t.teamId} squad ${players.length}, keepers ${keepers}, bowlers ${bowlers}`); }
    return players.length;
  });
  squadSizes.push(...sizes);
  if (next.economy.cash.balances.some((b) => b.balanceK < 0)) fail(`season ${season}: a balance below 0`);
  if (next.worldStateVersion !== opening.worldStateVersion) fail(`season ${season}: the opening is ${next.worldStateVersion}`);

  const now = sim.tieredSavePress(finished, hasPress(finished) ? officer : undefined);
  const players = finished.opening.lifecycle.activeWorld.players;
  const managedSquad = finished.opening.lifecycle.activeWorld.teams.find((t) => t.teamId === managed)!.squadIds;
  const seasonEnd = now ? stats(players.map((p) => now.tracker.moraleOf(p.playerId))) : null;
  const managedMean = now ? Math.round((managedSquad.reduce((t, id) => t + now.tracker.moraleOf(id), 0) / managedSquad.length) * 10) / 10 : null;
  if (managedMean !== null) managedSeasonEndMeans.push(managedMean);

  let press: Record<string, unknown> | null = null;
  if (now?.press) {
    const p = now.press;
    if (p.open !== null) fail(`season ${season}: a conference is still open at the season end`);
    const byClub: Record<string, number> = {};
    const byCode: Record<string, number> = {};
    for (const e of p.log) {
      byClub[e.teamId] = (byClub[e.teamId] ?? 0) + 1;
      for (const l of e.lines) { byCode[l.reason] = (byCode[l.reason] ?? 0) + 1; linesByCode[l.reason] = (linesByCode[l.reason] ?? 0) + 1; }
    }
    const perClub = Object.values(byClub);
    if (perClub.some((n) => n > 14)) fail(`season ${season}: a club held more than 14 conferences`);
    let capBreaks = 0;
    for (const v of p.totals.player.values()) if (Math.abs(v) > sim.TIERED_PRESS_RULES_V1.playerCap) capBreaks += 1;
    for (const v of p.totals.squad.values()) if (Math.abs(v) > sim.TIERED_PRESS_RULES_V1.squadCap) capBreaks += 1;
    if (capBreaks > 0) fail(`season ${season}: ${capBreaks} press totals outside the caps`);
    // The managed club's latest target, met or missed (design 3.3), from the season's end.
    const latest = p.log.filter((e) => e.teamId === managed).flatMap((e) => e.questions.map((q, i) => ({ q, a: e.answers[i]! }))).filter((x) => x.q.topic === "TARGET" && x.a === 0).at(-1);
    const receipt = next.lastRolloverReceipt!;
    const end = { championTeamId: record.championTeamId, movements: [...receipt.promotedTeamIds.map((teamId) => ({ teamId, direction: "PROMOTED" })), ...receipt.relegatedTeamIds.map((teamId) => ({ teamId, direction: "RELEGATED" }))] };
    const targetMissed = latest?.q.target ? !sim.tieredPressTargetMet(latest.q.target, managed, end) : false;
    const managedLog = p.log.filter((e) => e.teamId === managed);
    press = {
      conferences: p.log.length, managedConferences: managedLog.length, perClub: { min: Math.min(...perClub), max: Math.max(...perClub) }, oneQuestion: p.counts.oneQuestion,
      sources: { user: managedLog.filter((e) => e.source === "USER").length, assistant: managedLog.filter((e) => e.source === "ASSISTANT").length },
      linesByCode: byCode, capBreaks, promises: { made: p.counts.promisesMade, kept: p.counts.promisesKept, excused: p.counts.promisesExcused, broken: p.counts.promisesBroken, openAtEnd: p.promise },
      targetsSet: p.counts.targetsSet, latestTarget: latest?.q.target ?? null, targetMissed, recordSha256: p.record?.pressSha256 ?? null,
    };
    totals.conferences += p.log.length; totals.managedConferences += managedLog.length; totals.oneQuestion += p.counts.oneQuestion;
    totals.promisesMade += p.counts.promisesMade; totals.promisesKept += p.counts.promisesKept; totals.promisesExcused += p.counts.promisesExcused; totals.promisesBroken += p.counts.promisesBroken;
    totals.targetsSet += p.counts.targetsSet; totals.targetsMissed += targetMissed ? 1 : 0; totals.capBreaks += capBreaks;
  }

  const championRefusals = refused.filter((e) => e.teamId === record.championTeamId).length;
  const bottomFourRefusals = refused.filter((e) => bottomFour.includes(e.teamId)).length;
  totals.refusals += refused.length;
  totals.managedRefusals += refused.filter((e) => e.teamId === managed).length;
  totals.championRefusals += championRefusals;
  totals.bottomFourRefusals += bottomFourRefusals;
  totals.renewed += renewed.length;
  totals.lots += auction?.lots.length ?? 0;
  totals.sold += auction?.lots.filter((l) => l.winnerTeamId !== null).length ?? 0;
  totals.squadFloorBreaks += floorBreaks;
  const row = {
    season, version: opening.worldStateVersion, strategy, playedSeconds: Math.round(playedSeconds), refusals: refused.length, managedRefusals: refused.filter((e) => e.teamId === managed).length,
    championRefusals, bottomFourRefusals, bottomFour, renewed: renewed.length, lots: auction?.lots.length ?? 0, sold: auction?.lots.filter((l) => l.winnerTeamId !== null).length ?? 0,
    squadSizes: { min: Math.min(...sizes), max: Math.max(...sizes) }, floorBreaks, champion: record.championTeamId, tierWinners: record.tiers.map((t) => t.championTeamId),
    seasonEnd, managedSeasonEndMean: managedMean, press, openingSha256: next.stateSha256,
    moraleSha256: "morale" in next ? sha256(canonicalJson((next as { morale: unknown }).morale)) : null,
    ...(breakEleven ? { breaks: { ...breaks } } : {}), replayIdentical, reloadIdentical, lateIdentical, maxRssMiB: Math.round(process.resourceUsage().maxRSS / 1024),
  };
  if (breakEleven) Object.assign(breaks, { fixtures: 0, subjectInEleven: 0, swapped: 0, noLikeForLike: 0, noSetup: 0 });
  console.log(JSON.stringify(row));
  if (output) appendFileSync(output, `${JSON.stringify(row)}\n`);
  if (checkpoint) { writeFileSync(`${checkpoint}.tmp`, JSON.stringify(next)); renameSync(`${checkpoint}.tmp`, checkpoint); }
  opening = next;
}
const titles: Record<string, number> = {};
for (const c of champions) titles[c] = (titles[c] ?? 0) + 1;
const repeats = champions.filter((c, i) => i > 0 && champions[i - 1] === c).length;
let streak = 1, longest = 1;
for (let i = 1; i < champions.length; i += 1) { streak = champions[i] === champions[i - 1] ? streak + 1 : 1; longest = Math.max(longest, streak); }
const summary = {
  summary: true, seed, version, strategy, layer, upgradeAt, breakEleven, from, seasons, ...totals, linesByCode, champions, titles, mostTitles: Math.max(...Object.values(titles)), team05Titles: titles["team-05"] ?? 0,
  repeatChampions: repeats, distinctChampions: new Set(champions).size, longestStreak: longest, squadMin: Math.min(...squadSizes), squadMax: Math.max(...squadSizes),
  managedSeasonEndMean: managedSeasonEndMeans.length ? Math.round((managedSeasonEndMeans.reduce((t, x) => t + x, 0) / managedSeasonEndMeans.length) * 10) / 10 : null, failed,
};
console.log(JSON.stringify(summary));
if (output) appendFileSync(output, `${JSON.stringify(summary)}\n`);
process.exit(failed ? 1 : 0);
