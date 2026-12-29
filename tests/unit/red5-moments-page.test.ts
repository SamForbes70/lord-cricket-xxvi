import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { appendDelegationChange, canonicalJson, type PlannedMoment } from "@lcxxvi/contracts";
import { momentReport, singleMatchMoment } from "@lcxxvi/data/moments";
import { createPortableArchive, readPortableArchive, type ArchivePins, type SaveSummary } from "@lcxxvi/persistence";
import { createRed5Session, executeRed5Command, red5FixtureAutopilotStep, rehydrateRed5Session, runFixtureRed5, validateRed5MatchSetup, type Red5Session } from "@lcxxvi/simulation";
import { proposeOpponentRed5Command } from "../../apps/web/src/match/ai-opponent.js";
import { createRed5MatchController } from "../../apps/web/src/match/controller-red5.js";
import { ARCHIVE_PINS, RED5_ARCHIVE_PINS, RED5_MOMENT_ARCHIVE_PINS, UI_VERSION, type Request } from "../../apps/web/src/match/protocol.js";
import { RETAINED_SUPPORTED_ENGINES } from "../../apps/web/src/offline-update.js";
import { mayInterrupt } from "../../apps/web/src/scenes/interrupt.js";
import { rewriteZipEntryText } from "../helpers/rewrite-zip-entry.js";

/** ADR 052: starting, showing, saving and exporting a five-day match whose unusual moment counts. The engine is in red5-moments-engine.test.ts. */
const AT = "2026-12-29T00:00:00.000Z", V18 = "LC_ARCHIVE_V18_RED5_MOMENTS", SLOW = 60_000;
const raw = JSON.parse(readFileSync("tests/fixtures/world/red5-valid-setup.json", "utf8"));
const world = readFileSync("packages/data/worlds/fictional-eight-01.json"), manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));
const PINS = [ARCHIVE_PINS, RED5_ARCHIVE_PINS, RED5_MOMENT_ARCHIVE_PINS];
const drawn = (matchId: string) => singleMatchMoment({ matchId, format: "RED_BALL", ground: raw.setup.groundId, teams: raw.setup.teamIds.map((id: string) => ({ id })) });
/** The first names that give this moment early in the first innings. */
const nameFor = (id: PlannedMoment["id"]) => { for (let n = 0; n < 60_000; n += 1) { const token = n.toString(16).padStart(24, "0"), p = drawn(`match-${token}`).planned; if (p?.id === id && p.innings === 0 && p.over <= 25) return token; } throw new Error(`NO_NAME ${id}`); };
const played = (token: string, moments: boolean, until: (s: Red5Session) => boolean) => {
  const matchId = `match-${token}`, request = { ...raw, setup: { ...raw.setup, matchId } };
  let s = createRed5Session(validateRed5MatchSetup(moments ? { ...request, setupVersion: "LC_RED5_SETUP_V2", moment: drawn(matchId) } : request, world, manifest));
  while (!until(s) && s.core.phase !== "COMPLETE") s = executeRed5Command(s, red5FixtureAutopilotStep(s)).session;
  return s;
};
const summary = (s: Red5Session): SaveSummary => ({
  saveId: "auto:moments", kind: "AUTO", title: "Moments", matchGameId: s.setup.gameId, matchId: s.setup.matchId, teams: [s.setup.teams[0].name, s.setup.teams[1].name],
  ground: s.setup.ground.name, phase: s.core.phase, revision: s.revision, eventCount: s.events.length, lastEventHash: s.lastEventHash, updatedAt: AT, completed: s.core.phase === "COMPLETE",
});
const archive = (s: Red5Session, pins: ArchivePins) => createPortableArchive(s, summary(s), pins, AT);

const early = (s: Red5Session) => s.revision > 8, happened = (s: Red5Session) => s.core.moment != null;

/** A match started as the page starts it, under the given name; without `moments`, as a scenario starts it. */
function started(token: string, options: { moments?: boolean } = { moments: true }, more: Partial<Extract<Request, { type: "START" }>> = {}) {
  const ctl = createRed5MatchController(world, manifest, () => "red5-moments-page", () => ({ gameId: `game-${token}`, matchId: `match-${token}` }), options);
  const boot = { version: UI_VERSION, requestId: "ui-1", expectedRevision: 0 } as const, catalog = ctl.handle({ ...boot, type: "BOOT" }).catalog!;
  const response = ctl.handle({ ...boot, requestId: "ui-2", type: "START", format: "RED_BALL", selections: [catalog.teams[0]!.suggested, catalog.teams[1]!.suggested], groundId: catalog.grounds[0]!.id, ...more });
  if (response.error) throw new Error(response.error);
  return { ctl, response, s: ctl.snapshot()! };
}
/** Shows a session on a page of its own. */
function shown(s: Red5Session) { const ctl = createRed5MatchController(world, manifest, () => "unused"); ctl.restore(s); return ctl.currentResponse("ui-9").view!; }
const next = (s: Red5Session) => executeRed5Command(s, red5FixtureAutopilotStep(s)).session;

describe("a new five-day match", () => {
  const token = nameFor("toast");
  it("started on the page has the moment its own name gives, and the page is not told of it", () => {
    const { s, response } = started(token);
    expect(s.executionManifest.engine).toBe("LC_RED5_MATCH_V2");
    expect(s.setup).toMatchObject({ setupVersion: "LC_RED5_SETUP_V2", moment: { exempt: null, planned: { id: "toast", innings: 0 } } });
    expect(response.view!.moment).toBeNull();
    expect(JSON.stringify(response)).not.toMatch(/toast|"planned"/);
    expect(RETAINED_SUPPORTED_ENGINES).toContain("LC_RED5_MATCH_V2");
  });
  it("has none in the guided first match, and a scenario is started as before", () => {
    expect(started(token, { moments: true }, { guided: true }).s.setup).toMatchObject({ setupVersion: "LC_RED5_SETUP_V2", moment: { exempt: "GUIDED_FIRST_MATCH", planned: null } });
    const old = started(token, {});
    expect([old.s.setup.setupVersion, old.s.executionManifest.engine]).toEqual(["LC_RED5_SETUP_V1", "LC_RED5_MATCH_V1"]);
    expect(old.response.view).not.toHaveProperty("moment");
  });
});

describe("what the page says", () => {
  it("nothing of the moment until it happens, then the line, and never that it was rain", () => {
    let s = played(nameFor("toast"), true, early), before = s;
    while (!happened(s)) { before = s; s = next(s); }
    expect(JSON.stringify(shown(before))).not.toMatch(/toast|"planned"|MOMENT_/);
    const v = shown(s), m = s.core.moment!;
    expect(v.moment).toEqual({ ...m, card: "30 minutes lost.", report: momentReport(m) });
    expect(v.commentary.at(-1)).toMatchObject({ eventType: "MOMENT_OCCURRED", text: "Burnt toast stopped play. 30 minutes lost." });
    expect(v.redBall).toMatchObject({ day: m.resumed.day, delaySecondsToday: 0, momentSecondsToday: 1800 });
    expect(v.redBall!.localSeconds).toBe(m.resumed.localSeconds);
    expect(momentReport(v.moment!)).toMatch(/^Burnt toast stopped play\. It was after the \d+(st|nd|rd|th) over of the first innings\. 30 minutes were lost\.$/);
    // The picture is asked for only with every scene on; the words above do not ask.
    expect(["all", "parties"].map((scenes) => mayInterrupt("moment", { view: v, scenes: scenes as "all", batching: false, covered: false }))).toEqual([true, false]);
    // Rain on the same day is counted on its own.
    while (s.core.phase !== "READY") s = next(s);
    s = executeRed5Command(s, { kind: "ADD_RAIN_DELAY", payload: { seconds: 600 }, actorId: "SYSTEM", commandId: "rain-1", expectedRevision: s.revision }).session;
    expect(shown(s).redBall).toMatchObject({ delaySecondsToday: 600, momentSecondsToday: 1800 });
    // The next day has lost nothing yet.
    while (s.core.clock.day === m.stopped.day) s = next(s);
    expect(shown(s).redBall).toMatchObject({ delaySecondsToday: 0 });
    expect(shown(s).redBall).not.toHaveProperty("momentSecondsToday");
  }, SLOW);
  it("shows the damp ball in the pitch panel for three overs, and the pitch in the picture stays as it is", () => {
    let s = played(nameFor("dog"), true, happened);
    const start = s.core.moment!.over * 6;
    for (; s.core.activeInningsIndex === 0 && s.core.innings[0]!.innings.legalBalls < start + 18; s = next(s)) {
      const v = shown(s), { seamBp, turnBp } = s.core.pitch;
      expect(v.livePitch).toMatchObject({ seamBp: seamBp - 1500, turnBp: turnBp - 1500, groundSeamBp: seamBp });
      expect(v.redBall).toMatchObject({ seamBp: seamBp - 1500, turnBp: turnBp - 1500 });
    }
    expect(shown(s).livePitch).toMatchObject({ seamBp: s.core.pitch.seamBp, turnBp: s.core.pitch.turnBp });
    expect(shown(s).livePitch).not.toHaveProperty("groundSeamBp");
  }, SLOW);
  it("the computer captain picks its bowler for the damp ball and not for the pitch under it", () => {
    let s = played(nameFor("dog"), true, happened), differs = 0;
    while (s.core.phase !== "AWAITING_BOWLER") s = next(s);
    // An old ball, which only the spinners lose by being damp, on pitches of every kind.
    const l = s.core.innings[0]!, old = { ...l, innings: { ...l.innings, ballAgeLegalBalls: 200 } }, pick = (moment: Red5Session["core"]["moment"], seamBp: number, turnBp: number) =>
      proposeOpponentRed5Command({ ...s, core: { ...s.core, moment, innings: [old], pitch: { ...s.core.pitch, seamBp, turnBp } } } as Red5Session, l.innings.bowlingTeamId)!.payload;
    for (let turnBp = 2000; turnBp <= 10_000; turnBp += 100) {
      const damp = pick(s.core.moment, 5000, turnBp), over = { ...s.core.moment!, over: 0 };
      expect(damp).toEqual(pick(over, 3500, turnBp - 1500));
      if (JSON.stringify(damp) !== JSON.stringify(pick(over, 5000, turnBp))) differs += 1;
    }
    expect(differs).toBeGreaterThan(0);
  });
});

describe(V18, () => {
  it("is not needed by a match without one, whose export keeps every byte", async () => {
    const s = runFixtureRed5(validateRed5MatchSetup(raw, world, manifest)), bytes = await archive(s, RED5_ARCHIVE_PINS);
    // Taken before V18 existed.
    expect(createHash("sha256").update(bytes).digest("hex")).toBe("570003215acd14a907b42a9eb7bf8b82b7aaff150c8db2e073cadd0459457ebe");
    expect((await readPortableArchive(bytes, PINS)).manifest.archiveVersion).toBe("LC_ARCHIVE_V1");
  }, SLOW);
  it("the older five-day archive refuses a match with a moment, and this one a match without", async () => {
    await expect(archive(played(nameFor("toast"), true, early), RED5_ARCHIVE_PINS)).rejects.toThrow("ARCHIVE_VERSION_PINS_MISMATCH");
    await expect(archive(played(nameFor("toast"), false, early), RED5_MOMENT_ARCHIVE_PINS)).rejects.toThrow("ARCHIVE_VERSION_PINS_MISMATCH");
  });
  it("holds the match before, after and at the end, and the match reopens from it", async () => {
    for (const until of [early, happened, () => false]) {
      const s = played(nameFor("toast"), true, until), read = await readPortableArchive(await archive(s, RED5_MOMENT_ARCHIVE_PINS), PINS);
      expect(read.manifest).toMatchObject({ archiveVersion: V18, pins: { engine: "LC_RED5_MATCH_V2" } });
      expect(canonicalJson(rehydrateRed5Session(read.session, world, manifest))).toBe(canonicalJson(s));
    }
  }, SLOW);
  it("holds who the captains are, as the older versions do", async () => {
    const s = played(nameFor("toast"), true, happened);
    const journal = appendDelegationChange({ version: "LC_DELEGATION_JOURNAL_V1", changes: [] }, { commandId: "del-1", expectedRevision: 0, matchRevision: s.revision, teamId: s.setup.teams[0].teamId, categories: ["BOWLER"] });
    const read = await readPortableArchive(await createPortableArchive(s, summary(s), RED5_MOMENT_ARCHIVE_PINS, AT, null, null, journal), PINS);
    expect(read.manifest.archiveVersion).toBe(V18);
    expect(read.delegationJournal).toEqual(journal);
  });
  it("label, engine and set-up must agree when it is read, and an older build refuses it", async () => {
    const bytes = await archive(played(nameFor("toast"), true, happened), RED5_MOMENT_ARCHIVE_PINS), plain = await archive(played(nameFor("toast"), false, early), RED5_ARCHIVE_PINS);
    const swap = (b: Uint8Array, from: string, to: string) => rewriteZipEntryText(b, "manifest.json", `"${from}"`, `"${to}"`.padEnd(from.length + 2));
    await expect(readPortableArchive(bytes, [ARCHIVE_PINS, RED5_ARCHIVE_PINS])).rejects.toThrow("ARCHIVE_PINS_UNSUPPORTED");
    await expect(readPortableArchive(swap(bytes, V18, "LC_ARCHIVE_V1"), PINS)).rejects.toThrow("ARCHIVE_VERSION_PINS_MISMATCH");
    await expect(readPortableArchive(swap(bytes, "LC_RED5_MATCH_V2", "LC_RED5_MATCH_V1"), PINS)).rejects.toThrow("ARCHIVE_VERSION_PINS_MISMATCH");
    await expect(readPortableArchive(swap(plain, "LC_RED5_MATCH_V1", "LC_RED5_MATCH_V2"), PINS)).rejects.toThrow("ARCHIVE_VERSION_PINS_MISMATCH");
  }, SLOW);
  it("a moment changed inside an export is refused when the match is opened", async () => {
    const read = await readPortableArchive(await archive(played(nameFor("toast"), true, happened), RED5_MOMENT_ARCHIVE_PINS), PINS);
    const forged = structuredClone(read.session) as { setup: { moment: { planned: unknown } } }; forged.setup.moment.planned = null;
    expect(() => rehydrateRed5Session(forged, world, manifest)).toThrow("the moment is not this match's");
  });
});
