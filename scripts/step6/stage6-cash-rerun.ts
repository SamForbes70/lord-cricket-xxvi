/**
 * Plan step 6, owner items 52, 75, 80 and 68 (docs/decisions/OWNER_DECISIONS_2026-12-07.md): the 20-season cash rerun
 * of a world state V12 career (the pre-season auction). Measurement only: no rule, number or budget is changed.
 * Report: docs/pavilion/step6/STAGE6_CASH_RERUN.md.
 *
 * Run mode. A fresh 24-club V12 career, every match on auto, played match day by match day. After each season the
 * auction is held on the player-free path: every club but the managed one is computer-run, and the managed club drops
 * out of every lot it is asked about (decision "D" each time). The set-up is taken once from the rollover
 * (`previewTieredAuction`) and the auction is run from it, as the game does; the season is then closed with the
 * recorded decisions, and closed a second time from the decisions read back out of the sealed auction record: the two
 * openings must be byte-identical (state hash), and running the engine again on the record's decisions must give the
 * record's lots exactly. Per season it writes one row to `<work-dir>/seasons.jsonl` with each club's cash, payments,
 * scouting, wages, auction spending, squad shape and ratings, and each lot's outcome.
 *
 * With `--persist`, every match day and every opening is also committed to an on-disk store as the app commits them,
 * and at the last opening the career is exported (export V13, streamed) to `<work-dir>/season-<n>-opening.lcxxvi`,
 * imported into a fresh store and loaded there (state hash compared). The kept export is for the browser import
 * measurement (scripts/step5/tiered-proof-browser-import.ts).
 *
 *   NODE_OPTIONS=--max-old-space-size=6144 node --import tsx scripts/step6/stage6-cash-rerun.ts --work-dir <dir> \
 *     [--seasons 20] [--seed lcxxvi-step5-proof-v1] [--managed team-12] [--persist]
 *
 * Summary mode. Reads the `seasons.jsonl` of one or more run directories and writes the aggregates (no per-club or
 * per-lot rows) to `--out`; runs with the same seed are compared season by season for identical hashes.
 *
 *   node --import tsx scripts/step6/stage6-cash-rerun.ts --summarise --runs <dirA>,<dirB>,... --out <summary.json> \
 *     [--browser <import-result.json>,...]
 *
 * `--browser` adds the headline fields of scripts/step5/tiered-proof-browser-import.ts results.
 *
 * Nothing is written to the repository except by `--out`. Exit 1 if any check fails.
 */
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { cpus, platform, release, totalmem } from "node:os";
import { basename, join } from "node:path";
import type { Player } from "@lcxxvi/contracts";
import { PERSISTENT_WORLD_STATE_V12_VERSION, type PersistentWorldStateV12, type TieredAuctionDecision, type TieredMatchDayState } from "@lcxxvi/contracts/tiered";
import { isBowlingCapable } from "@lcxxvi/data";
import { TieredWorldRepository } from "@lcxxvi/persistence/tiered";
import { exportPortableCurrentStreamed, importPortableStreamed } from "@lcxxvi/persistence/tiered-portable";
import { runTieredAuction } from "@lcxxvi/simulation/auction";
import {
  closeTieredWorldSeason, createNewTieredWorldState, estimatedRoleRating, exactScoutedPlayer, isTieredSeasonFinished, playTieredWorldToNextMatchDayAsync,
  previewTieredAuction, verifyTieredWorldBytes, type TieredCareerSaveState, type TieredWorldSeasonAdvance,
} from "@lcxxvi/simulation/tiered";
import { DiskTieredWorldStore } from "../step5/disk-tiered-store.js";

const argValue = (flag: string) => { const i = process.argv.indexOf(flag); return i >= 0 ? process.argv[i + 1] : undefined; };
const sha256 = (text: string | Uint8Array) => createHash("sha256").update(text).digest("hex");
const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
const round1 = (x: number) => Math.round(x * 10) / 10;
const mean = (xs: readonly number[]) => (xs.length === 0 ? null : round1(sum(xs) / xs.length));
/** The lower median for an even count, as the earlier soaks report it (balances[12] of 24). */
const quantile = (xs: readonly number[], q: number) => { if (xs.length === 0) return null; const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * s.length))]!; };
const spread = (xs: readonly number[]) => ({ min: quantile(xs, 0), median: quantile(xs, 0.5), max: xs.length === 0 ? null : Math.max(...xs), total: sum(xs) });
const TIERS = ["tier-1", "tier-2", "tier-3"] as const;
const meanOf = (xs: readonly (number | null)[]) => { const v = xs.filter((x): x is number => x !== null); return v.length === 0 ? null : Math.round((1000 * sum(v)) / v.length) / 1000; };

// ----- Row types (what one season of a run records) ----------------------------------------------------------------------

type ClubRow = {
  teamId: string; computer: boolean; tierDuring: string; finishDuring: number; nextTier: string;
  /** Balance at the opening of the season just played, and at the auction (after the rollover's payments, top-ups and scouting). */
  balanceAtOpeningK: number; cashAtAuctionK: number; reserveK: number; cashAfterAuctionK: number; balanceAfterRolloverK: number;
  titleBonusK: number; assistingFeeK: number; topUpK: number; wagesOwedChargeK: number; scoutingFeeK: number; feesK: number;
  scoutingLevel: string; wageBudgetK: number; committedWagesK: number;
  lotsWon: number; sizeBeforeAuction: number; sizeAfterAuction: number; keepersAfterAuction: number; bowlersAfterAuction: number;
  finalSize: number; finalKeepers: number; finalBowlers: number; floorTopUps: number;
  squadTrueMean: number; top11TrueMean: number;
};
type LotRow = { winner: string | null; feeK: number; bids: number; userDecisions: number; trueRating: number | null; believedByWinner: number | null; askingWageK: number; keeper: boolean; bowls: boolean };
type SeasonRow = {
  seed: string; managed: string; season: number; playedSeconds: number; rolloverSeconds: number;
  careerSeasonSha256: string; openingSha256: string; auctionRecordSha256: string; replayOpeningIdentical: boolean; replayRunIdentical: boolean;
  champions: string[]; clubs: ClubRow[]; lots: LotRow[]; stateBytes: number; failures: string[];
};

// ----- Run mode ------------------------------------------------------------------------------------------------------------

async function run(): Promise<number> {
  const workDir = argValue("--work-dir");
  if (!workDir) throw new Error("--work-dir is required");
  const seasons = Number(argValue("--seasons") ?? "20");
  const seed = argValue("--seed") ?? "lcxxvi-step5-proof-v1";
  const managed = argValue("--managed") ?? "team-12";
  const persist = process.argv.includes("--persist");
  mkdirSync(workDir, { recursive: true });
  const seasonsFile = join(workDir, "seasons.jsonl");
  const logFile = join(workDir, "progress.log");
  rmSync(seasonsFile, { force: true });
  const log = (line: string) => { const text = `${new Date().toISOString()} ${line}\n`; process.stderr.write(text); appendFileSync(logFile, text); };

  const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
  const { world, nationPack } = verifyTieredWorldBytes(
    new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
    JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
    new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
  );
  const career = { worldId: "world-step6-cash-rerun", careerId: "career-step6-cash-rerun", baseSeed: seed, startDate: "2027-03-01", world, nationPack, controlledTeamId: managed };
  const SAVE_ID = "cash-rerun", OWNER = "step6-cash-rerun", TITLE = "Step 6 cash rerun";
  let now = 1_000;
  const repo = persist ? new TieredWorldRepository(new DiskTieredWorldStore(join(workDir, "store"))) : null;
  const lease = async (target: TieredWorldRepository) => { now += 1_000; if (!(await target.acquireLease(SAVE_ID, OWNER, now))) throw new Error("lease refused"); };
  const turn = async () => { await new Promise<void>((resolve) => setImmediate(resolve)); };
  const failures: string[] = [];

  const initial = createNewTieredWorldState({ ...career, worldStateVersion: PERSISTENT_WORLD_STATE_V12_VERSION });
  let state: TieredCareerSaveState = initial.state;
  writeFileSync(join(workDir, "run.json"), `${JSON.stringify({
    startedAt: new Date().toISOString(), seed, managed, seasons, persist, openingStateSha256: initial.state.stateSha256,
    machine: { platform: platform(), release: release(), cpus: cpus().length, cpuModel: cpus()[0]?.model ?? null, totalMemoryGb: Math.round(totalmem() / 1e9), node: process.version },
  })}\n`);
  if (repo) {
    await lease(repo);
    await repo.commit({ saveId: SAVE_ID, kind: "AUTO", title: TITLE, expectedRevision: null, state, ownerId: OWNER, now, updatedAt: "2027-03-01T00:00:00.000Z", rosterPacks: [initial.seasonPack] });
  }
  log(`new V12 career ${state.stateSha256.slice(0, 12)} seed ${seed} club ${managed} persist ${persist}`);

  for (let season = 1; season <= seasons; season += 1) {
    const seasonFailures: string[] = [];
    const fail = (m: string) => { seasonFailures.push(m); failures.push(m); log(`CHECK FAILED: ${m}`); };
    const opening = state as PersistentWorldStateV12;
    const started = Date.now();
    while (!isTieredSeasonFinished(state)) {
      const step: Awaited<ReturnType<typeof playTieredWorldToNextMatchDayAsync>> = await playTieredWorldToNextMatchDayAsync({ state, nationPack }, turn);
      if (repo) {
        await lease(repo);
        await repo.commit({
          saveId: SAVE_ID, kind: "AUTO", title: TITLE, expectedRevision: state.revision, state: step.state, ownerId: OWNER, now,
          updatedAt: `${step.state.progress.lastPlayedDate}T00:00:00.000Z`, archives: step.archives, rosterPacks: step.rosterPacks,
        });
      }
      state = step.state;
    }
    const finished = state as TieredMatchDayState;
    const playedSeconds = Math.round((Date.now() - started) / 1000);

    // The auction, player-free: the managed club drops out of every lot it is asked about.
    const rolloverStarted = Date.now();
    const { setup } = previewTieredAuction({ state: finished, nationPack, auction: { run: runTieredAuction, decisions: [] } });
    const decisions: TieredAuctionDecision[] = [];
    let auction = runTieredAuction(setup, decisions);
    while (!auction.complete) { decisions.push("D"); auction = runTieredAuction(setup, decisions); }
    const closed: TieredWorldSeasonAdvance = closeTieredWorldSeason({ state: finished, nationPack, auction: { run: runTieredAuction, decisions } });
    const rolloverSeconds = round1((Date.now() - rolloverStarted) / 1000);
    const next = closed.state as PersistentWorldStateV12;
    const record = next.lastAuction;
    if (record === null) { fail(`season ${season}: no auction record`); break; }

    // Replay from the sealed record: its decisions, the engine again, and the whole close again.
    const recordDecisions = record.lots.flatMap((l) => [...l.user]) as TieredAuctionDecision[];
    const rerun = runTieredAuction(setup, recordDecisions);
    const replayRunIdentical = rerun.complete && JSON.stringify(rerun.results) === JSON.stringify(record.lots);
    if (!replayRunIdentical) fail(`season ${season}: the engine on the record's decisions does not give the record's lots`);
    const replay = closeTieredWorldSeason({ state: finished, nationPack, auction: { run: runTieredAuction, decisions: recordDecisions } });
    const replayOpeningIdentical = replay.state.stateSha256 === next.stateSha256;
    if (!replayOpeningIdentical) fail(`season ${season}: the replayed auction gave a different opening`);

    // Money: the cash ledger entries this rollover added, by club and type.
    const newEntries = next.economy.cash.ledger.slice(opening.economy.cash.ledger.length);
    const entrySum = (teamId: string, type: string, side: "creditK" | "debitK") => sum(newEntries.filter((e) => e.teamId === teamId && e.type === type).map((e) => e[side]));
    const feesFromLedger = sum(newEntries.filter((e) => e.type === "AUCTION_SIGNING_FEE").map((e) => e.debitK));
    const feesFromRecord = sum(record.lots.map((l) => l.feeK));
    if (feesFromLedger !== feesFromRecord) fail(`season ${season}: ledger fees ${feesFromLedger} != record fees ${feesFromRecord}`);
    if (next.economy.cash.balances.some((b) => b.balanceK < 0)) fail(`season ${season}: a balance below 0`);

    // Squads and ratings after the rollover (each club knows its own players exactly: the true role rating).
    const players = new Map(next.lifecycle.activeWorld.players.map((p) => [p.playerId, p]));
    const trueRating = (p: Player) => estimatedRoleRating(p.role, exactScoutedPlayer(p));
    const topUps = new Set(next.economy.transitions.at(-1)!.minimumTopupSignedIds);
    const tables = closed.careerSeason.season.tables;
    const during = new Map<string, { tier: string; finish: number }>();
    tables.forEach((rows, i) => rows.forEach((r, pos) => during.set(r.teamId, { tier: TIERS[i]!, finish: pos + 1 })));
    const budgets = new Map(next.economy.clubBudgets.map((b) => [b.teamId, b]));
    const scouting = new Map(next.scouting.clubs.map((c) => [c.teamId, c]));
    const openingBalance = new Map(opening.economy.cash.balances.map((b) => [b.teamId, b.balanceK]));
    const finalBalance = new Map(next.economy.cash.balances.map((b) => [b.teamId, b.balanceK]));
    const clubs: ClubRow[] = setup.clubs.map((input, i) => {
      const after = auction.clubs[i]!;
      const team = next.lifecycle.activeWorld.teams.find((t) => t.teamId === input.teamId)!;
      const squad = team.squadIds.map((id) => players.get(id)!);
      const ratings = squad.map(trueRating).sort((a, b) => b - a);
      const budget = budgets.get(input.teamId)!;
      const lotsWon = record.lots.filter((l) => l.winnerTeamId === input.teamId).length;
      const keepers = squad.filter((p) => p.role === "KEEPER").length, bowlers = squad.filter(isBowlingCapable).length;
      if (squad.length < 18 || squad.length > 22 || keepers < 1 || bowlers < 5) fail(`season ${season}: ${input.teamId} squad ${squad.length}, keepers ${keepers}, bowlers ${bowlers}`);
      return {
        teamId: input.teamId, computer: input.computer, tierDuring: during.get(input.teamId)!.tier, finishDuring: during.get(input.teamId)!.finish, nextTier: budget.tierId,
        balanceAtOpeningK: openingBalance.get(input.teamId)!, cashAtAuctionK: input.cashK, reserveK: input.reserveK, cashAfterAuctionK: after.cashK, balanceAfterRolloverK: finalBalance.get(input.teamId)!,
        titleBonusK: entrySum(input.teamId, "TITLE_BONUS", "creditK"), assistingFeeK: entrySum(input.teamId, "ASSISTING_FEE", "creditK"),
        topUpK: entrySum(input.teamId, "WAGE_BUDGET_TOP_UP", "debitK"), wagesOwedChargeK: entrySum(input.teamId, "WAGES_OWED_CHARGE", "debitK"),
        scoutingFeeK: entrySum(input.teamId, "SCOUTING_FEE", "debitK"), feesK: after.spentK,
        scoutingLevel: scouting.get(input.teamId)?.level ?? "?", wageBudgetK: budget.annualWageBudgetK, committedWagesK: budget.committedWagesK,
        lotsWon, sizeBeforeAuction: input.size, sizeAfterAuction: after.size, keepersAfterAuction: after.keepers, bowlersAfterAuction: after.bowlers,
        finalSize: squad.length, finalKeepers: keepers, finalBowlers: bowlers, floorTopUps: squad.filter((p) => topUps.has(p.playerId)).length,
        squadTrueMean: round1(sum(ratings) / ratings.length), top11TrueMean: round1(sum(ratings.slice(0, 11)) / Math.min(11, ratings.length)),
      };
    });
    const lots: LotRow[] = record.lots.map((l, i) => {
      const lot = setup.lots[i]!;
      const winnerIndex = l.winnerTeamId === null ? -1 : setup.clubs.findIndex((c) => c.teamId === l.winnerTeamId);
      const player = players.get(l.playerId);
      return {
        winner: l.winnerTeamId, feeK: l.feeK, bids: l.bids, userDecisions: l.user.length, trueRating: player ? trueRating(player) : null,
        believedByWinner: winnerIndex < 0 ? null : lot.believed[winnerIndex]!, askingWageK: lot.askingWageK, keeper: lot.keeper, bowls: lot.bowls,
      };
    });

    if (repo) {
      await lease(repo);
      await repo.commit({
        saveId: SAVE_ID, kind: "AUTO", title: TITLE, expectedRevision: finished.revision, state: closed.state, ownerId: OWNER, now,
        updatedAt: `${closed.state.currentSeason.careerState.startDate}T00:00:00.000Z`, completedRecords: [closed.completedRecord], digestSets: [closed.digestSet],
      });
    }
    const row: SeasonRow = {
      seed, managed, season, playedSeconds, rolloverSeconds, careerSeasonSha256: closed.careerSeason.careerSeasonSha256, openingSha256: next.stateSha256,
      auctionRecordSha256: record.recordSha256, replayOpeningIdentical, replayRunIdentical, champions: tables.map((t) => t[0]!.teamId), clubs, lots,
      stateBytes: Buffer.byteLength(JSON.stringify(next)), failures: seasonFailures,
    };
    appendFileSync(seasonsFile, `${JSON.stringify(row)}\n`);
    state = closed.state;
    log(`season ${season}: played ${playedSeconds} s, rollover ${rolloverSeconds} s, lots ${lots.length}, sold ${lots.filter((l) => l.winner).length}, fees ${feesFromRecord}k, cash total ${sum([...finalBalance.values()])}k, opening ${next.stateSha256.slice(0, 12)}, failures ${seasonFailures.length}`);
  }

  if (repo) {
    // The last opening, exported (V13, streamed), imported into a fresh store and loaded there.
    const finalSeason = seasons + 1;
    const exported = await exportPortableCurrentStreamed(repo, SAVE_ID, `${(state as PersistentWorldStateV12).currentSeason.careerState.startDate}T12:00:00.000Z`);
    const file = join(workDir, `season-${finalSeason}-opening.lcxxvi`);
    writeFileSync(file, exported);
    const fresh = new TieredWorldRepository(new DiskTieredWorldStore(join(workDir, "import-store")));
    const t = Date.now();
    await importPortableStreamed(fresh, exported, { saveId: SAVE_ID, title: TITLE, ownerId: OWNER, now, updatedAt: "2047-03-01T00:00:00.000Z" });
    const importMs = Date.now() - t;
    const loaded = await fresh.load(SAVE_ID);
    const sameState = loaded?.state.stateSha256 === state.stateSha256;
    if (!sameState) failures.push("the imported export does not load as the exported state");
    const exportRow = { season: finalSeason, file, bytes: exported.byteLength, sha256: sha256(exported), nodeImportMs: importMs, importedStateSha256Equal: sameState, stateSha256: state.stateSha256 };
    writeFileSync(join(workDir, "export.json"), `${JSON.stringify(exportRow, null, 1)}\n`);
    log(`export season ${finalSeason}: ${exported.byteLength} bytes, sha ${exportRow.sha256.slice(0, 12)}, Node import ${importMs} ms, state equal ${sameState}`);
  }
  log(`done: ${failures.length} failures`);
  return failures.length === 0 ? 0 : 1;
}

// ----- Summary mode --------------------------------------------------------------------------------------------------------

/** Spearman's rank correlation (average ranks for ties), or null when either side is constant. */
function spearman(pairs: readonly (readonly [number, number])[]): number | null {
  const ranks = (xs: readonly number[]) => {
    const order = xs.map((x, i) => [x, i] as const).sort((a, b) => a[0] - b[0]);
    const out = new Array<number>(xs.length);
    for (let i = 0; i < order.length;) { let j = i; while (j + 1 < order.length && order[j + 1]![0] === order[i]![0]) j += 1; for (let k = i; k <= j; k += 1) out[order[k]![1]] = (i + j) / 2 + 1; i = j + 1; }
    return out;
  };
  const a = ranks(pairs.map((p) => p[0])), b = ranks(pairs.map((p) => p[1]));
  const ma = sum(a) / a.length, mb = sum(b) / b.length;
  let num = 0, da = 0, db = 0;
  a.forEach((x, i) => { num += (x - ma) * (b[i]! - mb); da += (x - ma) ** 2; db += (b[i]! - mb) ** 2; });
  return da === 0 || db === 0 ? null : Math.round((1000 * num) / Math.sqrt(da * db)) / 1000;
}

/** JSON with one level of indentation per depth up to 3; anything deeper, and every array of plain values, on one line. */
function compactJson(value: unknown, depth: number): string {
  if (value === null || typeof value !== "object" || depth >= 3 || (Array.isArray(value) && value.every((v) => v === null || typeof v !== "object"))) return JSON.stringify(value);
  const pad = " ".repeat(depth + 1), end = " ".repeat(depth);
  if (Array.isArray(value)) return `[\n${value.map((v) => pad + compactJson(v, depth + 1)).join(",\n")}\n${end}]`;
  return `{\n${Object.entries(value).map(([k, v]) => `${pad}${JSON.stringify(k)}: ${compactJson(v, depth + 1)}`).join(",\n")}\n${end}}`;
}

function summarise(): number {
  const dirs = (argValue("--runs") ?? "").split(",").filter(Boolean);
  const out = argValue("--out");
  if (dirs.length === 0 || !out) throw new Error("--runs and --out are required");
  const runs = dirs.map((dir) => ({
    dir, meta: JSON.parse(readFileSync(join(dir, "run.json"), "utf8")) as { seed: string; managed: string; seasons: number; persist: boolean; machine: unknown },
    rows: readFileSync(join(dir, "seasons.jsonl"), "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l) as SeasonRow),
    exportRow: existsSync(join(dir, "export.json")) ? (({ file, ...rest }) => ({ ...rest, file: basename(String(file)) }))(JSON.parse(readFileSync(join(dir, "export.json"), "utf8")) as Record<string, unknown>) : null,
  }));
  let failed = false;

  // Determinism: runs of the same seed compared season by season.
  const determinism: Record<string, unknown>[] = [];
  for (let a = 0; a < runs.length; a += 1) {
    for (let b = a + 1; b < runs.length; b += 1) {
      const x = runs[a]!, y = runs[b]!;
      if (x.meta.seed !== y.meta.seed || x.meta.managed !== y.meta.managed) continue;
      const n = Math.min(x.rows.length, y.rows.length);
      const differing = [];
      for (let i = 0; i < n; i += 1) {
        const r = x.rows[i]!, s = y.rows[i]!;
        if (r.careerSeasonSha256 !== s.careerSeasonSha256 || r.openingSha256 !== s.openingSha256 || r.auctionRecordSha256 !== s.auctionRecordSha256) differing.push(r.season);
      }
      if (differing.length > 0) failed = true;
      determinism.push({ seed: x.meta.seed, runs: [x.meta.persist ? "persisted" : "memory", y.meta.persist ? "persisted" : "memory"], seasonsCompared: n, seasonsDiffering: differing, verdict: differing.length === 0 ? "IDENTICAL" : "DIFFERENT" });
    }
  }

  const bySeed = new Map<string, (typeof runs)[number]>();
  for (const r of runs) if (!bySeed.has(r.meta.seed) || r.meta.persist) bySeed.set(r.meta.seed, r);
  const seeds = [...bySeed.values()].map(({ meta, rows, exportRow }) => {
    if (rows.some((r) => r.failures.length > 0 || !r.replayOpeningIdentical || !r.replayRunIdentical)) failed = true;
    const perSeason = rows.map((r, idx) => {
      const computerClubs = r.clubs.filter((c) => c.computer);
      const tier = (t: string) => {
        const now = r.clubs.filter((c) => c.nextTier === t);
        const cashAtAuction = now.reduce((a, c) => a + c.cashAtAuctionK, 0);
        return {
          clubs: now.length, cashAfterRolloverK: spread(now.map((c) => c.balanceAfterRolloverK)), cashAtAuctionK: spread(now.map((c) => c.cashAtAuctionK)),
          titleAndAssistingK: sum(now.map((c) => c.titleBonusK + c.assistingFeeK)), topUpsK: sum(now.map((c) => c.topUpK)), wagesOwedChargesK: sum(now.map((c) => c.wagesOwedChargeK)),
          scoutingFeesK: sum(now.map((c) => c.scoutingFeeK)), signingFeesK: sum(now.map((c) => c.feesK)),
          shareOfAuctionCashSpent: cashAtAuction === 0 ? null : Math.round((1000 * sum(now.map((c) => c.feesK))) / cashAtAuction) / 1000,
          wageBillK: sum(now.map((c) => c.committedWagesK)), wageBudgetsK: sum(now.map((c) => c.wageBudgetK)),
          meanSquadTrue: mean(now.map((c) => c.squadTrueMean)), meanTop11True: mean(now.map((c) => c.top11TrueMean)),
        };
      };
      const sold = r.lots.filter((l) => l.winner !== null);
      const paid = sold.filter((l) => l.feeK > 0).map((l) => l.feeK);
      const wins = new Map<string, number>();
      for (const l of sold) wins.set(l.winner!, (wins.get(l.winner!) ?? 0) + 1);
      const topBuyer = [...wins.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0] ?? null;
      const fees = new Map(r.clubs.map((c) => [c.teamId, c.feesK]));
      const topSpender = [...fees.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]!;
      const totalFees = sum([...fees.values()]);
      // Rich clubs, computer-run only (the managed club never buys on this path): the top quarter (6 of 23) by cash at
      // the auction, and each tier's top two.
      const byCash = [...r.clubs].filter((c) => c.computer).sort((a, b) => b.cashAtAuctionK - a.cashAtAuctionK || (a.teamId < b.teamId ? -1 : 1));
      const rich = new Set(byCash.slice(0, 6).map((c) => c.teamId));
      const tierRich = new Set(TIERS.flatMap((t) => byCash.filter((c) => c.nextTier === t).slice(0, 2).map((c) => c.teamId)));
      const computerIds = new Set(r.clubs.filter((c) => c.computer).map((c) => c.teamId));
      const group = (pick: (teamId: string) => boolean) => {
        const cs = r.clubs.filter((c) => computerIds.has(c.teamId) && pick(c.teamId));
        const signed = sold.filter((l) => computerIds.has(l.winner!) && pick(l.winner!));
        return {
          clubs: cs.length, meanCashAtAuctionK: mean(cs.map((c) => c.cashAtAuctionK)), feesK: sum(cs.map((c) => c.feesK)), lotsWon: signed.length,
          meanSquadTrue: mean(cs.map((c) => c.squadTrueMean)), meanTop11True: mean(cs.map((c) => c.top11TrueMean)),
          signingsMeanTrue: mean(signed.map((l) => l.trueRating!).filter((x) => x !== null)), signingsMeanBelieved: mean(signed.map((l) => l.believedByWinner!)),
        };
      };
      // Does money buy strength? Computer clubs: fees against the change in top-eleven rating over the rollover, and
      // cash at the auction against the finish in the next season, within each tier (Spearman).
      const prev = rows[idx - 1];
      const nextRow = rows[idx + 1];
      const feesVsTop11Change = prev === undefined ? null : spearman(r.clubs.filter((c) => c.computer).map((c) => [c.feesK, c.top11TrueMean - prev.clubs.find((x) => x.teamId === c.teamId)!.top11TrueMean]));
      const cashVsNextFinish = nextRow === undefined ? null : TIERS.map((t) => spearman(r.clubs.filter((c) => c.computer && c.nextTier === t).map((c) => [c.cashAtAuctionK, nextRow.clubs.find((x) => x.teamId === c.teamId)!.finishDuring])));
      return {
        season: r.season, auctionBeforeSeason: r.season + 1, feesVsTop11ChangeSpearman: feesVsTop11Change, cashAtAuctionVsNextFinishSpearmanByTier: cashVsNextFinish, playedSeconds: r.playedSeconds, rolloverSeconds: r.rolloverSeconds, champions: r.champions,
        cashAfterRolloverK: spread(r.clubs.map((c) => c.balanceAfterRolloverK)), cashAtAuctionK: spread(r.clubs.map((c) => c.cashAtAuctionK)),
        clubsAtZeroAfterRollover: r.clubs.filter((c) => c.balanceAfterRolloverK === 0).length,
        byTier: Object.fromEntries(TIERS.map((t) => [t, tier(t)])),
        money: {
          titleBonusesK: sum(r.clubs.map((c) => c.titleBonusK)), assistingFeesK: sum(r.clubs.map((c) => c.assistingFeeK)), topUpsK: sum(r.clubs.map((c) => c.topUpK)),
          wagesOwedChargesK: sum(r.clubs.map((c) => c.wagesOwedChargeK)), scoutingFeesK: sum(r.clubs.map((c) => c.scoutingFeeK)), signingFeesK: totalFees,
          shareOfAuctionCashSpent: Math.round((1000 * totalFees) / Math.max(1, sum(r.clubs.map((c) => c.cashAtAuctionK)))) / 1000,
          scoutingLevels: Object.fromEntries([...new Set(r.clubs.map((c) => c.scoutingLevel))].sort().map((lv) => [lv, r.clubs.filter((c) => c.scoutingLevel === lv).length])),
        },
        auction: {
          lots: r.lots.length, sold: sold.length, unsold: r.lots.length - sold.length, soldAtZero: sold.length - paid.length, soldForFee: paid.length,
          feeK: { p25: quantile(paid, 0.25), median: quantile(paid, 0.5), p75: quantile(paid, 0.75), p90: quantile(paid, 0.9), max: paid.length === 0 ? 0 : Math.max(...paid) },
          meanBidsPerSoldLot: mean(sold.map((l) => l.bids)), userDecisions: sum(r.lots.map((l) => l.userDecisions)), userLotsAsked: r.lots.filter((l) => l.userDecisions > 0).length,
          clubsBuying: wins.size, topBuyer: topBuyer && { teamId: topBuyer[0], lots: topBuyer[1] }, topSpender: { teamId: topSpender[0], feesK: topSpender[1], shareOfFees: totalFees === 0 ? 0 : Math.round((1000 * topSpender[1]) / totalFees) / 1000 },
          keepersSold: sold.filter((l) => l.keeper).length, bowlersSold: sold.filter((l) => l.bowls).length,
          signingsBelievedMinusTrue: mean(sold.filter((l) => l.trueRating !== null).map((l) => l.believedByWinner! - l.trueRating!)),
        },
        reserve: {
          computerClubs: computerClubs.length,
          startedAtOrBelowReserve: computerClubs.filter((c) => c.cashAtAuctionK <= c.reserveK).length,
          spentDownToReserve: computerClubs.filter((c) => c.cashAtAuctionK > c.reserveK && c.cashAfterAuctionK <= c.reserveK + 25).length,
          endedBelowReserve: computerClubs.filter((c) => c.cashAfterAuctionK < c.reserveK).length,
          startedAboveAndEndedBelowReserve: computerClubs.filter((c) => c.cashAtAuctionK > c.reserveK && c.cashAfterAuctionK < c.reserveK).length,
        },
        squads: {
          afterAuction: {
            size: spread(r.clubs.map((c) => c.sizeAfterAuction)), belowFloor18: r.clubs.filter((c) => c.sizeAfterAuction < 18).length,
            noKeeper: r.clubs.filter((c) => c.keepersAfterAuction < 1).length, underFiveBowlers: r.clubs.filter((c) => c.bowlersAfterAuction < 5).length,
            atTarget20OrMore: r.clubs.filter((c) => c.sizeAfterAuction >= 20).length,
          },
          final: {
            size: spread(r.clubs.map((c) => c.finalSize)), keepers: spread(r.clubs.map((c) => c.finalKeepers)), bowlers: spread(r.clubs.map((c) => c.finalBowlers)),
            floorTopUps: sum(r.clubs.map((c) => c.floorTopUps)), clubsTopedUp: r.clubs.filter((c) => c.floorTopUps > 0).length,
          },
        },
        richClubs: {
          topQuarterByCash: { ...group((id) => rich.has(id)), teamIds: [...rich].sort() }, others: group((id) => !rich.has(id)),
          tierTopTwoByCash: group((id) => tierRich.has(id)), tierOthers: group((id) => !tierRich.has(id)),
        },
      };
    });

    // Trend per club: balances after each rollover, the slope over the last ten seasons (k a season), and how often it rose.
    const clubIds = rows[0]!.clubs.map((c) => c.teamId).sort();
    const balances = new Map(clubIds.map((id) => [id, rows.map((r) => r.clubs.find((c) => c.teamId === id)!.balanceAfterRolloverK)]));
    const slope = (ys: readonly number[]) => { const n = ys.length; const xm = (n - 1) / 2; const ym = sum(ys) / n; let a = 0, b = 0; ys.forEach((y, i) => { a += (i - xm) * (y - ym); b += (i - xm) ** 2; }); return b === 0 ? 0 : Math.round(a / b); };
    const trend = clubIds.map((id) => {
      const ys = balances.get(id)!;
      const last10 = ys.slice(-10);
      return { teamId: id, slopeLast10K: slope(last10), rises: ys.slice(1).filter((y, i) => y > ys[i]!).length, falls: ys.slice(1).filter((y, i) => y < ys[i]!).length, firstK: ys[0]!, lastK: ys.at(-1)!, maxK: Math.max(...ys) };
    });
    const total = rows.map((r) => sum(r.clubs.map((c) => c.balanceAfterRolloverK)));

    // Titles by tier, and whether the champion was among the top quarter by cash at the auction before its season.
    const titles = TIERS.map((t, i) => {
      const winners = rows.map((r) => r.champions[i]!);
      const counts: Record<string, number> = {};
      for (const w of winners) counts[w] = (counts[w] ?? 0) + 1;
      const richChampions = rows.slice(1).filter((r, k) => {
        const prev = rows[k]!;
        const ranked = [...prev.clubs].sort((a, b) => b.cashAtAuctionK - a.cashAtAuctionK || (a.teamId < b.teamId ? -1 : 1));
        const inTier = ranked.filter((c) => c.nextTier === t);
        return inTier.slice(0, 2).some((c) => c.teamId === r.champions[i]);
      }).length;
      return {
        tier: t, distinctWinners: Object.keys(counts).length, mostTitles: Object.entries(counts).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0], titlesByClub: counts, winnersBySeason: winners,
        championsAmongTierTopTwoByCashAtPrecedingAuction: { count: richChampions, of: rows.length - 1, byChance: round1(((rows.length - 1) * 2) / 8) },
      };
    });
    const allSold = rows.flatMap((r) => r.lots.filter((l) => l.winner !== null));
    const allPaid = allSold.filter((l) => l.feeK > 0).map((l) => l.feeK);
    return {
      seed: meta.seed, managed: meta.managed, seasons: rows.length, persisted: meta.persist,
      checks: {
        seasonsWithFailures: rows.filter((r) => r.failures.length > 0).map((r) => ({ season: r.season, failures: r.failures })),
        replayOpeningIdenticalAllSeasons: rows.every((r) => r.replayOpeningIdentical), replayRunIdenticalAllSeasons: rows.every((r) => r.replayRunIdentical),
      },
      totals: {
        cashAfterSeason1K: total[0], cashAfterLastK: total.at(-1), cashTotalBySeasonK: total,
        titleAndAssistingK: sum(perSeason.map((s) => s.money.titleBonusesK + s.money.assistingFeesK)), topUpsK: sum(perSeason.map((s) => s.money.topUpsK)),
        wagesOwedChargesK: sum(perSeason.map((s) => s.money.wagesOwedChargesK)), scoutingFeesK: sum(perSeason.map((s) => s.money.scoutingFeesK)), signingFeesK: sum(perSeason.map((s) => s.money.signingFeesK)),
        lots: sum(perSeason.map((s) => s.auction.lots)), sold: allSold.length, soldForFee: allPaid.length,
        feeK: { p25: quantile(allPaid, 0.25), median: quantile(allPaid, 0.5), p75: quantile(allPaid, 0.75), p90: quantile(allPaid, 0.9), max: allPaid.length === 0 ? 0 : Math.max(...allPaid) },
        playedSecondsTotal: sum(rows.map((r) => r.playedSeconds)),
      },
      strengthLinks: {
        feesVsTop11ChangeSpearmanMean: meanOf(perSeason.map((p) => p.feesVsTop11ChangeSpearman)),
        cashAtAuctionVsNextFinishSpearmanMeanByTier: Object.fromEntries(TIERS.map((t, i) => [t, meanOf(perSeason.map((p) => p.cashAtAuctionVsNextFinishSpearmanByTier?.[i] ?? null))])),
        note: "Spearman over computer-run clubs; a negative cash-against-finish value means richer clubs finished higher (position 1 is first).",
      },
      cashTrend: {
        computerClubsTotalBySeasonK: rows.map((r) => sum(r.clubs.filter((c) => c.computer).map((c) => c.balanceAfterRolloverK))),
        managedClubBySeasonK: rows.map((r) => r.clubs.find((c) => !c.computer)?.balanceAfterRolloverK ?? null),
        clubsRisingLast10: trend.filter((t) => t.slopeLast10K > 0).length, clubsFallingLast10: trend.filter((t) => t.slopeLast10K < 0).length,
        clubsFlatLast10: trend.filter((t) => t.slopeLast10K === 0).length,
        fastestRisingLast10: [...trend].sort((a, b) => b.slopeLast10K - a.slopeLast10K).slice(0, 5),
        highestAtEnd: [...trend].sort((a, b) => b.lastK - a.lastK).slice(0, 5),
        clubsAtZeroAtEnd: trend.filter((t) => t.lastK === 0).map((t) => t.teamId),
      },
      titles, perSeason, export: exportRow,
    };
  });
  const summary = {
    summaryVersion: "LC_STEP6_CASH_RERUN_SUMMARY_V1",
    method: "World state V12, every match on auto, match day by match day; the managed club drops out of every lot it is asked about (decision D); every other club computer-run; the auction set-up is taken once from the rollover and the auction run from it, then the season closed twice (recorded decisions, and the decisions read back from the sealed record).",
    machine: runs[0]!.meta.machine, determinism, seeds,
    browserImport: (argValue("--browser") ?? "").split(",").filter(Boolean).map((file) => {
      const b = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
      return Object.fromEntries(["verdict", "exportBytes", "expectedSeason", "browserVersion", "peakPssMiB", "peakRssMiB", "beforePssMiB", "afterPssMiB", "peakPssAtMs", "importMs", "peakPageJsHeapMiB", "statusText"].map((k) => [k, b[k] ?? null]));
    }),
  };
  writeFileSync(out, `${compactJson(summary, 0)}\n`);
  if (determinism.some((d) => d.verdict !== "IDENTICAL")) failed = true;
  process.stdout.write(`summary written to ${out}; failed ${failed}\n`);
  return failed ? 1 : 0;
}

process.exitCode = process.argv.includes("--summarise") ? summarise() : await run();
