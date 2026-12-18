/**
 * Plan step 8, stage 8C (docs/pavilion/step8/STAGE8C_PRESS.md; owner items 172, 173 and 177 to 181): press conferences
 * in the three-tier career. The rule numbers of rules V3 (answers, scales, caps, the Private exemption), the run-in
 * target and its tiers, the draw's spread, the computer rule's public view, then a few real match days: the record, the
 * late answer (PRESS now or the assistant at the next ADVANCE give the same morale), the load checks, the V17 to V18
 * upgrade, export V19 and what the pages may see. A few minutes.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canonicalJson } from "@lcxxvi/contracts";
import {
  PERSISTENT_WORLD_PORTABLE_V19_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V17_VERSION, PERSISTENT_WORLD_STATE_V18_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V18_VERSION,
  TIERED_MORALE_STATE_V3_VERSION, TIERED_PRESS_REASONS, TieredMoraleReasonV3Schema, type PersistentWorldStateV17, type PersistentWorldStateV18,
  type PersistentWorldStateV18MatchDay, type T20TierMatchCompletion,
} from "@lcxxvi/contracts/tiered";
import { adviseTieredPressV1, type TieredPressPublicViewV1 } from "@lcxxvi/ai";
import {
  TIERED_PRESS_RULES_V1, TieredPressSeason, answerTieredPress, createNewTieredWorldState, migrateTieredWorldStateV17ToV18, playTieredWorldToNextMatchDaySteps,
  sealTieredMatchDayStateV18, sealTieredPressRecord, tieredPressAnswerEvents, tieredPressConference, tieredPressDraw, tieredPressResultOf, tieredPressRunInTarget, tieredPressScaled,
  tieredPressTargetMet, tieredSavePress, verifyTieredWorldBytes, type TieredCareerSaveState, type TieredPressClub, type TieredPressOfficer,
} from "@lcxxvi/simulation/tiered";
import { MemoryTieredWorldStore, TieredWorldRepository, validateTieredCareerSaveState, validateTieredWorldState } from "@lcxxvi/persistence/tiered";
import { exportPortableCurrentStreamed, importPortableStreamed, portableArchiveVersion } from "@lcxxvi/persistence/tiered-portable";
import { pressView } from "../../apps/web/src/tiered/tiered-press-view.js";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const { world, nationPack } = verifyTieredWorldBytes(
  new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
  JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
  new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
);
const officer: TieredPressOfficer = adviseTieredPressV1;
const MANAGED = "team-12";
const SEED = "lcxxvi-stage8c-press-unit-v1";
const CAREER = { worldId: "world-stage8c-unit", careerId: "career-stage8c-unit", baseSeed: SEED, startDate: "2027-03-01", world, nationPack, controlledTeamId: MANAGED } as const;
const v18 = createNewTieredWorldState({ ...CAREER, worldStateVersion: PERSISTENT_WORLD_STATE_V18_VERSION });
const v17 = createNewTieredWorldState({ ...CAREER, worldStateVersion: PERSISTENT_WORLD_STATE_V17_VERSION }).state as PersistentWorldStateV17;
const P = TIERED_PRESS_RULES_V1;

function nextDay(state: TieredCareerSaveState) {
  const steps = playTieredWorldToNextMatchDaySteps({ state, nationPack, pressOfficer: officer });
  for (let s = steps.next(); ; s = steps.next()) if (s.done) return s.value;
}
/** The first match days of the V18 career, each as the save the game keeps (the managed club's conference left open). */
const day1 = nextDay(v18.state).state as PersistentWorldStateV18MatchDay;
const day2 = nextDay(day1).state as PersistentWorldStateV18MatchDay;

const squad = ["p1", "p2", "p3", "p4", "p5"];
const club = (traits: Record<string, string> = {}, extra: Partial<TieredPressClub> = {}): TieredPressClub => ({
  squadIds: squad, elevenIds: new Set(["p1", "p2", "p3"]), captainId: "p1", roleOf: (id) => (id === "p1" || id === "p4" ? "BAT" : "BOWL"),
  rivalOf: (id) => (id === "p2" ? "p5" : null), traitsOf: (id) => traits[id] ?? "11111", ...extra,
});
const ev = (topic: string, subjectId: string | null, answer: number, c = club()) =>
  tieredPressAnswerEvents({ topic: topic as never, subjectId }, answer, c).map(([id, p, r, g]) => `${id}:${p}:${r}:${g}`);

describe("stage 8C: rules V3's numbers (items 173 Q3 and Q4, design 3.2 and 3.3)", () => {
  it("reason codes V3 are V2's 26 followed by the 12 press codes", () => {
    expect(TieredMoraleReasonV3Schema.options.length).toBe(38);
    expect(TieredMoraleReasonV3Schema.options.slice(26)).toEqual([...TIERED_PRESS_REASONS]);
  });

  it("each answer's events (before scales and caps)", () => {
    expect(ev("WIN", null, 0)).toEqual(squad.map((id) => `${id}:1:PRESS_TEAM_PRAISED:SQUAD`));
    expect(ev("WIN", null, 1)).toEqual([]);
    expect(ev("WIN", null, 2)).toEqual(["p4:1:PRESS_CHANCE:PLAYER", "p5:1:PRESS_CHANCE:PLAYER"]);
    expect(ev("LOSS", null, 1)).toEqual(["p1:-1:PRESS_TEAM_CRITICISED:SQUAD", "p2:-1:PRESS_TEAM_CRITICISED:SQUAD", "p3:-1:PRESS_TEAM_CRITICISED:SQUAD", "p4:1:PRESS_CHANCE:PLAYER", "p5:1:PRESS_CHANCE:PLAYER"]);
    expect(ev("LOSS", null, 2)).toEqual([]);
    expect(ev("TARGET", null, 0)).toEqual(squad.map((id) => `${id}:1:PRESS_TARGET_SET:SQUAD`));
    expect(ev("TARGET", null, 2, club({ p1: "12111", p2: "10111" }))).toEqual(["p1:-2:PRESS_MODEST_AIMS:PLAYER", "p2:1:PRESS_MODEST_AIMS:PLAYER"]);
    expect(ev("CAPTAIN", "p1", 0)).toEqual(["p1:2:PRESS_BACKED:PLAYER"]);
    // The captain is a Natural leader: every other squad player -1; each other Natural leader +1 (CHANCE).
    expect(ev("CAPTAIN", "p1", 1, club({ p1: "11121", p3: "11121" }))).toEqual([
      "p1:-3:PRESS_CRITICISED:PLAYER", "p2:-1:PRESS_CAPTAIN_DOUBTED:SQUAD", "p3:-1:PRESS_CAPTAIN_DOUBTED:SQUAD", "p4:-1:PRESS_CAPTAIN_DOUBTED:SQUAD",
      "p5:-1:PRESS_CAPTAIN_DOUBTED:SQUAD", "p3:1:PRESS_CHANCE:PLAYER",
    ]);
    expect(ev("SLUMP", "p1", 0)).toEqual(["p1:2:PRESS_BACKED:PLAYER"]);
    // Same role, not picked: p4 bats as p1 does and was not in the eleven.
    expect(ev("SLUMP", "p1", 1)).toEqual(["p1:-3:PRESS_CRITICISED:PLAYER", "p4:1:PRESS_CHANCE:PLAYER"]);
    expect(ev("MISFIRE", "p2", 1)).toEqual(["p2:-3:PRESS_CRITICISED:PLAYER", "p5:1:PRESS_CHANCE:PLAYER"]);
    expect(ev("FORM", "p2", 0)).toEqual(["p2:3:PRESS_PRAISED:PLAYER", "p5:-1:PRESS_RIVAL_PRAISED:PLAYER"]);
    expect(ev("STAR", "p2", 1)).toEqual(squad.map((id) => `${id}:1:PRESS_TEAM_PRAISED:SQUAD`));
    for (const t of ["CAPTAIN", "SLUMP", "FORM", "STAR", "MISFIRE"]) expect(ev(t, "p2", 2)).toEqual([]);
  });

  it("the scales: ambition for praise and a missed target, temperament for criticism and a broken word, loyalty for backing", () => {
    expect([0, 1, 2].map((a) => tieredPressScaled(`1${a}111`, "PRESS_PRAISED", 3))).toEqual([1, 3, 4]);
    expect([0, 1, 2].map((a) => tieredPressScaled(`${a}1111`, "PRESS_CRITICISED", -3))).toEqual([-4, -3, -1]);
    expect([0, 1, 2].map((a) => tieredPressScaled(`${a}1111`, "PRESS_WORD_BROKEN", -4))).toEqual([-6, -4, -2]);
    expect([0, 1, 2].map((a) => tieredPressScaled(`11${a}11`, "PRESS_BACKED", 2))).toEqual([1, 2, 3]);
    expect([0, 1, 2].map((a) => tieredPressScaled(`1${a}111`, "PRESS_TARGET_MISSED", -2))).toEqual([-1, -2, -3]);
    expect(tieredPressScaled("00000", "PRESS_TEAM_PRAISED", 1)).toBe(1);
  });

  it("the caps (Player within 6, Squad within 3) and the Private exemption from squad events; broken words are uncapped", () => {
    const opening = v18.state as PersistentWorldStateV18;
    const season = new TieredPressSeason({ baseSeed: SEED, seasonNumber: 1, managedTeamId: MANAGED, officer, managedAnswers: () => null }, {
      schedules: opening.currentSeason.tiers.map((t) => t.schedule), calendar: opening.currentSeason.calendar, teams: [{ teamId: MANAGED, squadIds: ["a", "b"] }],
      roleOf: () => "BAT", captains: [], bonds: [], traits: new Map([["a", "11111"], ["b", "11110"]]), manual: [],
    });
    const added: string[] = [];
    const book = { has: () => true, add: (id: string, p: number, r: string) => { added.push(`${id}:${p}:${r}`); } };
    const apply = (e: readonly [string, number, string, string]) => (season as unknown as { apply: (b: typeof book, e: readonly [string, number, string, string]) => number }).apply(book, e);
    expect([1, 2, 3].map(() => apply(["a", 3, "PRESS_PRAISED", "PLAYER"]))).toEqual([3, 3, 0]);
    expect([1, 2, 3, 4].map(() => apply(["a", 1, "PRESS_TEAM_PRAISED", "SQUAD"]))).toEqual([1, 1, 1, 0]);
    expect(apply(["b", 1, "PRESS_TEAM_PRAISED", "SQUAD"])).toBe(0);
    expect([1, 2, 3].map(() => apply(["a", -4, "PRESS_WORD_BROKEN", "NONE"]))).toEqual([-4, -4, -4]);
    expect(season.totals().player.get("a")).toBe(P.playerCap);
    expect(season.totals().squad.get("a")).toBe(P.squadCap);
  });

  it("the run-in target: the nearest line within 4 points, the higher aim on a tie; met and missed by tier", () => {
    const table = (pts: number[]) => pts.map((points, i) => ({ teamId: `t${i}`, points }));
    expect(tieredPressRunInTarget(table([20, 18, 16, 12, 10, 8, 6, 2]), "t1", 1)).toEqual({ target: "TITLE", inside: false });
    expect(tieredPressRunInTarget(table([20, 18, 16, 12, 10, 8, 6, 2]), "t5", 1)).toEqual({ target: "SURVIVAL", inside: true });
    expect(tieredPressRunInTarget(table([20, 18, 16, 12, 10, 8, 6, 2]), "t3", 2)).toEqual(null);
    expect(tieredPressRunInTarget(table([20, 18, 16, 12, 10, 8, 6, 2]), "t2", 3)).toEqual({ target: "PROMOTION", inside: false });
    const end = { championTeamId: "t0", movements: [{ teamId: "t1", direction: "PROMOTED" }, { teamId: "t7", direction: "RELEGATED" }] };
    expect([tieredPressTargetMet("TITLE", "t0", end), tieredPressTargetMet("TITLE", "t1", end)]).toEqual([true, false]);
    expect([tieredPressTargetMet("PROMOTION", "t1", end), tieredPressTargetMet("PROMOTION", "t2", end)]).toEqual([true, false]);
    expect([tieredPressTargetMet("SURVIVAL", "t6", end), tieredPressTargetMet("SURVIVAL", "t7", end)]).toEqual([true, false]);
  });

  it("the draw spreads evenly: 10,000 draws over 100 answer numbers and 2 wordings", () => {
    const answers = new Array(100).fill(0);
    const wordings = [0, 0];
    for (let i = 0; i < 10_000; i += 1) {
      answers[tieredPressDraw("spread", 1, `f-${i}`, "team-01", 2, "ANSWER") % 100] += 1;
      wordings[tieredPressDraw("spread", 1, `f-${i}`, "team-01", 1, "WORDING") % 2]! += 1;
    }
    expect(Math.min(...answers)).toBeGreaterThan(60);
    expect(Math.max(...answers)).toBeLessThan(140);
    expect(Math.abs(wordings[0]! - 5000)).toBeLessThan(250);
  });
});

describe("stage 8C: the computer rule (item 173, Q6; design 6)", () => {
  const view = (over: Partial<TieredPressPublicViewV1>): TieredPressPublicViewV1 => ({
    topic: "WIN", roundNumber: 5, tierNumber: 2, clubPlace: 3, lastResults: ["W"], matchResult: "W", inTargetPlaces: null, draw: 0, ...over,
  });
  it("never promises a place (SLUMP is never A), and answers by the table of design section 6", () => {
    for (let draw = 0; draw < 100; draw += 1) expect(adviseTieredPressV1(view({ topic: "SLUMP", draw }))).not.toBe("A");
    expect(adviseTieredPressV1(view({ topic: "TARGET", roundNumber: 1, inTargetPlaces: true }))).toBe("B");
    expect(adviseTieredPressV1(view({ topic: "TARGET", roundNumber: 11, inTargetPlaces: true }))).toBe("A");
    expect(adviseTieredPressV1(view({ topic: "CAPTAIN" }))).toBe("A");
    expect(adviseTieredPressV1(view({ topic: "LOSS", lastResults: ["L", "L", "L"], draw: 10 }))).toBe("B");
    expect(adviseTieredPressV1(view({ topic: "LOSS", lastResults: ["W", "L"], draw: 10 }))).toBe("A");
    expect(adviseTieredPressV1(view({ topic: "LOSS", lastResults: ["W", "L"], draw: 70 }))).toBe("C");
  });
  it("reads only its public view: no player, rating, morale, trait or bond field ever reaches it", () => {
    const seen = new Set<string>();
    const spy: TieredPressOfficer = (v) => { for (const k of Object.keys(v)) seen.add(k); return officer(v); };
    const opening = day1.opening;
    const progress = day1.progress;
    const c = progress.tierCompletions[1]![0]!;
    const conference = tieredPressConference({
      baseSeed: SEED, seasonNumber: 1, tierNumber: 2, tierTeamIds: opening.currentSeason.tiers[1]!.schedule.teamIds, tierCompletions: progress.tierCompletions[1]!, completion: c,
      teamId: c.homeTeamId, captainId: null, unavailableNext: new Set(),
    })!;
    for (const q of conference.questions) spy(q.view);
    expect([...seen].sort()).toEqual(["clubPlace", "draw", "inTargetPlaces", "lastResults", "matchResult", "roundNumber", "tierNumber", "topic"]);
  });
});

describe("stage 8C: the topic step (design 3.1, items 177 to 179)", () => {
  const progress = day1.progress;
  const opening = day1.opening;
  const tier = opening.currentSeason.tiers[1]!;
  const first = progress.tierCompletions[1]![0]!;
  const facts = (completion: T20TierMatchCompletion, round = completion.roundNumber) => ({
    baseSeed: SEED, seasonNumber: 1, tierNumber: 2 as const, tierTeamIds: tier.schedule.teamIds, tierCompletions: [{ ...completion, roundNumber: round }],
    completion: { ...completion, roundNumber: round }, teamId: completion.homeTeamId, captainId: "x", unavailableNext: new Set<string>(),
  });
  it("round 1: the result, then always TARGET (the club's usual aim: promotion below tier 1)", () => {
    const c = tieredPressConference(facts(first))!;
    const r = tieredPressResultOf(first, first.homeTeamId);
    expect(c.questions.map((q) => q.topic)).toEqual(r === "N" ? ["TARGET"] : [r === "W" ? "WIN" : "LOSS", "TARGET"]);
    expect(c.questions.at(-1)!.target).toBe("PROMOTION");
  });
  it("a no result has no result question (item 180's Q14); in round 1 TARGET is still asked", () => {
    const nr = { ...first, scorecard: { ...first.scorecard, result: { kind: "NO_RESULT" } } } as unknown as T20TierMatchCompletion;
    expect(tieredPressConference(facts(nr))!.questions.map((q) => q.topic)).toEqual(["TARGET"]);
    // After round 1 a no result asks the second topic only, if one is eligible; none gives no conference.
    const later = tieredPressConference(facts(nr, 5));
    expect(later === null || later.questions.every((q) => q.slot === 2)).toBe(true);
  });
  it("SLUMP never after round 14; TARGET in the run-in only after rounds 9 to 13", () => {
    const c14 = tieredPressConference(facts(first, 14));
    expect(c14?.questions.some((q) => q.topic === "SLUMP" || q.topic === "TARGET") ?? false).toBe(false);
  });
});

describe("stage 8C: the record, the late answer and the load checks (design 3.3 and 8.1)", () => {
  it("the latest conference is left open; the record holds the earlier ones in play order", () => {
    expect(day1.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V18_MATCH_DAY_VERSION);
    expect(day1.press!.conferences).toEqual([]);
    const now = tieredSavePress(day1, officer)!.press!;
    expect(now.open?.teamId).toBe(MANAGED);
    // Day 2 played on: the assistant answered day 1's conference (source 1), day 2's is open.
    expect(day2.press!.conferences.length).toBe(1);
    expect(day2.press!.conferences[0]![1].every((a) => a[3] === 1)).toBe(true);
    // Every club held a conference after round 1 (TARGET is always asked).
    expect(now.log.length).toBe(23);
    expect(new Set(now.log.map((e) => e.source))).toEqual(new Set(["COMPUTER"]));
  });

  it("an answer saved by PRESS and the same answer left to the assistant at the next ADVANCE give the same morale and record", () => {
    const answered = answerTieredPress(day1, null, officer);
    expect(answered.revision).toBe(day1.revision + 1);
    expect(answered.press!.conferences.length).toBe(1);
    const viaPress = nextDay(answered).state as PersistentWorldStateV18MatchDay;
    expect(canonicalJson(viaPress.progress)).toBe(canonicalJson(day2.progress));
    expect(canonicalJson(viaPress.press)).toBe(canonicalJson(day2.press));
    const m = (s: TieredCareerSaveState) => { const t = tieredSavePress(s, officer)!.tracker; return day1.opening.lifecycle.activeWorld.players.map((p) => t.moraleOf(p.playerId)); };
    expect(m(viaPress)).toEqual(m(day2));
  }, 300_000);

  it("the user's own answers change only the managed club's morale, and are kept as the user's", () => {
    const open = tieredSavePress(day1, officer)!.press!.open!;
    const mine = answerTieredPress(day1, open.questions.map(() => 0), officer);
    expect(mine.press!.conferences[0]![1].every((a) => a[3] === 0 && a[2] === 0)).toBe(true);
    const a = tieredSavePress(mine, officer)!;
    const b = tieredSavePress(answerTieredPress(day1, null, officer), officer)!;
    const squadIds = new Set(day1.opening.lifecycle.activeWorld.teams.find((t) => t.teamId === MANAGED)!.squadIds);
    for (const p of day1.opening.lifecycle.activeWorld.players) if (!squadIds.has(p.playerId)) expect(a.tracker.moraleOf(p.playerId)).toBe(b.tracker.moraleOf(p.playerId));
    expect(() => answerTieredPress(mine, [0, 0], officer)).toThrow(/PRESS_NOTHING_OPEN/);
    expect(() => answerTieredPress(day1, [0, 0, 0], officer)).toThrow(/PRESS_ANSWER/);
  });

  it("load checks: a changed answer is refused by its hash; an unplayed fixture by the order; a changed topic when the season is replayed", async () => {
    await validateTieredCareerSaveState(JSON.parse(JSON.stringify(day2)));
    const rec = day2.press!;
    // A changed answer with the press record's seal left as it was. Left inside a save whose own hash is also left as
    // it was, the save's hash (checked first, as for every match-day version) refuses it; with the save's hash worked
    // out afresh over the changed record, the press record's own seal refuses it.
    const changed = { ...rec, conferences: [[rec.conferences[0]![0], rec.conferences[0]![1].map((a) => [a[0], a[1], (a[2] + 1) % 3, a[3]])]] } as typeof rec;
    await expect(validateTieredCareerSaveState(JSON.parse(JSON.stringify({ ...day2, press: changed })))).rejects.toThrow(/^LC_TIERED_WORLD_MATCH_DAY_STATE_HASH_MISMATCH$/);
    const resealedOuter = sealTieredMatchDayStateV18({ opening: day2.opening, progress: day2.progress, revision: day2.revision, press: changed });
    await expect(validateTieredCareerSaveState(JSON.parse(JSON.stringify(resealedOuter)))).rejects.toThrow(/^LC_TIERED_WORLD_PRESS_HASH_MISMATCH$/);
    const unplayed = day2.opening.currentSeason.tiers.flatMap((t) => t.schedule.fixtures).find((f) => (f.homeTeamId === MANAGED || f.awayTeamId === MANAGED) && f.matchDayDate > day2.progress.lastPlayedDate)!;
    const reseal = (conferences: typeof rec.conferences) => sealTieredMatchDayStateV18({
      opening: day2.opening, progress: day2.progress, revision: day2.revision, press: sealTieredPressRecord({ seasonNumber: 1, managedTeamId: MANAGED, conferences }),
    });
    await expect(validateTieredCareerSaveState(JSON.parse(JSON.stringify(reseal([...rec.conferences, [unplayed.fixtureId, [["WIN", null, 0, 0]]]]))))).rejects.toThrow(/PRESS_ORDER/);
    const wrongTopic = reseal([[rec.conferences[0]![0], rec.conferences[0]![1].map((a, i) => (i === 0 ? [a[0] === "WIN" ? "LOSS" : "WIN", a[1], a[2], a[3]] : a))]] as typeof rec.conferences);
    await validateTieredCareerSaveState(JSON.parse(JSON.stringify(wrongTopic)));
    expect(() => nextDay(wrongTopic)).toThrow(/PRESS_TOPIC/);
    expect(() => tieredSavePress(wrongTopic, officer)).toThrow(/PRESS_TOPIC/);
  }, 300_000);

  it("the pages see the club's own lines and the opponent manager's words only", () => {
    const view = pressView(answerTieredPress(day1, null, officer))!;
    const own = new Set(day1.opening.lifecycle.activeWorld.teams.find((t) => t.teamId === MANAGED)!.squadIds.map((id) => day1.opening.lifecycle.activeWorld.players.find((p) => p.playerId === id)!.name));
    for (const c of view.season) {
      for (const line of c.lines) expect(own.has(line.split(":")[0]!) || line.startsWith("Squad:")).toBe(true);
      for (const q of c.opponentAnswers) expect(Object.keys(q).sort()).toEqual(["answer", "subject", "target", "topic", "wording"]);
    }
    const text = JSON.stringify(view);
    expect(text).not.toMatch(/"(points|morale|traits|playerId)"/);
  });
});

describe("stage 8C: world state V18, the upgrade and export V19 (item 173, Q9 and Q10)", () => {
  it("a new career is V18 with morale state V3 and no press record at its opening", async () => {
    const s = v18.state as PersistentWorldStateV18;
    expect(s.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V18_VERSION);
    expect(s.morale.moraleVersion).toBe(TIERED_MORALE_STATE_V3_VERSION);
    expect("press" in s).toBe(false);
    await validateTieredWorldState(JSON.parse(JSON.stringify(s)));
  });

  it("V17 to V18 at a season opening: every value kept, twice identical, V17 unchanged; refused once the season has started", () => {
    const before = canonicalJson(v17);
    const up = migrateTieredWorldStateV17ToV18(v17);
    expect(canonicalJson(migrateTieredWorldStateV17ToV18(v17))).toBe(canonicalJson(up));
    expect(canonicalJson(v17)).toBe(before);
    expect(up.morale.players).toEqual(v17.morale.players);
    expect(up.revision).toBe(v17.revision);
    // The same career started as V18 is the upgraded one: same morale values, same everything else.
    expect(canonicalJson(up)).toBe(canonicalJson(v18.state));
    const started = { ...v17, currentSeason: { ...v17.currentSeason, revision: 1 } } as PersistentWorldStateV17;
    expect(() => migrateTieredWorldStateV17ToV18(started)).toThrow(/MIGRATION_NOT_AT_SEASON_OPENING/);
  });

  it("an opening exports as V19 and imports unchanged; a match-day save with its press record is saved and loaded unchanged", async () => {
    const OWNER = "owner-c";
    const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
    expect(await repo.acquireLease("s", OWNER, 1_000)).toBe(true);
    await repo.commit({ saveId: "s", kind: "AUTO", title: "Stage 8C", expectedRevision: null, state: v18.state, ownerId: OWNER, now: 1_000, updatedAt: "2027-03-01T00:00:00.000Z", rosterPacks: [v18.seasonPack] });
    const exported = await exportPortableCurrentStreamed(repo, "s", "2027-03-01T00:00:00.000Z");
    expect(portableArchiveVersion(exported)).toBe(PERSISTENT_WORLD_PORTABLE_V19_ARCHIVE_VERSION);
    const fresh = new TieredWorldRepository(new MemoryTieredWorldStore());
    const imported = await importPortableStreamed(fresh, exported, { saveId: "s", title: "Stage 8C", ownerId: OWNER, now: 2_000, updatedAt: "2027-03-01T00:00:00.000Z" });
    expect(canonicalJson(imported.state)).toBe(canonicalJson(v18.state));
    expect(portableArchiveVersion(await exportPortableCurrentStreamed(fresh, "s", "2027-03-01T00:00:00.000Z"))).toBe(PERSISTENT_WORLD_PORTABLE_V19_ARCHIVE_VERSION);
    const step = nextDay(v18.state);
    await repo.commit({ saveId: "s", kind: "AUTO", title: "Stage 8C", expectedRevision: v18.state.revision, state: step.state, ownerId: OWNER, now: 1_001, updatedAt: "2027-03-01T00:00:00.000Z", archives: step.archives, rosterPacks: step.rosterPacks });
    const answered = answerTieredPress(step.state, null, officer);
    await repo.commit({ saveId: "s", kind: "AUTO", title: "Stage 8C", expectedRevision: step.state.revision, state: answered, ownerId: OWNER, now: 1_002, updatedAt: "2027-03-01T00:00:00.000Z" });
    expect(canonicalJson((await repo.load("s"))!.state)).toBe(canonicalJson(answered));
  }, 300_000);

  it("8C's words use no pronouns (item 164)", () => {
    for (const file of ["apps/web/src/tiered/TieredPress.tsx", "apps/web/src/tiered/tiered-press-view.ts"]) {
      const text = readFileSync(new URL(`../../${file}`, import.meta.url), "utf8").split("\n").filter((l) => /"[A-Z][^"]*[a-z][^"]*"/.test(l) && !/^\s*(\/\/|\*|import)/.test(l)).join("\n");
      expect(text).not.toMatch(/\b(he|him|his|she|her|hers)\b/i);
    }
  });
});
