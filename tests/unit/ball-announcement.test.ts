import { describe, expect, it } from "vitest";
import { fieldedStroke, scoringStroke, sixStroke } from "@lcxxvi/projections";
import type { View } from "../../apps/web/src/match/protocol.js";
import { ballText, howOutText, matchAnnouncement, oversText, scoreText } from "../../apps/web/src/match/ball-announcement.js";
import { momentBaseline, settleMoment, type MatchMoment } from "../../apps/web/src/match/match-moments.js";

// The spoken per-ball sentence (ball-announcement.ts), over every kind of ball the game produces, built from hand-made
// views shaped like the ones the match worker sends: innings ledgers and the committed delivery highlights.

const names: Record<string, string> = {
  n1: "Nave Elmford", n2: "Ash Kettering", n3: "Rilan Ternford",
  e1: "Elio Valethorne", e2: "Halen Normere", ek: "Pavan Jorstone",
};

type Kind = "BOWLED" | "LBW" | "CAUGHT" | "RUN_OUT" | "STUMPED" | "HIT_WICKET";
type Ball = {
  bowler?: string;
  striker?: string;
  bat?: number;
  boundary?: "FOUR" | "SIX";
  legality?: "LEGAL" | "WIDE" | "NO_BALL" | "DEAD";
  /** Runs that are not off the bat on a wide or no-ball (wides beyond the first, byes off a no-ball). */
  extraRuns?: number;
  byes?: number;
  legByes?: number;
  out?: Kind;
  /** Who is out (default the striker; a run out may be the non-striker). */
  outId?: string;
  fielder?: string | null;
  sector?: number | null;
  trajectory?: "GROUND" | "AERIAL" | "EDGE" | null;
  length?: "YORKER" | "FULL" | "GOOD" | "SHORT" | "FULL_TOSS" | null;
  freeHitNext?: boolean;
};

type Start = { runs?: number; wickets?: number; legalBalls?: number; target?: number | null; allocated?: number | null; inningsIndex?: number; format?: View["format"]; strikerRuns?: number; strikerBalls?: number };

/** A view part way through an innings: Aster Harbour batting, Moonstone Bay bowling. */
function start(opts: Start = {}): View {
  const index = opts.inningsIndex ?? 0;
  const batting = index === 0 ? "A" : "B";
  const bowling = index === 0 ? "B" : "A";
  const ledger = {
    innings: {
      index, battingTeamId: batting, bowlingTeamId: bowling,
      runs: opts.runs ?? 45, wickets: opts.wickets ?? 1, legalBalls: opts.legalBalls ?? 31,
      deliveryAttempts: opts.legalBalls ?? 31, targetToWin: opts.target ?? null, allocatedBalls: opts.allocated === undefined ? 120 : opts.allocated,
      extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalties: 0 },
      northBatterId: "n1", southBatterId: "n2", freeHitPending: false, complete: false,
    },
    batting: {
      n1: { runs: opts.strikerRuns ?? 22, ballsFaced: opts.strikerBalls ?? 15, fours: 2, sixes: 0, dismissed: false },
      n2: { runs: 9, ballsFaced: 8, fours: 1, sixes: 0, dismissed: false },
    } as Record<string, { runs: number; ballsFaced: number; fours: number; sixes: number; dismissed: boolean }>,
    bowling: {
      e1: { runsConceded: 20, legalBalls: 13, wickets: 1, maidens: 0 },
      e2: { runsConceded: 25, legalBalls: 18, wickets: 0, maidens: 0 },
    } as Record<string, { runsConceded: number; legalBalls: number; wickets: number; maidens: number }>,
    dismissals: {} as Record<string, { kind: Kind; playerId: string; creditedBowlerId: string | null; fielderId: string | null; wicketEnd: "NORTH" }>,
    keeperId: "ek",
  };
  const innings = index === 0 ? [ledger] : [{ ...structuredClone(ledger), innings: { ...ledger.innings, index: 0, battingTeamId: "A", bowlingTeamId: "B", complete: true } }, ledger];
  return {
    matchId: "m-1", revision: 10, format: opts.format ?? "T20", names, activeIndex: index, resultText: null,
    teams: [
      { id: "A", name: "Aster Harbour", captainId: "n1", keeperId: "n3", playerIds: ["n1", "n2", "n3"] },
      { id: "B", name: "Moonstone Bay", captainId: "e1", keeperId: "ek", playerIds: ["e1", "e2", "ek"] },
    ],
    innings,
    fieldPresentation: { recentHighlights: [], latestHighlight: null },
    scorecard: null,
  } as unknown as View;
}

let sequence = 100;
/** The view after one more ball. */
function bowl(before: View, b: Ball, result: string | null = null): View {
  const view = structuredClone(before) as View;
  const ledger = view.innings[view.activeIndex]!;
  const inn = ledger.innings;
  const striker = b.striker ?? "n1";
  const bowler = b.bowler ?? "e1";
  const legality = b.legality ?? "LEGAL";
  const bat = b.boundary === "SIX" ? 6 : b.boundary === "FOUR" ? 4 : (b.bat ?? 0);
  const byes = b.byes ?? 0;
  const legByes = b.legByes ?? 0;
  const penalty = legality === "WIDE" || legality === "NO_BALL" ? 1 : 0;
  const total = legality === "DEAD" ? 0 : bat + byes + legByes + penalty + (b.extraRuns ?? 0);
  const legal = legality === "LEGAL";
  inn.runs += total;
  inn.extras.byes += byes;
  inn.extras.legByes += legByes;
  if (legality === "WIDE") inn.extras.wides += total;
  if (legality === "NO_BALL") inn.extras.noBalls += 1;
  if (legal) inn.legalBalls += 1;
  inn.deliveryAttempts += 1;
  const line = (ledger.batting[striker] ??= { runs: 0, ballsFaced: 0, fours: 0, sixes: 0, dismissed: false } as never);
  if (legality !== "WIDE") line.ballsFaced += 1;
  line.runs += bat;
  if (b.boundary === "FOUR") line.fours += 1;
  if (b.boundary === "SIX") line.sixes += 1;
  const figures = (ledger.bowling[bowler] ??= { runsConceded: 0, legalBalls: 0, wickets: 0, maidens: 0 } as never);
  if (legal) figures.legalBalls += 1;
  figures.runsConceded += total - byes - legByes;
  let outName: string | null = null;
  if (b.out) {
    const outId = b.outId ?? striker;
    inn.wickets += 1;
    ledger.batting[outId]!.dismissed = true;
    const credited = b.out === "RUN_OUT" ? null : bowler;
    if (credited) figures.wickets += 1;
    const fielder = b.fielder !== undefined ? b.fielder : b.out === "STUMPED" ? "ek" : b.out === "CAUGHT" || b.out === "RUN_OUT" ? "e2" : null;
    ledger.dismissals[outId] = { kind: b.out, playerId: outId, creditedBowlerId: credited, fielderId: fielder, wicketEnd: "NORTH" } as never;
    outName = names[outId]!;
  }
  inn.freeHitPending = b.freeHitNext ?? false;
  if (inn.wickets >= 10 || (inn.allocatedBalls !== null && inn.legalBalls >= inn.allocatedBalls) || (inn.targetToWin !== null && inn.runs >= inn.targetToWin)) inn.complete = true;
  sequence += 1;
  const cue = {
    sequence, eventHash: `hash${sequence}`, inningsIndex: view.activeIndex,
    overBallLabel: oversText(inn.legalBalls), strikerId: striker, strikerName: names[striker], bowlerId: bowler, bowlerName: names[bowler],
    runsScored: total, batRuns: bat, boundary: b.boundary ?? "NONE", legality,
    dismissalKind: b.out ?? null, dismissedPlayerName: outName,
    executedLength: b.length === undefined ? "GOOD" : b.length,
    trajectory: b.trajectory === undefined ? "GROUND" : b.trajectory,
    recordedSector: b.sector === undefined ? null : b.sector,
  };
  const highlights = [...(view.fieldPresentation!.recentHighlights as unknown[]), cue].slice(-24);
  (view as { fieldPresentation: unknown }).fieldPresentation = { recentHighlights: highlights, latestHighlight: cue };
  (view as { revision: number }).revision += 1;
  (view as { resultText: string | null }).resultText = result;
  return view;
}

/** What the screen reader hears for one ball, with no moment. */
function say(before: View, b: Ball): string {
  return matchAnnouncement(before, bowl(before, b), null, true)!;
}

/** The commentary's stroke for the ball about to be bowled (the next sequence), as the sentence words it. */
function strokeFor(view: View, kind: "scoring" | "six" | "fielded", b: Ball): string {
  const key = `lcxxvi-commentary:${view.format}:${view.matchId}|${sequence + 1}|hash${sequence + 1}`;
  const pick = kind === "six" ? sixStroke : kind === "scoring" ? scoringStroke : fieldedStroke;
  const stroke = pick(key, b.sector ?? null, b.trajectory === undefined ? "GROUND" : b.trajectory, b.length === undefined ? "GOOD" : b.length)!;
  return `${stroke.part} ${stroke.where}`;
}

describe("the spoken ball: runs", () => {
  it("a dot ball, with and without a recorded stroke", () => {
    expect(say(start(), {})).toBe("Elio Valethorne to Nave Elmford, no run. Aster Harbour 45 for 1 after 5.2 overs.");
    const v = start();
    const ball: Ball = { sector: 2 };
    const stroke = strokeFor(v, "fielded", ball);
    expect(say(v, ball)).toBe(`Elio Valethorne to Nave Elmford, no run, ${stroke}. Aster Harbour 45 for 1 after 5.2 overs.`);
  });

  it("singles and runs, in words, with the stroke the commentary uses", () => {
    expect(say(start(), { bat: 1 })).toBe("Elio Valethorne to Nave Elmford, one run. Aster Harbour 46 for 1 after 5.2 overs.");
    expect(say(start(), { bat: 2 })).toBe("Elio Valethorne to Nave Elmford, two runs. Aster Harbour 47 for 1 after 5.2 overs.");
    const v = start();
    const ball: Ball = { bat: 3, sector: 5 };
    const stroke = strokeFor(v, "scoring", ball);
    expect(say(v, ball)).toBe(`Elio Valethorne to Nave Elmford, three runs, ${stroke}. Aster Harbour 48 for 1 after 5.2 overs.`);
  });

  it("boundaries", () => {
    const v = start();
    const four: Ball = { boundary: "FOUR", sector: 2, length: "FULL" };
    const fourStroke = strokeFor(v, "scoring", four);
    const said = say(v, four);
    expect(said).toBe(`Elio Valethorne to Nave Elmford, four, ${fourStroke}. Aster Harbour 49 for 1 after 5.2 overs.`);
    expect(said).toMatch(/^Elio Valethorne to Nave Elmford, four, (driven|caressed) [a-z ]*cover[a-z ]*\. Aster Harbour 49 for 1 after 5\.2 overs\.$/);
    const w = start();
    const six: Ball = { boundary: "SIX", sector: 3, trajectory: "AERIAL", length: "FULL" };
    const sixText = strokeFor(w, "six", six);
    expect(say(w, six)).toBe(`Elio Valethorne to Nave Elmford, six, ${sixText}. Aster Harbour 51 for 1 after 5.2 overs.`);
    expect(say(start(), { boundary: "FOUR" })).toBe("Elio Valethorne to Nave Elmford, four. Aster Harbour 49 for 1 after 5.2 overs.");
  });

  it("byes and leg byes, from the change in the innings' extras", () => {
    expect(say(start(), { byes: 2 })).toBe("Elio Valethorne to Nave Elmford, two byes. Aster Harbour 47 for 1 after 5.2 overs.");
    expect(say(start(), { legByes: 1 })).toBe("Elio Valethorne to Nave Elmford, one leg bye. Aster Harbour 46 for 1 after 5.2 overs.");
    expect(say(start(), { byes: 4 })).toBe("Elio Valethorne to Nave Elmford, four byes. Aster Harbour 49 for 1 after 5.2 overs.");
  });

  it("wides, which do not count towards the over", () => {
    expect(say(start(), { legality: "WIDE" })).toBe("Elio Valethorne to Nave Elmford, wide. Aster Harbour 46 for 1 after 5.1 overs.");
    expect(say(start({ runs: 0, wickets: 0, legalBalls: 0 }), { legality: "WIDE" })).toBe(
      "Elio Valethorne to Nave Elmford, wide. Aster Harbour 1 for 0, before the first legal ball.",
    );
    expect(say(start({ runs: 0, wickets: 0, legalBalls: 0 }), {})).toBe("Elio Valethorne to Nave Elmford, no run. Aster Harbour 0 for 0 after 0.1 overs.");
    expect(say(start(), { legality: "WIDE", extraRuns: 4 })).toBe("Elio Valethorne to Nave Elmford, wide, five runs in all. Aster Harbour 50 for 1 after 5.1 overs.");
  });

  it("no-balls, with runs off the bat and the free hit", () => {
    expect(say(start(), { legality: "NO_BALL", freeHitNext: true })).toBe(
      "Elio Valethorne to Nave Elmford, no-ball. Aster Harbour 46 for 1 after 5.1 overs. Free hit next ball.",
    );
    expect(say(start(), { legality: "NO_BALL", boundary: "FOUR", freeHitNext: true })).toBe(
      "Elio Valethorne to Nave Elmford, no-ball, four off the bat, five runs in all. Aster Harbour 50 for 1 after 5.1 overs. Free hit next ball.",
    );
    expect(say(start(), { legality: "NO_BALL", bat: 1 })).toBe(
      "Elio Valethorne to Nave Elmford, no-ball, one off the bat, two runs in all. Aster Harbour 47 for 1 after 5.1 overs.",
    );
    expect(say(start(), { legality: "NO_BALL", extraRuns: 2 })).toBe(
      "Elio Valethorne to Nave Elmford, no-ball, three runs in all. Aster Harbour 48 for 1 after 5.1 overs.",
    );
  });

  it("a dead ball", () => {
    expect(say(start(), { legality: "DEAD" })).toBe("Elio Valethorne to Nave Elmford, dead ball. Aster Harbour 45 for 1 after 5.1 overs.");
  });
});

describe("the spoken ball: wickets", () => {
  it("each dismissal the game produces", () => {
    expect(say(start(), { out: "BOWLED" })).toBe(
      "Elio Valethorne to Nave Elmford, out, bowled. Nave Elmford made 22 from 16 balls. Aster Harbour 45 for 2 after 5.2 overs.",
    );
    expect(say(start(), { out: "LBW" })).toBe(
      "Elio Valethorne to Nave Elmford, out, leg before wicket. Nave Elmford made 22 from 16 balls. Aster Harbour 45 for 2 after 5.2 overs.",
    );
    expect(say(start(), { out: "CAUGHT" })).toBe(
      "Elio Valethorne to Nave Elmford, out, caught by Halen Normere. Nave Elmford made 22 from 16 balls. Aster Harbour 45 for 2 after 5.2 overs.",
    );
    expect(say(start(), { out: "CAUGHT", fielder: "ek" })).toBe(
      "Elio Valethorne to Nave Elmford, out, caught behind by Pavan Jorstone. Nave Elmford made 22 from 16 balls. Aster Harbour 45 for 2 after 5.2 overs.",
    );
    expect(say(start(), { out: "CAUGHT", fielder: "e1" })).toBe(
      "Elio Valethorne to Nave Elmford, out, caught and bowled. Nave Elmford made 22 from 16 balls. Aster Harbour 45 for 2 after 5.2 overs.",
    );
    expect(say(start(), { out: "STUMPED" })).toBe(
      "Elio Valethorne to Nave Elmford, out, stumped by Pavan Jorstone. Nave Elmford made 22 from 16 balls. Aster Harbour 45 for 2 after 5.2 overs.",
    );
    expect(say(start(), { out: "HIT_WICKET" })).toBe(
      "Elio Valethorne to Nave Elmford, out, hit wicket. Nave Elmford made 22 from 16 balls. Aster Harbour 45 for 2 after 5.2 overs.",
    );
  });

  it("a run out, of either batter, with the runs completed", () => {
    expect(say(start(), { out: "RUN_OUT", outId: "n2", bat: 1 })).toBe(
      "Elio Valethorne to Nave Elmford, one run, and Ash Kettering is run out by Halen Normere. Ash Kettering made 9 from 8 balls. Aster Harbour 46 for 2 after 5.2 overs.",
    );
    expect(say(start(), { out: "RUN_OUT" })).toBe(
      "Elio Valethorne to Nave Elmford, no run, and Nave Elmford is run out by Halen Normere. Nave Elmford made 22 from 16 balls. Aster Harbour 45 for 2 after 5.2 overs.",
    );
    expect(say(start(), { out: "RUN_OUT", fielder: null })).toContain("and Nave Elmford is run out. Nave Elmford made 22");
  });

  it("stumped off a wide, and a duck", () => {
    expect(say(start(), { legality: "WIDE", out: "STUMPED" })).toBe(
      "Elio Valethorne to Nave Elmford, wide, and Nave Elmford is stumped by Pavan Jorstone. Nave Elmford made 22 from 15 balls. Aster Harbour 46 for 2 after 5.1 overs.",
    );
    expect(say(start({ strikerRuns: 0, strikerBalls: 0 }), { out: "BOWLED" })).toBe(
      "Elio Valethorne to Nave Elmford, out, bowled. Nave Elmford goes for a duck. Aster Harbour 45 for 2 after 5.2 overs.",
    );
  });

  it("words each dismissal on its own", () => {
    expect(howOutText({ kind: "CAUGHT", creditedBowlerId: "e1", fielderId: null }, names, "ek")).toBe("caught");
    expect(howOutText({ kind: "STUMPED", creditedBowlerId: "e1", fielderId: null }, names, "ek")).toBe("stumped");
  });
});

describe("the spoken ball: the over, the innings and the chase", () => {
  it("says the end of an over after its sixth legal ball, and not after a wide", () => {
    expect(say(start({ legalBalls: 35 }), { bat: 1 })).toBe(
      "Elio Valethorne to Nave Elmford, one run. Aster Harbour 46 for 1 after 6 overs. End of over 6.",
    );
    expect(say(start({ legalBalls: 5 }), { bat: 1 })).toBe("Elio Valethorne to Nave Elmford, one run. Aster Harbour 46 for 1 after 1 over. End of over 1.");
    expect(say(start({ legalBalls: 36 }), { legality: "WIDE" })).toBe("Elio Valethorne to Nave Elmford, wide. Aster Harbour 46 for 1 after 6 overs.");
  });

  it("says the end of the innings and the target, all out or at the end of the overs", () => {
    expect(say(start({ runs: 140, wickets: 9, legalBalls: 110 }), { out: "BOWLED" })).toBe(
      "Elio Valethorne to Nave Elmford, out, bowled. Nave Elmford made 22 from 16 balls. Aster Harbour all out for 140 in 18.3 overs. End of the innings. Moonstone Bay need 141 to win.",
    );
    expect(say(start({ runs: 160, legalBalls: 119 }), { bat: 2 })).toBe(
      "Elio Valethorne to Nave Elmford, two runs. Aster Harbour 162 for 1 after 20 overs. End of the innings. Moonstone Bay need 163 to win.",
    );
    // A five-day match does not have a simple target after the first innings.
    expect(say(start({ runs: 300, wickets: 9, legalBalls: 500, allocated: null, format: "RED_BALL" }), { out: "LBW" })).toBe(
      "Elio Valethorne to Nave Elmford, out, leg before wicket. Nave Elmford made 22 from 16 balls. Aster Harbour all out for 300 in 83.3 overs. End of the innings.",
    );
  });

  it("says what a chasing side needs", () => {
    expect(say(start({ inningsIndex: 1, runs: 100, legalBalls: 90, target: 141 }), { boundary: "FOUR" })).toBe(
      "Elio Valethorne to Nave Elmford, four. Moonstone Bay 104 for 1 after 15.1 overs. They need 37 from 29 balls.",
    );
  });

  it("adds the result and leaves out the target when the ball ends the match", () => {
    const before = start({ inningsIndex: 1, runs: 138, legalBalls: 100, target: 141 });
    const after = bowl(before, { boundary: "FOUR" }, "Moonstone Bay won by 9 wickets");
    const result: MatchMoment = { kind: "RESULT", key: "result:m-1", word: "Full time", line: "Moonstone Bay won by 9 wickets", detail: null, playerId: null, teamId: "B", sequence: Number.MAX_SAFE_INTEGER };
    expect(matchAnnouncement(before, after, result, true)).toBe(
      "Elio Valethorne to Nave Elmford, four. Moonstone Bay 142 for 1 after 16.5 overs. Full time. Moonstone Bay won by 9 wickets.",
    );
    // Match moments Off: the ball and the score, no result line (focus goes to the result heading).
    expect(matchAnnouncement(before, after, result, false)).toBe("Elio Valethorne to Nave Elmford, four. Moonstone Bay 142 for 1 after 16.5 overs.");
  });
});

describe("one announcement per moment", () => {
  it("does not repeat a four, six or wicket the sentence already says, but adds a milestone", () => {
    const before = start({ strikerRuns: 46, strikerBalls: 30 });
    const after = bowl(before, { boundary: "FOUR" });
    const settled = settleMoment(momentBaseline(before), after);
    expect(settled.moment?.kind).toBe("FIFTY");
    expect(matchAnnouncement(before, after, settled.moment, true)).toBe(
      "Elio Valethorne to Nave Elmford, four. Aster Harbour 49 for 1 after 5.2 overs. Nave Elmford reaches fifty: 50 from 31 balls.",
    );
    const plainBefore = start();
    const plainAfter = bowl(plainBefore, { boundary: "SIX" });
    const six = settleMoment(momentBaseline(plainBefore), plainAfter).moment;
    expect(six?.kind).toBe("SIX");
    const said = matchAnnouncement(plainBefore, plainAfter, six, true)!;
    expect(said).toBe("Elio Valethorne to Nave Elmford, six. Aster Harbour 51 for 1 after 5.2 overs.");
    expect(said.match(/six/gi)).toHaveLength(1);
    const wicketAfter = bowl(plainBefore, { out: "CAUGHT" });
    const wicket = settleMoment(momentBaseline(plainBefore), wicketAfter).moment;
    expect(wicket?.kind).toBe("WICKET");
    expect(matchAnnouncement(plainBefore, wicketAfter, wicket, true)).toBe(
      "Elio Valethorne to Nave Elmford, out, caught by Halen Normere. Nave Elmford made 22 from 16 balls. Aster Harbour 45 for 2 after 5.2 overs.",
    );
  });

  it("adds a maiden at the end of the over, and a hat-trick", () => {
    const before = start({ legalBalls: 35 });
    const after = bowl(before, {});
    const maiden: MatchMoment = { kind: "MAIDEN", key: "maiden:0:e1:1", word: "Maiden over", line: "Elio Valethorne bowls a maiden over", detail: null, playerId: "e1", teamId: "B", sequence: 1 };
    expect(matchAnnouncement(before, after, maiden, true)).toBe(
      "Elio Valethorne to Nave Elmford, no run. Aster Harbour 45 for 1 after 6 overs. End of over 6. Elio Valethorne bowls a maiden over.",
    );
    const wicketAfter = bowl(start(), { out: "BOWLED" });
    const hatTrick: MatchMoment = { kind: "HAT_TRICK", key: "hat-trick:1", word: "Hat-trick", line: "", detail: null, playerId: "n1", teamId: "A", sequence: 1 };
    expect(matchAnnouncement(start(), wicketAfter, hatTrick, true)).toMatch(/Aster Harbour 45 for 2 after 5\.2 overs\. That is a hat-trick for Elio Valethorne\.$/);
  });

  it("says nothing new when no ball was bowled (a decision, a selection, a plan)", () => {
    const v = start();
    const decided = structuredClone(v) as View;
    (decided as { revision: number }).revision += 1;
    expect(matchAnnouncement(v, decided, null, true)).toBeNull();
    expect(matchAnnouncement(null, bowl(v, {}), null, true)).toBeNull();
  });

  it("a run of balls is announced once when it ends: its moment and the score, or the score alone", () => {
    const first = start({ legalBalls: 30 });
    let after = first;
    for (const ball of [{}, { bat: 1 }, {}, { out: "CAUGHT" as const }, { striker: "n3" }, { striker: "n3", bat: 2 }]) after = bowl(after, ball);
    const settled = settleMoment(momentBaseline(first), after);
    expect(settled.moment?.kind).toBe("WICKET");
    expect(matchAnnouncement(first, after, settled.moment, true)).toBe(
      "Wicket. Nave Elmford c Halen Normere b Elio Valethorne, 23 (19). Aster Harbour 48 for 2 after 6 overs. End of over 6.",
    );
    expect(matchAnnouncement(first, after, settled.moment, false)).toBe("Aster Harbour 48 for 2 after 6 overs. End of over 6.");
    let quiet = start({ legalBalls: 30 });
    for (const ball of [{}, { bat: 1 }, {}]) quiet = bowl(quiet, ball);
    expect(matchAnnouncement(start({ legalBalls: 30 }), quiet, null, true)).toBe("Aster Harbour 46 for 1 after 5.3 overs.");
  });

  it("a run that ends the match says the result alone", () => {
    const first = start({ inningsIndex: 1, runs: 130, legalBalls: 100, target: 141 });
    const ended = bowl(bowl(first, { boundary: "SIX" }), { boundary: "SIX" }, "Moonstone Bay won by 9 wickets");
    const result: MatchMoment = { kind: "RESULT", key: "result:m-1", word: "Full time", line: "Moonstone Bay won by 9 wickets", detail: null, playerId: null, teamId: "B", sequence: Number.MAX_SAFE_INTEGER };
    expect(matchAnnouncement(first, ended, result, true)).toBe("Full time. Moonstone Bay won by 9 wickets.");
  });
});

describe("pieces", () => {
  it("overs and the score on their own", () => {
    expect(oversText(0)).toBe("0");
    expect(oversText(31)).toBe("5.1");
    expect(oversText(36)).toBe("6");
    expect(scoreText(start(), 0, false)).toBe("Aster Harbour 45 for 1 after 5.1 overs.");
    expect(scoreText(start(), 3, false)).toBe("");
  });

  it("the ball text alone has no score", () => {
    const v = start();
    const after = bowl(v, { bat: 1 });
    expect(ballText(v, after, after.fieldPresentation!.latestHighlight!)).toBe("Elio Valethorne to Nave Elmford, one run.");
  });

  it("no en or em dashes in anything said", () => {
    const samples = [say(start(), { boundary: "FOUR", sector: 2 }), say(start(), { out: "RUN_OUT", outId: "n2", bat: 1 }), say(start(), { legality: "NO_BALL", boundary: "SIX", sector: 4, trajectory: "AERIAL" })];
    for (const text of samples) expect(text).not.toMatch(/[\u2013\u2014]/);
  });
});
