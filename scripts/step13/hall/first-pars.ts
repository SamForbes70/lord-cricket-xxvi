/**
 * The average player of each level's first season, from the measuring careers' own season 1.
 *
 *   node --import tsx scripts/step13/hall/first-pars.ts <careers dir> <name>...
 */
import { PAVILION_FIRST_SEASON_PAR, createPavilionBuilder, type PavilionLevel, type PavilionPar } from "@lcxxvi/projections";
import { storedSeasons } from "./career-seasons.js";

const [dir, ...names] = process.argv.slice(2);
if (!dir || names.length === 0) throw new Error("usage: first-pars.ts <careers dir> <name>...");
const even: PavilionLevel = { firstPar: PAVILION_FIRST_SEASON_PAR, factors: { BATTING: 1000, BOWLING: 1000, FIELDING: 1000, KEEPING: 1000 } };
const rows: Record<string, PavilionPar>[] = [];
for (const name of names) {
  const builder = createPavilionBuilder({ levels: { "tier-1": even, "tier-2": even, "tier-3": even, international: even } });
  for await (const s of storedSeasons(`${dir}/${name}/store`, `tiered-${name}`, (n) => n === 1)) {
    builder.addSeason({ seasonNumber: 1, calendarYear: s.calendarYear, complete: true, matches: [...s.clubs, ...s.internationals] }, s.digests);
    break;
  }
  rows.push(builder.hall().nextPars);
}
const mean = (pick: (p: PavilionPar) => number, level: string) => Math.round(rows.reduce((n, r) => n + pick(r[level]!), 0) / rows.length);
for (const level of ["tier-1", "tier-2", "tier-3", "international"]) {
  const m = (pick: (p: PavilionPar) => number) => mean(pick, level);
  console.log(`${level}: first(${m((p) => p.batting.runs)}, ${m((p) => p.batting.innings)}, ${m((p) => p.batting.balls)}, ${m((p) => p.bowling.conceded)}, ${m((p) => p.bowling.balls)}, ${m((p) => p.bowling.wickets)}, ${m((p) => p.fieldingX1000)}, ${m((p) => p.keepingX1000)})`);
}
