import { beforeAll, describe, expect, it } from "vitest";
import { canonicalJson, type MatchMomentSetup, type T20Command } from "@lcxxvi/contracts";
import { RosterT20ExecutionManifestV4Schema, RosterT20MatchRequestV4Schema } from "@lcxxvi/contracts/roster-t20-review";
import type { T20CommandV6 } from "@lcxxvi/contracts/t20-review";
import { captainReviews } from "@lcxxvi/ai/review-captain";
import { consequenceOf } from "@lcxxvi/data/moments";
import { matchUmpiresFor } from "@lcxxvi/data/umpires";
import { createRosterT20Session, createStateHasher, createT20Session, executeRosterT20Command, fixtureAutopilotStep, projectT20Scorecard, rehydrateRosterT20Session, rehydrateT20Session, type T20Session } from "@lcxxvi/simulation";
import {
  createRosterT20ReviewSession, executeRosterT20ReviewCommand, rehydrateRosterT20ReviewSession, replayRosterT20ReviewEvents, rosterT20AppealsSeen, rosterT20ReviewEventChainManifest, rosterT20ReviewMatchAsV5, rosterT20ReviewNoteFor, type RosterT20SessionV4,
} from "@lcxxvi/simulation/roster-t20-review";
import { executeT20ReviewCommand, rehydrateT20ReviewSession, t20AppealsSeen, t20ReviewNoteFor, type T20SessionV6 } from "@lcxxvi/simulation/t20-review";
import { playV6, request, startV6, worldBytes, worldManifest } from "../../scripts/step13/umpires/t20-review-game.js";
import { rosterRequest, worldRoster } from "../helpers/t20-engines.js";

/** LC_T20_MATCH_ROSTER_V4 (ADR 054): LC_T20_MATCH_V6's match for a roster pack. V6's own rules are tested in t20-review-engine.test.ts. */
const hash = (v: unknown) => createStateHasher().hash(v), json = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const pack = worldRoster();
const NONE: MatchMomentSetup = { version: "LC_MATCH_MOMENT_V1", draw: "LC_UNUSUAL_MOMENT_DRAW_V2", consequences: "LC_MOMENT_CONSEQUENCES_V2", exempt: null, planned: null };
const planned = (id: "tent" | "dog" | "toast" | "car", innings: 0 | 1, over: number): MatchMomentSetup => ({ ...NONE, planned: { id, innings, over, consequence: consequenceOf(id, "T20") } });
const ask = (index: number, repeat: number, name?: string, moment?: MatchMomentSetup) =>
  ({ setupVersion: "LC_T20_ROSTER_SETUP_V4", modelId: "calibrated-t20-05", ...rosterRequest(index, repeat, name), moment: moment ?? (request(index, repeat, name) as unknown as { moment: MatchMomentSetup }).moment, startingTiredness: {} });
const start = (...a: Parameters<typeof ask>) => createRosterT20ReviewSession(pack, ask(...a));
/** The same commands, given to the roster match. Both engines count revisions alike, so they are the same bytes. */
const replayOn = (from: RosterT20SessionV4, commands: readonly T20CommandV6[]) => commands.reduce((s, c) => executeRosterT20ReviewCommand(s, c).session, from);
/** What happened, without what names the set-up: the state hash holds the set-up's hash, so those are compared apart. */
const story = (s: { events: readonly { type: string; payload: unknown }[] }) => canonicalJson(s.events.map((e) => [e.type, e.payload]));
const stateOf = (s: { core: { setupHash: string } }) => canonicalJson({ ...s.core, setupHash: null });
/** The fixture autopilot on the match as V5 sees it. */
const autopilot = (s: RosterT20SessionV4): T20Command => fixtureAutopilotStep(rosterT20ReviewMatchAsV5(s) as T20Session);
const next = (s: { revision: number }) => ({ commandId: `x-${s.revision + 1}`, expectedRevision: s.revision });

/** The last two are named so that V6's own draw gives them a moment: the toast in a chase, and the dog. */
const GAMES: readonly (readonly [number, number, string?])[] = [[0, 920], [17, 921], [33, 922], [58, 923], [5, 927, "match-000000000000000000000128"], [5, 927, "match-000000000000000000000135"]];
let v6: T20SessionV6[], roster: RosterT20SessionV4[];
beforeAll(() => { v6 = GAMES.map((g) => playV6(startV6(...g))); roster = v6.map((m, g) => replayOn(start(...GAMES[g]!), m.commands)); }, 90_000);

describe("the same match as LC_T20_MATCH_V6", () => {
  it("gives every event, state, score, note and page record that V6 gives", () => {
    let appeals = 0;
    v6.forEach((m, g) => {
      const r = roster[g]!;
      expect(r.core.phase).toBe("COMPLETE");
      expect(story(r)).toBe(story(m)); expect(stateOf(r)).toBe(stateOf(m)); expect(canonicalJson(rosterT20AppealsSeen(r))).toBe(canonicalJson(t20AppealsSeen(m)));
      expect(r.lastEventHash).not.toBe(m.lastEventHash);
      appeals += r.events.filter((e) => e.type === "APPEAL_DECIDED").length;
      const card = projectT20Scorecard(rosterT20ReviewMatchAsV5(r));
      expect(card.innings.map((i) => [i.runs, i.wickets, i.legalBalls])).toEqual(m.core.innings.map(({ innings: i }) => [i.runs, i.wickets, i.legalBalls]));
    });
    expect(appeals).toBeGreaterThan(12);
    expect(roster.map((r) => r.core.moment?.id ?? null)).toEqual([null, null, null, null, "toast", "dog"]);
  });
  it("refuses what V6 refuses while it waits, and tells a computer club the same", () => {
    const m = playV6(startV6(0, 926), { until: (s) => s.core.reviews.pending !== null }), r = replayOn(start(0, 926), m.commands), a = r.core.reviews.pending!;
    expect(a).toEqual(m.core.reviews.pending); expect(rosterT20ReviewNoteFor(r)).toEqual(t20ReviewNoteFor(m));
    const other = r.setup.teams.find((t) => t.teamId !== a.reviewTeamId)!.teamId, answer = (actorId: string, teamId: string, review: boolean) => ({ ...next(r), actorId, kind: "REVIEW_DECISION", payload: { teamId, review } });
    for (const bad of [answer(`AI:${other}`, other, true), answer("SYSTEM", a.reviewTeamId, true), answer(`USER:${other}`, a.reviewTeamId, true), { ...next(r), actorId: "SYSTEM", kind: "ADVANCE", payload: { scope: "OVER" } }]) {
      const code = (run: () => unknown) => { try { run(); return "accepted"; } catch (e) { return (e as Error).message.replace(/^LC_(ROSTER_)?T20_/, ""); } };
      expect(code(() => executeRosterT20ReviewCommand(r, bad))).toBe(code(() => executeT20ReviewCommand(m, bad)));
      expect(code(() => executeRosterT20ReviewCommand(r, bad))).not.toBe("accepted");
    }
    // Neither the state nor the events hold the answer.
    expect(JSON.stringify([r.core, r.events])).not.toMatch(/evidence|places|readings|"edge"|"final"/);
    expect(executeRosterT20ReviewCommand(r, answer("SYSTEM", a.reviewTeamId, false)).session.core.reviews.pending).toBeNull();
  });
});

describe("the set-up", () => {
  it("names its versions, the model, the moment and the umpires of the match's own name", () => {
    const s = start(4, 910);
    expect([s.setup.setupVersion, s.executionManifest.engine, s.setup.versions.model, s.executionManifest.conditionPolicy, s.executionManifest.reviewPolicy]).toEqual(["LC_T20_ROSTER_SETUP_V4", "LC_T20_MATCH_ROSTER_V4", "calibrated-t20-05", "LC_T20_CONDITIONS_V2", "LC_T20_REVIEW_POLICY_V1"]);
    expect(s.setup.umpires).toEqual(matchUmpiresFor(s.setup.matchId)); expect(s.setup.moment).toEqual(ask(4, 910).moment);
    expect(RosterT20ExecutionManifestV4Schema.parse(json(s.executionManifest))).toEqual(s.executionManifest);
    expect(Object.isFrozen(s.setup.umpires.ends[0]) && Object.isFrozen(s.setup.moment)).toBe(true);
    expect(s.setup.rosterPackHash).toBe(hash(pack));
  });
  it("is refused without its moment, with a moment outside the table, or in another format", () => {
    const good = ask(4, 910), without: Partial<typeof good> = { ...good };
    delete without.moment;
    expect(() => createRosterT20ReviewSession(pack, without)).toThrow();
    for (const bad of [{ ...good, format: "ODI" }, { ...good, modelId: "calibrated-t20-03" }, { ...good, setupVersion: "LC_T20_ROSTER_SETUP_V3" }, { ...good, umpires: matchUmpiresFor("another") }]) expect(RosterT20MatchRequestV4Schema.safeParse(bad).success).toBe(false);
    const toast = planned("toast", 0, 6), strong = { ...toast, planned: { ...toast.planned!, consequence: { ...toast.planned!.consequence, oversLost: 5 } } };
    expect(() => start(4, 910, undefined, strong)).toThrow("MOMENT_NOT_IN_THE_TABLE");
    expect(() => start(4, 910, undefined, { ...toast, planned: { ...toast.planned!, innings: 2 } })).toThrow("MOMENT_NOT_IN_THE_TABLE");
    expect(() => start(4, 910, undefined, { ...toast, exempt: "COMPUTER_CLUBS" })).toThrow("MOMENT_EXEMPTION");
    expect(() => start(4, 910, undefined, { ...NONE, exempt: "GUIDED_FIRST_MATCH" })).toThrow("MOMENT_EXEMPTION");
    expect(start(4, 910, undefined, { ...NONE, exempt: "COMPUTER_CLUBS" }).setup.moment.exempt).toBe("COMPUTER_CLUBS");
  });
  it("refuses a match in which a spin bowler has the id of the model's named express bowler", () => {
    const wanted = Array.from({ length: 100 }, (_, i) => i).find((i) => rosterRequest(i, 910).selection.teams.some((t) => t.playerIds.includes("p143")))!;
    const spun = worldRoster((p) => { if (p.playerId === "p143") p.bowlingStyle = "LEG_SPIN"; });
    expect(start(wanted, 910).core.phase).toBe("SETUP");
    expect(() => createRosterT20ReviewSession(spun, ask(wanted, 910))).toThrow("NAMED_SPEED_IS_ANOTHER_PLAYERS:p143");
  });
});

describe("a moment that the career chose", () => {
  const play = (moment: MatchMomentSetup) => {
    let s = start(17, 930, undefined, moment);
    while (s.core.phase !== "COMPLETE") {
      const a = s.core.reviews.pending;
      const c = a ? { ...next(s), actorId: `AI:${a.reviewTeamId}`, kind: "REVIEW_DECISION", payload: { teamId: a.reviewTeamId, review: captainReviews(rosterT20ReviewNoteFor(s)!) } } : autopilot(s);
      s = executeRosterT20ReviewCommand(s, c).session;
    }
    return s;
  };
  it("happens once, as given, and shortens the match it is in", () => {
    for (const [moment, limits] of [[planned("toast", 0, 6), [114, 114]], [planned("toast", 1, 5), [120, 114]], [planned("dog", 0, 6), [120, 120]], [planned("tent", 1, 5), [120, 120]], [planned("car", 0, 8), [120, 120]]] as const) {
      const s = play(moment), events = s.events.filter((e) => e.type === "MOMENT_OCCURRED");
      expect(events.length, moment.planned!.id).toBe(1);
      expect(events[0]!.payload).toMatchObject({ id: moment.planned!.id, innings: moment.planned!.innings, consequence: moment.planned!.consequence, ballLimits: limits });
      s.core.innings.forEach((l, i) => expect(l.innings.legalBalls).toBeLessThanOrEqual(limits[i]!));
      expect(rehydrateRosterT20ReviewSession(json(s), pack)).toEqual(s);
    }
    expect(play(NONE).events.some((e) => e.type === "MOMENT_OCCURRED")).toBe(false);
  }, 60_000);
});

describe("saving, replaying and refusing", () => {
  it("opens a finished match and one that waits for an answer, to the same bytes", () => {
    const waiting = replayOn(start(0, 926), playV6(startV6(0, 926), { until: (s) => s.core.reviews.pending !== null }).commands);
    for (const s of [roster[0]!, waiting]) {
      const opened = rehydrateRosterT20ReviewSession(json(s), pack);
      expect(canonicalJson(opened)).toBe(canonicalJson(s));
      expect(canonicalJson(replayRosterT20ReviewEvents(s.setup, pack, json(s.events), rosterT20ReviewEventChainManifest(s)).core)).toBe(canonicalJson(s.core));
    }
    expect(rosterT20ReviewNoteFor(rehydrateRosterT20ReviewSession(json(waiting), pack))).toEqual(rosterT20ReviewNoteFor(waiting));
  });
  it("refuses a save with any part changed", () => {
    const s = roster[1]!, changed = (change: (copy: RosterT20SessionV4) => void) => { const copy = json(s); change(copy); return () => rehydrateRosterT20ReviewSession(copy, pack); };
    const otherMoment = s.setup.moment.planned ? NONE : planned("tent", 0, 6);
    expect(changed((c) => { (c.setup as { moment: unknown }).moment = otherMoment; })).toThrow();
    expect(changed((c) => { (c.setup as { umpires: unknown }).umpires = matchUmpiresFor("m-someone-elses"); })).toThrow("SAVE_SETUP_MISMATCH");
    expect(changed((c) => { (c.setup.versions as { model: string }).model = "calibrated-t20-06"; })).toThrow("SAVE_SETUP_MISMATCH");
    expect(changed((c) => { (c.setup.versions as { model: string }).model = "calibrated-t20-03"; })).toThrow();
    expect(changed((c) => { c.core.reviews.reviewsLeft[c.setup.teams[0].teamId] = 0; c.core.reviews.reviewsLeft[c.setup.teams[1].teamId] = 1; })).toThrow("SAVE_CORE");
    expect(changed((c) => { c.commands.pop(); })).toThrow("SAVE_REVISION");
    expect(changed((c) => { (c.executionManifest as { engine: string }).engine = "LC_T20_MATCH_V6"; })).toThrow("SAVE_EXECUTIONMANIFEST");
    expect(() => rehydrateRosterT20ReviewSession(json(s), worldRoster((p) => { if (p.playerId === "p001") p.name = "Someone Else"; }))).toThrow("SAVE_SETUP_MISMATCH");
  });
  it("refuses a history with a review taken out, moved or answered otherwise", () => {
    const s = roster.find((r) => r.events.some((e) => e.type === "REVIEW_DECIDED"))!, at = s.events.findIndex((e) => e.type === "REVIEW_DECIDED");
    /** The same story in a chain that hangs together, so only the rules can refuse it. */
    const retold = (events: { type: string; payload: unknown }[]) => { let previousHash = s.genesisHash; return events.map((e, i) => { const o = s.events[Math.min(i, s.events.length - 1)]!, core = { version: o.version, sequence: i + 1, commandId: o.commandId, type: e.type, payload: e.payload, previousHash, stateHash: o.stateHash }; previousHash = hash([core.version, core.sequence, core.commandId, core.type, core.payload, core.previousHash, core.stateHash]); return { ...core, eventHash: previousHash }; }); };
    const tell = (events: { type: string; payload: unknown }[]) => () => replayRosterT20ReviewEvents(s.setup, pack, retold(events) as never);
    const plain = s.events.map(({ type, payload }) => ({ type, payload: json(payload) }));
    expect(tell(plain)).not.toThrow();
    expect(tell(plain.filter((_, i) => i !== at))).toThrow("REVIEW_ORDER");
    expect(tell(plain.filter((_, i) => i !== at - 1))).toThrow("REVIEW_ORDER");
    expect(tell(plain.map((e, i) => (i === at - 1 ? { ...e, payload: { ...(e.payload as object), umpire: s.setup.umpires.upstairs.id } } : e)))).toThrow("APPEAL_MISMATCH");
  });
  it("does not play on a session that was changed by hand or made elsewhere", () => {
    const s = start(4, 910), c = { ...next(s), actorId: "SYSTEM", kind: "CONFIRM_TEAMS", payload: {} };
    expect(() => executeRosterT20ReviewCommand({ ...s }, c)).toThrow("SESSION_UNVERIFIED");
    s.core.fatigueBp[s.setup.teams[0].playerIds[0]!] = 5000;
    expect(() => executeRosterT20ReviewCommand(s, c)).toThrow("SESSION_TAMPERED");
  });
  it("is refused by every other engine, and refuses their matches", () => {
    const s = roster[0]!, raw = json(s) as unknown;
    expect(() => rehydrateRosterT20Session(raw, pack)).toThrow("SAVE_SETUP");
    expect(() => rehydrateT20Session(raw, worldBytes, worldManifest)).toThrow("SAVE_SETUP");
    expect(() => rehydrateT20ReviewSession(raw, worldBytes, worldManifest)).toThrow("SAVE_SETUP");
    expect(() => executeRosterT20Command(s as never, {})).toThrow("SESSION_UNVERIFIED");
    // What the captain and the scorecard read is not a V5 match, though it says so.
    expect(() => createT20Session(rosterT20ReviewMatchAsV5(s).setup)).toThrow("INVALID_FROZEN_SETUP");
    expect(() => rehydrateT20Session(json(rosterT20ReviewMatchAsV5(s)), worldBytes, worldManifest)).toThrow();
    expect(() => rehydrateRosterT20ReviewSession(json(createRosterT20Session(pack, rosterRequest(4, 910))), pack)).toThrow("SAVE_SETUP");
    expect(() => rehydrateRosterT20ReviewSession(json(v6[0]!), pack)).toThrow("SAVE_SETUP");
  });
});
