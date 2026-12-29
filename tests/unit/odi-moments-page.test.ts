import { describe, expect, it } from "vitest";
import { momentReport } from "@lcxxvi/data/moments";
import { matchSituation } from "@lcxxvi/projections";
import { createStagedRosterPack, executeODICommand, GAMEPLAY_ODI_MODEL_HASH, GAMEPLAY_ODI_MODEL_ID, type ODISession } from "@lcxxvi/simulation";
import { tacticalODIStep } from "../../apps/batch/src/tactical-match.js";
import { strandingReasons } from "../../apps/web/src/match/bowler-plan.js";
import { createODIMatchController } from "../../apps/web/src/match/controller-odi.js";
import { odiDirectiveContext } from "../../apps/web/src/match/directive-runtime.js";
import { ODI_ARCHIVE_PINS, ODI_GAMEPLAY_ARCHIVE_PINS, ODI_MOMENT_ARCHIVE_PINS, odiArchivePinsFor, UI_VERSION, type Request } from "../../apps/web/src/match/protocol.js";
import { superOverEligible } from "../../apps/web/src/match/super-over-runtime.js";
import { RETAINED_SUPPORTED_ENGINES } from "../../apps/web/src/offline-update.js";
import { mayInterrupt } from "../../apps/web/src/scenes/interrupt.js";
import { named, nameWith, planOf, playOut, worldBytes, worldManifest } from "../helpers/odi-moments.js";

/** ADR 052: starting and showing a one-day match whose unusual moment counts. The engine is in odi-moments-engine.test.ts, the export in odi-moments-archive.test.ts. */
const SLOW = 60_000, FIRST = nameWith((p) => p.innings === 0 && p.consequence.oversLost > 0), CHASE = nameWith((p) => p.innings === 1 && p.consequence.oversLost > 0);
type Options = Parameters<typeof createODIMatchController>[4];
function controller(matchId: string, options: Options = {}) {
  return createODIMatchController(worldBytes, worldManifest, () => "moments-page", () => ({ gameId: "game-moments", matchId }), options);
}
/** A match started as the page starts it, under the given name. */
function started(matchId: string, more: Partial<Extract<Request, { type: "START" }>> = {}, options: Options = {}) {
  const ctl = controller(matchId, options), boot = { version: UI_VERSION, requestId: "ui-1", expectedRevision: 0 } as const, catalog = ctl.handle({ ...boot, type: "BOOT" }).catalog!;
  const r = ctl.handle({ ...boot, requestId: "ui-2", type: "START", format: "ODI", selections: [catalog.teams[0]!.suggested, catalog.teams[1]!.suggested], groundId: catalog.grounds[0]!.id, model: GAMEPLAY_ODI_MODEL_ID, ...more } as Request);
  if (r.error) throw new Error(r.error);
  return ctl;
}
const viewOf = (ctl: ReturnType<typeof started>) => ctl.currentResponse("ui-9").view!;
const setupOf = (ctl: ReturnType<typeof started>) => (ctl.snapshot() as ODISession).setup;
/** Shows a session on a page of its own. */
function shown(s: ODISession) { const ctl = controller("unused"); ctl.restore(s); return viewOf(ctl); }
const happened = (s: ODISession) => s.core.moment != null;

describe("a new one-day match between the world's clubs", () => {
  it("is played by the new engine, its moment is the one its name gives, and the page is not told of it before it happens", () => {
    const ctl = started(FIRST), s = ctl.snapshot() as ODISession;
    expect(s.executionManifest.engine).toBe("LC_ODI_MATCH_V2");
    expect(s.setup).toMatchObject({ setupVersion: "LC_ODI_SETUP_V3", moment: planOf(FIRST) });
    expect(viewOf(ctl).moment).toBeNull();
    expect(JSON.stringify(ctl.currentResponse("ui-9"))).not.toMatch(/OVERS_LOST|"planned"/);
    expect(odiArchivePinsFor(s.setup.versions, s.setup.setupVersion)).toBe(ODI_MOMENT_ARCHIVE_PINS[0]);
    expect(RETAINED_SUPPORTED_ENGINES).toContain("LC_ODI_MATCH_V2");
  });
  it("has none in the guided first match", () => {
    expect(setupOf(started(FIRST, { guided: true }))).toMatchObject({ setupVersion: "LC_ODI_SETUP_V3", moment: { exempt: "GUIDED_FIRST_MATCH", planned: null } });
  });
  it("a scenario, a tournament fixture, an imported roster and a match without the model start as before", () => {
    const world = JSON.parse(new TextDecoder().decode(worldBytes)), players = world.players.map((p: Record<string, unknown>) => Object.fromEntries(Object.entries(p).filter(([k]) => k !== "provenance")));
    const rosterPack = createStagedRosterPack(JSON.stringify({ version: "LC_ROSTER_IMPORT_V1", sourceId: "test", world: { ...world, players } }), world.rulesIds, ["stock"]);
    const others = {
      scenario: started(FIRST, { scenario: true }), plain: started(FIRST, { model: undefined }), roster: started(FIRST, { rosterPack }),
      tournament: started(FIRST, { model: undefined }, { tournamentModel: { modelId: GAMEPLAY_ODI_MODEL_ID, modelHash: GAMEPLAY_ODI_MODEL_HASH } }),
    };
    for (const [name, ctl] of Object.entries(others)) {
      const s = ctl.snapshot() as ODISession;
      expect([s.setup.setupVersion, s.executionManifest.engine], name).toEqual(name === "roster" ? ["LC_ODI_ROSTER_SETUP_V3", "LC_ODI_MATCH_ROSTER_V3"] : ["LC_ODI_SETUP_V1", "LC_ODI_MATCH_V1"]);
      expect(s.setup, name).not.toHaveProperty("moment");
      expect(viewOf(ctl), name).not.toHaveProperty("moment");
    }
    expect(odiArchivePinsFor(setupOf(others.scenario).versions, setupOf(others.scenario).setupVersion)).toBe(ODI_GAMEPLAY_ARCHIVE_PINS[0]);
    expect(odiArchivePinsFor(setupOf(others.plain).versions, setupOf(others.plain).setupVersion)).toBe(ODI_ARCHIVE_PINS);
  });
});

describe("what the page says", () => {
  it("after overs lost in the first innings: the line, the overs, the captain, the orders, the chase and the report", () => {
    const before = playOut(named(FIRST), (s) => s.core.innings[0]?.innings.legalBalls === 60), lost = playOut(before, happened), v = shown(lost), i = v.innings[0]!.innings;
    expect([shown(before).moment, shown(before).innings[0]!.innings.allocatedBalls]).toEqual([null, 300]);
    expect(v.commentary.at(-1)).toMatchObject({ eventType: "MOMENT_OCCURRED", text: "Burnt toast stopped play. Three overs lost for each side." });
    expect([v.moment!.id, i.allocatedBalls, lost.core.innings[0]!.innings.allocatedBalls]).toEqual(["toast", 282, 300]);
    expect(matchSituation({ format: "ODI", runs: i.runs, wickets: i.wickets, legalBalls: 180, targetToWin: null, lastWicket: null, partnershipKnown: false, matchComplete: false, modelId: v.modelId!, ballLimit: i.allocatedBalls })!.ballsLeft).toBe(102);
    const late = playOut(lost, (s) => s.core.innings[0]!.innings.legalBalls >= 252 && s.core.phase === "READY");
    expect(shown(late).tacticalAssistant!.situation.phaseLabel).toBe("Late overs, 41 to 47");
    expect(odiDirectiveContext(late)!.ballLimit).toBe(282);
    const end = shown(playOut(lost)), second = end.commentary.find((e) => e.eventType === "INNINGS_STARTED" && e.sequence > v.eventCount)!;
    expect(second.text).toContain("47 overs");
    expect(end.innings[1]!.innings.allocatedBalls).toBe(282);
    expect(momentReport(end.moment!)).toMatch(/^Burnt toast stopped play\. It was after the \d+(st|nd|rd|th) over of the first innings\. Each side lost three overs\.$/);
    // No line of the chase counts balls the innings does not have.
    for (const e of end.commentary) for (const [, left] of e.detailed.matchAll(/ off (\d+)b/g)) expect(Number(left)).toBeLessThan(282);
  }, SLOW);
  it("after overs lost in a chase: the new target everywhere", () => {
    const s = playOut(named(CHASE), happened), m = s.core.moment!, v = shown(s), i = v.innings[1]!.innings;
    expect([m.innings, v.innings[0]!.innings.allocatedBalls, i.allocatedBalls]).toEqual([1, 300, 282]);
    expect(m.target!.after).toBeLessThan(m.target!.before);
    expect(i.targetToWin).toBe(m.target!.after);
    expect(v.commentary.at(-1)!.text).toContain(`Three overs lost, and the target is now ${m.target!.after}.`);
    expect(v.tacticalAssistant!.situation.scoreContextLabel).toContain(`Chasing ${m.target!.after}: ${m.target!.after - i.runs} needed from ${282 - i.legalBalls} balls`);
    const over = shown(playOut(s, (x) => x.revision > s.revision && x.events.at(-1)!.type === "OVER_COMPLETED")), n = over.innings[1]!.innings;
    expect(over.commentary.at(-1)!.text).toContain(`${m.target!.after - n.runs} needed from ${282 - n.legalBalls} balls`);
  }, SLOW);
  it("a bowler is refused only when the overs that are left, not those that were lost, could not be bowled", () => {
    const five = controller("unused").currentResponse("ui-1").catalog!.teams.slice(0, 2).map((t) => {
      const keeper = t.players.find((p) => p.role === "KEEPER")!, rest = t.players.filter((p) => p.role !== "KEEPER");
      const playerIds = [keeper, ...rest.filter((p) => p.canBowl).slice(0, 5), ...rest.filter((p) => !p.canBowl).slice(0, 5)].map((p) => p.id);
      return { teamId: t.id, playerIds, captainId: keeper.id, keeperId: keeper.id };
    });
    let s = playOut(started(FIRST, { selections: five as never }).snapshot() as ODISession, happened), differs = 0;
    const l = () => s.core.innings[0]!, xi = s.setup.teams.find((t) => t.teamId === l().innings.bowlingTeamId)!.xi;
    // With five bowlers, and a captain who uses them up one at a time, the end of the innings is as tight as it can be.
    while (s.core.activeInningsIndex === 0 && s.core.phase !== "AWAITING_INNINGS") {
      if (s.core.phase !== "AWAITING_BOWLER") { s = executeODICommand(s, tacticalODIStep(s)).session; continue; }
      const states = xi.map((p) => ({ id: p.playerId, eligible: p.playerId !== l().keeperId && p.bowlingStyle !== null, legalBalls: l().bowling[p.playerId]!.legalBalls }));
      const refused = (balls: number) => [...strandingReasons(states, Math.ceil((balls - l().innings.legalBalls) / 6), 60).keys()].filter((id) => id !== l().innings.previousOverBowlerId && l().bowling[id]!.legalBalls < 60).sort();
      const candidates = shown(s).candidates;
      expect(candidates.filter((c) => c.reason === "Would leave overs that no one could bowl").map((c) => c.id).sort()).toEqual(refused(282));
      if (String(refused(300)) !== String(refused(282))) differs += 1;
      const next = candidates.filter((c) => !c.reason).sort((x, y) => l().bowling[y.id]!.legalBalls - l().bowling[x.id]!.legalBalls)[0]!;
      s = executeODICommand(s, { ...tacticalODIStep(s), kind: "SET_BOWLER", payload: { teamId: l().innings.bowlingTeamId, bowlerId: next.id } } as Parameters<typeof executeODICommand>[1]).session;
    }
    expect(differs).toBeGreaterThan(0);
  }, SLOW);
  it("a tied match may go to a super over", () => {
    const whole = playOut(named(FIRST)), tied = { ...whole, core: { ...whole.core, result: { ...whole.core.result!, kind: "TIE" } } };
    expect([superOverEligible(tied, false), superOverEligible(tied, true), superOverEligible(whole, false)]).toEqual([true, false, false]);
  }, SLOW);
});

/** Filmed scenes on ("all"), on celebrations only or never watched: the page asks and tells, and cannot write to what it was given. */
it("is the same match, to the last hash, with filmed scenes on, off and never looked at", () => {
  const freeze = (o: unknown): void => { if (o && typeof o === "object" && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } };
  const play = (scenes: "all" | "parties" | null) => {
    const ctl = started(FIRST);
    let s = ctl.snapshot() as ODISession, told = 0, asked = 0;
    for (let step = 0; s.core.phase !== "COMPLETE"; step += 1) {
      s = executeODICommand(s, tacticalODIStep(s)).session;
      const last = s.events.at(-1)!.type === "MOMENT_OCCURRED";
      if (scenes === null || (step % 150 && !last)) continue;
      ctl.restore(s); const view = viewOf(ctl); freeze(view);
      if (!last) continue;
      if (mayInterrupt("moment", { view, scenes, batching: false, covered: false })) asked += 1;
      if (view.commentary.at(-1)!.text === "Burnt toast stopped play. Three overs lost for each side.") told += 1;
    }
    expect(s.core.innings.every((l) => l.innings.legalBalls <= 282)).toBe(true);
    return { hash: s.lastEventHash, result: s.core.result, told, asked };
  };
  const { hash, result } = play(null);
  expect(play("all")).toEqual({ hash, result, told: 1, asked: 1 });
  expect(play("parties")).toEqual({ hash, result, told: 1, asked: 0 });
}, SLOW);
