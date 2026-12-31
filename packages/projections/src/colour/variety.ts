/**
 * What makes two lines the same joke, and the name a line is remembered by (docs/pavilion/step13/COMMENTARY_VARIETY.md).
 * Pure: it reads the lines and nothing else.
 */
import { fnv1a32 } from "../commentary-phrases.js";

/** A line's name in the memory of what has been heard. A line that is rewritten is a new line. */
export const lineKey = (line: string): string => fnv1a32(line).toString(36);

const wordsOf = (line: string): string[] =>
  line.replace(/\{[^}]*\}/g, " ").replace(/(?:^| \| )[DBH]: /g, " ").toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) ?? [];

/** A word in no more than this many lines is a rare one. */
const RARE = 5;
/** This many words in a row, not all of them everyday ones, are the same phrase. */
const RUN = 5;

/** Jokes told in two or more lines that the rule below does not catch. */
const KNOWN: readonly RegExp[] = [
  /landlady/, /\bnephew/, /you've bought it/, /tick along, tick along/i, /to lose/, /posted (?:a cat|that one)/, /hold (?:my|your own) hand/i, /(?:pin|scone) drop\b/,
  /had lodgers/, /blood pressure/, /proper job/, /biscuits in that tin/, /never\b.* one back\b/,
];

/**
 * For each line, the others with the same joke in them: a run of five words in common, or two or more rare words. It is a
 * rule and not a reader (`apart` names pairs that are meant to go together, a story and its second half), so it misses the same thought in other words and catches a few pairs that only sound alike.
 */
export function sameJokes(lines: readonly string[], apart: (a: string, b: string) => boolean = () => false): ReadonlyMap<string, readonly string[]> {
  const words = new Map(lines.map((line) => [line, wordsOf(line)]));
  const count = new Map<string, number>();
  for (const list of words.values()) for (const word of new Set(list)) count.set(word, (count.get(word) ?? 0) + 1);
  const found = new Map<string, Set<string>>();
  const pair = (a: string, b: string) => {
    if (a === b || apart(a, b)) return;
    for (const [x, y] of [[a, b], [b, a]] as const) found.set(x, (found.get(x) ?? new Set()).add(y));
  };
  const everyday = Math.max(40, lines.length / 40);
  const phrases = new Map<string, string>(), rare = new Map<string, string[]>();
  for (const [line, list] of words) {
    for (let at = 0; at + RUN <= list.length; at += 1) {
      const run = list.slice(at, at + RUN);
      if (run.every((word) => count.get(word)! > everyday)) continue;
      const phrase = run.join(" "), first = phrases.get(phrase);
      if (first === undefined) phrases.set(phrase, line);
      else pair(first, line);
    }
    for (const word of new Set(list)) if (word.length >= 4 && count.get(word)! > 1 && count.get(word)! <= RARE) rare.set(word, [...(rare.get(word) ?? []), line]);
  }
  const shared = new Map<string, number>(), order = new Map(lines.map((line, at) => [line, at]));
  for (const group of rare.values()) for (let a = 0; a < group.length; a += 1) for (let b = a + 1; b < group.length; b += 1) {
    const key = `${order.get(group[a]!)!}|${order.get(group[b]!)!}`, n = (shared.get(key) ?? 0) + 1;
    shared.set(key, n);
    if (n === 2) pair(group[a]!, group[b]!);
  }
  for (const joke of KNOWN) {
    const told = lines.filter((line) => joke.test(line));
    for (const a of told) for (const b of told) pair(a, b);
  }
  return new Map([...found].map(([line, others]) => [line, [...others]]));
}
