import { describe, expect, it } from "vitest";
import { MATCH_MOMENT_IDS, MatchMomentSetupSchema, type MatchMomentSetup } from "@lcxxvi/contracts";
import {
  careerMatchMoment, careerPlace, consequenceOf, consequenceSentence, momentReport, safeOverForMoment, singleMatchMoment, streakerBall, UNUSUAL_ONE_IN, type MomentFormat,
} from "@lcxxvi/data/moments";
import { unusualFor } from "../../apps/web/src/match/unusual-choice.js";
import { BALLOON, LIGHTS } from "../ui/match-name-helpers.js";

/** ADR 052: which moment, with which consequence, and what is said about it. The engine's side is in t20-moments-engine.test.ts. */
const FORMATS = ["T20", "ODI", "RED_BALL"] as const, none = { read: () => null, write: () => undefined };
const match = (matchId: string, format: MomentFormat = "T20") => ({ matchId, format, ground: "ground-01", teams: [{ id: "team-01" }, { id: "team-02" }] });
const exhibition = (i: number) => `match-${i.toString(16).padStart(24, "0")}`;

describe("LC_UNUSUAL_MOMENT_DRAW_V2", () => {
  it("has V1's matches, overs and places, with the wombat and the kangaroo in place of the two old animals", () => {
    for (const format of FORMATS) {
      let seen = 0;
      for (let i = 0; i < 6000; i += 1) {
        const v1 = unusualFor(match(exhibition(i), format), null, none), v2 = singleMatchMoment(match(exhibition(i), format)).planned;
        expect(v2 === null).toBe(v1 === null);
        if (!v1 || !v2) continue;
        seen += 1;
        expect([v2.innings, v2.over]).toEqual([v1.innings, v1.over]);
        if ((MATCH_MOMENT_IDS as readonly string[]).includes(v1.id)) expect(v2.id).toBe(v1.id);
        else expect(["wombat", "kangaroo"]).toContain(v2.id);
        expect(v2.consequence).toEqual(consequenceOf(v2.id, format));
      }
      expect(seen).toBeGreaterThan(200);
    }
    expect(singleMatchMoment(match(`match-${BALLOON}`)).planned).toMatchObject({ id: "balloon", innings: 0, over: 4, consequence: { kind: "REST" } });
    expect(singleMatchMoment(match(`match-${LIGHTS}`)).planned).toMatchObject({ id: "lights", innings: 0, over: 4, consequence: { kind: "OVERS_LOST", oversLost: 1 } });
  });
  it("gives nothing to two computer clubs, to the guided first match, or to a name of another kind", () => {
    for (const exempt of ["COMPUTER_CLUBS", "GUIDED_FIRST_MATCH"] as const) expect(singleMatchMoment(match(`match-${BALLOON}`), exempt)).toMatchObject({ exempt, planned: null });
    for (const id of ["human-t20", "m-abc-1", "match-xyz", ""]) expect(singleMatchMoment(match(id)).planned).toBeNull();
  });
  it("gives a career one in every 23 matches without a note in the browser, never in the runner's match", () => {
    let pushed = 0;
    for (let c = 0; c < 200; c += 1) {
      const careerId = `career-${c}`, matchIdOf = (n: number) => `m-${careerId}-${n}`, at: { n: number; id: string }[] = [];
      let owedBlock: number | null = null;
      for (let n = 1; n <= 12 * UNUSUAL_ONE_IN; n += 1) {
        const asked = { careerId, n, matchId: matchIdOf(n), format: "T20", owedBlock } as const, x = careerMatchMoment(asked);
        expect(careerMatchMoment(asked)).toEqual(x);
        expect(MatchMomentSetupSchema.parse(x.setup)).toEqual(x.setup);
        if (x.setup.planned) at.push({ n, id: x.setup.planned.id });
        if (x.owedBlock !== null) { pushed += 1; expect(streakerBall(matchIdOf(n))).not.toBeNull(); }
        owedBlock = x.owedBlock;
      }
      expect(at.map((x) => careerPlace(careerId, x.n).block)).toEqual(Array.from({ length: 12 }, (_, i) => i));
      for (const x of at) expect(streakerBall(matchIdOf(x.n))).toBeNull();
      expect(new Set(at.slice(0, 11).map((x) => x.id)).size).toBe(11);
    }
    // The runner did push some moments on, so the note was used.
    expect(pushed).toBeGreaterThan(5);
  });
  it("writes set-up entries the contract accepts", () => {
    for (const format of FORMATS) for (let i = 0; i < 2000; i += 1) { const e: MatchMomentSetup = singleMatchMoment(match(exhibition(i), format)); expect(MatchMomentSetupSchema.parse(e)).toEqual(e); }
  });
});

describe("LC_MOMENT_CONSEQUENCES_V2", () => {
  it("is the table the owner approved, with the smaller one-day loss the measuring chose", () => {
    const kinds = (format: MomentFormat) => Object.fromEntries(MATCH_MOMENT_IDS.filter((id) => id !== "lights" || format !== "RED_BALL").map((id) => { const c = consequenceOf(id, format); return [id, `${c.kind} ${c.oversLost} ${c.dampOvers} ${c.minutesLost}`]; }));
    const short = (overs: number) => ({ bees: "REST 0 0 0", toast: `OVERS_LOST ${overs} 0 0`, wombat: "NONE 0 0 0", dog: "DAMP_BALL 0 3 0", sprinklers: "DAMP_BALL 0 3 0", lights: `OVERS_LOST ${overs} 0 0`, balloon: "REST 0 0 0", kangaroo: "NONE 0 0 0", tent: "REST 0 0 0", car: "SCUFFED_PITCH 0 0 0", proposal: "NONE 0 0 0" });
    expect(kinds("T20")).toEqual(short(1));
    expect(kinds("ODI")).toEqual(short(1));
    expect(kinds("RED_BALL")).toEqual({ bees: "TIME_LOST 0 0 20", toast: "TIME_LOST 0 0 30", wombat: "NONE 0 0 0", dog: "DAMP_BALL 0 3 0", sprinklers: "DAMP_BALL 0 3 11", balloon: "TIME_LOST 0 0 20", kangaroo: "NONE 0 0 0", tent: "TIME_LOST 0 0 5", car: "SCUFFED_PITCH 0 0 10", proposal: "NONE 0 0 0" });
    expect(() => consequenceOf("lights", "RED_BALL")).toThrow("MOMENT_NOT_IN_FORMAT");
  });
  it("refuses a set-up entry with the first table, which no released build wrote", () => {
    const entry = singleMatchMoment(match(`match-${LIGHTS}`));
    expect(MatchMomentSetupSchema.safeParse(entry).success).toBe(true);
    expect(MatchMomentSetupSchema.safeParse({ ...entry, consequences: "LC_MOMENT_CONSEQUENCES_V1" }).success).toBe(false);
  });
  it("keeps out of the end of a chase and waits for a new batter", () => {
    const at = { legalBalls: 60, ballLimit: 120, runs: 80, target: 160, waiting: false };
    expect(safeOverForMoment(at)).toBe(true);
    expect(safeOverForMoment({ ...at, waiting: true })).toBe(false);
    expect([102, 108].map((legalBalls) => safeOverForMoment({ ...at, legalBalls }))).toEqual([true, false]);
    // One over shorter, and the last two overs come one over sooner.
    expect(safeOverForMoment({ ...at, legalBalls: 102, ballLimit: 114 })).toBe(false);
    expect([93, 92].map((target) => safeOverForMoment({ ...at, target }))).toEqual([true, false]);
    expect(safeOverForMoment({ ...at, target: null, legalBalls: 114 })).toBe(true);
    expect(safeOverForMoment({ ...at, target: null, legalBalls: 120 })).toBe(false);
    expect(safeOverForMoment({ ...at, target: null, ballLimit: null, legalBalls: 540 })).toBe(true);
    expect(safeOverForMoment({ ...at, legalBalls: 61 })).toBe(false);
  });
  it("says one plain sentence, and claims no overs were lost only when none were", () => {
    for (const format of FORMATS) for (const id of MATCH_MOMENT_IDS) {
      if (id === "lights" && format === "RED_BALL") continue;
      const consequence = consequenceOf(id, format);
      for (const innings of [0, 1]) {
        const target = innings && consequence.oversLost ? { before: 160, after: 153 } : null, card = consequenceSentence({ consequence, innings, target }), report = momentReport({ id, innings, over: 12, consequence, target });
        for (const line of [card, report]) { expect(line).toMatch(/^[A-Z0-9].*\.$/); expect(line).not.toMatch(/[\u2013\u2014]|undefined|null|NaN|\.\.|\bnone\b/); if (consequence.oversLost || consequence.minutesLost) expect(line).not.toContain("o overs"); }
        expect(card.slice(0, -1)).not.toContain(". ");
        if (!consequence.oversLost && !consequence.minutesLost) expect(report).toContain("o overs were lost.");
      }
    }
    const c = consequenceOf("toast", "T20");
    expect(consequenceSentence({ consequence: c, innings: 0 })).toBe("One over lost for each side.");
    expect(consequenceSentence({ consequence: c, innings: 1, target: { before: 160, after: 153 } })).toBe("One over lost, and the target is now 153.");
    expect(momentReport({ id: "toast", innings: 1, over: 7, consequence: c, target: { before: 160, after: 153 } })).toBe("Burnt toast stopped play. It was after the 7th over of the second innings. The chasing side lost one over, and the target went from 160 to 153.");
  });
});
