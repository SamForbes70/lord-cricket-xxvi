/**
 * Lively commentary: the colour layer (docs/pavilion/step13/LIVELY_COMMENTARY.md). Pure and display only.
 *
 * It reads the finished commentary feed, entry by entry, and gives some entries an exchange between the commentators.
 * It never changes an entry. Everything said about the match is worked out here from the facts each entry already
 * carries (its fact slots, tags and template family); a line whose facts are missing is not used. An exchange depends
 * only on its own entry and earlier ones, so it cannot give away a ball that is not on the screen, and a line already
 * shown never changes. Lines are chosen by hashing the match's public identity and the entry's digest, from those this
 * listener has not heard before when it is told which those are (COMMENTARY_VARIETY.md).
 */
import type { CommentaryEntry, Format } from "@lcxxvi/contracts";
import { fnv1a32 } from "../commentary-phrases.js";
import { BRIGHTON_LINES, CHEEKY_RED_LINES, CHEEKY_RED_LINES_ON } from "./pool-brighton.js";
import { MATCH_LINES } from "./pool-match.js";
import { PLAY_LINES } from "./pool-play.js";
import { ADULT_LINES, ADULT_SWAPS, ADULT_UNTOLD } from "./pool-adult.js";
import { OFFTRACK_LINES, SAGAS } from "./pool-offtrack.js";
import { RUN_LINES } from "./pool-runs.js";
import { REVIEW_LINES } from "./pool-reviews.js";
import { SPOKEN_LINES } from "./pool-spoken.js";
import { STORY_LINES } from "./pool-story.js";
import { WICKET_LINES } from "./pool-wickets.js";
import { YARN_BANTER } from "./pool-yarns-banter.js";
import { YARN_BOX } from "./pool-yarns-box.js";
import { yarnLines } from "./pool-yarns-format.js";
import { YARN_LAWS } from "./pool-yarns-laws.js";
import { YARN_SAGAS } from "./pool-yarns-sagas.js";
import { YARN_TALES } from "./pool-yarns-tales.js";
import { YARN_TRUE } from "./pool-yarns-true.js";
import { YARN_WHEN } from "./pool-yarns-when.js";
import { lineKey, sameJokes } from "./variety.js";
import { ONLY_AFTER, SOON_AFTER, linked, sameSubject } from "./yarn-links.js";

export { lineKey } from "./variety.js";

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
  /** The line's name in the memory of what has been heard. */
  readonly lineKey: string;
  readonly weight: ColourWeight;
  readonly speeches: readonly ColourSpeech[];
  /** Every match fact the exchange states, by slot, for checking against the record. */
  readonly facts: Readonly<Record<string, string>>;
}
/** Owner request 22: who in this match the Brighton lines may be about. Worked out where names and birth dates are known. */
export interface BrightonTalk {
  /** Brighton Dads and Lads are one of the two sides. */
  readonly club: boolean;
  /** The club's two redheads, if they are in either eleven, whoever they play for now; `adult` is for the day of the match. */
  readonly redheads: readonly { readonly id: string; readonly name: string; readonly adult: boolean }[];
}
export interface ColourContext {
  readonly format: Format;
  /** Public identity of the match (its id); the same match always reads the same. */
  readonly matchKey: string;
  /** The names of everyone in the match, so a surname two players share is never used alone. */
  readonly playerNames: readonly string[];
  /** Only in a three-tier career with the third name layer. Without it no Brighton line is ever said. */
  readonly brighton?: BrightonTalk | undefined;
  /** The recorded result, once the match is over, when it is a five-day draw on time: the feed has no entry for one. */
  readonly drawn?: boolean;
  /** The commentators are heard as well: lines with no name or figure in them come first, because those are recorded. */
  readonly spoken?: boolean;
  /**
   * What had been heard before this match: a line's key, and when it was last heard as a number that only grows. Lines never
   * heard come first, then the longest unheard. It must stay the same for the whole match, or the words would change.
   */
  readonly heard?: ReadonlyMap<string, number>;
  /**
   * For a listener whose recordings cannot all be fetched: the lines that can be heard regardless (by lineKey), and the entry
   * sequences at which the rest were lost, came back, were lost again and so on. While they are lost, only those lines count
   * as lines to be heard. The list of turns may grow, but only by sequences not yet read, so nothing already said changes.
   */
  readonly atHand?: { readonly lines: ReadonlySet<string>; readonly turns: readonly number[] };
  /** Owner request 23: the jokes for adults as well. Without it the commentary is word for word what it was before them. */
  readonly adult?: boolean;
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
interface PoolLine { readonly id: string; readonly line: string; /** What a yarn is about. */ readonly topic?: string }
/**
 * The yarns for after the match are left out: an entry has one exchange, and on the last entry of every match it is the
 * result, so there is nowhere yet to say them.
 */
const YARNS: Readonly<Record<string, readonly PoolLine[]>> = Object.fromEntries(
  [YARN_TRUE, YARN_TALES, YARN_BANTER, YARN_LAWS, YARN_BOX, YARN_SAGAS, YARN_WHEN].flatMap((pool) => Object.entries<string>(pool)).filter(([kind]) => kind !== "yarn.if.over")
    .map(([kind, text]) => [kind, yarnLines(text).map(({ topic, line }, at) => ({ id: `${kind}.${kind.startsWith("yarn.saga.") ? "" : "y"}${at}`, line, topic }))]),
);
/** The first line, or for a gag the first chapter, on each topic, and the topic of each line. */
const FIRST_ON = new Map<string, string>(), TOPIC_OF = new Map<string, string>();
for (const { line, topic } of Object.values(YARNS).flat()) {
  TOPIC_OF.set(line, topic!);
  if (!FIRST_ON.has(topic!)) FIRST_ON.set(topic!, line);
}
/** What is chosen from together: the older lines and the yarns of one kind. No two chats in a row are of one kind. */
const FAMILIES: Readonly<Record<string, readonly string[]>> = {
  tale: ["tale", "yarn.tale.dot", "yarn.tale.barney", "yarn.tale.others"],
  true: Object.keys(YARN_TRUE),
  laws: ["yarn.laws"],
  joke: ["joke"],
  wise: ["wise", "yarn.banter.wise"],
  slip: ["slip", "yarn.banter.blooper"],
  banter: ["banter", "yarn.banter.quick", "yarn.banter.long", "yarn.banter.argue", "yarn.banter.barney"],
  horrie: ["horrie", "yarn.box.horrie"],
  box: ["yarn.box.mishap", "yarn.box.letters", "yarn.box.food", "yarn.box.weather"],
};
const familyOf = (kind: string): string | null => Object.keys(FAMILIES).find((name) => FAMILIES[name]!.includes(kind)) ?? null;
const heardLines = (pool: Readonly<Record<string, string>>, kind: string, mark: string): PoolLine[] =>
  (pool[kind] ?? "").trim().split("\n").filter(Boolean).map((line, index) => ({ id: `${kind}.${mark}${index}`, line }));
const written = (kind: string): PoolLine[] => (COLOUR_POOL[kind] ?? []).map((line, index) => ({ id: `${kind}.${index}`, line }));
/** The lines that are the same every time, so they can be recorded: those above without a slot, and those written to be heard. */
export const SPOKEN_POOL: Readonly<Record<string, readonly PoolLine[]>> = Object.fromEntries([
  ...[...new Set([COLOUR_POOL, SPOKEN_LINES, MATCH_LINES, PLAY_LINES].flatMap((pool) => Object.keys(pool)))].map((kind) => [kind, [
    ...written(kind).filter(({ line }) => !line.includes("{")),
    ...heardLines(SPOKEN_LINES, kind, "s"),
    ...heardLines(MATCH_LINES, kind, "m"),
    ...heardLines(PLAY_LINES, kind, "p"),
  ]] as const),
  ...Object.entries(YARNS),
]);
/** The lines with a name or a figure in them, which can only be read. */
const READ_POOL: typeof SPOKEN_POOL = Object.fromEntries(Object.keys(COLOUR_POOL).map((kind) => [kind, written(kind).filter(({ line }) => line.includes("{"))]));
/**
 * The jokes for adults. They are in neither pool above, though they are recorded too: those are what is compared for repeated
 * jokes, and what is said when these are switched off must stay the same.
 */
export const ADULT_POOL: Readonly<Record<string, readonly PoolLine[]>> = Object.fromEntries(
  Object.entries(ADULT_LINES).map(([kind, text]) => [kind, text.trim().split("\n").map((line, at) => ({ id: `${kind}.${at}`, line }))]),
);
/** At least this many balls between two of them (five overs; longer in the longer games), and how likely one is once it is due. */
export const ADULT_GAP: Readonly<Record<Format, number>> = { T20: 30, ODI: 45, RED_BALL: 90 };
const ADULT_SHARE = 0.5;
/** An older line as it is said with the jokes for adults on. */
export const adultLine = (line: string): string => ADULT_SWAPS.reduce((said, [older, newer]) => said.replace(older, newer), line);

/**
 * The Brighton lines are kept out of the pools above, though they are recorded too: those are what is compared for repeated
 * jokes, and nothing said in any other match may change because of these.
 */
export const BRIGHTON_POOL: Readonly<Record<string, readonly PoolLine[]>> = Object.fromEntries(
  Object.entries({ ...BRIGHTON_LINES, "red.cheeky": CHEEKY_RED_LINES }).map(([kind, text]) => [kind, text.trim().split("\n").map((line, at) => ({ id: `${kind}.${at}`, line }))]),
);
const NO_LINES: typeof BRIGHTON_POOL = {};
/** The names the redheads' lines were recorded with: with both of them in a match each has his full name. */
export const RECORDED_REDS: readonly string[] = ["Penwright", "Julian Penwright", "Harry Penwright"];
const brightonRecorded = (line: string, facts: Facts): boolean => !slotsOf(line).includes("red") || RECORDED_REDS.includes(String(facts.red));
/** Balls between remarks about the redheads when nothing has happened, and how many of a match's may be below the belt. */
const RED_GAP = 6, CHEEKY_A_MATCH = 4;

/**
 * Gags whose story takes days and not hours go on from match to match, a chapter at a time: all of the newer ones, and three
 * of the older. The other older ones (a cake going down, a car with its lights on) belong to one afternoon and stay in one match.
 */
const LONG_GAGS: readonly { kind: string; topic: string }[] = [
  ...["choir", "book", "auntie"].map((name) => ({ kind: `saga.${name}`, topic: `old-${name}` })),
  ...Object.keys(YARN_SAGAS).map((kind) => ({ kind, topic: YARNS[kind]![0]!.topic! })),
];
const SAGA_NAMES = Object.keys(SAGAS).filter((name) => !LONG_GAGS.some(({ kind }) => kind === `saga.${name}`));

let jokes: ReadonlyMap<string, readonly string[]> | null = null;
/** The other lines with the same joke as this one. The chapters of the running gags are left out: they are told in order. */
const cousins = (line: string): readonly string[] =>
  (jokes ??= sameJokes(jokeLines(), (a, b) => linked(TOPIC_OF.get(a) ?? "", TOPIC_OF.get(b) ?? ""))).get(line) ?? [];
function jokeLines(): string[] {
  return [...new Set([SPOKEN_POOL, READ_POOL].flatMap((pool) => Object.entries(pool)).filter(([kind]) => !/^(?:yarn\.)?saga\./.test(kind)).flatMap(([, lines]) => lines.map(({ line }) => line)))];
}
/** Whether two lines are the same joke, by the rule in variety.ts. */
export const alike = (a: string, b: string): boolean => cousins(a).includes(b);

const SLOT = /\{(\w+)(?:#(\w+))?\}/g;
const slotNames = new Map<string, readonly string[]>();
const withHorrie = new Map<string, boolean>();
function hasHorrie(line: string): boolean {
  let has = withHorrie.get(line);
  if (has === undefined) withHorrie.set(line, has = /(?:^| \| )H: /.test(line));
  return has;
}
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

/** Every speech that has a recording, for scripts/voices/pack.ts and the tests. */
export const recordedSpeeches = (): ColourSpeech[] =>
  [SPOKEN_POOL, BRIGHTON_POOL, ADULT_POOL].flatMap((pool) => Object.values(pool).flat()).flatMap(({ line }) => [line, adultLine(line)]).flatMap((line) => RECORDED_REDS.flatMap((red) => renderColourLine(line, { red })));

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
  /** Boundaries so far, sixes included. */
  fours: number;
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
const SAGA_COUNT: Readonly<Record<Format, number>> = { T20: 1, ODI: 2, RED_BALL: 3 };
/** Gags that go on from match to match: how many a match has a chapter of, and how many may be part way through at a time. */
const LONG_GAG_COUNT: Readonly<Record<Format, number>> = { T20: 2, ODI: 3, RED_BALL: 5 };
const LONG_GAGS_LIVE = 5;
/**
 * Five-day matches only: sections that may come round again once every line has been used, longest unused first. In a
 * shorter match nothing does; a neighbouring section that is just as true is asked instead, and failing that nobody speaks.
 */
const MAY_REPEAT = /^(?:wk\.|over\.|sum\.|chase\.|tense|bat\.|bowl\.|open\.|break\.|drop|dots)/;
const REPEAT_AFTER_BALLS = 240;
/** With the voices on, these are heard even if that means one heard in an earlier match: silence here sounds like a fault. */
const ALOUD = /^(?:welcome|toss|open\.|break\.|end\.)/;
const HORRIE_KNOCKS = COLOUR_POOL.horrie![0]!;
/** Runs an over from which a chase is as good as lost, and from which a win by runs is a heavy one, by format. */
const HOPELESS: Readonly<Record<Format, number>> = { T20: 20, ODI: 15, RED_BALL: Infinity };
const THUMPING: Readonly<Record<Format, number>> = { T20: 50, ODI: 90, RED_BALL: 200 };

export class LivelyCommentary {
  readonly context: ColourContext;
  readonly #format: Format;
  readonly #key: string;
  readonly #short: (name: string) => string;
  /** Lines used in this match, and the ball they were used on; a line with the same joke counts as used. */
  readonly #used = new Map<string, number>();
  readonly #exchanges = new Map<number, ColourExchange>();
  #sagas: { name: string; next: number }[] = [];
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
  /** The ball on which a redhead was last talked about, and how often it has been below the belt. */
  #redAt = -99;
  #cheeky = 0;
  #sinceTalk = 0;
  /** Whether anything has been said since the last ball was bowled, that ball included. */
  #said = false;
  /** A five-day innings after the first has one opener named and the other to come. */
  #opening = false;
  #sinceWicket = 99;
  #sinceSaga = 0;
  /** The gags with a chapter in this match, in the order they will be told, and which chapter. */
  #longGags: { kind: string; topic: string; chapter: number }[] = [];
  /** What the yarns of this match have been about, and the kind of the last chat. */
  readonly #topics: string[] = [];
  #lastChat: string | null = null;
  /** The ball the last joke for adults was told on. A match starts with a couple of overs of cricket. */
  #adultAt: number | null = null;
  /** No wicket, dropped catch, misfield, wide or no ball yet in the match. */
  #spotless = true;
  #sagaTurn = 0;
  #gap = 2;
  #entry: CommentaryEntry | null = null;
  #consumed = 0;
  #signedOff = false;
  /** What the players' review of the ball about to be recorded came to, when there was one or should have been. */
  #reviewed: string | null = null;

  constructor(context: ColourContext) {
    this.context = context;
    this.#format = context.format;
    this.#key = `lcxxvi-colour:${context.format}:${context.matchKey}`;
    this.#short = shortNames(context.playerNames);
    this.#sharedNames = new Set(context.playerNames.filter((name, at) => context.playerNames.indexOf(name) !== at));
  }

  /** The gags of this match. Settled on its first entry, because practice matches share a match id. */
  #chooseGags(): void {
    this.#sagas = SAGA_NAMES
      .map((name) => ({ name, last: this.#lastHeard(COLOUR_POOL[`saga.${name}`]![0]!), order: this.#hash(`saga:${name}`) }))
      .sort((a, b) => a.last - b.last || a.order - b.order || better(a.name, b.name))
      .slice(0, SAGA_COUNT[this.#format])
      .map(({ name }) => ({ name, next: 0 }));
    this.#longGags = this.#chaptersDue();
  }

  /**
   * One chapter each of a few gags, the one after the last this listener heard. Those part way through come first, longest
   * unheard first; a new one starts only while few are. With no memory it is always a first chapter.
   */
  #chaptersDue(): { kind: string; topic: string; chapter: number }[] {
    const heard = this.context.heard;
    const gags = LONG_GAGS.map((gag) => {
      const lines = SPOKEN_POOL[gag.kind]!, at = lines.map(({ line }) => heard?.get(lineKey(line)) ?? 0);
      const last = Math.max(...at), chapter = last === 0 ? 0 : (at.lastIndexOf(last) + 1) % lines.length;
      return { ...gag, last, chapter, order: this.#hash(`gag:${gag.kind}`) };
    }).filter(({ topic, chapter }) => chapter > 0 || this.#readyFor(topic))
      .sort((a, b) => a.last - b.last || a.order - b.order || better(a.kind, b.kind));
    const going = gags.filter(({ chapter }) => chapter > 0), fresh = gags.filter(({ chapter }) => chapter === 0);
    const chosen: typeof gags = [];
    // A place is kept for a new gag while there is room for one, so that the first few do not all start together.
    const starts = Math.max(0, Math.min(1, LONG_GAGS_LIVE - going.length)), wanted = LONG_GAG_COUNT[this.#format];
    for (const gag of [...going.slice(0, wanted - starts), ...fresh, ...going.slice(wanted - starts)])
      if (chosen.length < wanted && !chosen.some(({ topic }) => sameSubject(topic, gag.topic))) chosen.push(gag);
    return chosen.map(({ kind, topic, chapter }) => ({ kind, topic, chapter }));
  }
  /** Whether everything a yarn leans on was heard in an earlier match. */
  #readyFor(topic: string): boolean {
    return (ONLY_AFTER[topic] ?? []).every((first) => this.context.heard?.has(lineKey(FIRST_ON.get(first)!)) === true);
  }
  /** Whether a yarn may be told now: its first half heard, nothing else on its subject in this match, and Horrie introduced. */
  #mayTell(line: string, topic: string | undefined): boolean {
    if (topic === undefined) return true;
    if (this.context.adult === true && ADULT_UNTOLD.includes(topic)) return false;
    if (hasHorrie(line) && !this.#metHorrie()) return false;
    const before = SOON_AFTER[topic];
    if (before !== undefined) return !this.#topics.includes(topic) && this.#topics.some((told) => told.startsWith(before));
    if (topic === "early-hope" && !this.#spotless) return false;
    if (topic === "wkt-next-in" && (this.#innings?.wickets ?? 0) >= 9) return false;
    return this.#readyFor(topic) && !this.#topics.some((told) => sameSubject(told, topic))
      // The gags of this match have spoken for their subjects, whether or not they have been told yet.
      && !this.#longGags.some((gag) => sameSubject(gag.topic, topic));
  }
  #metHorrie(): boolean {
    return this.#used.has(HORRIE_KNOCKS) || this.#lastHeard(HORRIE_KNOCKS) > 0;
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
    if (this.#consumed === 0) this.#chooseGags();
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
        if (this.#chance("bat-line", opening ? 0.3 : 0.8)) this.#say([opening ? "bat.open" : this.#sinceWicket > 0 ? "bat.new" : this.#chance("huddle", 0.2) ? ["yarn.if.wicket", "bat.new"] : ["bat.new", "yarn.if.wicket"]], "CHAT", { ...this.#score(inn), newBat: this.#short(name) });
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
        this.#reviewed = told;
        if (told && told !== "passed" && (told === "won" || told === "missed" || told === "none" || this.#chance("review", 0.75))) this.#say([`review.${told}`], "MOMENT", { ump, side: slotOf(entry, "reviewTeam") });
        return;
      }
      case "RAIN_DELAY": {
        const mins = /^(\d+)/.exec(slotOf(entry, "lostMinutes") ?? "")?.[1] ?? null;
        this.#say([this.#hash("rain") % 3 === 0 ? ["horrie.rain", "rain"] : ["rain", "horrie.rain"]], "CHAT", { mins });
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

  /** When this line, or one with the same joke, was last heard before this match; 0 for never. */
  #lastHeard(line: string): number {
    const heard = this.context.heard;
    if (!heard || heard.size === 0) return 0;
    return Math.max(heard.get(lineKey(line)) ?? 0, ...cousins(line).map((other) => heard.get(lineKey(other)) ?? 0));
  }

  /**
   * Says a line from these sections, and is true when something was said. Sections in one group are neighbours, all true of
   * the ball: a line never heard comes from the first that has one, and only then a line heard long ago. The next group is
   * asked only when the first has nothing left for this match.
   */
  #say(groups: readonly (string | readonly string[])[], weight: ColourWeight, facts: Facts): boolean {
    return groups.some((group) => this.#pick(typeof group === "string" ? [group] : group, weight, facts));
  }
  #pick(kinds: readonly string[], weight: ColourWeight, facts: Facts): boolean {
    const spoken = this.context.spoken === true;
    const ready = kinds.flatMap((name, place) => (FAMILIES[name] ?? [name]).flatMap((kind) => [SPOKEN_POOL, READ_POOL, this.context.brighton ? BRIGHTON_POOL : NO_LINES].flatMap((pool) => (pool[kind] ?? [])
      .filter(({ line, topic }) => slotsOf(line).every((slot) => facts[slot] !== null && facts[slot] !== undefined) && this.#mayTell(line, topic) && (!kind.startsWith("red.") || !hasHorrie(line) || this.#metHorrie()))
      .map(({ id, line }) => ({ id, line, kind, place, aloud: (pool === SPOKEN_POOL || (pool === BRIGHTON_POOL && brightonRecorded(line, facts))) && this.#canBeHeard(line) })))));
    let choices = ready.filter(({ line }) => !this.#used.has(line)).map((x) => ({ ...x, last: this.#lastHeard(x.line) }));
    if (choices.length > 0) {
      const fresh = choices.filter(({ last }) => last === 0), aloud = choices.filter((x) => x.aloud);
      const freshAloud = fresh.filter((x) => x.aloud);
      const first = (list: typeof choices) => list.filter(({ place }) => place === list[0]!.place);
      const oldest = (list: typeof choices) => { const least = Math.min(...list.map(({ last }) => last)); return list.filter(({ last }) => last === least); };
      // Heard as well as read: a big moment and the start and end of things are always spoken if they can be.
      const mustBeHeard = spoken && (weight === "MOMENT" || ALOUD.test(kinds[0]!));
      choices = spoken && freshAloud.length > 0 ? first(freshAloud)
        : mustBeHeard && aloud.length > 0 ? oldest(aloud)
          // Read and not heard, the start and end of things are told with their names and figures while there are new ones.
          : !spoken && ALOUD.test(kinds[0]!) && fresh.some((x) => !x.aloud) ? first(fresh.filter((x) => !x.aloud))
            : fresh.length > 0 ? first(fresh) : oldest(choices);
    } else if (this.#format === "RED_BALL") {
      const rested = ready.filter(({ kind, line }) => MAY_REPEAT.test(kind) && this.#balls - this.#used.get(line)! >= REPEAT_AFTER_BALLS)
        .sort((a, b) => this.#used.get(a.line)! - this.#used.get(b.line)!);
      choices = rested.slice(0, Math.ceil(rested.length / 3)).map((x) => ({ ...x, last: 0 }));
    }
    if (choices.length === 0) return false;
    // Horrie knocks before he talks, until he has been introduced.
    const knock = this.#metHorrie() ? undefined : choices.find(({ line }) => line === HORRIE_KNOCKS);
    const chosen = knock ?? choices[this.#hash(`line:${kinds[0]}`) % choices.length]!;
    this.#commit(chosen.kind, chosen.id, chosen.line, weight, facts);
    return true;
  }
  #canBeHeard(line: string): boolean {
    const { spoken, atHand, adult } = this.context;
    if (!spoken || !atHand || atHand.turns.length === 0) return true;
    if (atHand.turns.filter((from) => from <= this.#entry!.sequence).length % 2 === 0) return true;
    // The recordings at hand are of the older words.
    return atHand.lines.has(lineKey(line)) && !(adult === true && adultLine(line) !== line);
  }
  #commit(kind: string, lineId: string, line: string, weight: ColourWeight, facts: Facts): void {
    const sequence = this.#entry!.sequence, topic = TOPIC_OF.get(line);
    if (topic !== undefined) this.#topics.push(topic);
    if (familyOf(kind) !== null || kind.includes("saga.")) this.#lastChat = familyOf(kind);
    for (const said of [line, ...cousins(line)]) this.#used.set(said, this.#balls);
    this.#exchanges.set(sequence, {
      sequence, kind, lineId, lineKey: lineKey(line), weight,
      speeches: renderColourLine(this.context.adult === true ? adultLine(line) : line, facts),
      facts: Object.fromEntries(slotsOf(line).map((slot) => [slot, String(facts[slot])])),
    });
    if (kind.startsWith("red.")) this.#redAt = this.#balls;
    if (kind === "red.cheeky") this.#cheeky += 1;
    this.#sinceTalk = 0;
    this.#said = true;
    const gaps = GAPS[this.#format];
    this.#gap = gaps[this.#hash("gap") % gaps.length]!;
  }
  /** A joke for adults, now and then: never in a chase that is near its end, and never the same one twice in a match. */
  #adult(inn: Innings, chase: Chase | null): boolean {
    if (this.context.adult !== true) return false;
    const gap = ADULT_GAP[this.#format];
    if (this.#balls - (this.#adultAt ?? 12 - gap) < gap || !this.#chance("adult", ADULT_SHARE)) return false;
    if (chase && (inn.wickets >= 8 || chase.need <= 30 || (chase.ballsLeft !== null && chase.ballsLeft <= 30))) return false;
    const ready = Object.entries(ADULT_POOL).flatMap(([kind, lines]) => lines.map((x) => ({ kind, ...x, last: this.#lastHeard(x.line) })))
      .filter(({ line }) => !this.#used.has(line) && (!hasHorrie(line) || this.#metHorrie()) && this.#canBeHeard(line));
    // One never heard, or else the one unheard for longest.
    const least = Math.min(...ready.map(({ last }) => last)), choices = ready.filter(({ last }) => last === least);
    if (choices.length === 0) return false;
    const { kind, id, line } = choices[this.#hash("line:adult") % choices.length]!;
    this.#commit(kind, id, line, "CHAT", {});
    this.#adultAt = this.#balls;
    return true;
  }
  /** The next chapter of the next running gag, taking them in turn, those that go on from match to match first. */
  #saga(): boolean {
    const due = this.#longGags.findIndex(({ kind, chapter }) => {
      const { line } = SPOKEN_POOL[kind]![chapter]!;
      return this.#canBeHeard(line) && (!hasHorrie(line) || this.#metHorrie());
    });
    if (due >= 0) {
      const { kind, chapter } = this.#longGags.splice(due, 1)[0]!, { id, line } = SPOKEN_POOL[kind]![chapter]!;
      this.#commit(kind, id, line, "CHAT", {});
      this.#sinceSaga = 0;
      return true;
    }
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

  // ---- Brighton (owner request 22) ----

  /** The redhead with this id or, where the feed gives only a name, this name when nobody else in the match has it. */
  #redhead(id: string | null, name: string | null = null): BrightonTalk["redheads"][number] | null {
    return this.context.brighton?.redheads.find((r) => r.id === id || (name !== null && r.name === name && !this.#sharedNames.has(name))) ?? null;
  }
  /** What a redhead has just done, if one has and it is to be remarked on. */
  #redMoment(kind: "red.out" | "red.wicket" | "red.catch" | "red.boundary", who: BrightonTalk["redheads"][number] | null): boolean {
    return who !== null && this.#chance(kind, 0.65) && this.#say([kind], "MOMENT", { red: this.#short(who.name) });
  }
  /** What may be said between the moments: about the redhead batting or bowling this ball, then about the club. */
  #brightonChat(entry: CommentaryEntry): { kind: string; weight: number; red: string | null }[] {
    const brighton = this.context.brighton;
    if (!brighton) return [];
    const out: { kind: string; weight: number; red: string | null }[] = [];
    const batting = this.#redhead(idFrom(entry, "batterScore")), who = batting ?? this.#redhead(idFrom(entry, "bowlerFigures"));
    if (who && this.#balls - this.#redAt >= RED_GAP) {
      const red = this.#short(who.name);
      out.push({ kind: batting ? "red.bat" : "red.bowl", weight: 16, red });
      if (this.context.adult === true && who.adult && CHEEKY_RED_LINES_ON[who.name] === true && this.#cheeky < CHEEKY_A_MATCH) out.push({ kind: "red.cheeky", weight: 24, red });
      if (brighton.redheads.length === 2) out.push({ kind: "red.both", weight: 4, red });
    }
    if (brighton.club) out.push({ kind: "bright.cap", weight: 1, red: null }, { kind: "bright.club", weight: 2, red: null });
    return out;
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
      runs: 0, wickets: 0, legal: 0, batters: new Map(), bowlers: new Map(), standRuns: 0, dots: 0, dry: 0, fours: 0,
      overRuns: 0, overWickets: 0, overConceded: 0, overCredited: 0, overBoundaries: 0, overBowlers: new Set(),
      lastBoundaryBatter: null, falls: [], collapseAt: 0,
    };
  }

  #openingRemark(inn: Innings): void {
    this.#say([inn.index === 0 ? "open.first" : inn.target === null ? "open.red" : this.#format === "RED_BALL" ? "open.fourth" : "open.chase"], "SUMMARY", this.#score(inn));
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
      inn.fours += 1;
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

    if (wicket || !legal || DROPPED.test(entry.text) || MISFIELDED.test(entry.text)) this.#spotless = false;
    if (this.#settled(inn)) return void (this.#reviewed = null);
    if (wicket) this.#wicket(entry, inn, bowl, credited, overDone, facts);
    else if (!this.#moment(entry, inn, tags, { family, facts, boundary, again, legal, ballRuns, batBefore, batNow: bat.runs, streakBefore, overDone }))
      this.#quiet(entry, inn, chase, { family, facts, ballRuns, overDone, limited });

    // Five-day overs have no event of their own: the over is told on its last ball.
    if (!limited && overDone) {
      const overs = inn.legal / 6;
      if (!this.#exchanges.has(entry.sequence) && !this.#finished(inn)) {
        if (overs % 10 === 0) this.#say([chase && this.#chance("red-chase", 0.5) ? ["chase.red", "sum.red"] : "sum.red"], "SUMMARY", { ...facts, ...this.#standing(inn) });
        else if (this.#chance("red-over", 0.5)) this.#overRemark(inn, facts);
      }
      this.#resetOver(inn);
    }
    this.#reviewed = null;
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
    // After a review, or a wrong decision nobody could put right, no line may say the umpire was sure or the ball was plumb.
    const doubted = this.#reviewed !== null && this.#reviewed !== "passed" && this.#reviewed !== "lost";
    const how = kind === "BOWLED" ? ["wk.bowled"] : kind === "LBW" ? [doubted ? "wk.lbw.close" : "wk.lbw"] : kind === "STUMPED" ? ["wk.stumped"] : kind === "RUN_OUT" ? ["wk.runout"]
      : kind === "HIT_WICKET" ? ["wk.hit"] : entry.templateId.startsWith("W_CB_") ? ["wk.cb"] : edged ? ["wk.caught.edge"]
        : offTheBat(entry) === "in the air" && this.#chance("air", 0.25) ? ["wk.caught.air", "wk.caught"] : ["wk.caught"];
    if (credited) how.push("wk.any");

    // The wickets of a collapse: the longest recent run of three or more inside 24 balls (36 in a five-day match).
    const span = this.#format === "RED_BALL" ? 36 : 24;
    const recent = inn.falls.filter((f) => inn.legal - f.legal <= span);
    const first = recent[0]!;
    Object.assign(facts, { colW: recent.length, colR: inn.runs - first.runs, colB: Math.max(1, inn.legal - first.legal) });
    const collapsing = recent.length >= 3 && inn.wickets - inn.collapseAt >= 2;

    // What must be said on its own account, whether or not its lines have been heard before.
    const big = credited && bowl.streak === 3 ? "wk.hattrick" : inn.wickets >= 10 ? "wk.last"
      : credited && bowl.streak === 2 && !overDone && !this.#finished(inn) ? "wk.hatball"
        : credited && bowl.wickets === 5 ? "wk.fivefor" : outRuns >= 50 ? "wk.big"
          : !collapsing && outRuns === 0 && outBalls === 0 && kind === "RUN_OUT" ? "wk.diamond" : null;
    if (big === null && this.context.brighton
      && (this.#redMoment("red.out", this.#redhead(outId)) || (credited && this.#redMoment("red.wicket", this.#redhead(bowl.id)))
        || (kind === "CAUGHT" && this.#redMoment("red.catch", this.#redhead(null, fielder))))) return;
    // What may be said, or how it happened instead.
    const also = big !== null ? null : collapsing ? "wk.collapse"
      : outRuns === 0 && outBalls === 1 && !entry.templateFamily.endsWith("NON_STRIKER") && this.#chance("golden", 0.9) ? "wk.golden"
        : outRuns === 0 && outBalls > 1 && this.#chance("duck", 0.6) ? "wk.duck"
          : credited && bowl.wickets === 3 && this.#chance("three", 0.7) ? "wk.threefor"
            : inn.wickets >= 7 && this.#chance("tail", 0.35) ? "wk.tail" : null;
    const plain = also === null && credited && this.#chance("any", 0.2) ? ["wk.any", ...how] : how;
    if (this.#say([...(big ? [big] : []), also ? [also, ...plain] : plain], "MOMENT", facts) && this.#exchanges.get(entry.sequence)!.kind === "wk.collapse") inn.collapseAt = inn.wickets;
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
    if (DROPPED.test(entry.text)) return say([b.boundary === "6" ? "six.drop" : "drop"], "MOMENT");
    if (b.boundary !== null && entry.templateFamily !== "DELIVERY_BYES_LEGBYES" && b.batNow > b.batBefore && this.#redMoment("red.boundary", this.#redhead(idFrom(entry, "batterScore")))) return true;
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
      else if (!b.overDone && (this.#sinceTalk >= 2 || left! <= 6)) this.#say([chase.need <= 3 ? ["tense.one", "tense"] : "tense"], "CHAT", next);
      return;
    }
    const hopeless = chase !== null && left !== null && chase.need * 6 >= HOPELESS[this.#format] * left;
    // Tight on wickets, whatever the clock says: the last pairs and not many to get.
    if (chase && !hopeless && inn.wickets >= 8 && chase.need <= 25) {
      if (this.#sinceTalk >= 2 && !(b.overDone && b.limited)) this.#say([["tense.wkt", "tense"]], "CHAT", next);
      return;
    }
    // The over has its own remark straight after its last ball.
    if (b.overDone) return;
    const dotsEvery = b.limited ? 6 : 12;
    if (inn.dots >= dotsEvery && inn.dots % dotsEvery === 0) {
      // A wicket among them, and nobody could say that nothing is happening.
      const still = this.#sinceWicket >= inn.dots;
      if (this.#say([!still ? "dots" : this.#chance("still", 0.25) ? ["yarn.if.quiet", "dots"] : ["dots", "yarn.if.quiet"]], "CHAT", b.facts)) return;
    }
    if (this.#sinceTalk < this.#gap || this.#sinceWicket < 2) return;

    const options: [string, number][] = [];
    const brighton = this.#brightonChat(entry);
    const dryFrom = b.limited ? 30 : 60;
    if (inn.dry >= dryFrom) options.push([inn.fours > 0 ? "drought" : "drought.none", 3]);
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
      const how = hopeless ? "chase.gone" : need >= steep * balls ? "chase.steep" : inn.wickets >= 7 ? "chase.thin" : need <= easy * balls && inn.wickets <= 5 ? "chase.easy" : "chase.mid";
      options.push([how, 2.5]);
    } else if (chase && !b.limited && inn.legal % 5 === 0) options.push(["chase.red", 3]);
    // Nobody swings at the end of a chase that is nearly won.
    const late = this.#format === "T20" ? inn.legal >= 90 : this.#format === "ODI" && inn.legal >= 246;
    if (late && (chase === null || chase.need * 6 > 7 * left!)) options.push(["death", 2.5]);
    const falling = inn.falls.filter((f) => inn.legal - f.legal <= 18).length >= 2;
    if (!falling) {
      if (this.#sinceSaga >= SAGA_GAP[this.#format]) options.push(["saga", 9]);
      if (inn.index === 0 && inn.legal <= 12) options.push(["yarn.if.early", 4]);
      options.push([b.limited ? "yarn.if.limited" : "yarn.if.redball", 0.6]);
      const chat: [string, number][] = [["tale", 3], ["true", 3.2], ["laws", 1.2], ["joke", 1.2], ["wise", 1.8], ["slip", 1.4], ["banter", 3], ["horrie", 1.6], ["box", 2.6]];
      options.push(...chat.filter(([name]) => name !== this.#lastChat));
      // The second half of something that began in the box comes before any other chat.
      const second = Object.keys(SOON_AFTER).filter((topic) => topic.startsWith("box-") || topic.startsWith("blooper-")).map((topic) => FIRST_ON.get(topic)!)
        .find((line) => !this.#used.has(line) && this.#canBeHeard(line) && this.#mayTell(line, TOPIC_OF.get(line)));
      const place = second && Object.entries(YARNS).flatMap(([kind, lines]) => lines.map((x) => ({ kind, ...x }))).find(({ line }) => line === second);
      if (place) return this.#commit(place.kind, place.id, place.line, "CHAT", {});
      if (this.#adult(inn, chase)) return;
    }
    const others = options.length;
    options.push(...brighton.map(({ kind, weight }): [string, number] => [kind, weight]));
    // A bye just after two wickets, say: nothing here is true of it, so nothing is said.
    if (options.length === 0) return;
    const total = options.reduce((n, [, w]) => n + w, 0);
    let mark = ((this.#hash("quiet") >>> 6) % 10_000) / 10_000 * total;
    let start = 0;
    while (start < options.length - 1 && (mark -= options[start]![1]) >= 0) start += 1;
    if (options[start]![0] === "saga" && this.#saga()) return;
    // A Brighton line is asked for by itself: beside the many others it would seldom be chosen.
    if (start >= others) {
      const { kind, red } = brighton[start - others]!;
      if (this.#say([kind], "CHAT", { red })) return;
      start = 0;
    }
    options.length = others;
    if (others === 0) return;
    this.#say([[...options.slice(start), ...options.slice(0, start)].map(([kind]) => kind)], "CHAT", b.facts);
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
    // Those lines give the bowler the credit, so an over with only run outs in it gets one that says nothing of either.
    const kind = inn.overWickets > 0 ? (inn.overCredited === 0 ? "over.any" : inn.overRuns <= 8 ? "over.wicket" : "over.dear") : inn.overRuns === 0 ? "over.maiden" : inn.overRuns <= 3 ? "over.low" : inn.overRuns <= 8 ? "over.mid" : inn.overRuns <= 14 ? "over.high" : "over.huge";
    this.#say([inn.overWickets > 0 || inn.overRuns === 0 || inn.overRuns > 14 ? kind : [kind, "over.any"]], "CHAT", facts);
  }

  #over(): void {
    const inn = this.#innings;
    if (!inn) return;
    if (!this.#finished(inn) && inn.legal > 0) {
      const chase = this.#chase(inn);
      const overs = inn.legal / 6, asking = chase?.ballsLeft ? (chase.need * 6) / chase.ballsLeft : null;
      // Remarks on how a chase is going are for one that could still go either way.
      const live = chase !== null && asking !== null && asking >= 3 && asking < 15 && inn.wickets < 9;
      const facts: Facts = { ...this.#standing(inn), ...(chase?.facts ?? {}), overR: inn.overRuns };
      if (chase?.ballsLeft === 6 && chase.need <= 24) this.#say(["over.final"], "SUMMARY", facts);
      else if (this.#format === "T20" && overs === 6) this.#say(["sum.powerplay"], "SUMMARY", facts);
      else if (this.#format === "ODI" && overs === 10) this.#say(["sum.powerplay.od"], "SUMMARY", facts);
      else if (overs % 5 === 0) this.#say(chase ? ["sum.chase"] : ["sum.five"], "SUMMARY", facts);
      else if (this.#said) { /* The last ball has had its exchange; the feed's own line gives the over and the score. */ }
      else if (live && overs > 2 && inn.overWickets === 0 && this.#chance("over-chase", 0.45)) this.#say([["over.chase", "over.any"]], "CHAT", facts);
      else this.#overRemark(inn, chase?.facts ?? {});
    }
    // The last over of a first innings: the talk on the way to the break, before the innings is summed up.
    if (this.#finished(inn) && inn.index === 0 && this.#format !== "RED_BALL" && !this.#said && this.#chance("break", 0.6)) this.#say(["yarn.if.break"], "CHAT", {});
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
    this.#say([!limited ? "break.red" : inn.runs >= large ? "break.big" : inn.runs < small ? "break.small" : "break.mid"], "SUMMARY", this.#standing(inn));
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
    // Won with wickets to spare is still a close thing on the last few balls.
    const inn = this.#innings, balls = inn && (this.#ballLimits[inn.index] ?? ALLOCATION[this.#format]);
    const spare = inn && balls !== null && balls !== undefined ? balls - inn.legal : Infinity;
    const kinds = by === "INNINGS" ? ["end.innings"]
      : by === "RUNS" ? (margin <= 6 ? ["end.close"] : margin >= THUMPING[this.#format] ? ["end.runs.big", "end.runs"] : ["end.runs"])
        : margin <= 2 || spare <= 3 ? ["end.close"] : margin >= 8 && spare > 12 ? ["end.wkts.big", "end.wkts"] : ["end.wkts"];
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
    && (previous.context.spoken === true) === (context.spoken === true) && (previous.context.adult === true) === (context.adult === true) && JSON.stringify(previous.context.brighton) === JSON.stringify(context.brighton) && previous.context.heard === context.heard && previous.context.atHand === context.atHand && previous.context.playerNames.join("|") === context.playerNames.join("|");
  const grows = previous !== null && same && last !== null && at !== undefined
    && at.sequence === last.sequence && at.presentationDigest === last.presentationDigest && at.text === last.text;
  const lively = grows ? previous : new LivelyCommentary(context);
  for (let i = lively.consumed; i < entries.length; i += 1) lively.push(entries[i]!);
  if (context.drawn) lively.drawn();
  return lively;
}
