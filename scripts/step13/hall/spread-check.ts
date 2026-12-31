/**
 * Marks S1 to S5 of docs/pavilion/step13/HALL_OF_FAME_TIER_FACTORS.md: the spread of ratings on careers the factors
 * never saw. The first career named is the one S4 judges (eight seasons).
 *
 *   node --import tsx scripts/step13/hall/spread-check.ts <store>=<save id>...
 */
import { TieredWorldRepository, tieredSaveOpening } from "@lcxxvi/persistence/tiered";
import {
  PAVILION_CLUB_LEVELS, PAVILION_DISCIPLINES, PAVILION_INTERNATIONAL_LEVELS, PAVILION_INTERNATIONAL_NEEDED, PAVILION_TIER_FACTORS_VERSION, createPavilionBuilder, type PavilionDiscipline, type PavilionHall,
} from "@lcxxvi/projections";
import { DiskTieredWorldStore } from "../../step5/disk-tiered-store.js";
import { storedSeasons } from "./career-seasons.js";

const careers: { name: string; club: PavilionHall; international: PavilionHall }[] = [];
for (const source of process.argv.slice(2)) {
  const [root, saveId] = source.split("=") as [string, string];
  const opening = tieredSaveOpening((await new TieredWorldRepository(new DiskTieredWorldStore(root)).load(saveId))!.state);
  const here = new Set([...opening.lifecycle.activeWorld.players.map((p) => p.playerId), ...opening.economy.freeAgents.map((f) => f.playerId)]);
  const gone = { has: (id: string) => !here.has(id) } as ReadonlySet<string>;
  const club = createPavilionBuilder({ levels: PAVILION_CLUB_LEVELS }), international = createPavilionBuilder({ levels: PAVILION_INTERNATIONAL_LEVELS, needed: PAVILION_INTERNATIONAL_NEEDED });
  for await (const s of storedSeasons(root, saveId, () => true)) {
    const season = { seasonNumber: s.seasonNumber, calendarYear: s.calendarYear, complete: true };
    club.addSeason({ ...season, matches: s.clubs }, s.digests);
    international.addSeason({ ...season, matches: s.internationals }, s.digests);
  }
  careers.push({ name: root.split("/").filter((x) => x !== "store").at(-1)!, club: club.hall(gone), international: international.hall(gone) });
}
const mark = (name: string, ok: boolean, text: string) => console.log(`${name} ${ok ? "PASS" : "FAIL"} ${text}`);
const within = (n: number | undefined, low: number, high: number) => n !== undefined && n >= low && n <= high;
const spread = (xs: readonly number[]) => { const s = [...xs].sort((a, b) => a - b), at = (q: number) => s[Math.min(s.length - 1, Math.floor(q * s.length))]; return `${s.length} ranked, lowest ${s[0]}, lower quarter ${at(0.25)}, middle ${at(0.5)}, upper quarter ${at(0.75)}, top ${s.at(-1)}`; };
const middle = (h: PavilionHall, d: PavilionDiscipline) => { const s = h.boards[d].greatestNow.map((p) => p.rating); return s[Math.floor(s.length / 2)]; };
console.log(PAVILION_TIER_FACTORS_VERSION);
for (const c of careers) for (const kind of ["club", "international"] as const) for (const d of PAVILION_DISCIPLINES) {
  const b = c[kind].boards[d];
  console.log(`${c.name} ${kind} ${d}: peaks ${b.greatestEver.slice(0, 5).map((p) => p.peak!.rating).join(" ")}; now ${b.greatestNow.length ? spread(b.greatestNow.map((p) => p.rating)) : "nobody"}`);
}
const outfield = ["BATTING", "BOWLING", "FIELDING"] as const, main = ["BATTING", "BOWLING"] as const;
const best = (h: PavilionHall, d: PavilionDiscipline) => h.boards[d].greatestEver[0]?.peak?.rating;
mark("S1", careers.every((c) => outfield.every((d) => within(best(c.club, d), 780, 950))), careers.map((c) => `${c.name} ${outfield.map((d) => best(c.club, d)).join(" ")}`).join("; "));
mark("S2", careers.every((c) => PAVILION_DISCIPLINES.every((d) => within(middle(c.club, d), 420, 560))), careers.map((c) => `${c.name} ${PAVILION_DISCIPLINES.map((d) => middle(c.club, d)).join(" ")}`).join("; "));
for (const d of main) {
  const tally = (n: number) => { const all = careers.flatMap((c) => c.club.boards[d].greatestNow.slice(0, n).map((p) => p.level)); return [1, 2, 3].map((t) => all.filter((l) => l === `tier-${t}`).length); };
  const ten = tally(10), fifty = tally(50);
  mark(`S3 ${d}`, ten[0]! > ten[2]! && fifty[1]! + fifty[2]! > 0, `top ten by tier ${ten.join(" ")}, top 50 by tier ${fifty.join(" ")}`);
}
const first = careers[0]!.international;
mark("S4", main.every((d) => first.boards[d].greatestNow.length >= 10 && within(best(first, d), 720, 950)), main.map((d) => `${d} ${first.boards[d].greatestNow.length} ranked, best peak ${best(first, d)}`).join("; "));
const top = Math.max(...careers.flatMap((c) => [c.club, c.international].flatMap((h) => PAVILION_DISCIPLINES.map((d) => best(h, d) ?? 0))));
mark("S5", top < 960, `highest anywhere ${top}`);
