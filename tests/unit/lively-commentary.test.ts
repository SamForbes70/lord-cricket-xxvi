/**
 * Lively commentary (docs/pavilion/step13/LIVELY_COMMENTARY.md). The truth tests keep their own scorebook straight from the
 * recorded events, sharing no code with the projector, and hold every number and name an exchange states against it.
 */
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import type { CommentaryEntry, DeliveryRecorded, Format } from "@lcxxvi/contracts";
import { projectMatchCommentary, type CommittedCommentarySourceEvent } from "@lcxxvi/projections";
import {
  COLOUR_POOL, SPEAKERS, SPOKEN_POOL, alike, continueLivelyCommentary, lineKey, projectLivelyCommentary, renderColourLine, shortNames, type ColourExchange,
} from "@lcxxvi/projections/colour";
import { QUIRK_LINES } from "../../packages/projections/src/colour/pool-quirks.js";
import { sameJokes } from "../../packages/projections/src/colour/variety.js";
import { contextFor, feedFor, playMatch, type PlayedMatch } from "../helpers/lively-matches.js";

// LCXXVI_LIVELY_MATCHES="100,40,20" reads more matches of each format than the everyday run does.
const more = process.env.LCXXVI_LIVELY_MATCHES?.split(",").map(Number);
// Reached by a path the type check does not follow: the tools project has no JSX setting (club-art.test.ts does the same).
const panelModule = "../../apps/web/src/match/CommentaryPanel.js";
const { CommentaryPanel } = await import(/* @vite-ignore */ panelModule) as { CommentaryPanel: ComponentType<Record<string, unknown>> };

const PLAN: [Format, number][] = [["T20", more?.[0] ?? 24], ["ODI", more?.[1] ?? 6], ["RED_BALL", more?.[2] ?? 3]];
// Matches that once stopped the talk altogether: a bye just after two quick wickets left it nothing to choose from.
const ONCE_BROKEN: [Format, number][] = [["T20", 46], ["ODI", 9]];
interface Told { match: PlayedMatch; feed: CommentaryEntry[]; talk: ReadonlyMap<number, ColourExchange> }
const told: Told[] = [];
/** The same matches with the voices on, for a listener who heard all the ones before them: other lines, held to the same truth. */
const aloud: Told[] = [];
beforeAll(async () => {
  const indexes = (format: Format, count: number) => [...Array(count).keys(), ...ONCE_BROKEN.filter(([f, i]) => f === format && i >= count).map(([, i]) => i)];
  for (const [format, count] of PLAN) {
   const heard = new Map<string, number>();
   for (const i of indexes(format, count)) {
    await new Promise((next) => setImmediate(next)); // Lets the test worker report in: a long unbroken stretch fails the run.
    const match = playMatch(format, i);
    const feed = feedFor(match);
    told.push({ match, feed, talk: projectLivelyCommentary(feed, contextFor(match)) });
    const talk = projectLivelyCommentary(feed, { ...contextFor(match), spoken: true, heard });
    aloud.push({ match, feed, talk });
    for (const x of talk.values()) heard.set(x.lineKey, i + 1);
   }
  }
}, 600_000);

const poolText = [...new Set([...Object.values(COLOUR_POOL).flat(), ...Object.values(SPOKEN_POOL).flat().map(({ line }) => line)])];
/** The exchanges about the quirks of single players, which no match uses yet. */
const quirkLines = Object.entries(QUIRK_LINES).flatMap(([name, { lines }]) => lines.trim().split("\n").map((line) => ({ name, line })));
const everyLine = [...poolText, ...quirkLines.map(({ line }) => line)];
const lineById = new Map([...Object.entries(COLOUR_POOL).flatMap(([kind, lines]) => lines.map((line, i): [string, string] => [`${kind}.${i}`, line])), ...Object.values(SPOKEN_POOL).flat().map(({ id, line }): [string, string] => [id, line])]);
const speechText = (x: ColourExchange) => x.speeches.map((s) => s.text).join(" ");

// ---- an independent scorebook ----

interface Bat { runs: number; balls: number }
interface Bowl { runs: number; wickets: number; last: boolean[] }
interface Book {
  index: number; team: string; target: number | null; runs: number; wickets: number; legal: number;
  bat: Map<string, Bat>; bowl: Map<string, Bowl>; deliveries: DeliveryRecorded[]; totals: number[]; order: string[];
}
const runsOf = (d: DeliveryRecorded) => d.batRuns + d.extras.wides + d.extras.noBalls + d.extras.byes + d.extras.legByes + d.extras.penalties;
function lastWhere(balls: readonly DeliveryRecorded[], test: (b: DeliveryRecorded) => boolean): number {
  for (let i = balls.length - 1; i >= 0; i -= 1) if (test(balls[i]!)) return i;
  return -1;
}
const oneDecimal = (n: number) => (Math.round(n * 10 + 1e-9) / 10).toFixed(1);

/** What the scorebook knows when a line is said, for the claims a line makes in words. */
interface Moment {
  format: Format; book: Book; ball: DeliveryRecorded | null;
  /** The balls of the over just bowled or in progress. */
  over: DeliveryRecorded[];
  /** Balls the innings may have, runs still wanted, balls still to come, runs an over still wanted. */
  allocation: number | null; need: number | null; left: number | null; asking: number | null;
  /** The umpire changed or doubted the decision on this ball. */
  doubted: boolean;
}
const hits = (balls: readonly DeliveryRecorded[]) => balls.filter((b) => b.boundary !== "NONE").length;
const sinceHit = (b: Book) => b.deliveries.slice(lastWhere(b.deliveries, (x) => x.boundary !== "NONE") + 1).filter((x) => x.legalBall).length;
/**
 * Things a line says in words that the scorebook can settle, wherever the line is used. Each has to find itself used at least
 * once in the pool, so a claim that is reworded away does not leave a dead check behind.
 */
const CLAIMS: [string, RegExp, (m: Moment) => boolean][] = [
  ["there has been a boundary", /since the last boundary|without a boundary|since one of those went to the rope|forgotten what a boundary/i, (m) => hits(m.book.deliveries) > 0],
  ["there has been no boundary", /not one boundary yet|not a single four|first boundary of the innings|haven't hit the fence once|no boundaries at all|nobody's reached the fence/i, (m) => hits(m.book.deliveries) === 0],
  ["no boundary for a long while", /no boundary for a long while|rope must be lonely|rope's starting to take it personally/i, (m) => sinceHit(m.book) >= 18],
  ["the chase is comfortable", /cruising|comfortable|second gear|easy chase|in their pocket|looks? relaxed out there|cheese sandwich of a chase/i, (m) => m.asking !== null && m.asking <= 5.5 && m.book.wickets <= 5],
  ["plenty of wickets left", /plenty of wickets/i, (m) => m.book.wickets <= 5],
  ["wickets are short", /nearly out of (?:batters|wickets)|not many wickets left|bottom of the order, with a match|who's left to bat|not many batters|somebody left to make them/i, (m) => m.book.wickets >= 7],
  ["the chase is all but lost", /need a miracle|has got away from them|sums have stopped being sums|is there still a way/i, (m) => m.asking !== null && m.asking >= 15],
  ["the chase can still be won", /can they still do it|nobody's told them that they can't|big ask/i, (m) => m.asking !== null && m.asking < 20 && m.left! * 6 >= m.need!],
  ["the last innings of a five-day match", /fourth.innings|last innings of the match|the last innings, dot/i, (m) => m.format === "RED_BALL" && m.book.index === 3],
  ["it is a chase in the shorter game", /second time round|time for the chase|second half! here's|honest half of a match|nice thing about batting second/i, (m) => m.format !== "RED_BALL" && m.book.index === 1],
  ["half way", /halfway house|that's the first half|bat or bowl now/i, (m) => m.format !== "RED_BALL" && m.book.index === 0],
  ["the powerplay is over", /powerplay (?:done|finished|is over|ended)|end of the (?:first )?powerplay|powerplay's (?:done|up|over)|restrictions are off|that's the powerplay\b|now the powerplay's done|powerplay's (?:gone|finished)|one powerplay,/i, (m) => m.book.legal === (m.format === "T20" ? 36 : 60)],
  ["nothing off the over", /no runs from the over|nothing at all, dot|maiden over|a clean sheet, hospital|nought off it|six up, six down|not one run, dot|scored absolutely nothing/i, (m) => m.over.every((b) => runsOf(b) === 0)],
  ["next to nothing off the over", /next to nothing off that|barely a ripple|they've barely moved|hardly a dent|miser's over|hardly left them a crust|hardly troubled the scorers|they got the odd run|blood out of a stone/i, (m) => m.over.reduce((n, b) => n + runsOf(b), 0) <= 3],
  ["a dear over", /that one got away from the bowler|costly\.|turned the tap on|run out of hands to count|worn a bowler down|on the bowler's bill/i, (m) => m.over.reduce((n, b) => n + runsOf(b), 0) >= 9],
  ["a wicket without much damage", /not much damage|no harm done to the figures|keep it tight, hand the ball back/i, (m) => m.over.some((b) => b.dismissal) && m.over.reduce((n, b) => n + runsOf(b), 0) <= 8],
  ["a wicket and a lot of runs", /a wicket and a pile of runs|wicket for all those runs|expensive, but there's a wicket|a wicket and they got the bill/i, (m) => m.over.some((b) => b.dismissal) && m.over.reduce((n, b) => n + runsOf(b), 0) > 8],
  ["three boundaries in the over", /three to the rope already/i, (m) => hits(m.over) >= 3],
  ["two boundaries in a row", /back to back!|two on the trot to the rope|two in a row to the boundary|two in two hits|two of those running/i, (m) => hits(m.book.deliveries.slice(-2)) === 2],
  ["out first ball", /out first ball|gone first ball|^first ball\./i, (m) => m.ball?.dismissal != null && m.book.bat.get(m.ball.dismissal.playerId)!.balls === 1],
  ["the umpire had no doubt", /plumb!|up goes the finger|umpire says out|finger's up|that's the finger|umpire has made the tea/i, (m) => m.ball?.dismissal?.kind === "LBW" && !m.doubted],
  ["there was doubt", /some doubt about it|nobody could call that one straightforward|after all that!/i, (m) => m.ball?.dismissal?.kind === "LBW" && m.doubted],
  ["the last batters", /borrowed gloves|most of the good ones have gone|not got much batting left/i, (m) => m.book.wickets >= 7],
  ["ten wickets", /all out|no more batters|and that's ten|that's the tenth|that's all ten/i, (m) => m.book.wickets === 10],
  ["the last over of the match", /one over left|last over(?: of the match)?\.|the last over of the match/i, (m) => m.left === 6],
  ["the last ball of the match", /one ball left|last ball!|last ball of the match|very last ball/i, (m) => m.left === 1],
  ["the closing overs", /late on now|closing stages/i, (m) => m.allocation !== null && m.book.legal >= m.allocation * 0.75],
  ["three or five for the bowler", /three wickets now for this bowler|that's another one! they've got three|that's the fifth|five! the whole side/i, (m) => m.ball !== null && m.book.bowl.get(m.ball.bowlerId)!.wickets >= 3],
  ["it came off the edge", /come off the edge|off the edge, and|took the edge|edged, and caught|edged it, and it stuck|found the edge!/i, (m) => m.ball?.trajectory === "EDGE"],
  ["two wickets in two balls", /two in two! everybody hold|that's two in two\.|two down and the next one in your hand|that's a pair of them, and/i, (m) => m.book.deliveries.filter((b) => b.bowlerId === m.ball?.bowlerId).slice(-2).every((b) => b.dismissal?.creditedBowlerId === b.bowlerId)],
  ["it was in the air", /in the air, and safely held|went up like a pigeon/i, (m) => m.ball?.trajectory === "AERIAL"],
];
const claimsMade = new Map<string, number>();

/** What each slot must say just after event `at`, from the events alone. */
function check({ match, feed, talk }: Told): number {
  const short = shortNames(Object.values(match.names));
  const name = (id: string) => short(match.names[id]!);
  const allocation = match.format === "T20" ? 120 : match.format === "ODI" ? 300 : null;
  const books: Book[] = [];
  let checked = 0, reviewed: string | null = null;
  // An unusual moment can take an over from an innings.
  let limits: readonly (number | undefined)[] = [];
  const limitOf = (index: number): number => limits[index] ?? allocation!;
  const rank = (rows: [string, number, number][]) => rows.sort((a, b) => b[1] - a[1] || a[2] - b[2] || (a[0] < b[0] ? -1 : 1))[0];

  for (const [at, event] of match.events.entries()) {
    const payload = event.payload as Record<string, unknown>;
    // A five-day match has a start event for its first innings only. Its later ones start where the next ball's own
    // innings number says so, and the side batting is the striker's side in the setup.
    const ahead = match.format === "RED_BALL" && books.length > 0 && event.type === "BATTER_SELECTED"
      ? (match.events.slice(at).find((e) => e.type === "DELIVERY_RECORDED")?.payload as { event: DeliveryRecorded } | undefined)?.event : undefined;
    const before = books.at(-1);
    const starts = event.type === "INNINGS_STARTED" ? payload.battingTeamId as string
      : ahead && ahead.inningsIndex === books.length ? match.sideOf[payload.playerId as string]! : null;
    if (starts !== null) {
      const index = books.length, team = starts;
      let target: number | null = null;
      if (allocation !== null && index === 1) target = books[0]!.runs + 1;
      if (allocation === null && index === 3) {
        const own = books.filter((b) => b.team === team).reduce((n, b) => n + b.runs, 0), other = books.filter((b) => b.team !== team).reduce((n, b) => n + b.runs, 0);
        target = other - own >= 0 ? other - own + 1 : null;
      }
      books.push({ index, team, target, runs: 0, wickets: 0, legal: 0, bat: new Map(), bowl: new Map(), deliveries: [], totals: [], order: [] });
    }
    // The remark that closes an innings comes with the next one's first opener.
    const book = talk.get(event.sequence)?.kind === "break.red" ? before : books.at(-1);
    let d: DeliveryRecorded | null = null;
    if (event.type === "DELIVERY_RECORDED" && book) {
      d = payload.event as DeliveryRecorded;
      book.deliveries.push(d);
      book.runs += runsOf(d);
      book.totals.push(book.runs);
      if (d.legalBall) book.legal += 1;
      const bat = book.bat.get(d.strikerId) ?? { runs: 0, balls: 0 };
      bat.runs += d.batRuns;
      if (d.countsAsBallFaced) bat.balls += 1;
      book.bat.set(d.strikerId, bat);
      if (!book.bat.has(d.nonStrikerId)) book.bat.set(d.nonStrikerId, { runs: 0, balls: 0 });
      const bowl = book.bowl.get(d.bowlerId) ?? { runs: 0, wickets: 0, last: [] };
      bowl.runs += d.batRuns + d.extras.wides + d.extras.noBalls;
      const took = d.dismissal?.creditedBowlerId === d.bowlerId;
      if (took) bowl.wickets += 1;
      bowl.last.push(took);
      book.bowl.set(d.bowlerId, bowl);
      if (d.dismissal) book.wickets += 1;
    }
    const told = feed.find((e) => e.sequence === event.sequence && e.eventType === "REVIEW_DECIDED")?.factSlots.find((f) => f.slot === "told")?.value;
    if (told !== undefined) reviewed = told;
    if (event.type === "MOMENT_OCCURRED" && payload.ballLimits) limits = payload.ballLimits as number[];
    const doubted = d !== null && reviewed !== null && reviewed !== "passed" && reviewed !== "lost";
    if (d !== null) reviewed = null;
    const x = talk.get(event.sequence);
    if (!x) continue;
    checked += 1;
    const text = speechText(x);
    const f = x.facts;
    const where = `${match.matchId} #${event.sequence} ${x.kind}: ${text}`;

    // ---- every slot against the scorebook ----
    const expected: Record<string, string | number | null | undefined> = {};
    let overNow: DeliveryRecorded[] = [];
    const teamName = (id: string) => match.teamNames[id]!;
    if (book) {
      const other = match.teamIds.find((id) => id !== book.team)!;
      const all = book.deliveries, last = all.at(-1);
      // The over just bowled, or the one in progress: back to the ball that completed the over before.
      let from = 0, legal = 0;
      const overStart = d === null || !d.legalBall || book.legal % 6 !== 0 ? Math.floor((event.type === "OVER_COMPLETED" ? book.legal - 1 : book.legal) / 6) * 6 : book.legal - 6;
      while (from < all.length && legal < overStart) { if (all[from]!.legalBall) legal += 1; from += 1; }
      const over = all.slice(from);
      overNow = over;
      const boundaryAt = lastWhere(all, (b) => b.boundary !== "NONE");
      const wicketAt = lastWhere(all.slice(0, d?.dismissal ? -1 : undefined), (b) => b.dismissal !== null);
      const top = rank([...book.bat].filter(([, b]) => b.runs > 0).map(([id, b]) => [id, b.runs, b.balls]));
      const best = rank([...book.bowl].filter(([, b]) => b.wickets > 0).map(([id, b]) => [id, b.wickets, b.runs]));
      const need = book.target === null ? null : book.target - book.runs, left = allocation === null ? null : allocation - book.legal;
      Object.assign(expected, {
        team: teamName(book.team), opp: teamName(other), runs: book.runs, wkts: book.wickets, left: 10 - book.wickets, score: `${book.runs}/${book.wickets}`,
        target: book.target, need, ballsLeft: left, rrr: need !== null && left ? oneDecimal((need * 6) / left) : null, crr: book.legal ? oneDecimal((book.runs * 6) / book.legal) : null,
        overs: book.legal % 6 === 0 ? book.legal / 6 : null,
        topBat: top && name(top[0]), topRuns: top?.[1], topBalls: top?.[2], bestBowl: best && name(best[0]), bestW: best?.[1], bestR: best?.[2],
        overR: over.reduce((n, b) => n + runsOf(b), 0), overW: over.filter((b) => b.dismissal).length, overB: over.filter((b) => b.boundary !== "NONE").length,
        stand: all.slice(wicketAt + 1).reduce((n, b) => n + runsOf(b), 0), dry: all.slice(boundaryAt + 1).filter((b) => b.legalBall).length,
      });
      if (last) {
        const bat = book.bat.get(last.strikerId)!, bowl = book.bowl.get(last.bowlerId)!;
        const dotsBack = [...all].reverse().findIndex((b) => runsOf(b) > 0);
        Object.assign(expected, {
          bat: name(last.strikerId), batRuns: bat.runs, batBalls: bat.balls, bowl: name(last.bowlerId), bowlW: bowl.wickets, bowlR: bowl.runs,
          dots: (dotsBack === -1 ? all : all.slice(all.length - dotsBack)).filter((b) => b.legalBall).length,
        });
        // Naming the bowler for an over's runs and wickets needs all of them to be that bowler's.
        if (x.kind.startsWith("over.") && x.kind !== "over.carnage" && "bowl" in f) {
          expect(new Set(over.map((b) => b.bowlerId)).size, where).toBe(1);
          expect(over.reduce((n, b) => n + b.batRuns + b.extras.wides + b.extras.noBalls, 0), where).toBe(expected.overR);
          expect(over.filter((b) => b.dismissal?.creditedBowlerId === b.bowlerId).length, where).toBe(expected.overW);
        }
        if (last.dismissal) {
          const out = book.bat.get(last.dismissal.playerId)!;
          Object.assign(expected, { out: name(last.dismissal.playerId), outRuns: out.runs, outBalls: out.balls, field: last.dismissal.fielderId && name(last.dismissal.fielderId) });
        }
        if ("colW" in f || "colR" in f || "colB" in f || x.kind === "wk.collapse") {
          // Working back from this ball: the balls, wickets and runs of the collapse, whichever of them the line states.
          const falls = all.map((b, i) => (b.dismissal ? i : -1)).filter((i) => i >= 0).slice(-Number(f.colW ?? 0));
          if (f.colW) {
            const start = falls[0]!;
            expect(falls.length, where).toBe(Number(f.colW));
            expect(falls.length, where).toBeGreaterThanOrEqual(3);
            expected.colW = falls.length;
            expected.colR = book.runs - (book.totals[start - 1] ?? 0);
            expected.colB = Math.max(1, all.slice(start).filter((b) => b.legalBall).length);
            expect(Number(expected.colB), where).toBeLessThanOrEqual(match.format === "RED_BALL" ? 36 : 24);
          }
        }
      }
    }
    if (event.type === "TEAMS_CONFIRMED") Object.assign(expected, { team: teamName(match.teamIds[0]), opp: teamName(match.teamIds[1]) });
    if (event.type === "TOSS_RESOLVED") expected.tossWin = teamName(payload.winnerId as string);
    if (event.type === "BATTER_SELECTED") expected.newBat = name(payload.playerId as string);
    if (event.type === "BOWLER_SELECTED") {
      expected.newBowl = name(payload.playerId as string);
      if (x.kind === "bowl.new") expect(book!.bowl.has(payload.playerId as string), where).toBe(false);
    }
    if (event.type === "RAIN_DELAY") expected.mins = Math.round((payload.seconds as number) / 60);
    const signsOff = x.kind.startsWith("end.");
    if (event.type === "MATCH_COMPLETED" || signsOff) {
      expect(at, where).toBe(match.events.length - 1);
      const result = (payload.result ?? match.result) as { kind: string; winnerTeamId?: string; marginType?: string; marginRuns?: number; marginWickets?: number };
      const margin = result.marginType === "WICKETS" ? result.marginWickets! : result.marginRuns ?? 0;
      expect(result, where).toEqual(match.result);
      const top = rank(books.flatMap((b) => [...b.bat].filter(([, r]) => r.runs > 0).map(([id, r]): [string, number, number] => [id, r.runs, r.balls])));
      const best = rank(books.flatMap((b) => [...b.bowl].filter(([, r]) => r.wickets > 0).map(([id, r]): [string, number, number] => [id, r.wickets, r.runs])));
      Object.assign(expected, {
        winner: result.winnerTeamId && teamName(result.winnerTeamId), margin, marginText: `${margin} ${result.marginType === "WICKETS" ? "wicket" : "run"}${margin === 1 ? "" : "s"}`,
        mBat: top && name(top[0]), mRuns: top?.[1], mBowl: best && name(best[0]), mW: best?.[1], mR: best?.[2],
      });
      expect(x.kind.startsWith(result.kind === "WIN" ? "end." : result.kind === "TIE" ? "end.tie" : result.kind === "DRAW" ? "end.draw" : "end.none"), where).toBe(true);
      if (x.kind === "end.innings") expect(result.marginType, where).not.toMatch(/^(RUNS|WICKETS)$/);
    }
    for (const [slot, value] of Object.entries(f)) {
      if (slot === "wrongRuns") {
        // The blooper: the wrong score is never the right one, and the right one follows at once.
        expect(Number(value), where).not.toBe(book!.runs);
        expect(x.speeches[1]!.text, where).toContain(String(book!.runs));
        continue;
      }
      expect(value, `${slot} in ${where}`).toBe(String(expected[slot]));
    }

    // ---- nothing said that is not a slot: no other figure, and nobody else's name ----
    const allowed = Object.values(f).join(" ");
    for (const figure of text.match(/\d+(?:\.\d+)?/g) ?? []) expect(allowed.match(/\d+(?:\.\d+)?/g) ?? [], where).toContain(figure);
    const rest = Object.values(f).sort((a, b) => b.length - a.length).reduce((s, value) => s.replaceAll(value, "#"), text);
    for (const [id, full] of Object.entries(match.names))
      for (const part of [full, short(full)]) expect(rest.includes(part), `${id} in ${where}`).toBe(false);

    // ---- what the words claim, against the scorebook ----
    if (book && !/^(?:tale|joke|wise|slip|banter|horrie|saga|box|yarn\.(?!if)|end|umps|review|moment|fixname|fixscore)/.test(x.kind)) {
      const need = book.target === null ? null : book.target - book.runs, left = allocation === null ? null : limitOf(book.index) - book.legal;
      const now: Moment = { format: match.format, book, ball: d, over: overNow, allocation: allocation && limitOf(book.index), need, left, asking: need !== null && left ? (need * 6) / left : null, doubted };
      for (const [claim, words, holds] of CLAIMS) if (words.test(text)) {
        claimsMade.set(claim, (claimsMade.get(claim) ?? 0) + 1);
        expect(holds(now), `"${claim}" in ${where}`).toBe(true);
      }
      const asking = now.asking, overRuns = overNow.reduce((n, b) => n + runsOf(b), 0);
      const credited = overNow.filter((b) => b.dismissal?.creditedBowlerId === b.bowlerId).length;
      const when: Record<string, boolean> = {
        "chase.gone": asking !== null && asking >= (match.format === "T20" ? 20 : 15), "chase.thin": book.wickets >= 7 && need! > 0, "chase.easy": book.wickets <= 5 && asking !== null && asking <= 5.5,
        "chase.mid": book.wickets <= 6, "chase.steep": asking !== null && asking >= 9 && asking < 20, "over.chase": asking !== null && asking >= 3 && asking < 15 && book.wickets < 9,
        "drought.none": hits(book.deliveries) === 0, drought: hits(book.deliveries) > 0, death: left !== null && (need === null || need * 6 > 7 * left),
        "over.wicket": credited > 0 && overRuns <= 8, "over.dear": credited > 0 && overRuns > 8, "over.low": overRuns >= 1 && overRuns <= 3, "over.mid": overRuns >= 4 && overRuns <= 8,
        "over.high": overRuns >= 9 && overRuns <= 14, "over.huge": overRuns >= 15, "over.any": book.wickets < 10 && (need === null || need > 0),
        "open.chase": match.format !== "RED_BALL" && book.index === 1, "open.fourth": match.format === "RED_BALL" && book.index === 3, "open.first": book.index === 0, "open.red": match.format === "RED_BALL" && book.index > 0 && book.target === null,
        "chase.red": match.format === "RED_BALL" && book.target !== null, "bowl.new": book.legal > 0, "wk.lbw.close": doubted, "wk.lbw": !doubted,
        "six.drop": d?.boundary === "SIX" && d.fieldOutcome === "DROP", "freehit.big": d !== null && d.boundary !== "NONE", "freehit.dot": d !== null && runsOf(d) === 0,
        "break.big": match.format !== "RED_BALL" && book.index === 0, "break.mid": match.format !== "RED_BALL" && book.index === 0, "break.small": match.format !== "RED_BALL" && book.index === 0,
      };
      if (x.kind in when) expect(when[x.kind], where).toBe(true);
    }

    // ---- each section only when it is true ----
    if (d) {
      const kind = d.dismissal?.kind, credited = book!.bowl.get(d.bowlerId)!.last, bat = book!.bat.get(d.strikerId)!;
      const outRow = d.dismissal ? book!.bat.get(d.dismissal.playerId)! : null;
      const rules: Record<string, boolean> = {
        "wk.bowled": kind === "BOWLED", "wk.lbw": kind === "LBW", "wk.stumped": kind === "STUMPED", "wk.runout": kind === "RUN_OUT", "wk.hit": kind === "HIT_WICKET",
        "wk.caught": kind === "CAUGHT", "wk.caught.edge": kind === "CAUGHT" && d.trajectory === "EDGE", "wk.cb": kind === "CAUGHT" && d.dismissal?.fielderId === d.bowlerId,
        "wk.any": credited.at(-1) === true, "wk.golden": outRow?.runs === 0 && outRow.balls === 1, "wk.diamond": outRow?.runs === 0 && outRow.balls === 0 && kind === "RUN_OUT",
        "wk.duck": outRow?.runs === 0 && outRow.balls > 1, "wk.big": (outRow?.runs ?? 0) >= 50, "wk.last": book!.wickets === 10, "wk.tail": book!.wickets >= 7 && book!.wickets < 10,
        "wk.hattrick": credited.slice(-3).every(Boolean) && credited.length >= 3, "wk.hatball": credited.slice(-2).every(Boolean) && credited.at(-3) !== true && book!.wickets < 10,
        "wk.fivefor": book!.bowl.get(d.bowlerId)!.wickets === 5, "wk.threefor": book!.bowl.get(d.bowlerId)!.wickets === 3,
        hatmiss: credited.at(-1) === false && credited.at(-2) === true && credited.at(-3) === true, drop: d.fieldOutcome === "DROP", misfield: d.fieldOutcome === "MISS",
        wide: d.legality === "WIDE", noball: d.legality === "NO_BALL", six: d.boundary === "SIX", four: d.boundary === "FOUR", "four.edge": d.boundary === "FOUR" && d.trajectory === "EDGE",
        "six.run": d.boundary !== "NONE" && book!.deliveries.at(-2)?.boundary !== "NONE" && book!.deliveries.at(-2)?.strikerId === d.strikerId,
        one: runsOf(d) === 1 && d.batRuns === 1, two: d.batRuns === 2, three: d.batRuns === 3, dot: runsOf(d) === 0, "dot.miss": runsOf(d) === 0 && d.trajectory === null,
        dots: runsOf(d) === 0, byes: d.extras.byes + d.extras.legByes > 0 && d.batRuns === 0, fifty: bat.runs >= 50 && bat.runs - d.batRuns < 50, hundred: bat.runs >= 100 && bat.runs - d.batRuns < 100,
        ninety: bat.runs >= 90 && bat.runs < 99, ninetynine: bat.runs === 99, fortynine: bat.runs === 49, "win.hit": book!.target !== null && book!.runs >= book!.target,
      };
      if (x.kind in rules) expect(rules[x.kind], where).toBe(true);
      if (!x.kind.startsWith("wk.") && !signsOff) expect(d.dismissal, `a wicket must be talked about: ${where}`).toBeNull();
      if (x.kind.startsWith("tense") || x.kind.startsWith("chase.")) expect(book!.target !== null && book!.runs < book!.target && book!.wickets < 10, where).toBe(true);
      // A line that looks ahead to the next ball names the batter only if the runs left that batter on strike.
      if (/^(?:between|fixname|tense)/.test(x.kind) && "bat" in f) expect(runsOf(d) % 2, where).toBe(0);
      if (x.kind === "wk.caught.air") expect([kind, d.trajectory], where).toEqual(["CAUGHT", "AERIAL"]);
      if (x.kind === "tense.last") expect(allocation! - book!.legal, where).toBe(1);
    }
    if (x.kind === "over.final") expect(allocation! - book!.legal, where).toBe(6);
    if (x.kind === "over.maiden") expect(expected.overR, where).toBe(0);
    if (x.kind === "sum.powerplay") expect(book!.legal, where).toBe(36);
    if (x.kind === "sum.powerplay.od") expect(book!.legal, where).toBe(60);
  }
  return checked;
}

describe("lively commentary: the truth", () => {
  it("states nothing about a match that its recorded events do not back up", () => {
    let checked = 0;
    for (const t of told) checked += check(t);
    expect(checked).toBeGreaterThan(3500);
  }, 300_000);

  it("holds with the voices on too, for a listener who has heard every match before", () => {
    let checked = 0;
    for (const t of aloud) checked += check(t);
    expect(checked).toBeGreaterThan(3500);
  }, 300_000);

  it("checks claims that lines really make", () => {
    for (const [claim, words] of CLAIMS) expect(poolText.some((line) => words.test(renderColourLine(line, {}).map((x) => x.text).join(" ")) || words.test(line)), claim).toBe(true);
    expect(claimsMade.size).toBeGreaterThan(CLAIMS.length * 0.6);
  });

  it("talks about every wicket, and never lets the chatter have that ball", () => {
    for (const { match, talk } of told) {
      const wickets = match.events.filter((e) => e.type === "DELIVERY_RECORDED" && (e.payload as { event: DeliveryRecorded }).event.dismissal);
      const spoken = wickets.filter((e) => talk.get(e.sequence)?.weight === "MOMENT");
      expect(spoken.length / Math.max(1, wickets.length)).toBeGreaterThan(match.format === "RED_BALL" ? 0.85 : 0.97);
    }
  });

  it("sums up the powerplay, every fifth over and each innings, and signs off at the end", () => {
    for (const { match, feed, talk } of told) {
      const kinds = [...talk.values()].map((x) => x.kind);
      expect(kinds.filter((k) => k === "welcome")).toHaveLength(1);
      // A five-day draw on time has no entry of its own, so its sign-off sits on the last ball (or the over that ended).
      const drawn = match.format === "RED_BALL" && match.result.kind === "DRAW";
      if (drawn) expect(talk.get(feed.at(-1)!.sequence)?.kind, match.matchId).toBe("end.draw");
      else expect(talk.get(feed.at(-1)!.sequence)?.kind, match.matchId).toMatch(/^end\./);
      if (match.format === "T20") {
        const innings = match.events.filter((e) => e.type === "INNINGS_STARTED").length;
        const overs = match.events.filter((e) => e.type === "OVER_COMPLETED").length;
        expect(kinds.filter((k) => k.startsWith("sum.")).length).toBeGreaterThanOrEqual(Math.floor(overs / 5) - innings);
        expect(kinds.some((k) => k.startsWith("break."))).toBe(true);
      }
    }
  });
});

// ---- hand-made balls for the edges a simulated match may not reach ----

type Ball = Partial<DeliveryRecorded> & { runs?: number; out?: DeliveryRecorded["dismissal"] };
const people = { s: "Ava Marsh", n: "Bea Marsh", b: "Cal Rowe", k: "Dee Lunt", x: "Eli Pike" };
function ball({ runs = 0, out = null, ...rest }: Ball): DeliveryRecorded {
  return {
    type: "DELIVERY_RECORDED", inningsIndex: 0, deliveryIndex: 0, strikerId: "s", nonStrikerId: "n", bowlerId: "b", legality: "LEGAL", legalBall: true, countsAsBallFaced: true,
    batRuns: runs, extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalties: 0 }, completedRuns: runs, boundary: "NONE", dismissal: out, endsAfter: { north: "s", south: "n" },
    shotSector: 2, trajectory: "GROUND", executedLength: "GOOD", fieldOutcome: "NONE", elapsedSeconds: 30, freeHitNext: false, ...rest,
  };
}
const bowled = (playerId: string): DeliveryRecorded["dismissal"] => ({ kind: "BOWLED", playerId, creditedBowlerId: "b", fielderId: null, wicketEnd: "NORTH" });
function story(first: Ball[], second: Ball[] | null = null, key = "edge", format: Format = "T20") {
  const events: CommittedCommentarySourceEvent[] = [];
  const add = (type: string, payload: unknown) => events.push({ sequence: events.length + 1, type, payload, eventHash: `h${events.length}` });
  add("TEAMS_CONFIRMED", {});
  const innings = (balls: Ball[], index: number, team: string) => {
    add("INNINGS_STARTED", { inningsIndex: index, battingTeamId: team });
    let legal = 0;
    for (const b of balls) {
      const event = ball({ ...b, inningsIndex: index });
      add("DELIVERY_RECORDED", { event });
      if (event.legalBall && (legal += 1) % 6 === 0 && format !== "RED_BALL") add("OVER_COMPLETED", { bowlerId: event.bowlerId });
    }
  };
  innings(first, 0, "h");
  if (second) {
    add("INNINGS_COMPLETED", { inningsIndex: 0 });
    innings(second, 1, "a");
  }
  const feed = projectMatchCommentary({ format, events, playerNames: people, teamNames: { h: "Home", a: "Away" }, teamIds: ["h", "a"], presentationKey: key }).entries;
  return { feed, talk: projectLivelyCommentary(feed, { format, matchKey: key, playerNames: Object.values(people) }) };
}
const keys = Array.from({ length: 60 }, (_, i) => `edge-${i}`);
const wide: Ball = { legality: "WIDE", legalBall: false, countsAsBallFaced: false, extras: { wides: 1, noBalls: 0, byes: 0, legByes: 0, penalties: 0 }, trajectory: null, shotSector: null };

describe("lively commentary: the edges", () => {
  it("uses the full name of players who share a surname", () => {
    const short = shortNames(Object.values(people));
    expect(short("Ava Marsh")).toBe("Ava Marsh");
    expect(short("Cal Rowe")).toBe("Rowe");
    expect(shortNames(["Rilan Jorfield 1", "Tom Hill", "Hill Barton"])("Rilan Jorfield 1")).toBe("Rilan Jorfield 1");
    expect(shortNames(["Tom Hill", "Hill Barton"])("Tom Hill")).toBe("Tom Hill");
    let named = 0;
    for (const key of [...keys, ...["more", "again", "still"].flatMap((word) => keys.map((k) => `${k}-${word}`))]) for (const x of story([{ runs: 6, boundary: "SIX", trajectory: "AERIAL" }], null, key).talk.values()) {
      if (x.facts.bat) named += 1;
      expect(speechText(x).replaceAll("Ava Marsh", "")).not.toContain("Marsh");
    }
    expect(named).toBeGreaterThan(5);
  });

  it("calls a hat-trick ball and a hat-trick, and does not carry the streak over another ball", () => {
    const two: Ball[] = [{ out: bowled("s") }, { strikerId: "x", out: bowled("x") }];
    for (const key of keys.slice(0, 20)) {
      const kinds = (balls: Ball[]) => [...story(balls, null, key).talk.values()].map((x) => x.kind);
      expect(kinds([...two])).toContain("wk.hatball");
      expect(kinds([...two, { strikerId: "k", out: bowled("k") }])).toContain("wk.hattrick");
      expect(kinds([...two, { strikerId: "k" }])).toContain("hatmiss");
      expect(kinds([...two, { strikerId: "k", ...wide }, { strikerId: "k", out: bowled("k") }])).not.toContain("wk.hattrick");
      // Two in two to end an over: the next ball is somebody else's, so nobody is told to wait for it.
      expect(kinds([{ }, { }, { }, { }, ...two])).not.toContain("wk.hatball");
    }
  });

  it("says one run and one ball, not one runs, down to the last ball of a chase", () => {
    // Home make 5 from an over; Away need 6 and get 5 from 119 balls, then face the last ball.
    const first: Ball[] = [{ runs: 1 }, { runs: 1 }, { runs: 1 }, { runs: 1 }, { runs: 1 }, {}];
    const second: Ball[] = [...Array.from({ length: 114 }, () => ({})), ...Array.from({ length: 5 }, () => ({ runs: 1 }))];
    const said: string[] = [];
    for (const key of keys) {
      const { feed, talk } = story(first, second, key);
      const last = talk.get(feed.at(-1)!.sequence)!;
      expect(last.kind).toMatch(/^tense/);
      expect(last.facts.need ?? "1").toBe("1");
      // The yarns have figures of their own, always written the same way.
      for (const x of talk.values()) if (!x.kind.startsWith("yarn.")) said.push(speechText(x));
      // The last ball passes with no run: a tie, and no more sums.
      const done = story(first, [...second, {}], key);
      const over = done.feed.at(-1)!;
      expect(over.eventType).toBe("OVER_COMPLETED");
      expect(done.talk.has(over.sequence)).toBe(false);
    }
    const all = said.join("\n");
    expect(all).not.toMatch(/\b(?:1|one) (?:runs|balls|wickets|overs|minutes)\b/i);
    expect(all).not.toMatch(/\b(?:\d\d+|0|two|three|four|five|six|seven|eight|nine) (?:run|ball|wicket)\b(?! (?:chase|spread|out|draught))/i);
    expect(all).not.toMatch(/undefined|null|NaN|\{|\}/);
  });

  it("puts a small number in words before its noun or at the start of a sentence, and leaves the rest as figures", () => {
    const said = (line: string, facts: Record<string, number>) => renderColourLine(line, facts)[0]!.text;
    expect(said("D: {need#run} from {ballsLeft}. {need} it is.", { need: 1, ballsLeft: 4 })).toBe("One run from 4. One it is.");
    expect(said("D: Just {need#run}.", { need: 12 })).toBe("Just 12 runs.");
    expect(said("D: {n#wicket}!", { n: 0 })).toBe("No wickets!");
  });

  it("ends with nobody left when the last wicket falls", () => {
    const outs: Ball[] = Array.from({ length: 10 }, (_, i) => [{ runs: 1 }, { out: bowled("s"), strikerId: "s" }, { runs: i % 2 }]).flat().slice(0, 29);
    const { feed, talk } = story(outs);
    expect(talk.get(feed.at(-1)!.sequence)?.kind).toBe("wk.last");
  });
});

// ---- five-day matches, whose feed has no entry for a later innings or for the result ----

const HOME = { h1: "Ann Hale", h2: "Ben Holt", h3: "Cy Hume" }, AWAY = { a1: "Di Archer", a2: "Ed Amble", a3: "Flo Ashby" };
/** Each innings: the side, its scoring balls, and how it ends. */
function fiveDay(first: "h" | "a", innings: { side: "h" | "a"; runs: number[]; end: "OUT" | "DECLARED" | "OPEN" }[], key: string, followOn = false) {
  const events: CommittedCommentarySourceEvent[] = [];
  const add = (type: string, payload: unknown) => events.push({ sequence: events.length + 1, type, payload, eventHash: `h${events.length}` });
  add("TEAMS_CONFIRMED", {});
  innings.forEach(({ side, runs, end }, inningsIndex) => {
    const [s, n] = side === "h" ? ["h1", "h2"] : ["a1", "a2"], b = side === "h" ? "a3" : "h3";
    if (inningsIndex === 0) add("INNINGS_STARTED", { inningsIndex, battingTeamId: first });
    if (inningsIndex === 2 && followOn) add("FOLLOW_ON_CHOSEN", { enforced: true });
    add("BATTER_SELECTED", { playerId: s });
    add("BATTER_SELECTED", { playerId: n });
    const bowl = (over: Partial<DeliveryRecorded>) => add("DELIVERY_RECORDED", { event: { ...ball({}), strikerId: s, nonStrikerId: n, bowlerId: b, inningsIndex, ...over } });
    for (const r of runs) bowl({ batRuns: r });
    if (end === "OUT") for (let w = 0; w < 10; w += 1) bowl({ dismissal: { kind: "BOWLED", playerId: s!, creditedBowlerId: b, fielderId: null, wicketEnd: "NORTH" } });
    if (end === "DECLARED") add("DECLARED", { inningsIndex });
  });
  const feed = projectMatchCommentary({ format: "RED_BALL", events, playerNames: { ...HOME, ...AWAY }, teamNames: { h: "Home", a: "Away" }, teamIds: ["h", "a"], presentationKey: key }).entries;
  const talk = projectLivelyCommentary(feed, { format: "RED_BALL", matchKey: key, playerNames: Object.values({ ...HOME, ...AWAY }) });
  return { talk, end: talk.get(feed.at(-1)!.sequence), said: [...talk.values()] };
}
const six = [6, 6, 6], out = "OUT" as const;

describe("lively commentary: five-day innings and results", () => {
  it("names the right side in every innings, whoever bats first, and the right target", () => {
    for (const key of keys.slice(0, 20)) {
      const { said } = fiveDay("a", [{ side: "a", runs: [6, 6, 6], end: out }, { side: "h", runs: [6], end: out }, { side: "a", runs: [4, 4], end: out }, { side: "h", runs: [1], end: "OPEN" }], key);
      const opens = said.filter((x) => x.kind.startsWith("open."));
      expect(opens.map((x) => x.kind)).toEqual(["open.first", "open.red", "open.red", "open.fourth"]);
      expect(opens.map((x) => x.facts.team ?? "-").every((team, i) => team === "-" || team === ["Away", "Home", "Away", "Home"][i])).toBe(true);
      expect(opens[3]!.facts.target).toBe("21"); // 18 and 8, less 6, and one more
      const breaks = said.filter((x) => x.kind === "break.red").map((x) => x.facts.score);
      expect(breaks).toEqual(["18/10", "6/10", "8/10"]);
    }
  });

  it("signs off with the right winner and margin: runs, wickets, an innings, and a tie", () => {
    for (const key of keys.slice(0, 20)) {
      const byRuns = fiveDay("h", [{ side: "h", runs: six, end: out }, { side: "a", runs: six, end: out }, { side: "h", runs: [6, 4], end: out }, { side: "a", runs: [1, 2], end: out }], key).end!;
      expect([byRuns.kind, byRuns.facts.winner]).toEqual(["end.runs", "Home"]);
      expect(byRuns.facts.margin).toBe("7");
      const byWickets = fiveDay("h", [{ side: "h", runs: [6], end: out }, { side: "a", runs: [6], end: out }, { side: "h", runs: [2], end: out }, { side: "a", runs: [2, 1], end: "OPEN" }], key).end!;
      expect(byWickets.kind).toBe("end.wkts.big");
      expect(byWickets.facts).toMatchObject({ winner: "Away", margin: "10" });
      const innings = fiveDay("h", [{ side: "h", runs: [6, 6, 6, 6], end: "DECLARED" }, { side: "a", runs: [6], end: out }, { side: "a", runs: [6, 1], end: out }], key, true).end!;
      expect(innings.kind).toBe("end.innings");
      expect(innings.facts).toMatchObject({ winner: "Home", margin: "11" });
      const tie = fiveDay("h", [{ side: "h", runs: [6], end: out }, { side: "a", runs: [4], end: out }, { side: "h", runs: [1], end: out }, { side: "a", runs: [3], end: out }], key).end!;
      expect(tie.kind).toBe("end.tie");
    }
  });

  it("claims no result before there is one", () => {
    // The side following on is out level or ahead: the match goes on, and the other side bats again.
    const { end } = fiveDay("h", [{ side: "h", runs: [6, 6], end: out }, { side: "a", runs: [4], end: out }, { side: "a", runs: [6, 2], end: out }], "level", true);
    expect(end!.kind).toBe("wk.last");
    const chase = fiveDay("h", [{ side: "h", runs: [6], end: out }, { side: "a", runs: [4], end: out }, { side: "h", runs: [1], end: "DECLARED" }, { side: "a", runs: [2], end: "OPEN" }], "short");
    expect(chase.said.some((x) => x.kind.startsWith("end."))).toBe(false);
  });
});

// ---- the same every time ----

describe("lively commentary: a five-day match drawn on time", () => {
  it("signs off on the last entry once the recorded result says so, and changes nothing before it", () => {
    const { match, feed } = told.find((x) => x.match.format === "RED_BALL")!;
    const cut = feed.slice(0, feed.map((e) => e.eventType).lastIndexOf("DELIVERY_RECORDED") - 20);
    const playing = contextFor(match), over = { ...playing, drawn: true };
    const before = projectLivelyCommentary(cut, playing), after = projectLivelyCommentary(cut, over);
    const last = cut.at(-1)!.sequence;
    expect(before.get(last)?.kind).not.toBe("end.draw");
    expect(after.get(last)?.kind).toBe("end.draw");
    const others = (talk: ReadonlyMap<number, ColourExchange>) => [...talk].filter(([sequence]) => sequence !== last);
    expect(others(after)).toEqual(others(before));
    // The way the match screen gets there: the ball first, the result with it or after it, then the same again.
    let live = continueLivelyCommentary(null, cut, playing);
    for (let n = 0; n < 2; n += 1) {
      live = continueLivelyCommentary(live, cut, over);
      expect([...live.exchanges]).toEqual([...after]);
    }
    // Loading another match afterwards starts clean.
    expect([...continueLivelyCommentary(live, cut.slice(0, 50), playing).exchanges]).toEqual([...projectLivelyCommentary(cut.slice(0, 50), playing)]);
  });
});

describe("lively commentary: determinism", () => {
  it("reads the same whenever it is read, in one go or a ball at a time", () => {
    for (const { match, feed, talk } of [told[0]!, told.find((t) => t.match.format === "ODI")!, told.at(-1)!]) {
      expect([...projectLivelyCommentary(feed, contextFor(match))]).toEqual([...talk]);
      let live = continueLivelyCommentary(null, feed.slice(0, 1), contextFor(match));
      const first = live;
      for (let i = 1; i <= feed.length; i += 1 + (i % 5)) live = continueLivelyCommentary(live, feed.slice(0, i), contextFor(match));
      live = continueLivelyCommentary(live, feed, contextFor(match));
      expect(live).toBe(first);
      expect([...live.exchanges]).toEqual([...talk]);
    }
  });

  it("knows nothing of what comes next: cutting the match short changes no exchange already given", () => {
    const { match, feed, talk } = told[3]!;
    for (let cut = 5; cut < feed.length; cut += 11) {
      const sofar = projectLivelyCommentary(feed.slice(0, cut), contextFor(match));
      const upTo = feed[cut - 1]!.sequence;
      expect([...sofar]).toEqual([...talk].filter(([sequence]) => sequence <= upTo));
    }
  });

  it("starts again for a different match, a different name or a shorter feed", () => {
    const { match, feed } = told[0]!;
    const context = contextFor(match);
    const live = continueLivelyCommentary(null, feed, context);
    expect(continueLivelyCommentary(live, feed, { ...context, matchKey: "another" })).not.toBe(live);
    expect(continueLivelyCommentary(live, feed.slice(0, 40), context).consumed).toBe(40);
    expect(continueLivelyCommentary(live, feed, { ...context, playerNames: ["Someone Else"] })).not.toBe(live);
  });

  it("uses no random number and no clock", () => {
    const dir = "packages/projections/src/colour";
    for (const file of [...readdirSync(dir).map((f) => `${dir}/${f}`), "apps/web/src/match/CommentaryPanel.tsx", "apps/web/src/match/lively-talk.ts", "apps/web/src/match/commentary-style.ts"])
      expect(readFileSync(file, "utf8"), file).not.toMatch(/Math\.random|Date\.now|new Date\(|performance\.now|crypto\.|localeCompare/);
  });
});

describe("lively commentary: how often, and how often again", () => {
  it("speaks about every two to four balls in limited overs and leaves more room in a five-day match", () => {
    for (const [format] of PLAN) {
      const some = told.filter((t) => t.match.format === format);
      const balls = some.reduce((n, t) => n + t.feed.filter((e) => e.eventType === "DELIVERY_RECORDED").length, 0);
      const perExchange = balls / some.reduce((n, t) => n + t.talk.size, 0);
      expect(perExchange, format).toBeGreaterThan(format === "RED_BALL" ? 3 : 1.9);
      expect(perExchange, format).toBeLessThan(format === "RED_BALL" ? 5 : 4);
    }
  });

  it("repeats no line in a T20 or a one-day match, hardly any in a five-day one, and no tale or gag ever", () => {
    for (const { match, talk } of [...told, ...aloud]) {
      const ids = [...talk.values()].map((x) => x.lineId);
      const repeats = ids.length - new Set(ids).size;
      // Five days can use up a section; its lines may then come round again after 240 balls.
      if (match.format === "RED_BALL") expect(repeats / ids.length).toBeLessThan(0.05);
      else expect(repeats, match.matchId).toBe(0);
      const tales = ids.filter((id) => /^(?:saga|tale|joke|wise|slip|banter|horrie)\b/.test(id));
      expect(new Set(tales).size).toBe(tales.length);
    }
  });

  it("tells the same joke once in a T20 or a one-day match", () => {
    for (const { match, talk } of [...told, ...aloud].filter((t) => t.match.format !== "RED_BALL")) {
      const lines = [...talk.values()].map((x) => lineById.get(x.lineId)!);
      lines.forEach((line, i) => lines.slice(i + 1).forEach((other) => expect(alike(line, other), `${match.matchId}: ${line} // ${other}`).toBe(false)));
    }
  });

  it("knows two lines with the same joke in them, whichever is asked about first", () => {
    const a = COLOUR_POOL["bat.new"]!.find((line) => /you've bought it/.test(line))!, b = SPOKEN_POOL["bat.new"]!.find(({ line }) => /you've bought it/.test(line))!.line;
    expect([alike(a, b), alike(b, a)]).toEqual([true, true]);
    expect(alike(a, COLOUR_POOL.toss![0]!)).toBe(false);
  });

  it("gives every line a name of its own to be remembered by", () => {
    expect(new Set(poolText.map(lineKey)).size).toBe(poolText.length);
    for (const { talk } of told) for (const x of talk.values()) expect(x.lineKey).toBe(lineKey(lineById.get(x.lineId)!));
  });

  it("tells a listener who has heard other matches something else, always the same something else", () => {
    const { match, feed, talk } = told[0]!, context = contextFor(match);
    const heard = new Map([...talk.values()].map((x) => [x.lineKey, 1]));
    const again = projectLivelyCommentary(feed, { ...context, heard });
    expect([...projectLivelyCommentary(feed, { ...context, heard: new Map(heard) })]).toEqual([...again]);
    expect([...projectLivelyCommentary(feed, { ...context, heard: new Map() })]).toEqual([...talk]);
    const same = [...again.values()].filter((x) => heard.has(x.lineKey)).length;
    expect(same / again.size).toBeLessThan(0.1);
    // A ball at a time, or cut short, the words are the same as in one go.
    let live = continueLivelyCommentary(null, feed.slice(0, 1), { ...context, heard });
    for (let i = 1; i <= feed.length; i += 7) live = continueLivelyCommentary(live, feed.slice(0, i), { ...context, heard });
    for (const [sequence, x] of live.exchanges) expect(again.get(sequence)).toEqual(x);
    // Another memory is another talk.
    expect(continueLivelyCommentary(live, feed, { ...context, heard: new Map() })).not.toBe(live);
  });

  it("takes the line unheard for longest when all of a section has been heard", () => {
    const { match, feed } = told[0]!, context = contextFor(match);
    const all = new Map(poolText.map((line) => [lineKey(line), 9]));
    const long = SPOKEN_POOL.welcome!.find(({ line }) => !poolText.some((other) => alike(line, other)))!;
    all.set(lineKey(long.line), 3);
    expect([...projectLivelyCommentary(feed, { ...context, spoken: true, heard: all }).values()].find((x) => x.kind === "welcome")!.lineId).toBe(long.id);
  });

  it("shares few lines with the match before", () => {
    const t20 = told.filter((t) => t.match.format === "T20").map((t) => new Set([...t.talk.values()].map((x) => x.lineId)));
    const shares = t20.slice(1).map((ids, i) => [...ids].filter((id) => t20[i]!.has(id)).length / ids.size);
    expect(shares.reduce((a, b) => a + b, 0) / shares.length).toBeLessThan(0.22);
  });

  it("tells each running gag in order", () => {
    for (const { talk } of told) {
      const next = new Map<string, number>();
      for (const x of talk.values()) if (x.kind.startsWith("saga.")) {
        const chapter = Number(x.lineId.split(".").at(-1));
        expect(chapter).toBe(next.get(x.kind) ?? 0);
        next.set(x.kind, chapter + 1);
      }
    }
  });
});

describe("lively commentary: the lines", () => {
  it("has three exchanges for each quirk, about that player and no other, kept out of every match for now", () => {
    const names = Object.keys(QUIRK_LINES);
    expect(names).toHaveLength(13);
    for (const name of names) expect(quirkLines.filter((x) => x.name === name), name).toHaveLength(3);
    for (const { name, line } of quirkLines) {
      expect(names.filter((other) => line.includes(other))).toEqual([name]);
      // The player is always called by name, never by a pronoun; "he" is allowed to nobody here.
      expect(line).not.toMatch(/\b(?:he|him|his|she|her|hers)\b/i);
      expect(poolText).not.toContain(line);
      expect(line).not.toContain("{");
    }
    // None shares its joke with a line already in use, or with another of these.
    const same = sameJokes(everyLine);
    expect(quirkLines.map(({ line }) => [line, (same.get(line) ?? []).filter((other) => !quirkLines.some((x) => x.line === other && x.name === quirkLines.find((y) => y.line === line)!.name))]).filter(([, others]) => others!.length > 0)).toEqual([]);
  });

  it("has at least 600 different exchanges, each well formed", () => {
    const written = [...Object.values(COLOUR_POOL).flat(), ...Object.values(SPOKEN_POOL).flat().filter(({ id }) => /\.[smp]\d+$/.test(id)).map(({ line }) => line)];
    expect(new Set(written).size).toBe(written.length);
    expect(poolText.length).toBeGreaterThanOrEqual(600);
    for (const line of everyLine) {
      expect(line).toMatch(/^[DBH]: \S/);
      const parts = line.split(" | ");
      expect(parts.length, line).toBeLessThanOrEqual(5);
      for (const part of parts) expect(part, line).toMatch(/^[DBH]: \S.*[.!?"]$/);
      expect(line.length, line).toBeLessThanOrEqual(420);
      // A figure may only come from the match; the commentators' own numbers are in words.
      expect(line.replace(/\{[^}]*\}/g, ""), line).not.toMatch(/\d/);
    }
  });

  it("has no en or em dashes, curly quotes or characters off a plain keyboard", () => {
    for (const line of everyLine) expect(line).toMatch(/^[\x20-\x7e]+$/);
  });

  it("spells the Australian way", () => {
    for (const line of everyLine) expect(line).not.toMatch(/\b(?:(?:color|favor|honor|humor|neighbor|center|gray|realize|apologize|organize|recognize|jewelry|defense)\w*|moms?)\b/i);
  });

  it("keeps off the subjects it must keep off", () => {
    const off = new RegExp(`\\b(?:${[
      // swearing and slurs
      "damn\\w*", "bloody", "bugger\\w*", "hell", "crap\\w*", "arse\\w*", "ass", "bastard\\w*", "shit\\w*", "fuck\\w*", "piss\\w*", "sod", "sodding", "bollocks", "wank\\w*", "tosser", "twat", "slut\\w*", "whore\\w*", "poof\\w*",
      // the sexual or explicit
      "sex\\w*", "nude\\w*", "naked", "breast\\w*", "boob\\w*", "bum", "willy", "penis", "erect\\w*", "orgasm\\w*", "randy", "horny", "shag\\w*", "stripper\\w*",
      // race, nationality and religion
      "god", "jesus", "christ\\w*", "allah", "muslim\\w*", "jew\\w*", "hindu\\w*", "sikh\\w*", "pope", "priest\\w*", "vicar\\w*", "church\\w*", "pray\\w*", "heaven", "saint\\w*", "native\\w*", "aborig\\w*", "foreign\\w*", "immigrant\\w*",
      "pom", "poms", "pommie\\w*", "kiwi\\w*", "yank\\w*", "indian\\w*", "english\\w*", "pakistan\\w*", "african\\w*", "asian\\w*", "irish", "scottish", "welsh", "french\\w*", "german\\w*",
      // gender, sexuality, disability and body size
      "gay\\w*", "lesbian\\w*", "trans", "queer\\w*", "girly", "sissy", "ladylike", "spinster\\w*", "retard\\w*", "spaz\\w*", "cripple\\w*", "lame", "blind", "deaf", "dumb", "mad", "insane", "psycho\\w*", "fat", "fatty", "obese", "skinny", "chubby", "tubby", "lard\\w*",
      // tragedy
      "suicid\\w*", "murder(?:ed|er|ers)", "kill\\w*", "cancer\\w*", "bomb\\w*", "terror\\w*", "war", "funeral\\w*", "died", "dead(?! (?:pan|bat))", "earthquake\\w*", "massacre\\w*", "slaughter\\w*", "drown\\w*",
    ].join("|")})\\b`, "i");
    const allowed = new Set(["Oh that's stone dead.", "Best finger in cricket, that one. I used to send it a card at Christmas.", "Never mind. Two in two's still a very good story, and it'll be three by Christmas."]);
    for (const line of everyLine) for (const part of line.split(" | ")) {
      if (allowed.has(part.slice(3))) continue;
      expect(part).not.toMatch(off);
    }
  });

  it("borrows no famous commentator's signature phrase", () => {
    const signature = /corridor of uncertainty|ball of the century|remember the name|tracer bullet|oh,? i say|dear old thing|leg over|stick of rhubarb|cut the (?:atmosphere|tension|air)|goodnight,? charlie|say good ?night|absolute scenes|marvellous|super ?cat|rubbish, that|got (?:him|'im),? yes|he'll be disappointed|into the confectionery|like a rolls.royce/i;
    for (const line of everyLine) expect(line).not.toMatch(signature);
  });

  it("never calls a player he or she", () => {
    const player = /\{(?:bat|bowl|out|field|newBat|newBowl|topBat|bestBowl|mBat|mBowl)\b/;
    // In these the "he" is Barney, as the line itself makes plain.
    const barney = [/He's on my foot/, /He would, too/, /He's a parenting expert/, /There he goes/, /It was better than his/, /my nephew, and he's a gate/, /Checking in on Barney/];
    for (const line of poolText) for (const part of line.split(" | ")) {
      if (!player.test(part) || barney.some((b) => b.test(part))) continue;
      expect(part).not.toMatch(/\b(?:he|she|him|his|her|hers|himself|herself)\b/i);
    }
  });
});

describe("Classic is today's commentary", () => {
  it.each(CLASSIC_FEEDS())("the %s feed is byte for byte the feed from before the lively commentary", (format, index, sha) => {
    const { feed } = told.filter((t) => t.match.format === format)[index]!;
    expect(createHash("sha256").update(JSON.stringify(feed)).digest("hex")).toBe(sha);
  });

  it("the projector leaves the feed's entries exactly as it found them", () => {
    const { match } = told[1]!;
    const feed = feedFor(match), before = JSON.stringify(feed);
    projectLivelyCommentary(feed, contextFor(match));
    expect(JSON.stringify(feed)).toBe(before);
  });

  it("the panel in the Classic style draws the same page as before, in every mode", () => {
    const { match, feed } = told[2]!;
    const page = (["full", "detailed", "brief", "off"] as const).map((mode) => renderToStaticMarkup(createElement(CommentaryPanel, {
      entries: feed, mode, style: "classic", format: match.format, matchKey: match.matchId, names: match.names,
      windowSize: 150, showAll: false, onToggleShowAll: () => undefined, onInspect: () => undefined,
    }))).join("\n");
    expect(createHash("sha256").update(page).digest("hex")).toBe(CLASSIC_PANEL_SHA256);
  });

  it("names three speakers a screen reader can tell apart", () => {
    expect(new Set(Object.values(SPEAKERS).map((s) => s.name)).size).toBe(3);
  });
});

/** SHA-256 of JSON.stringify(feed), measured at d489767 (before this change) by `feedFor(playMatch(format, index))`.
 * The five-day one was measured again when the feed's sides, targets and batting positions from the second innings on were
 * put right (five-day-feed-sides.test.ts); every five-day match that reaches a second innings changed then, and no T20 or
 * one-day match did. */
function CLASSIC_FEEDS(): [Format, number, string][] {
  return [["T20", 0, "149282d7b4a6505c0a650db413e52da4ea5e12031468109bc4d553723a2fb71b"], ["T20", 7, "d79387cf5d325a18e9e9cc760a47d566640b6a0675ea3c1d6f4abd9a5e18d1ed"], ["ODI", 0, "bbb2396a77bc13f39596f782a17539e3fdf9ff0ebd832ac2b9e8a3abed29e23c"], ["RED_BALL", 0, "3f68ec86487da061b71a0d93ee525ed1e9a2a29c4158b47f45a2fc0f9a292374"]];
}
/** SHA-256 of the panel's markup for T20 match 2 in all four modes, measured on d489767's CommentaryPanel. */
const CLASSIC_PANEL_SHA256 = "d498120fa79d5d36549e80f88ce1712b371b4021715a10c6018cb8af435d388c";
