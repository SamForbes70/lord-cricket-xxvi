/**
 * Lively commentary: the colour layer (docs/pavilion/step13/LIVELY_COMMENTARY.md). Pure and display only.
 *
 * It reads the finished commentary feed, entry by entry, and gives some entries an exchange between the commentators.
 * It never changes an entry. Everything said about the match is worked out here from the facts each entry already
 * carries (its fact slots, tags and template family); a line whose facts are missing is not used. An exchange depends
 * only on its own entry and earlier ones, so it cannot give away a ball that is not on the screen, and a line already
 * shown never changes. Lines are chosen by hashing the match's public identity and the entry's digest.
 */
import type { CommentaryEntry, Format } from "@lcxxvi/contracts";
import { fnv1a32 } from "../commentary-phrases.js";
import { OFFTRACK_LINES, SAGAS } from "./pool-offtrack.js";
import { RUN_LINES } from "./pool-runs.js";
import { REVIEW_LINES } from "./pool-reviews.js";
import { SPOKEN_LINES } from "./pool-spoken.js";
import { STORY_LINES } from "./pool-story.js";
import { WICKET_LINES } from "./pool-wickets.js";

export type Speaker = "DOT" | "BARNEY" | "HORRIE";
export const SPEAKERS: Readonly<Record<Speaker, { name: string; about: string }>> = {
  DOT: { name: "Dot", about: "Dot Hathersedge, former champion bowler" },
  BARNEY: { name: "Barney", about: "Barney Trundlewick, former captain and big hitter" },
  HORRIE: { name: "Horrie", about: "Horrie Puddifoot, groundsman and occasional guest" },
};

export interface ColourSpeech {
  readonly speaker: Speaker;
  readonly text: string;
}
/** MOMENT: something big has just happened. SUMMARY: where the match stands. CHAT: everything else. */
export type ColourWeight = "MOMENT" | "SUMMARY" | "CHAT";
export interface ColourExchange {
  readonly sequence: number;
  /** The section of the pool the line came from ("wk.bowled"); a saga chapter is "saga.<name>". */
  readonly kind: string;
  readonly lineId: string;
  readonly weight: ColourWeight;
  readonly speeches: readonly ColourSpeech[];
  /** Every match fact the exchange states, by slot, for checking against the record. */
  readonly facts: Readonly<Record<string, string>>;
}
export interface ColourContext {
  readonly format: Format;
  /** Public identity of the match (its id); the same match always reads the same. */
  readonly matchKey: string;
  /** The names of everyone in the match, so a surname two players share is never used alone. */
  readonly playerNames: readonly string[];
  /** The recorded result, once the match is over, when it is a five-day draw on time: the feed has no entry for one. */
  readonly drawn?: boolean;
  /** The commentators are heard as well: lines with no name or figure in them come first, because those are recorded. */
  readonly spoken?: boolean;
}

type Facts = Record<string, string | number | null>;
const CODE: Readonly<Record<string, Speaker>> = { D: "DOT", B: "BARNEY", H: "HORRIE" };

/** Every line by section, as written. */
export const COLOUR_POOL: Readonly<Record<string, readonly string[]>> = Object.fromEntries(
  [
    ...Object.entries({ ...WICKET_LINES, ...RUN_LINES, ...STORY_LINES, ...OFFTRACK_LINES, ...REVIEW_LINES }),
    ...Object.entries(SAGAS).map(([name, lines]) => [`saga.${name}`, lines] as const),
  ].map(([kind, lines]) => [kind, lines.trim().split("\n")]),
);
/** The lines that are the same every time, so they can be recorded: those above without a slot, and those written to be heard. */
export const SPOKEN_POOL: Readonly<Record<string, readonly { id: string; line: string }[]>> = Object.fromEntries(
  Object.entries(COLOUR_POOL).map(([kind, lines]) => [kind, [
    ...lines.map((line, index) => ({ id: `${kind}.${index}`, line })).filter(({ line }) => !line.includes("{")),
    ...((SPOKEN_LINES as Readonly<Record<string, string>>)[kind] ?? "").trim().split("\n").filter(Boolean).map((line, index) => ({ id: `${kind}.s${index}`, line })),
  ]]),
);
const READ_POOL: typeof SPOKEN_POOL = Object.fromEntries(Object.entries(COLOUR_POOL).map(([kind, lines]) => [kind, lines.map((line, index) => ({ id: `${kind}.${index}`, line }))]));
const SAGA_NAMES = Object.keys(SAGAS);

const SLOT = /\{(\w+)(?:#(\w+))?\}/g;
const slotNames = new Map<string, readonly string[]>();
function slotsOf(line: string): readonly string[] {
  let names = slotNames.get(line);
  if (!names) {
    names = [...line.matchAll(SLOT)].map((m) => m[1]!);
    slotNames.set(line, names);
  }
  return names;
}

const SMALL = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"] as const;
/** Fills a line's slots. `{need#run}` gives "one run" or "16 runs". */
export function renderColourLine(line: string, facts: Facts): ColourSpeech[] {
  return line.split(" | ").map((part) => {
    const said = part.slice(3);
    return {
      speaker: CODE[part[0]!]!,
      text: said.replace(SLOT, (_, slot: string, noun: string | undefined, at: number) => {
        const value = String(facts[slot]);
        // A small number is a word before its noun ("three wickets") and at the start of a sentence ("Six off it").
        const starts = at === 0 || /[.!?] $/.test(said.slice(0, at));
        const word = (noun || starts) && value.length === 1 ? SMALL[Number(value)] ?? value : value;
        const shown = starts ? word.charAt(0).toUpperCase() + word.slice(1) : word;
        return noun ? `${shown} ${noun}${value === "1" ? "" : "s"}` : shown;
      }),
    };
  });
}

/** The name of a speech's recording. scripts/voices/pack.ts checks that no two share one. */
export const voiceKey = (speech: ColourSpeech): string => fnv1a32(`${speech.speaker}:${speech.text}`).toString(36);

/** Surnames for everyone whose surname is theirs alone in this match; the full name for anyone else. */
export function shortNames(names: readonly string[]): (name: string) => string {
  const surname = (name: string): string | null => {
    const parts = name.trim().split(/\s+/);
    return parts.length === 2 && parts[1]!.length > 1 ? parts[1]! : null;
  };
  const count = new Map<string, number>();
  for (const name of names) {
    for (const part of new Set(name.trim().split(/\s+/))) count.set(part, (count.get(part) ?? 0) + 1);
  }
  return (name) => {
    const short = surname(name);
    return short && count.get(short) === 1 ? short : name;
  };
}

interface Chase { need: number; ballsLeft: number | null; facts: Facts }
interface Batter { id: string; name: string; runs: number; balls: number }
interface Bowler { id: string; name: string; legal: number; runs: number; wickets: number; streak: number }
interface Innings {
  index: number;
  /** Null only when nobody in a third innings has been seen on either side: a line that names the team is then left out. */
  team: string | null;
  declared: boolean;
  opp: string | null;
  target: number | null;
  runs: number;
  wickets: number;
  legal: number;
  batters: Map<string, Batter>;
  bowlers: Map<string, Bowler>;
  standRuns: number;
  dots: number;
  dry: number;
  overRuns: number;
  overWickets: number;
  overConceded: number;
  overCredited: number;
  overBoundaries: number;
  overBowlers: Set<string>;
  lastBoundaryBatter: string | null;
  /** Score and legal balls just before each wicket ball. */
  falls: { runs: number; legal: number }[];
  collapseAt: number;
}

const idFrom = (entry: CommentaryEntry, slot: string): string | null => {
  const ref = entry.factSlots.find((f) => f.slot === slot)?.sourceRef;
  return ref ? ref.slice(ref.indexOf(".") + 1) : null;
};
const slotOf = (entry: CommentaryEntry, slot: string): string | null =>
  entry.factSlots.find((f) => f.slot === slot)?.value ?? null;
const rate = (runs: number, balls: number): string => (Math.round((runs * 60) / balls) / 10).toFixed(1);
const better = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

function topBatter(batters: Iterable<Batter>): Batter | null {
  let best: Batter | null = null;
  for (const b of batters)
    if (b.runs > 0 && (!best || b.runs > best.runs || (b.runs === best.runs && (b.balls < best.balls || (b.balls === best.balls && better(b.id, best.id) < 0))))) best = b;
  return best;
}
function bestBowler(bowlers: Iterable<Bowler>): Bowler | null {
  let best: Bowler | null = null;
  for (const b of bowlers)
    if (b.wickets > 0 && (!best || b.wickets > best.wickets || (b.wickets === best.wickets && (b.runs < best.runs || (b.runs === best.runs && better(b.id, best.id) < 0))))) best = b;
  return best;
}
/** A plausible slip for the blooper lines, always corrected in the same breath: digits swapped, or ten too many. */
function misread(runs: number): number {
  const swapped = Number([...String(runs)].reverse().join(""));
  return runs >= 10 && swapped !== runs && swapped >= 10 ? swapped : runs + 10;
}

/** How the ball came off the bat, from the detailed text's bracketed facts; null when there was no bat on it. */
function offTheBat(entry: CommentaryEntry): string | null {
  const facts = /\[([^\]]*)\]/.exec(entry.detailed)?.[1] ?? "";
  return /along the turf|in the air|off the edge/.exec(facts)?.[0] ?? null;
}
const DROPPED = /(?:Dropped! .+ is given a life\.|Put down! A chance goes begging|A catch goes down.*, and .+ survives\.)/;
const MISFIELDED = /(?:A misfield.* helps them on their way\.|Fumbled.*, but no run\.)/;
const ALLOCATION: Readonly<Record<Format, number | null>> = { T20: 120, ODI: 300, RED_BALL: null };
/** Quiet balls between exchanges: a choice of gaps, by format. */
const GAPS: Readonly<Record<Format, readonly number[]>> = { T20: [3, 3, 4, 4], ODI: [3, 3, 4, 4], RED_BALL: [4, 5, 6, 7] };
/** Balls between chapters of the running gags, and how many gags a match follows. */
const SAGA_GAP: Readonly<Record<Format, number>> = { T20: 13, ODI: 16, RED_BALL: 34 };
const SAGA_COUNT: Readonly<Record<Format, number>> = { T20: 3, ODI: 6, RED_BALL: SAGA_NAMES.length };
/** Sections that may come round again once every line has been used, longest unused first. Tales and gags never do. */
const MAY_REPEAT = /^(?:wk\.|over\.|sum\.|chase\.|tense|bat\.|bowl\.|open\.|break\.|drop|dots)/;
const REPEAT_AFTER_BALLS = 240;

export class LivelyCommentary {
  readonly context: ColourContext;
  readonly #format: Format;
  readonly #key: string;
  readonly #short: (name: string) => string;
  readonly #used = new Map<string, number>();
  readonly #exchanges = new Map<number, ColourExchange>();
  readonly #sagas: { name: string; next: number }[];
  #teams: [string, string] | null = null;
  #innings: Innings | null = null;
  /** ADR 052: both innings' balls once a moment has said so. */
  #ballLimits: readonly number[] = [];
  /** The completed innings of a five-day match, and which side each player has been seen on. */
  #closed: { team: string | null; runs: number }[] = [];
  readonly #sides = new Map<string, string>();
  readonly #sharedNames: ReadonlySet<string>;
  #matchBat: Batter | null = null;
  #matchBowl: Bowler | null = null;
  #balls = 0;
  #sinceTalk = 0;
  /** Whether anything has been said since the last ball was bowled, that ball included. */
  #said = false;
  /** A five-day innings after the first has one opener named and the other to come. */
  #opening = false;
  #sinceWicket = 99;
  #sinceSaga = 0;
  #sagaTurn = 0;
  #gap = 2;
  #entry: CommentaryEntry | null = null;
  #consumed = 0;
  #signedOff = false;

  constructor(context: ColourContext) {
    this.context = context;
    this.#format = context.format;
    this.#key = `lcxxvi-colour:${context.format}:${context.matchKey}`;
    this.#short = shortNames(context.playerNames);
    this.#sharedNames = new Set(context.playerNames.filter((name, at) => context.playerNames.indexOf(name) !== at));
    this.#sagas = SAGA_NAMES
      .map((name) => ({ name, order: fnv1a32(`${this.#key}|saga|${name}`) }))
      .sort((a, b) => a.order - b.order || better(a.name, b.name))
      .slice(0, SAGA_COUNT[context.format])
      .map(({ name }) => ({ name, next: 0 }));
  }

  /** The exchanges so far, by the sequence of the entry each belongs to. */
  get exchanges(): ReadonlyMap<number, ColourExchange> {
    return this.#exchanges;
  }
  get consumed(): number {
    return this.#consumed;
  }
  /** The last entry read, to tell whether a longer feed continues this one. */
  get last(): CommentaryEntry | null {
    return this.#entry;
  }

  push(entry: CommentaryEntry): void {
    this.#entry = entry;
    this.#consumed += 1;
    switch (entry.eventType) {
      case "DELIVERY_RECORDED": return this.#delivery(entry);
      case "OVER_COMPLETED": return this.#over();
      case "INNINGS_STARTED": return this.#start(entry);
      case "INNINGS_COMPLETED": return this.#close();
      case "MATCH_COMPLETED": return this.#result(entry);
      case "TEAMS_CONFIRMED": {
        const home = slotOf(entry, "homeTeam"), away = slotOf(entry, "awayTeam");
        if (home && away) this.#teams = [home, away];
        this.#say(["welcome"], "SUMMARY", { team: home, opp: away });
        return;
      }
      case "TOSS_RESOLVED":
        this.#say(["toss"], "CHAT", { tossWin: slotOf(entry, "winnerTeam") });
        return;
      case "BATTER_SELECTED": {
        const inn = this.#innings, name = slotOf(entry, "batterName");
        if (!inn || !name) return;
        if (this.#format === "RED_BALL" && this.#finished(inn)) return this.#nextInnings(inn, name);
        if (this.#format === "RED_BALL" && this.#opening) {
          this.#opening = false;
          return this.#openingRemark(inn);
        }
        const opening = inn.legal === 0 && inn.wickets === 0;
        if (!opening && this.#said) {
          // The wicket has just been talked about; the new batter usually walks out in peace.
          if (!this.#chance("bat", 0.25)) return;
        }
        if (this.#chance("bat-line", opening ? 0.3 : 0.8)) this.#say([opening ? "bat.open" : "bat.new"], "CHAT", { ...this.#score(inn), newBat: this.#short(name) });
        return;
      }
      case "BOWLER_SELECTED": {
        const inn = this.#innings, name = slotOf(entry, "bowlerName"), id = idFrom(entry, "bowlerFigures");
        if (!inn || !name || !id || inn.bowlers.has(id) || inn.legal === 0 || this.#said) return;
        if (this.#chance("bowl", 0.4)) this.#say(["bowl.new"], "CHAT", { newBowl: this.#short(name) });
        return;
      }
      case "MOMENT_OCCURRED": {
        const limits = slotOf(entry, "ballLimits"), target = slotOf(entry, "targetToWin");
        if (limits) this.#ballLimits = limits.split(" ").map(Number);
        if (target && this.#innings) this.#innings.target = Number(target);
        return;
      }
      case "REVIEW_DECIDED": {
        const told = slotOf(entry, "told"), ump = slotOf(entry, "umpire")?.split(" ").at(-1) ?? null;
        if (told && told !== "passed" && (told === "won" || told === "missed" || told === "none" || this.#chance("review", 0.75))) this.#say([`review.${told}`], "MOMENT", { ump, side: slotOf(entry, "reviewTeam") });
        return;
      }
      case "RAIN_DELAY": {
        const mins = /^(\d+)/.exec(slotOf(entry, "lostMinutes") ?? "")?.[1] ?? null;
        this.#say([this.#hash("rain") % 3 === 0 ? "horrie.rain" : "rain", "rain", "horrie.rain"], "CHAT", { mins });
        return;
      }
      case "DECLARED":
        if (!this.#innings) return;
        this.#say(["declared"], "SUMMARY", this.#score(this.#innings));
        this.#innings.declared = true;
        return;
      case "FOLLOW_ON_CHOSEN":
        this.#say([slotOf(entry, "followOnEnforced") === "true" ? "followon.yes" : "followon.no"], "SUMMARY", {});
        return;
      case "NEW_BALL_TAKEN":
        this.#say(["newball"], "CHAT", {});
        return;
    }
  }

  /** Signs off a five-day match drawn on time, on its last entry. The draw takes the place of anything said there. */
  drawn(): void {
    if (!this.#entry || this.#signedOff) return;
    this.#signedOff = true;
    this.#say(["end.draw"], "SUMMARY", {});
  }
  get signedOff(): boolean {
    return this.#signedOff;
  }

  // ---- choosing ----

  #hash(salt: string): number {
    const e = this.#entry!;
    return fnv1a32(`${this.#key}|${e.sequence}|${e.presentationDigest}|${salt}`);
  }
  #chance(salt: string, share: number): boolean {
    return (this.#hash(`chance:${salt}`) >>> 8) % 1000 < share * 1000;
  }

  /** Says a line from the first of these sections that has one to say. True when something was said. */
  #say(kinds: readonly string[], weight: ColourWeight, facts: Facts): boolean {
    return (this.context.spoken === true && this.#pick(kinds, weight, facts, SPOKEN_POOL)) || this.#pick(kinds, weight, facts, READ_POOL);
  }
  #pick(kinds: readonly string[], weight: ColourWeight, facts: Facts, from: typeof SPOKEN_POOL): boolean {
    for (const kind of kinds) {
      const ready = (from[kind] ?? [])
        .filter(({ line }) => slotsOf(line).every((slot) => facts[slot] !== null && facts[slot] !== undefined));
      let choices = ready.filter(({ id }) => !this.#used.has(id));
      if (choices.length === 0 && MAY_REPEAT.test(kind)) {
        const rested = ready.filter(({ id }) => this.#balls - this.#used.get(id)! >= REPEAT_AFTER_BALLS)
          .sort((a, b) => this.#used.get(a.id)! - this.#used.get(b.id)!);
        choices = rested.slice(0, Math.max(1, Math.ceil(rested.length / 3)));
      }
      if (choices.length === 0) continue;
      // Horrie knocks before he talks.
      const chosen = kind === "horrie" && !this.#used.has("horrie.0") ? choices[0]! : choices[this.#hash(`line:${kind}`) % choices.length]!;
      this.#commit(kind, chosen.id, chosen.line, weight, facts);
      return true;
    }
    return false;
  }
  #commit(kind: string, lineId: string, line: string, weight: ColourWeight, facts: Facts): void {
    const sequence = this.#entry!.sequence;
    this.#used.set(lineId, this.#balls);
    this.#exchanges.set(sequence, {
      sequence, kind, lineId, weight,
      speeches: renderColourLine(line, facts),
      facts: Object.fromEntries(slotsOf(line).map((slot) => [slot, String(facts[slot])])),
    });
    this.#sinceTalk = 0;
    this.#said = true;
    const gaps = GAPS[this.#format];
    this.#gap = gaps[this.#hash("gap") % gaps.length]!;
  }
  /** The next chapter of the next running gag, taking them in turn. */
  #saga(): boolean {
    for (let i = 0; i < this.#sagas.length; i += 1) {
      const saga = this.#sagas[(this.#sagaTurn + i) % this.#sagas.length]!;
      const line = COLOUR_POOL[`saga.${saga.name}`]![saga.next];
      if (!line) continue;
      this.#commit(`saga.${saga.name}`, `saga.${saga.name}.${saga.next}`, line, "CHAT", {});
      saga.next += 1;
      this.#sagaTurn = (this.#sagaTurn + i + 1) % this.#sagas.length;
      this.#sinceSaga = 0;
      return true;
    }
    return false;
  }

  // ---- facts ----

  #score(inn: Innings): Facts {
    return { team: inn.team, opp: inn.opp, runs: inn.runs, wkts: inn.wickets, left: 10 - inn.wickets, score: `${inn.runs}/${inn.wickets}`, target: inn.target };
  }
  /** The chase, while there is one: runs needed and, in limited overs, balls left and the rate. */
  #chase(inn: Innings): Chase | null {
    if (inn.target === null || inn.runs >= inn.target || inn.wickets >= 10) return null;
    const balls = this.#ballLimits[inn.index] ?? ALLOCATION[this.#format];
    const need = inn.target - inn.runs, ballsLeft = balls === null ? null : balls - inn.legal;
    if (ballsLeft !== null && ballsLeft <= 0) return null;
    return { need, ballsLeft, facts: { need, ballsLeft, rrr: ballsLeft === null ? null : rate(need, ballsLeft) } };
  }
  #standing(inn: Innings): Facts {
    const bat = topBatter(inn.batters.values()), bowl = bestBowler(inn.bowlers.values());
    return {
      ...this.#score(inn),
      overs: Math.floor(inn.legal / 6), crr: inn.legal > 0 ? rate(inn.runs, inn.legal) : null,
      topBat: bat && this.#short(bat.name), topRuns: bat && bat.runs, topBalls: bat && bat.balls,
      bestBowl: bowl && this.#short(bowl.name), bestW: bowl && bowl.wickets, bestR: bowl && bowl.runs,
    };
  }
  #finished(inn: Innings): boolean {
    const balls = this.#ballLimits[inn.index] ?? ALLOCATION[this.#format];
    return inn.declared || inn.wickets >= 10 || (balls !== null && inn.legal >= balls) || (inn.target !== null && inn.runs >= inn.target);
  }

  // ---- events ----

  #start(entry: CommentaryEntry): void {
    const team = slotOf(entry, "battingTeam") ?? "";
    const target = slotOf(entry, "targetToWin");
    this.#open(Number(slotOf(entry, "inningsNumber") ?? "1") - 1, team, target === null ? null : Number(target));
    this.#openingRemark(this.#innings!);
  }

  #other(team: string | null): string | null {
    if (!this.#teams || team === null || this.#teams[0] === this.#teams[1]) return null;
    return this.#teams[0] === team ? this.#teams[1] : this.#teams[0];
  }

  #open(index: number, team: string | null, target: number | null): void {
    this.#innings = {
      index, team, declared: false, opp: this.#other(team), target,
      runs: 0, wickets: 0, legal: 0, batters: new Map(), bowlers: new Map(), standRuns: 0, dots: 0, dry: 0,
      overRuns: 0, overWickets: 0, overConceded: 0, overCredited: 0, overBoundaries: 0, overBowlers: new Set(),
      lastBoundaryBatter: null, falls: [], collapseAt: 0,
    };
  }

  #openingRemark(inn: Innings): void {
    this.#say([inn.index === 0 ? "open.first" : inn.target !== null ? "open.chase" : "open.red"], "SUMMARY", this.#score(inn));
  }

  /**
   * A five-day match has an event for its first innings only, so the later ones are opened here, at the first opener's
   * entry (or, failing that, the first ball). The third innings' side is the opener's own, so a follow-on needs no rule here.
   */
  #nextInnings(before: Innings, opener: string | null): void {
    this.#closed.push({ team: before.team, runs: before.runs });
    const index = before.index + 1;
    const team = index === 2 ? (opener === null ? null : this.#sides.get(opener) ?? null) : this.#other(before.team);
    if (!before.declared) this.#close();
    else this.#keepBest(before);
    const owed = index === 3 ? this.#lead(this.#other(team)) : null;
    this.#open(index, team, owed !== null && owed >= 0 ? owed + 1 : null);
    this.#opening = opener !== null;
  }
  /** How far ahead a side is over the completed innings; null when a side is unknown. */
  #lead(team: string | null): number | null {
    if (team === null || this.#closed.some((c) => c.team === null)) return null;
    return this.#closed.reduce((n, c) => n + (c.team === team ? c.runs : -c.runs), 0);
  }
  #seen(name: string | null, team: string | null): void {
    if (name !== null && team !== null && !this.#sharedNames.has(name)) this.#sides.set(name, team);
  }
  /** The last ball of a five-day match, when the score alone settles it. The feed has no result entry for one. */
  #settled(inn: Innings): boolean {
    if (this.#format !== "RED_BALL" || inn.index < 2 || inn.team === null) return false;
    const before = this.#lead(inn.team);
    if (before === null) return false;
    const ahead = before + inn.runs;
    if (inn.index === 3 && inn.target !== null && ahead > 0) return this.#won(inn, inn.team, "WICKETS", 10 - inn.wickets);
    if (inn.wickets < 10) return false;
    if (inn.index === 2) return ahead < 0 && this.#won(inn, inn.opp, "INNINGS", -ahead);
    if (inn.target === null) return false;
    return ahead < 0 ? this.#won(inn, inn.opp, "RUNS", -ahead) : this.#say(["end.tie"], "MOMENT", {});
  }

  #delivery(entry: CommentaryEntry): void {
    const number = slotOf(entry, "inningsNumber");
    if (this.#format === "RED_BALL" && this.#innings && number !== null && Number(number) === this.#innings.index + 2)
      this.#nextInnings(this.#innings, slotOf(entry, "strikerName"));
    this.#opening = false;
    const inn = this.#innings;
    const strikerId = idFrom(entry, "batterScore"), bowlerId = idFrom(entry, "bowlerFigures");
    const total = /^(\d+)\/(\d+)$/.exec(slotOf(entry, "teamRuns") ?? "");
    const batScore = /^(\d+) \((\d+)\)$/.exec(slotOf(entry, "batterScore") ?? "");
    const figures = /^(\d+)(?:\.(\d))?-\d+-(\d+)-(\d+)$/.exec(slotOf(entry, "bowlerFigures") ?? "");
    if (!inn || !strikerId || !bowlerId || !total || !batScore || !figures) return;
    const tags = new Set<string>(entry.milestoneTags);
    const family = entry.templateFamily;
    const strikerName = slotOf(entry, "strikerName") ?? strikerId, bowlerName = slotOf(entry, "bowlerName") ?? bowlerId;

    this.#seen(strikerName, inn.team);
    this.#seen(bowlerName, inn.opp);
    this.#seen(slotOf(entry, "fielderName"), inn.opp);

    const beforeRuns = inn.runs, beforeLegal = inn.legal;
    inn.runs = Number(total[1]);
    inn.wickets = Number(total[2]);
    const ballRuns = inn.runs - beforeRuns;
    const wicket = entry.category === "DISMISSAL";
    const bat = inn.batters.get(strikerId) ?? { id: strikerId, name: strikerName, runs: 0, balls: 0 };
    const batBefore = bat.runs;
    bat.runs = Number(batScore[1]);
    bat.balls = Number(batScore[2]);
    inn.batters.set(strikerId, bat);
    const bowl = inn.bowlers.get(bowlerId) ?? { id: bowlerId, name: bowlerName, legal: 0, runs: 0, wickets: 0, streak: 0 };
    inn.bowlers.set(bowlerId, bowl);
    const bowlLegal = Number(figures[1]) * 6 + Number(figures[2] ?? 0);
    const legal = bowlLegal > bowl.legal;
    const credited = Number(figures[4]) > bowl.wickets;
    inn.overConceded += Number(figures[3]) - bowl.runs;
    bowl.legal = bowlLegal;
    bowl.runs = Number(figures[3]);
    bowl.wickets = Number(figures[4]);
    const streakBefore = bowl.streak;
    bowl.streak = credited ? bowl.streak + 1 : 0;
    const boundary = slotOf(entry, "boundary");
    if (legal) {
      inn.legal += 1;
      inn.dry += 1;
    }
    inn.overRuns += ballRuns;
    inn.overBowlers.add(bowlerId);
    inn.standRuns += ballRuns;
    const again = boundary !== null && inn.lastBoundaryBatter === strikerId;
    inn.lastBoundaryBatter = boundary !== null ? strikerId : null;
    if (boundary !== null) {
      inn.dry = 0;
      inn.overBoundaries += 1;
    }
    if (legal && ballRuns === 0) inn.dots += 1;
    else if (legal || ballRuns > 0) inn.dots = 0;
    const stand = inn.standRuns;
    if (wicket) {
      inn.falls.push({ runs: beforeRuns, legal: beforeLegal });
      inn.standRuns = 0;
      inn.overWickets += 1;
      if (credited) inn.overCredited += 1;
    }
    this.#balls += 1;
    this.#said = false;
    this.#sinceTalk += 1;
    this.#sinceSaga += 1;
    this.#sinceWicket = wicket ? 0 : this.#sinceWicket + 1;

    const overDone = legal && inn.legal % 6 === 0;
    const limited = this.#format !== "RED_BALL";
    const chase = this.#chase(inn);
    const facts: Facts = {
      ...this.#score(inn), ...(chase?.facts ?? {}),
      bat: this.#short(strikerName), batRuns: bat.runs, batBalls: bat.balls,
      bowl: this.#short(bowlerName), bowlW: bowl.wickets, bowlR: bowl.runs,
      overR: inn.overRuns, overB: inn.overBoundaries, stand, dots: inn.dots, dry: inn.dry,
      wrongRuns: misread(inn.runs),
    };

    if (this.#settled(inn)) return;
    if (wicket) this.#wicket(entry, inn, bowl, credited, overDone, facts);
    else if (!this.#moment(entry, inn, tags, { family, facts, boundary, again, legal, ballRuns, batBefore, batNow: bat.runs, streakBefore, overDone }))
      this.#quiet(entry, inn, chase, { family, facts, ballRuns, overDone, limited });

    // Five-day overs have no event of their own: the over is told on its last ball.
    if (!limited && overDone) {
      const overs = inn.legal / 6;
      if (!this.#exchanges.has(entry.sequence) && !this.#finished(inn)) {
        if (overs % 10 === 0) this.#say(chase && this.#chance("red-chase", 0.5) ? ["chase.red", "sum.red"] : ["sum.red"], "SUMMARY", { ...facts, ...this.#standing(inn) });
        else if (this.#chance("red-over", 0.5)) this.#overRemark(inn, facts);
      }
      this.#resetOver(inn);
    }
  }

  #wicket(entry: CommentaryEntry, inn: Innings, bowl: Bowler, credited: boolean, overDone: boolean, facts: Facts): void {
    const outId = idFrom(entry, "dismissedScore");
    const out = /^(\d+) \((\d+)\)$/.exec(slotOf(entry, "dismissedScore") ?? "");
    if (!outId || !out) return;
    const outRuns = Number(out[1]), outBalls = Number(out[2]);
    const fielder = slotOf(entry, "fielderName");
    Object.assign(facts, { out: this.#short(slotOf(entry, "dismissedBatter") ?? outId), outRuns, outBalls, field: fielder && this.#short(fielder) });
    const kind = slotOf(entry, "dismissalKind");
    const edged = offTheBat(entry) === "off the edge";
    const how = kind === "BOWLED" ? ["wk.bowled"] : kind === "LBW" ? ["wk.lbw"] : kind === "STUMPED" ? ["wk.stumped"] : kind === "RUN_OUT" ? ["wk.runout"]
      : kind === "HIT_WICKET" ? ["wk.hit"] : entry.templateId.startsWith("W_CB_") ? ["wk.cb"]
        : edged ? (this.#chance("edge", 0.7) ? ["wk.caught.edge", "wk.caught"] : ["wk.caught"])
          : offTheBat(entry) === "in the air" && this.#chance("air", 0.25) ? ["wk.caught.air", "wk.caught"] : ["wk.caught"];
    if (credited) how.push("wk.any");

    // The wickets of a collapse: the longest recent run of three or more inside 24 balls (36 in a five-day match).
    const span = this.#format === "RED_BALL" ? 36 : 24;
    const recent = inn.falls.filter((f) => inn.legal - f.legal <= span);
    const first = recent[0]!;
    Object.assign(facts, { colW: recent.length, colR: inn.runs - first.runs, colB: Math.max(1, inn.legal - first.legal) });
    const collapsing = recent.length >= 3 && inn.wickets - inn.collapseAt >= 2;

    const big: string[] = [];
    if (credited && bowl.streak === 3) big.push("wk.hattrick");
    else if (inn.wickets >= 10) big.push("wk.last");
    else if (credited && bowl.streak === 2 && !overDone && !this.#finished(inn)) big.push("wk.hatball");
    else if (credited && bowl.wickets === 5) big.push("wk.fivefor");
    else if (outRuns >= 50) big.push("wk.big");
    else if (collapsing) big.push("wk.collapse");
    else if (outRuns === 0 && outBalls === 0 && kind === "RUN_OUT") big.push("wk.diamond");
    else if (outRuns === 0 && outBalls === 1 && !entry.templateFamily.endsWith("NON_STRIKER") && this.#chance("golden", 0.9)) big.push("wk.golden");
    else if (outRuns === 0 && outBalls > 1 && this.#chance("duck", 0.6)) big.push("wk.duck");
    else if (credited && bowl.wickets === 3 && this.#chance("three", 0.7)) big.push("wk.threefor");
    else if (inn.wickets >= 7 && this.#chance("tail", 0.35)) big.push("wk.tail");
    else if (credited && this.#chance("any", 0.2)) big.push("wk.any");
    if (this.#say([...big, ...how], "MOMENT", facts) && this.#exchanges.get(entry.sequence)!.kind === "wk.collapse") inn.collapseAt = inn.wickets;
  }

  /** Something worth a remark whatever the gap: milestones, sixes, chances, and near things. */
  #moment(entry: CommentaryEntry, inn: Innings, tags: ReadonlySet<string>, b: {
    family: string; facts: Facts; boundary: string | null; again: boolean; legal: boolean; ballRuns: number;
    batBefore: number; batNow: number; streakBefore: number; overDone: boolean;
  }): boolean {
    const say = (kinds: string[], weight: ColourWeight = "CHAT") => this.#say(kinds, weight, b.facts);
    if (inn.target !== null && inn.runs >= inn.target) {
      if (Number(slotOf(entry, "runs")) === 0) b.facts.bat = null;
      return say(["win.hit"], "MOMENT");
    }
    if (tags.has("BATTER_DOUBLE_CENTURY")) return say(["double"], "MOMENT");
    if (tags.has("BATTER_150")) return say(["big150"], "MOMENT");
    if (tags.has("BATTER_CENTURY")) return say(["hundred"], "MOMENT");
    if (b.streakBefore === 2 && b.legal) return say(["hatmiss"], "MOMENT");
    if (tags.has("BATTER_FIFTY")) return say(["fifty"], "MOMENT");
    if (tags.has("PARTNERSHIP_150")) return say(["stand150"], "MOMENT");
    if (tags.has("PARTNERSHIP_CENTURY")) return say(["stand100"], "MOMENT");
    if (tags.has("PARTNERSHIP_FIFTY") && this.#chance("stand", 0.8) && say(["stand50"])) return true;
    if (this.#finished(inn)) return false;
    if (b.boundary === null && DROPPED.test(entry.text)) return say(["drop"], "MOMENT");
    if (b.boundary !== null && !b.overDone && inn.overBoundaries >= 3 && say(["over.carnage"])) return true;
    const freeHit = slotOf(entry, "isFreeHit") !== null;
    if (freeHit && b.boundary !== null && say(["freehit.big"])) return true;
    if (b.again && this.#chance("again", 0.6) && say(["six.run"])) return true;
    if (b.batNow === 99 && b.batBefore < 99 && say(["ninetynine"])) return true;
    if (b.batNow >= 90 && b.batNow < 99 && b.batBefore < 90 && say(["ninety"])) return true;
    if (b.boundary === "6" && b.family === "DELIVERY_SIX" && this.#chance("six", this.#format === "ODI" ? 0.7 : 0.8) && say(["six"])) return true;
    if (freeHit && b.legal && b.ballRuns === 0 && say(["freehit.dot"])) return true;
    if (b.boundary === "4" && b.family === "DELIVERY_FOUR") {
      const edged = offTheBat(entry) === "off the edge";
      if (this.#chance("four", edged ? 0.6 : 0.4) && say(edged ? ["four.edge"] : ["four"])) return true;
    }
    if (b.family === "DELIVERY_WIDE" && this.#chance("wide", 0.35) && say(["wide"])) return true;
    if (b.family === "DELIVERY_NO_BALL" && this.#chance("noball", 0.6) && say(["noball"])) return true;
    if (b.family === "DELIVERY_BYES_LEGBYES" && this.#chance("byes", 0.35) && say(["byes"])) return true;
    if (b.boundary === null && MISFIELDED.test(entry.text) && this.#chance("misfield", 0.6) && say(["misfield"])) return true;
    if (b.batNow === 49 && b.batBefore < 49 && this.#chance("49", 0.5) && say(["fortynine"])) return true;
    return false;
  }

  /** The talk between the moments: the state of the game, the ball just gone, and a good deal of nonsense. */
  #quiet(entry: CommentaryEntry, inn: Innings, chase: Chase | null, b: {
    family: string; facts: Facts; ballRuns: number; overDone: boolean; limited: boolean;
  }): void {
    if (this.#finished(inn)) return;
    const left = chase?.ballsLeft ?? null;
    // Lines about the next ball name the batter only when the same one is still on strike.
    const crossed = b.ballRuns % 2 === 1 || b.overDone;
    const next: Facts = crossed ? { ...b.facts, bat: null } : b.facts;
    const tense = chase !== null && left !== null && left <= (this.#format === "T20" ? 24 : 30)
      && chase.need <= left * 2.2 + 4 && (chase.need * 10 >= left * 6 || inn.wickets >= 8);
    if (tense) {
      if (left === 1 && chase.need <= 6) this.#say(["tense.last", "tense"], "MOMENT", next);
      else if (!b.overDone && (this.#sinceTalk >= 2 || left! <= 6)) this.#say(chase.need <= 3 ? ["tense.one", "tense"] : ["tense"], "CHAT", next);
      return;
    }
    // Tight on wickets, whatever the clock says: the last pairs and not many to get.
    if (chase && inn.wickets >= 8 && chase.need <= 25) {
      if (this.#sinceTalk >= 2 && !(b.overDone && b.limited)) this.#say(["tense.wkt", "tense"], "CHAT", next);
      return;
    }
    // The over has its own remark straight after its last ball.
    if (b.overDone) return;
    const dotsEvery = b.limited ? 6 : 12;
    if (inn.dots >= dotsEvery && inn.dots % dotsEvery === 0 && this.#say(["dots"], "CHAT", b.facts)) return;
    if (this.#sinceTalk < this.#gap || this.#sinceWicket < 2) return;

    const options: [string, number][] = [];
    const dryFrom = b.limited ? 30 : 60;
    if (inn.dry >= dryFrom) options.push(["drought", 3]);
    if (b.family === "DELIVERY_DOT") options.push([offTheBat(entry) === null ? "dot.miss" : "dot", 4]);
    if (b.family === "DELIVERY_SINGLE") options.push(["one", 3]);
    if (b.family === "DELIVERY_MULTI_RUN" && b.ballRuns === 2) options.push(["two", 5]);
    if (b.family === "DELIVERY_MULTI_RUN" && b.ballRuns === 3) options.push(["three", 8]);
    if (!crossed) options.push(["between", 3]);
    if (b.ballRuns > 0 && inn.runs >= 20) options.push(["fixscore", 1]);
    if (!crossed) options.push(["fixname", 0.6]);
    if (chase && b.limited && inn.legal >= 30) {
      const need = chase.need * 6, balls = left!;
      const [easy, steep] = this.#format === "T20" ? [5.5, 11] : [4, 9];
      options.push([need >= steep * balls ? "chase.steep" : need <= easy * balls ? "chase.easy" : "chase.mid", 2.5]);
    } else if (chase && !b.limited && inn.legal % 5 === 0) options.push(["chase.red", 3]);
    if (this.#format === "T20" ? inn.legal >= 90 : this.#format === "ODI" && inn.legal >= 246) options.push(["death", 2.5]);
    const falling = inn.falls.filter((f) => inn.legal - f.legal <= 18).length >= 2;
    if (!falling) {
      if (this.#sinceSaga >= SAGA_GAP[this.#format]) options.push(["saga", 9]);
      options.push(["tale", 3], ["joke", 2.4], ["wise", 2.4], ["slip", 2.8], ["banter", 3.2], ["horrie", 2]);
    }
    // A bye just after two wickets, say: nothing here is true of it, so nothing is said.
    if (options.length === 0) return;
    const total = options.reduce((n, [, w]) => n + w, 0);
    let mark = ((this.#hash("quiet") >>> 6) % 10_000) / 10_000 * total;
    let start = 0;
    while (start < options.length - 1 && (mark -= options[start]![1]) >= 0) start += 1;
    if (options[start]![0] === "saga" && this.#saga()) return;
    this.#say([...options.slice(start), ...options.slice(0, start)].map(([kind]) => kind), "CHAT", b.facts);
  }

  #resetOver(inn: Innings): void {
    inn.overRuns = 0;
    inn.overWickets = 0;
    inn.overConceded = 0;
    inn.overCredited = 0;
    inn.overBoundaries = 0;
    inn.overBowlers = new Set();
  }

  #overRemark(inn: Innings, extra: Facts): void {
    // The bowler is named for the over's runs and wickets only when every one of them is the bowler's.
    const only = inn.overBowlers.size === 1 ? inn.bowlers.get([...inn.overBowlers][0]!)! : null;
    const own = only && inn.overConceded === inn.overRuns && inn.overCredited === inn.overWickets;
    const facts: Facts = { ...extra, ...this.#standing(inn), overR: inn.overRuns, overW: inn.overWickets, bowl: own ? this.#short(only.name) : null };
    const kind = inn.overWickets > 0 ? "over.wicket" : inn.overRuns === 0 ? "over.maiden" : inn.overRuns <= 3 ? "over.low" : inn.overRuns <= 8 ? "over.mid" : inn.overRuns <= 14 ? "over.high" : "over.huge";
    this.#say([kind], "CHAT", facts);
  }

  #over(): void {
    const inn = this.#innings;
    if (!inn) return;
    if (!this.#finished(inn) && inn.legal > 0) {
      const chase = this.#chase(inn);
      const overs = inn.legal / 6;
      const facts: Facts = { ...this.#standing(inn), ...(chase?.facts ?? {}), overR: inn.overRuns };
      if (chase?.ballsLeft === 6 && chase.need <= 24) this.#say(["over.final"], "SUMMARY", facts);
      else if (this.#format === "T20" && overs === 6) this.#say(["sum.powerplay"], "SUMMARY", facts);
      else if (this.#format === "ODI" && overs === 10) this.#say(["sum.powerplay.od"], "SUMMARY", facts);
      else if (overs % 5 === 0) this.#say(chase ? ["sum.chase"] : ["sum.five"], "SUMMARY", facts);
      else if (this.#said) { /* The last ball has had its exchange; the feed's own line gives the over and the score. */ }
      else if (chase && overs > 2 && inn.overWickets === 0 && this.#chance("over-chase", 0.45)) this.#say(["over.chase"], "CHAT", facts);
      else this.#overRemark(inn, chase?.facts ?? {});
    }
    this.#resetOver(inn);
  }

  /** Adds an innings to the best batting and bowling of the match. */
  #keepBest(inn: Innings): void {
    this.#matchBat = topBatter([this.#matchBat, topBatter(inn.batters.values())].filter((b): b is Batter => b !== null));
    this.#matchBowl = bestBowler([this.#matchBowl, bestBowler(inn.bowlers.values())].filter((b): b is Bowler => b !== null));
  }

  #close(): void {
    const inn = this.#innings;
    if (!inn) return;
    this.#keepBest(inn);
    const limited = this.#format !== "RED_BALL";
    // A limited-overs chase ends the match, and the result has its own exchange next.
    if (inn.target !== null && (limited || this.#finished(inn))) return;
    const [small, large] = this.#format === "T20" ? [125, 190] : [190, 300];
    this.#say([!limited ? "break.red" : inn.runs >= large ? "break.big" : inn.runs < small ? "break.small" : "break.mid", "break.mid"], "SUMMARY", this.#standing(inn));
  }

  #result(entry: CommentaryEntry): void {
    const kind = slotOf(entry, "resultKind");
    // A match can end inside an innings (time, or an agreed draw), so its figures are counted here too.
    if (this.#innings) this.#keepBest(this.#innings);
    if (kind !== "WIN") {
      this.#say([kind === "TIE" ? "end.tie" : kind === "DRAW" ? "end.draw" : "end.none"], "SUMMARY", {});
      return;
    }
    const runs = slotOf(entry, "marginRuns"), wickets = slotOf(entry, "marginWickets");
    this.#signOff(slotOf(entry, "winnerTeam"), entry.text.includes("by an innings and") ? "INNINGS" : runs !== null ? "RUNS" : "WICKETS", Number(runs ?? wickets ?? "0"), "SUMMARY");
  }

  #won(inn: Innings, winner: string | null, by: "RUNS" | "WICKETS" | "INNINGS", margin: number): boolean {
    this.#keepBest(inn);
    return this.#signOff(winner, by, margin, "MOMENT");
  }

  #signOff(winner: string | null, by: "RUNS" | "WICKETS" | "INNINGS", margin: number, weight: ColourWeight): boolean {
    const bat = this.#matchBat, bowl = this.#matchBowl;
    const facts: Facts = {
      winner, margin, marginText: `${margin} ${by === "WICKETS" ? "wicket" : "run"}${margin === 1 ? "" : "s"}`,
      mBat: bat && this.#short(bat.name), mRuns: bat && bat.runs, mBowl: bowl && this.#short(bowl.name), mW: bowl && bowl.wickets, mR: bowl && bowl.runs,
    };
    const kinds = by === "INNINGS" ? ["end.innings"]
      : by === "RUNS" ? (margin <= 6 ? ["end.close"] : margin >= 50 ? ["end.runs.big", "end.runs"] : ["end.runs"])
        : margin <= 2 ? ["end.close"] : margin >= 8 ? ["end.wkts.big", "end.wkts"] : ["end.wkts"];
    return this.#say([...kinds, "end.any"], weight, facts);
  }
}

/** The exchanges for a whole feed. */
export function projectLivelyCommentary(entries: readonly CommentaryEntry[], context: ColourContext): ReadonlyMap<number, ColourExchange> {
  const lively = new LivelyCommentary(context);
  for (const entry of entries) lively.push(entry);
  if (context.drawn) lively.drawn();
  return lively.exchanges;
}

/** Continues from an earlier call when the feed has only grown; starts again when it is a different feed. */
export function continueLivelyCommentary(previous: LivelyCommentary | null, entries: readonly CommentaryEntry[], context: ColourContext): LivelyCommentary {
  const last = previous?.last ?? null;
  const at = previous ? entries[previous.consumed - 1] : undefined;
  const same = previous !== null && !previous.signedOff && previous.context.format === context.format && previous.context.matchKey === context.matchKey
    && (previous.context.spoken === true) === (context.spoken === true) && previous.context.playerNames.join("|") === context.playerNames.join("|");
  const grows = previous !== null && same && last !== null && at !== undefined
    && at.sequence === last.sequence && at.presentationDigest === last.presentationDigest && at.text === last.text;
  const lively = grows ? previous : new LivelyCommentary(context);
  for (let i = lively.consumed; i < entries.length; i += 1) lively.push(entries[i]!);
  if (context.drawn) lively.drawn();
  return lively;
}
