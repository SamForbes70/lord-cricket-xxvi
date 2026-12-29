import { describe, expect, it } from "vitest";
import { AnyT20MatchExecutionManifestSchema, AnyT20MatchSetupRequestSchema, emptyDirectiveJournalV5, ODICommandSchema, T20_EVENT_CHAIN_VERSION, T20CommandSchema } from "@lcxxvi/contracts";
import {
  MATCH_UMPIRE_IDS, MatchUmpiresSetupSchema, readBallPlaces, REVIEW_GEOMETRY, T20_REVIEW_OUTCOMES, T20_REVIEWS_ARCHIVE_VERSION, T20AppealEventSchema, T20CommandV6Schema, T20MatchExecutionManifestV6Schema,
  T20MatchSetupRequestV6Schema, T20ReviewEventSchema, T20ReviewNoteSchema, T20ReviewStateSchema, verdictOf, type BallPlaces, type T20AppealEvent, type T20ReviewEvidence, type T20ReviewNote,
} from "@lcxxvi/contracts/t20-review";
import { T20_REVIEW_POLICY, UMPIRE_NUMBERS } from "@lcxxvi/data/umpires";
import { createPortableArchive, readPortableArchive } from "@lcxxvi/persistence";
import { createStateHasher, executeT20Command, fixtureAutopilotStep, rehydrateT20Session, replayT20Events, validateT20MatchSetup, type T20Session } from "@lcxxvi/simulation";
import { t20ArchivePinsFor } from "../../apps/web/src/match/protocol.js";
import { UMPIRE_IDS } from "../../apps/web/src/scenes/umpire-list.js";
import { momentRequest, named } from "../helpers/t20-moments.js";
import { rewriteZipEntryText } from "../helpers/rewrite-zip-entry.js";
import { newT2005, worldBytes, worldManifest } from "../helpers/t20-05.js";

/** ADR 053: the shapes of LC_T20_MATCH_V6, and that nothing older takes them. There is no engine yet. */
const { umpires } = UMPIRE_NUMBERS;
const three = { version: "LC_MATCH_UMPIRES_V1", draw: "LC_UMPIRE_DRAW_V1", numbers: "LC_UMPIRE_NUMBERS_V1", ends: [umpires.perpetua, umpires.osric], upstairs: umpires.dulcie } as const;
const setupV6 = () => ({ ...momentRequest(3, 0), setupVersion: "LC_T20_SETUP_V6", umpires: three });
const answer = { commandId: "c-1", expectedRevision: 0, actorId: "USER:team-01", kind: "REVIEW_DECISION", payload: { teamId: "team-01", review: true } } as const;
const appeal: T20AppealEvent = {
  type: "APPEAL_DECIDED", version: "LC_T20_REVIEW_RECORD_V1", attemptOrdinal: 40, inningsIndex: 0, legalBallsBefore: 38, kind: "LBW", strikerId: "p001", bowlerId: "p021",
  umpire: "perpetua", onField: "OUT", reviewTeamId: "team-01", reviewsLeft: 2, feeling: "SURE",
};
const plumb: BallPlaces = { pitch: { distanceMm: 6000, lineMm: -40 }, impact: { distanceMm: 1200, lineMm: 0, heightMm: 300 }, stumps: { lineMm: 10, heightMm: 350 } };
const lbw = (places: BallPlaces, length: "GOOD" | "FULL_TOSS" = "GOOD"): T20ReviewEvidence => ({ kind: "LBW", edge: false, length, places, readings: readBallPlaces(places) });
const missing = { ...plumb, stumps: { lineMm: 200, heightMm: 350 } }, clipping = { ...plumb, stumps: { lineMm: 130, heightMm: 350 } };
const review = (more: object) => ({ type: "REVIEW_DECIDED", version: "LC_T20_REVIEW_RECORD_V1", attemptOrdinal: 40, inningsIndex: 0, onField: "OUT", outcome: "OVERTURNED", evidence: lbw(missing), final: "NOT_OUT", reviewsLeft: 2, ...more });
const takes = (more: object) => T20ReviewEventSchema.safeParse(review(more)).success;
const note: T20ReviewNote = { version: "LC_T20_REVIEW_NOTE_V1", kind: "LBW", onField: "OUT", feeling: "SURE", reviewsLeft: 1, side: "BATTING", battingPlace: 3, inningsIndex: 1, runs: 80, wickets: 2, ballsLeft: 60, target: 161, umpireForm: "BOLD" };

describe("what is older refuses what is new", () => {
  it("the answer to a review is a command of V6 alone, and V6 takes every older command", () => {
    expect(T20CommandV6Schema.parse(answer)).toEqual(answer);
    expect(T20CommandSchema.safeParse(answer).success).toBe(false);
    expect(ODICommandSchema.safeParse(answer).success).toBe(false);
    const v5 = named(3, "match-review-contracts");
    for (const s of [newT2005(3, 0), v5]) {
      expect(() => executeT20Command(s, answer)).toThrow();
      expect(T20CommandV6Schema.parse(fixtureAutopilotStep(s))).toEqual(T20CommandSchema.parse(fixtureAutopilotStep(s)));
    }
    expect(T20CommandV6Schema.options).toHaveLength(T20CommandSchema.options.length + 1);
  });
  it("the set-up and the manifest", () => {
    const setup = setupV6(), manifest = { ...named(3, "match-review-contracts").executionManifest, engine: "LC_T20_MATCH_V6", reviewPolicy: "LC_T20_REVIEW_POLICY_V1", reviewPolicyHash: "a".repeat(64) };
    expect(T20MatchSetupRequestV6Schema.safeParse(setup).success).toBe(true);
    expect(AnyT20MatchSetupRequestSchema.safeParse(setup).success).toBe(false);
    expect(() => validateT20MatchSetup(setup, worldBytes, worldManifest)).toThrow();
    // Umpires cannot ride along in a V5 set-up either, nor a V6 one leave them or the moment out.
    expect(AnyT20MatchSetupRequestSchema.safeParse({ ...setup, setupVersion: "LC_T20_SETUP_V5" }).success).toBe(false);
    for (const key of ["umpires", "moment"]) expect(T20MatchSetupRequestV6Schema.safeParse({ ...setup, [key]: undefined }).success).toBe(false);
    expect(T20MatchExecutionManifestV6Schema.safeParse(manifest).success).toBe(true);
    expect(AnyT20MatchExecutionManifestSchema.safeParse(manifest).success).toBe(false);
  });
  it("an older match does not know the two events", () => {
    const s = named(3, "match-review-contracts"), hasher = createStateHasher(), stateHash = hasher.hash(s.core);
    for (const payload of [appeal, review({})]) {
      const eventHash = hasher.hash([T20_EVENT_CHAIN_VERSION, 1, "c-1", payload.type, payload, s.genesisHash, stateHash]);
      expect(() => replayT20Events(s.setup, [{ version: T20_EVENT_CHAIN_VERSION, sequence: 1, commandId: "c-1", type: payload.type, payload, previousHash: s.genesisHash, stateHash, eventHash } as never])).toThrow("LC_T20_UNKNOWN_EVENT");
    }
  });
  it("a save and an export", async () => {
    const s = named(3, "match-review-contracts");
    expect(() => rehydrateT20Session({ ...s, setup: { ...s.setup, setupVersion: "LC_T20_SETUP_V6", umpires: three } }, worldBytes, worldManifest)).toThrow("LC_T20_SAVE_SETUP");
    const at = "2026-12-29T00:00:00.000Z", summary = {
      saveId: "auto:review", kind: "AUTO" as const, title: "Reviews", matchGameId: s.setup.gameId, matchId: s.setup.matchId, teams: [s.setup.teams[0].name, s.setup.teams[1].name] as [string, string],
      ground: s.setup.ground.name, phase: s.core.phase, revision: s.revision, eventCount: s.events.length, lastEventHash: s.lastEventHash, updatedAt: at, completed: false,
    };
    const pins = t20ArchivePinsFor(s.setup.versions, s.setup.setupVersion), v16 = await createPortableArchive(s as T20Session, summary, pins, at, null, null, null, null, emptyDirectiveJournalV5());
    await expect(readPortableArchive(v16, [pins])).resolves.toBeTruthy();
    const v19 = rewriteZipEntryText(v16, "manifest.json", "LC_ARCHIVE_V16_T20_MOMENTS", T20_REVIEWS_ARCHIVE_VERSION);
    await expect(readPortableArchive(v19, [pins])).rejects.toThrow("ARCHIVE_VERSION_PINS_MISMATCH");
  });
});

describe("the umpires", () => {
  it("are the ten the pictures show, with the owner's numbers, which average 14 in 100", () => {
    expect(MATCH_UMPIRE_IDS).toEqual(UMPIRE_IDS);
    const rows = Object.values(umpires);
    expect(Object.fromEntries(rows.map((u) => [u.id, u.clearMistakesBp / 100]))).toEqual({ perpetua: 10, bettina: 11, hyacinth: 12, nalini: 13, tavita: 14, dulcie: 14, cornelius: 15, horace: 16, magnus: 17, osric: 18 });
    expect(rows.reduce((n, u) => n + u.clearMistakesBp, 0) / rows.length).toBe(1400);
    expect(Object.fromEntries(rows.map((u) => [u.id, u.form]))).toMatchObject({ hyacinth: "SHARP", nalini: "STEADY", cornelius: "STEADY", horace: "BOLD" });
    expect(T20_REVIEW_POLICY).toMatchObject({ geometry: REVIEW_GEOMETRY.version, reviewsAnInnings: 2 });
  });
  it("are three different people", () => {
    expect(MatchUmpiresSetupSchema.safeParse(three).success).toBe(true);
    expect(MatchUmpiresSetupSchema.safeParse({ ...three, upstairs: umpires.osric }).success).toBe(false);
  });
});

describe("a match that waits for an answer", () => {
  it("is saved with the appeal and nothing about the answer", () => {
    const waiting = { reviewsLeft: { "team-01": 2, "team-02": 1 }, pending: appeal };
    expect(T20ReviewStateSchema.parse(waiting)).toEqual(waiting);
    for (const leak of [{ evidence: lbw(missing) }, { places: missing }, { readings: readBallPlaces(missing) }, { edge: true }, { final: "NOT_OUT" }, { traceHash: "a".repeat(64) }, { answerSha256: "a".repeat(64) }]) {
      expect(T20AppealEventSchema.safeParse({ ...appeal, ...leak }).success, JSON.stringify(leak)).toBe(false);
      expect(T20ReviewStateSchema.safeParse({ ...waiting, ...leak }).success, JSON.stringify(leak)).toBe(false);
    }
  });
  it("tells a computer captain only what everybody can see", () => {
    expect(T20ReviewNoteSchema.parse(note)).toEqual(note);
    for (const leak of [{ evidence: lbw(missing) }, { verdict: "NOT_OUT" }, { clearMistakesBp: 1800 }, { seed: "s" }, { matchId: "m" }, { strikerId: "p001" }, { teamId: "team-01" }, { attemptOrdinal: 40 }])
      expect(T20ReviewNoteSchema.safeParse({ ...note, ...leak }).success, JSON.stringify(leak)).toBe(false);
    expect(T20ReviewNoteSchema.safeParse({ ...note, side: "BOWLING" }).success).toBe(false);
    expect(T20ReviewNoteSchema.safeParse({ ...note, target: null }).success).toBe(false);
    expect(T20ReviewNoteSchema.safeParse({ ...note, reviewsLeft: 0 }).success).toBe(false);
  });
});

describe("the places decide", () => {
  it("each reading, to the millimetre and on both sides", () => {
    const at = (lineMm: number) => readBallPlaces({ pitch: { distanceMm: 6000, lineMm }, impact: { distanceMm: 1200, lineMm, heightMm: 300 }, stumps: { lineMm, heightMm: 300 } });
    expect([-114, 114].map(at)).toEqual(Array(2).fill({ pitching: "IN_LINE", impact: "IN_LINE", wickets: "HITTING" }));
    expect(at(-115)).toEqual({ pitching: "OUTSIDE_OFF", impact: "UMPIRES_CALL", wickets: "UMPIRES_CALL" });
    expect(at(149)).toEqual({ pitching: "OUTSIDE_LEG", impact: "UMPIRES_CALL", wickets: "UMPIRES_CALL" });
    expect(at(150)).toEqual({ pitching: "OUTSIDE_LEG", impact: "OUTSIDE", wickets: "MISSING" });
    const over = (heightMm: number, lineMm = 0) => readBallPlaces({ ...plumb, stumps: { lineMm, heightMm } }).wickets;
    expect([724, 725, 759, 760].map((h) => over(h))).toEqual(["HITTING", "UMPIRES_CALL", "UMPIRES_CALL", "MISSING"]);
    // Past the corner of the wicket: 26 mm wide and 26 mm high is further than a ball's radius.
    expect([over(749, 139), over(750, 140)]).toEqual(["UMPIRES_CALL", "MISSING"]);
  });
  it("a reading that does not fit its place is refused, whichever it is", () => {
    const good = lbw(plumb) as Extract<T20ReviewEvidence, { kind: "LBW" }>;
    expect(takes({ evidence: good, outcome: "STRUCK_DOWN", final: "OUT", reviewsLeft: 1 })).toBe(true);
    for (const wrong of [{ pitching: "OUTSIDE_LEG" }, { impact: "OUTSIDE" }, { wickets: "MISSING" }]) expect(takes({ evidence: { ...good, readings: { ...good.readings, ...wrong } } })).toBe(false);
  });
  it("a full toss never pitched, so it cannot have pitched outside leg", () => {
    const full = lbw({ ...missing, pitch: null }, "FULL_TOSS") as Extract<T20ReviewEvidence, { kind: "LBW" }>;
    expect(full.readings.pitching).toBe("FULL_TOSS");
    expect(takes({ evidence: full })).toBe(true);
    expect(takes({ evidence: { ...full, readings: { ...full.readings, pitching: "OUTSIDE_LEG" } } })).toBe(false);
    expect(takes({ evidence: { ...full, places: missing, readings: readBallPlaces(missing) } })).toBe(false);
    expect(takes({ evidence: { ...full, length: "GOOD" } })).toBe(false);
  });
  it("no ball pitches behind the pad, or hits one too far down the pitch to judge", () => {
    expect(takes({ evidence: lbw({ ...missing, pitch: { distanceMm: 1200, lineMm: 0 } }) })).toBe(false);
    expect(takes({ evidence: lbw({ ...missing, impact: { ...missing.impact, distanceMm: 2501 } }) })).toBe(false);
  });
  it("one outcome fits each decision and piece of evidence, and the final decision follows from it", () => {
    const outsideLeg = { ...plumb, pitch: { distanceMm: 6000, lineMm: 200 } }, wideOfOff = { ...plumb, impact: { ...plumb.impact, lineMm: -200 } };
    const cases: [T20ReviewEvidence, ReturnType<typeof verdictOf>][] = [
      [lbw(plumb), "OUT"], [lbw(missing), "NOT_OUT"], [lbw(clipping), "UMPIRES_CALL"], [lbw(outsideLeg), "NOT_OUT"], [lbw(wideOfOff), "NOT_OUT"],
      [lbw({ ...clipping, impact: wideOfOff.impact }), "NOT_OUT"], [{ kind: "CAUGHT_BEHIND", edge: true }, "OUT"], [{ kind: "CAUGHT_BEHIND", edge: false }, "NOT_OUT"],
    ];
    for (const [evidence, verdict] of cases) {
      expect(verdictOf(evidence)).toBe(verdict);
      for (const onField of ["OUT", "NOT_OUT"] as const) {
        const fits = T20_REVIEW_OUTCOMES.filter((outcome) => ["OUT", "NOT_OUT"].some((final) => [0, 1, 2].some((reviewsLeft) => takes({ evidence, onField, outcome, final, reviewsLeft }))));
        expect(fits).toEqual(["NOT_REVIEWED", "NO_REVIEWS_LEFT", verdict === "UMPIRES_CALL" ? verdict : verdict === onField ? "STRUCK_DOWN" : "OVERTURNED"]);
        const stands = { evidence, onField, outcome: "NOT_REVIEWED", reviewsLeft: 1 };
        expect([takes({ ...stands, final: onField }), takes({ ...stands, final: onField === "OUT" ? "NOT_OUT" : "OUT" })]).toEqual([true, false]);
      }
    }
  });
});
