/**
 * How often the commentators repeat themselves (docs/pavilion/step13/COMMENTARY_VARIETY.md, which holds the pass marks):
 *   npx tsc -b && npx tsx scripts/commentary-variety.ts              every format, about a minute
 *   npx tsx scripts/commentary-variety.ts sections                   the same, then what each section uses and holds
 *   npx tsx scripts/commentary-variety.ts long                       thirty T20 matches in a row and nothing else, to see when repeats start
 * One player with the voices on plays the matches in a row and hears all of it. A line counts as heard before when the same
 * line as written was used in an earlier match, whatever names and figures it had in it then: the joke is the same.
 */
import type { Format } from "@lcxxvi/contracts";
import * as colour from "../packages/projections/dist/colour/projector.js";
import { contextFor, feedFor, playMatch } from "../tests/helpers/lively-matches.js";

const { COLOUR_POOL, SPOKEN_POOL, projectLivelyCommentary } = colour;
const CHAT = /^(?:tale|joke|wise|slip|banter|horrie|saga|box|yarn)\b/;
const RUNS: [Format, number][] = process.argv[2] === "long" ? [["T20", 30]] : [["T20", 12], ["ODI", 4], ["RED_BALL", 2]];

const lineOf = new Map<string, string>();
for (const [kind, lines] of Object.entries(COLOUR_POOL)) lines.forEach((line, at) => lineOf.set(`${kind}.${at}`, line));
for (const lines of Object.values(SPOKEN_POOL)) for (const { id, line } of lines) lineOf.set(id, line);
const recordable = new Set(Object.values(SPOKEN_POOL).flat().map(({ id }) => id));
const lineKey = (colour as { lineKey?: (line: string) => string }).lineKey ?? ((line: string) => line);
const alike = (colour as { alike?: (a: string, b: string) => boolean }).alike;

const groupOf = (kind: string) => (/^(?:yarn\.)?saga\./.test(kind) ? "saga" : kind);
const percent = (n: number, of: number) => `${Math.round((100 * n) / Math.max(1, of))}%`;
const used: Record<string, Record<string, number>> = {};
const started = performance.now();
for (const [format, count] of RUNS) {
  const heard = new Map<string, number>(), times = new Map<string, number>(), perKind: Record<string, number> = (used[format] = {});
  console.log(`\n${format}: ${count} matches in a row`);
  console.log("match  exchanges  heard before   chat  heard before  match talk heard before  repeats  alike  can be heard  moments silent");
  for (let i = 0; i < count; i += 1) {
    const match = playMatch(format, i);
    const talk = [...projectLivelyCommentary(feedFor(match), { ...contextFor(match), spoken: true, ...(alike ? { heard } : {}) }).values()];
    const lines = talk.map((x) => lineOf.get(x.lineId)!), before = lines.map((line) => heard.has(lineKey(line)));
    const chat = talk.map((x) => CHAT.test(x.kind)), isMoment = talk.map((x) => x.weight === "MOMENT");
    const tally = (test: (at: number) => boolean) => talk.filter((_, at) => test(at)).length;
    let pairs = 0;
    if (alike) for (let a = 0; a < lines.length; a += 1) for (let b = a + 1; b < lines.length; b += 1) if (lines[a] !== lines[b] && alike(lines[a]!, lines[b]!)) pairs += 1;
    const chats = tally((at) => chat[at]!), chatBefore = tally((at) => chat[at]! && before[at]!), all = tally((at) => before[at]!);
    console.log([
      String(i + 1).padStart(5), String(talk.length).padStart(10), `${all} ${percent(all, talk.length)}`.padStart(13), String(chats).padStart(6), `${chatBefore} ${percent(chatBefore, chats)}`.padStart(13),
      `${all - chatBefore} ${percent(all - chatBefore, talk.length - chats)}`.padStart(23), String(lines.length - new Set(lines).size).padStart(8), String(alike ? pairs : "-").padStart(6),
      percent(tally((at) => recordable.has(talk[at]!.lineId)), talk.length).padStart(13), String(tally((at) => isMoment[at]! && !recordable.has(talk[at]!.lineId))).padStart(15),
    ].join(" "));
    talk.forEach((x) => (perKind[groupOf(x.kind)] = (perKind[groupOf(x.kind)] ?? 0) + 1 / count));
    for (const line of new Set(lines)) {
      heard.set(lineKey(line), i + 1);
      times.set(line, (times.get(line) ?? 0) + 1);
    }
  }
  const [most, n] = [...times].sort((a, b) => b[1] - a[1])[0]!;
  console.log(`heard most: in ${n} of ${count}: ${most.slice(0, 100)}`);
}
if (process.argv[2] === "sections") {
  console.log("\nsection              T20/match  ODI/match  five-day  recordable  written with facts  T20 matches before a recordable line comes round");
  const kinds = [...new Set([...Object.keys(COLOUR_POOL), ...Object.keys(SPOKEN_POOL)])].filter((k) => !/^(?:yarn\.)?saga\./.test(k));
  for (const kind of kinds.sort((a, b) => (used.T20![b] ?? 0) - (used.T20![a] ?? 0))) {
    const spoken = SPOKEN_POOL[kind]?.length ?? 0, t20 = used.T20![kind] ?? 0;
    console.log(kind.padEnd(20), ...["T20", "ODI", "RED_BALL"].map((f) => (used[f]![kind] ?? 0).toFixed(1).padStart(10)), String(spoken).padStart(10), String((COLOUR_POOL[kind] ?? []).filter((l) => l.includes("{")).length).padStart(12), (t20 ? (spoken / t20).toFixed(1) : "-").padStart(12));
  }
}
console.log(`\n${Object.values(SPOKEN_POOL).flat().length} lines can be recorded, ${Object.values(COLOUR_POOL).flat().filter((l) => l.includes("{")).length} have a name or a figure. ${Math.round((performance.now() - started) / 1000)} seconds.`);
