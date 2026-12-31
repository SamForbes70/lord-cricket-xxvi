/**
 * Plan step 5, stage 4B (docs/pavilion/step5/STAGE4B_SCREENS.md): the three-tier career's screens after a finished
 * season. Stage 3 part B's pinned season 1 is played once from a world state and committed, as in
 * tests/unit/tiered-persistence.test.ts; the page's runtime then reads the next opening, the history and a player
 * profile from that save, and the season's own result is shown as a finished season. Read only: nothing here writes
 * a new format. About 100 to 190 s on a Linux container.
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { TieredSeasonProgressRecord } from "@lcxxvi/contracts/tiered";
import { MemoryTieredWorldStore, TieredWorldRepository } from "@lcxxvi/persistence/tiered";
import { advanceTieredWorldSeasonAsync, createNewTieredWorldState, verifyTieredWorldBytes, type TieredWorldSeasonAdvance } from "@lcxxvi/simulation/tiered";
import { createTieredRuntime, type TieredRuntime } from "../../apps/web/src/tiered/tiered-runtime.js";
import {
  clubPlayersView, finishedSeasonInternationals, historyRow, internationalsView, moneyView, movementPlace, resultsView, tierTablesView, type ViewContext,
} from "../../apps/web/src/tiered/tiered-views.js";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const worldBytes = new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json"));
const manifest = JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8"));
const nationBytes = new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json"));
const { world, nationPack } = verifyTieredWorldBytes(worldBytes, manifest, nationBytes);
const realSetTimeout = globalThis.setTimeout;
const turn = () => new Promise<void>((resolve) => realSetTimeout(resolve, 0));

/** Stage 3 part B's pinned run: the same world, career, seed, date and club as tests/unit/tiered-persistence.test.ts. */
const CAREER = {
  worldId: "world-step5-stage3b", careerId: "career-step5-stage3b", baseSeed: "lcxxvi-step5-stage3b-run-v1", startDate: "2027-03-01",
  world, nationPack, controlledTeamId: "team-17",
} as const;
const SAVE_ID = "tiered-screens-1";
const OWNER = "owner-screens";

let initial: ReturnType<typeof createNewTieredWorldState>;
let advance: TieredWorldSeasonAdvance;
let runtime: TieredRuntime;
let reads = 0;

beforeAll(async () => {
  initial = createNewTieredWorldState(CAREER);
  advance = await advanceTieredWorldSeasonAsync({ state: initial.state, nationPack }, async () => { await turn(); });
  const store = new MemoryTieredWorldStore();
  const repo = new TieredWorldRepository(store);
  expect(await repo.acquireLease(SAVE_ID, OWNER, 1_000)).toBe(true);
  await repo.commit({ saveId: SAVE_ID, kind: "MANUAL", title: "Tiered", expectedRevision: null, state: initial.state, ownerId: OWNER, now: 1_000, updatedAt: "2027-03-01T00:00:00.000Z", rosterPacks: [initial.seasonPack] });
  await repo.commit({
    saveId: SAVE_ID, kind: "MANUAL", title: "Tiered", expectedRevision: 0, state: advance.state, ownerId: OWNER, now: 2_000, updatedAt: "2028-03-01T00:00:00.000Z",
    completedRecords: [advance.completedRecord], digestSets: [advance.digestSet], archives: advance.archives, rosterPacks: advance.rosterPacks,
  });
  runtime = createTieredRuntime({
    worldBytes, manifest, nationBytes, store, ownerId: "page", now: () => 3_000, isoNow: () => "2028-03-01T00:00:00.000Z", newId: () => "unused", turn,
  });
  const readOnly = store.readOnly.bind(store);
  store.readOnly = ((stores, body) => { if (stores.length === 1 && stores[0] === "projections") reads += 1; return readOnly(stores, body); }) as typeof store.readOnly;
}, 900_000);

/** Season 1 as the screens show it on the season's last day, before the rollover: the season's own result. */
function finishedContext(): ViewContext {
  const season = advance.careerSeason.season;
  const progress = {
    lastPlayedDate: season.careerState.currentDate, tierCompletions: season.tierCompletions, internationalCompletions: season.internationalCompletions,
    keepRecords: season.keepRecords, callUps: season.callUps, squads: season.squads,
  } as unknown as TieredSeasonProgressRecord;
  return { opening: initial.state, progress, nationPack, finished: true };
}

describe("stage 4B screens after a finished season", () => {
  it("selection facts: the own squad's ratings and recorded scores, and none at all for any other club's player", () => {
    const ctx = finishedContext();
    const own = clubPlayersView(ctx, "team-17", null);
    const truth = new Map(initial.state.lifecycle.activeWorld.players.map((p) => [p.playerId, p]));
    const cards = advance.careerSeason.season.tierCompletions.flat()
      .filter((c) => "scorecard" in c && c.scorecard).sort((a, b) => a.matchDayDate.localeCompare(b.matchDayDate)) as unknown as { scorecard: { innings: { batting: Record<string, { runs: number; dismissed: boolean; ballsFaced: number }>; bowling: Record<string, { legalBalls: number; wickets: number; runsConceded: number }> }[] } }[];
    let scores = 0;
    for (const p of own) {
      const t = truth.get(p.playerId)!.skills.T20!;
      expect([p.facts!.power, p.facts!.defence, p.facts!.vsPace, p.facts!.vsSpin, p.facts!.control, p.facts!.movement]).toEqual([t.power, t.defence, t.vsPace, t.vsSpin, t.control, t.movement]);
      const innings = cards.flatMap((c) => c.scorecard.innings);
      const bat = innings.map((i) => i.batting[p.playerId]).filter((l) => l && (l.ballsFaced > 0 || l.dismissed || l.runs > 0)).slice(-3).map((l) => `${l!.runs}${l!.dismissed ? "" : "*"}`);
      const bowl = innings.map((i) => i.bowling[p.playerId]).filter((l) => l && l.legalBalls > 0).slice(-3).map((l) => `${l!.wickets}/${l!.runsConceded}`);
      expect(p.facts!.batting).toEqual(bat);
      expect(p.facts!.bowling).toEqual(bowl);
      scores += bat.length;
    }
    expect(scores).toBeGreaterThan(20);
    for (const team of initial.state.lifecycle.activeWorld.teams.filter((t) => t.teamId !== "team-17")) {
      for (const p of clubPlayersView(ctx, team.teamId, null)) expect(p.facts, p.playerId).toBeNull();
    }
  });
  it("marks two up and two down at each boundary, and only there", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8].map((rank) => movementPlace(1, rank))).toEqual([null, null, null, null, null, null, "RELEGATION", "RELEGATION"]);
    expect([1, 2, 3, 4, 5, 6, 7, 8].map((rank) => movementPlace(2, rank))).toEqual(["PROMOTION", "PROMOTION", null, null, null, null, "RELEGATION", "RELEGATION"]);
    expect([1, 2, 3, 4, 5, 6, 7, 8].map((rank) => movementPlace(3, rank))).toEqual(["PROMOTION", "PROMOTION", null, null, null, null, null, null]);
  });

  it("shows each tier's final table, champion and movement as the season's record has them", () => {
    const tables = tierTablesView(finishedContext(), CAREER.controlledTeamId);
    const record = advance.completedRecord;
    const name = (id: string) => world.teams.find((t) => t.teamId === id)!.name;
    for (const [i, view] of tables.entries()) {
      const tier = record.tiers[i]!;
      expect(view.rows.map((r) => r.teamId)).toEqual(tier.table.map((r) => r.teamId));
      expect(view.champion).toBe(name(tier.championTeamId));
      expect(view.rows.filter((r) => r.isChampion).map((r) => r.teamId)).toEqual([tier.championTeamId]);
      expect(view.rows.filter((r) => r.place === "PROMOTION").map((r) => r.teamId).sort()).toEqual([...tier.promotedTeamIds].sort());
      expect(view.rows.filter((r) => r.place === "RELEGATION").map((r) => r.teamId).sort()).toEqual([...tier.relegatedTeamIds].sort());
    }
    expect(tables.flatMap((t) => t.rows).filter((r) => r.isUser).map((r) => r.teamId)).toEqual([CAREER.controlledTeamId]);
  });

  it("labels each result kept or not kept, as the season's keep records say", () => {
    const ctx = finishedContext();
    const lines = resultsView(ctx, CAREER.controlledTeamId).flat();
    expect(lines).toHaveLength(168);
    const keeps = new Map(advance.careerSeason.season.keepRecords.map((r) => [r.fixtureId, r.keepsArchive]));
    for (const line of lines) expect(line.kept).toBe(keeps.get(line.fixtureId));
    expect(lines.some((l) => l.kept)).toBe(true);
    expect(lines.some((l) => !l.kept)).toBe(true);
    const intl = internationalsView(ctx, CAREER.controlledTeamId);
    expect(intl.played).toBe(24);
    expect(intl.windows.flatMap((w) => w.series)).toHaveLength(8);
    expect(intl.windows.flatMap((w) => w.series).every((s) => s.matches.every((m) => m.result !== null && m.kept !== null))).toBe(true);
    expect(intl.squads).toHaveLength(16);
    expect(intl.squads.every((s) => s.players.length <= 13 && s.short === s.players.length < 13)).toBe(true);
    expect(intl.table.reduce((n, r) => n + r.played, 0)).toBe(48);
  });

  it("opens the next season with last season's champions and the money each club has", async () => {
    const view = (await runtime.current())!;
    expect(view.seasonNumber).toBe(2);
    expect(view.stage).toBe("OPENING");
    const record = advance.completedRecord;
    const name = (id: string) => world.teams.find((t) => t.teamId === id)!.name;
    expect(view.lastChampions).toEqual({ seasonNumber: 1, champions: record.tiers.map((t) => name(t.championTeamId)) });
    expect(view.tiers.every((t) => t.champion === null && t.rows.every((r) => !r.isChampion))).toBe(true);

    const economy = advance.state.economy;
    const ctx: ViewContext = { opening: advance.state, progress: null, nationPack, finished: false };
    const limits = new Map([["tier-1", 625], ["tier-2", 525], ["tier-3", 437]]);
    for (const budget of economy.clubBudgets) {
      const money = moneyView(ctx, budget.teamId);
      expect(money.topUpLimitK).toBe(limits.get(budget.tierId));
      expect(money.topUpLimitPercent).toBe(25);
      expect([money.tierBudgetK, money.cushionK, money.budgetK, money.basis]).toEqual([budget.tierBudgetK, budget.cushionK, budget.annualWageBudgetK, budget.basis]);
      expect(money.balanceK).toBe(economy.cash.balances.find((b) => b.teamId === budget.teamId)?.balanceK ?? 0);
    }
    const relegated = record.tiers.flatMap((t) => t.relegatedTeamIds);
    expect(relegated).toHaveLength(4);
    for (const teamId of relegated) expect(moneyView(ctx, teamId).cushionK).toBeGreaterThan(0);
    for (const teamId of record.tiers.map((t) => t.championTeamId)) {
      expect(moneyView(ctx, teamId).cashLines.some((l) => l.label === "Title bonus" && l.creditK === economy.model.titleBonusK)).toBe(true);
    }
    const lines = economy.clubBudgets.flatMap((b) => moneyView(ctx, b.teamId).cashLines);
    expect(lines.length).toBe(economy.cash.ledger.length);
    expect(lines.every((l) => !/^[A-Z_]+$/.test(l.label))).toBe(true);
    expect(view.money).toEqual(moneyView(ctx, CAREER.controlledTeamId));
    expect(view.clubBudgets).toHaveLength(24);
  });

  it("reads the history from the finished season's record, once", async () => {
    const before = reads;
    const rows = await runtime.history(() => {});
    expect(rows).toEqual([historyRow(finishedContext(), advance.completedRecord, CAREER.controlledTeamId)]);
    const row = rows[0]!;
    const record = advance.completedRecord;
    const tierIndex = record.tiers.findIndex((t) => t.table.some((r) => r.teamId === CAREER.controlledTeamId));
    expect(row.tierNumber).toBe(tierIndex + 1);
    expect(row.position).toBe(record.tiers[tierIndex]!.table.find((r) => r.teamId === CAREER.controlledTeamId)!.rank);
    const nextTier = advance.state.currentSeason.tiers.findIndex((t) => t.teamIds.includes(CAREER.controlledTeamId)) + 1;
    expect(row.movement).toBe(nextTier < tierIndex + 1 ? `Promoted to tier ${nextTier}` : nextTier > tierIndex + 1 ? `Relegated to tier ${nextTier}` : `Stayed in tier ${nextTier}`);
    expect(reads).toBe(before + 1);
    await runtime.history(() => {});
    expect(reads).toBe(before + 1);
  });

  it("opens the Hall of Fame from the save: every catch counted, each finished season read once, and the save unchanged", async () => {
    const saved = await runtime.fingerprint(), steps: [number, number][] = [];
    const hall = await runtime.hall((done, total) => steps.push([done, total]));
    const kept = advance.state.seasonArchiveIndex[0]!.keptFixtureIds.length;
    expect(kept).toBeGreaterThanOrEqual(56);
    expect(steps[0]).toEqual([0, kept]);
    expect(steps.every(([done, total]) => done <= total && total === kept)).toBe(true);
    for (const board of [hall.club, hall.international]) expect(board.matchesWithoutFielding).toBe(0);
    // Catches: every one in the digests and in the user's own tier's kept matches, none twice.
    const caught = advance.careerSeason.season.tierCompletions.flat().flatMap((c) => ("scorecard" in c && c.scorecard ? c.scorecard.innings : [])).reduce((n, i) => n + i.wickets, 0);
    const listed = [...hall.club.boards.FIELDING.greatestEver, ...hall.club.boards.KEEPING.greatestEver].reduce((n, p) => n + p.figures.catches, 0);
    expect(listed).toBeGreaterThan(0);
    expect(listed).toBeLessThan(caught);
    const bowlers = hall.club.boards.BOWLING;
    expect(bowlers.greatestEver.length).toBeGreaterThan(0);
    expect(bowlers.seasonLeaders).toHaveLength(1);
    for (const p of bowlers.greatestEver) {
      expect(hall.people[p.playerId]!.name).not.toBe("Former player");
      expect(p.level).toMatch(/^tier-[123]$/);
    }
    // Everyone the page can send the user to has a player page.
    const linked = Object.entries(hall.people).find(([, p]) => p.hasPage)![0];
    expect((await runtime.player(linked, () => {})).name).toBe(hall.people[linked]!.name);
    // No hidden number leaves the worker.
    expect(JSON.stringify(hall)).not.toMatch(/skills|potential|fatigue/i);
    const before = reads;
    expect(await runtime.hall(() => { throw new Error("nothing should be read again"); })).toEqual(hall);
    expect(reads).toBe(before);
    expect(await runtime.fingerprint()).toBe(saved);
  });

  it("keeps a player's international caps and statistics apart from the club statistics", async () => {
    const intl = finishedSeasonInternationals(advance.completedRecord);
    const active = new Set(advance.state.lifecycle.activeWorld.players.map((p) => p.playerId));
    const capped = intl.filter((s) => s.matches > 0 && active.has(s.playerId)).sort((a, b) => b.matches - a.matches || (a.playerId < b.playerId ? -1 : 1))[0]!;
    const profile = await runtime.player(capped.playerId, () => {});
    expect(profile.caps).toBe(capped.matches);
    expect(profile.nation).not.toBe("none");
    expect(profile.international_lines.find((l) => l.label === "Career")).toMatchObject({ matches: capped.matches, runs: capped.runs, wickets: capped.bowlingWickets });
    expect(profile.international_lines.find((l) => l.label === "This season")!.matches).toBe(0);
    const club = advance.state.careerProjection.players.find((p) => p.playerId === capped.playerId);
    expect(profile.club_lines.find((l) => l.label === "Career")!.matches).toBe(club?.matches ?? 0);
  });
});
