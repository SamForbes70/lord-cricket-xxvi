import { describe, expect, it } from "vitest";
import { appendDirectiveEntry, canonicalJson, EMPTY_DIRECTIVE_SHEET, emptyDirectiveJournalV4, emptyDirectiveJournalV5, type DirectiveJournal, type T20Command } from "@lcxxvi/contracts";
import { createPortableArchive, readPortableArchive, type SaveSummary } from "@lcxxvi/persistence";
import { likelyT20Total, matchSituation, t20LikelyTotalTableFor } from "@lcxxvi/projections";
import { projectLivelyCommentary } from "@lcxxvi/projections/colour";
import { createT20SuperOver, executeSuperOverCommand, fixtureAutopilotStep, rehydrateT20Session, superOverAutopilotCommand, superOverRecord, type T20Session } from "@lcxxvi/simulation";
import { momentReport } from "@lcxxvi/data/moments";
import { createMatchController } from "../../apps/web/src/match/controller.js";
import { ARCHIVE_PINS, GAMEPLAY_ARCHIVE_PINS, T20_MOMENT_ARCHIVE_PINS, t20ArchivePinsFor, UI_VERSION, type Request } from "../../apps/web/src/match/protocol.js";
import { superOverEligible } from "../../apps/web/src/match/super-over-runtime.js";
import { mayInterrupt } from "../../apps/web/src/scenes/interrupt.js";
import { RETAINED_SUPPORTED_ENGINES } from "../../apps/web/src/offline-update.js";
import { rewriteZipEntryText } from "../helpers/rewrite-zip-entry.js";
import { named, playOut } from "../helpers/t20-moments.js";
import { newT2005, playOn, worldBytes, worldManifest } from "../helpers/t20-05.js";
import { BALLOON, LIGHTS } from "../ui/match-name-helpers.js";

/** ADR 052: starting, showing, saving and exporting a T20 match whose unusual moment counts. The engine is in t20-moments-engine.test.ts. */
const AT = "2026-12-28T00:00:00.000Z", V15 = "LC_ARCHIVE_V15_T20_SPEED_AND_BALLS", V16 = "LC_ARCHIVE_V16_T20_MOMENTS", SLOW = 60_000;
const PINS = [ARCHIVE_PINS, ...GAMEPLAY_ARCHIVE_PINS, ...T20_MOMENT_ARCHIVE_PINS];
const summary = (s: T20Session): SaveSummary => ({
  saveId: "auto:moments", kind: "AUTO", title: "Moments", matchGameId: s.setup.gameId, matchId: s.setup.matchId, teams: [s.setup.teams[0].name, s.setup.teams[1].name],
  ground: s.setup.ground.name, phase: s.core.phase, revision: s.revision, eventCount: s.events.length, lastEventHash: s.lastEventHash, updatedAt: AT, completed: s.core.phase === "COMPLETE",
});
const archive = (s: T20Session, journal: DirectiveJournal | null = emptyDirectiveJournalV5(), pins = t20ArchivePinsFor(s.setup.versions, s.setup.setupVersion), superOver: unknown = null) =>
  createPortableArchive(s, summary(s), pins, AT, null, null, null, superOver as never, journal);

/** A match started as the page starts it, under the given name. */
function started(token: string, more: Partial<Extract<Request, { type: "START" }>> = {}) {
  const ctl = createMatchController(worldBytes, worldManifest, () => "moments-page", () => ({ gameId: `game-${token}`, matchId: `match-${token}` }));
  const boot = { version: UI_VERSION, requestId: "ui-1", expectedRevision: 0 } as const, catalog = ctl.handle({ ...boot, type: "BOOT" }).catalog!;
  const r = ctl.handle({ ...boot, requestId: "ui-2", type: "START", format: "T20", selections: [catalog.teams[0]!.suggested, catalog.teams[1]!.suggested], groundId: catalog.grounds[0]!.id, model: "calibrated-t20-05", ...more } as Request);
  if (r.error) throw new Error(r.error);
  return ctl;
}
const viewOf = (ctl: ReturnType<typeof started>) => ctl.currentResponse("ui-9").view!;
/** Shows a session on a page of its own. */
function shown(s: T20Session) { const ctl = createMatchController(worldBytes, worldManifest, () => "unused"); ctl.restore(s); return viewOf(ctl); }

describe("a new quick match or exhibition", () => {
  it("is played by the new engine, and its moment is the one its name gives", () => {
    const ctl = started(LIGHTS), s = ctl.snapshot() as T20Session;
    expect(s.executionManifest.engine).toBe("LC_T20_MATCH_V5");
    expect(s.setup).toMatchObject({ setupVersion: "LC_T20_SETUP_V5", moment: { exempt: null, planned: { id: "lights", innings: 0, over: 4 } } });
    expect(viewOf(ctl).moment).toBeNull();
    expect(RETAINED_SUPPORTED_ENGINES).toContain("LC_T20_MATCH_V5");
  });
  it("has none in the guided first match, and an older model is started as before", () => {
    expect((started(LIGHTS, { guided: true }).snapshot() as T20Session).setup).toMatchObject({ moment: { exempt: "GUIDED_FIRST_MATCH", planned: null } });
    const old = started(LIGHTS, { model: "calibrated-t20-04" });
    expect((old.snapshot() as T20Session).setup.setupVersion).toBe("LC_T20_SETUP_V1");
    expect(viewOf(old)).not.toHaveProperty("moment");
  });
});

describe("what the page says", () => {
  it("after an over lost in the first innings: the line, the overs, the target clause and the report", () => {
    const lost = playOut(named(3, `match-${LIGHTS}`), (s) => s.core.moment != null), v = shown(lost), i = v.innings[0]!.innings;
    expect(v.commentary.at(-1)).toMatchObject({ eventType: "MOMENT_OCCURRED", text: "The lights went out. One over lost for each side." });
    expect([v.moment!.id, i.allocatedBalls]).toEqual(["lights", 114]);
    expect(shown(playOut(lost, (x) => x.core.innings[0]!.innings.legalBalls >= 96)).tacticalAssistant!.situation.phaseLabel).toBe("Death overs, 16 to 19");
    const at = { format: "T20" as const, runs: i.runs, wickets: i.wickets, legalBalls: 60, targetToWin: null, lastWicket: null, partnershipKnown: false, matchComplete: false, modelId: v.modelId!, ballLimit: 114 };
    expect(matchSituation(at)).toMatchObject({ ballsLeft: 54, projectedTotal: likelyT20Total(i.runs, i.wickets, 66, t20LikelyTotalTableFor(v.modelId)!) });
    expect(matchSituation({ ...at, ballLimit: 120 })).toEqual(matchSituation({ ...at, ballLimit: null }));
    const end = shown(playOut(lost)), second = end.commentary.find((e) => e.eventType === "INNINGS_STARTED" && e.sequence > v.eventCount)!;
    expect(second.text).toContain("19 overs");
    expect(end.innings[1]!.innings.allocatedBalls).toBe(114);
    expect(momentReport(end.moment!)).toMatch(/^The lights went out\. It was after the \d+(st|nd|rd|th) over of the first innings\. Each side lost one over\.$/);
    // No line of the chase counts balls the innings does not have.
    for (const e of end.commentary) for (const [, left] of e.detailed.matchAll(/ off (\d+)b/g)) expect(Number(left)).toBeLessThan(114);
  }, SLOW);
  it("after an over lost in a chase: the new target everywhere", () => {
    const s = playOut(named(3, "match-000000700000000000000002"), (x) => x.core.moment != null), m = s.core.moment!, v = shown(s), i = v.innings[1]!.innings;
    expect([m.id, m.innings, v.innings[0]!.innings.allocatedBalls, i.allocatedBalls]).toEqual(["toast", 1, 120, 114]);
    expect(m.target!.after).toBeLessThan(m.target!.before);
    expect(i.targetToWin).toBe(m.target!.after);
    expect(v.commentary.at(-1)!.text).toBe(`Burnt toast stopped play. One over lost, and the target is now ${m.target!.after}.`);
    expect(v.tacticalAssistant!.situation.scoreContextLabel).toContain(`Chasing ${m.target!.after}: ${m.target!.after - i.runs} needed from ${114 - i.legalBalls} balls`);
    expect(momentReport(m)).toContain(`The chasing side lost one over, and the target went from ${m.target!.before} to ${m.target!.after}.`);
    // The next line with an equation in it uses the new one, and so does the two callers' own story.
    const next = shown(playOut(s, (x) => x.revision > s.revision && x.events.at(-1)!.type === "OVER_COMPLETED")), over = next.commentary.at(-1)!, n = next.innings[1]!.innings;
    expect(over.text).toContain(`${m.target!.after - n.runs} needed from ${114 - n.legalBalls} balls`);
    const all = shown(playOut(s)), talk = projectLivelyCommentary(all.commentary, { format: "T20", matchKey: "moments", playerNames: Object.values(all.names) });
    let runs = 0, legal = 0, right = 0;
    for (const [at, e] of all.commentary.entries()) {
      const score = /Score (\d+)\//.exec(e.detailed), left = / off (\d+)b\./.exec(e.detailed);
      if (e.sequence <= v.eventCount || !score || !left) continue;
      runs = Number(score[1]); legal = 114 - Number(left[1]);
      const says = [e, all.commentary[at + 1]].map((x) => (x && talk.get(x.sequence)?.speeches.map((l) => l.text).join(" ")) ?? "").join(" "), need = m.target!.after - runs;
      expect(says).not.toMatch(new RegExp(`\\b${m.target!.before - runs} (more )?(needed |to win )?from ${120 - legal}\\b`));
      if (new RegExp(`\\b${need}\\b.*\\b${114 - legal}\\b`).test(says)) right += 1;
    }
    expect(right).toBeGreaterThan(0);
  }, SLOW);
  it("the balloon's line does not depend on any setting", () => {
    const v = shown(playOut(named(3, `match-${BALLOON}`), (s) => s.core.moment != null));
    expect(v.commentary.at(-1)!.text).toBe("A hot air balloon stopped play. The bowlers have had a rest.");
    expect(v.innings[0]!.innings.allocatedBalls).toBe(120);
  }, SLOW);
});

describe(V16, () => {
  it("holds the match, before, during and after its moment, and the match reopens from it", async () => {
    for (const s of [playOut(named(3, `match-${LIGHTS}`), (x) => x.revision > 8), playOut(named(3, `match-${LIGHTS}`), (x) => x.core.moment != null), playOut(named(3, `match-${LIGHTS}`))]) {
      const journal = appendDirectiveEntry(emptyDirectiveJournalV5(), { kind: "SHEET", matchRevision: s.revision, teamId: s.setup.teams[0].teamId, sheet: { ...EMPTY_DIRECTIVE_SHEET, line: "OFF" } });
      for (const j of [emptyDirectiveJournalV5(), journal]) {
        const read = await readPortableArchive(await archive(s, j), PINS);
        expect(read.manifest).toMatchObject({ archiveVersion: V16, pins: { engine: "LC_T20_MATCH_V5" } });
        expect(read.directiveJournal).toEqual(j);
        expect(canonicalJson(rehydrateT20Session(read.session, worldBytes, worldManifest))).toBe(canonicalJson(s));
      }
    }
  }, SLOW);
  it("holds a super over of a tie", async () => {
    const whole = playOut(named(3, `match-${LIGHTS}`)), tied = { ...whole, core: { ...whole.core, result: { ...whole.core.result!, kind: "TIE" } } } as unknown as T20Session;
    expect(superOverEligible(tied, false)).toBe(true);
    let state = createT20SuperOver(tied);
    const commands = [];
    for (let c = superOverAutopilotCommand(tied, state); c; c = superOverAutopilotCommand(tied, state)) { state = executeSuperOverCommand(tied, state, c); commands.push(c); }
    const record = superOverRecord(state, commands), read = await readPortableArchive(await archive(tied, emptyDirectiveJournalV5(), undefined, record), PINS);
    expect(read.superOverRecord).toEqual(record);
  }, SLOW);
  it("holds nothing else, and no other version holds one", async () => {
    const v5 = playOut(named(3, `match-${LIGHTS}`), (x) => x.revision > 8), v4 = playOn(newT2005(5, 0), () => null, (x) => x.revision > 8);
    expect((await readPortableArchive(await archive(v4), PINS)).manifest.archiveVersion).toBe(V15);
    await expect(archive(v5, null)).rejects.toThrow("ARCHIVE_DIRECTIVES_VERSION_MISMATCH");
    await expect(archive(v5, appendDirectiveEntry(emptyDirectiveJournalV4(true), { kind: "SHEET", matchRevision: v5.revision, teamId: v5.setup.teams[0].teamId, sheet: { ...EMPTY_DIRECTIVE_SHEET, line: "OFF" } }))).rejects.toThrow("ARCHIVE_DIRECTIVES_VERSION_MISMATCH");
    // An older build knows neither the version nor the engine.
    await expect(readPortableArchive(await archive(v5), [ARCHIVE_PINS, ...GAMEPLAY_ARCHIVE_PINS])).rejects.toThrow();
    const relabel = (bytes: Uint8Array, a: string, b: string) => rewriteZipEntryText(bytes, "manifest.json", `"${a}"`, `"${b}"`.padEnd(a.length + 2));
    await expect(readPortableArchive(relabel(await archive(v4), V15, V16), PINS)).rejects.toThrow();
    // The label, the engine named and the set-up must all agree.
    const wrong = t20ArchivePinsFor(v5.setup.versions);
    await expect(archive(v5, emptyDirectiveJournalV5(), wrong).then((b) => readPortableArchive(b, PINS))).rejects.toThrow();
  }, SLOW);
  it("a moment changed inside an export is refused when the match is opened", async () => {
    const s = playOut(named(3, `match-${LIGHTS}`), (x) => x.core.moment != null), read = await readPortableArchive(await archive(s), PINS);
    const forged = structuredClone(read.session) as { setup: { moment: { planned: unknown } } }; forged.setup.moment.planned = null;
    expect(() => rehydrateT20Session(forged, worldBytes, worldManifest)).toThrow();
  }, SLOW);
});

it("a match started on the page plays through its moment to the end", () => {
  let s = started(LIGHTS).snapshot() as T20Session;
  while (s.core.phase !== "COMPLETE") s = playOnce(s);
  expect(s.events.filter((e) => e.type === "MOMENT_OCCURRED")).toHaveLength(1);
  expect(s.core.innings.every((l) => l.innings.legalBalls <= 114)).toBe(true);
}, SLOW);
/** Filmed scenes on ("all"), on celebrations only or never watched: the page asks and tells, and cannot write to what it was given. */
it("is the same match, to the last hash, with filmed scenes on, off and never looked at", () => {
  const freeze = (o: unknown): void => { if (o && typeof o === "object" && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } };
  const play = (scenes: "all" | "parties" | null) => {
    const ctl = started(LIGHTS);
    let s = ctl.snapshot() as T20Session, told = 0, asked = 0;
    for (let step = 0; s.core.phase !== "COMPLETE"; step += 1) {
      s = playOnce(s);
      const last = s.events.at(-1)!.type === "MOMENT_OCCURRED";
      if (scenes === null || (step % 60 && !last)) continue;
      ctl.restore(s); const view = viewOf(ctl); freeze(view);
      if (last) {
        if (mayInterrupt("moment", { view, scenes, batching: false, covered: false })) asked += 1;
        if (view.commentary.at(-1)!.text === "The lights went out. One over lost for each side.") told += 1;
        expect(momentReport(view.moment!)).toContain("Each side lost one over.");
      }
    }
    return { hash: s.lastEventHash, result: s.core.result, told, asked };
  };
  const all = play("all"), parties = play("parties"), { hash, result } = play(null);
  expect(all).toEqual({ hash, result, told: 1, asked: 1 });
  expect(parties).toEqual({ hash, result, told: 1, asked: 0 });
}, SLOW);
function playOnce(s: T20Session): T20Session {
  return playOn(s, (at) => (at.core.phase === "READY" ? null : (fixtureAutopilotStep(at) as T20Command as unknown as Record<string, unknown>)), (at) => at.revision > s.revision);
}
