/**
 * What the rows of nations-measure.ts say, against the proof targets of docs/pavilion/step13/REAL_NATIONS.md.
 *
 *   npx vite-node scripts/step13/careers/nations-summary.ts <rows.jsonl>
 *
 * MEASUREMENT ONLY: nothing in the game imports this file, and its output is not committed.
 */
import { readFileSync } from "node:fs";
import type { NationsRow } from "./nations-measure.js";

const rows = readFileSync(process.argv[2]!, "utf8").trim().split("\n").map((l) => JSON.parse(l) as NationsRow), real = rows.filter((r) => r.version === "V28");
const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length, line = (name: string, value: string, pass: boolean | null) => console.log(`${pass === null ? "    " : pass ? "PASS" : "FAIL"}  ${name}: ${value}`);
const names = ["India", "England", "Australia", "New Zealand", "South Africa", "Pakistan", "West Indies", "Bangladesh"], nameOf = (id: string) => names[Number(id.slice(-2)) - 1]!;
const moved = real.map((r) => r.closing.filter((c, i) => r.opening.findIndex((o) => o.nationId === c.nationId) !== i).length);
const ends = real.flatMap((r) => r.matches.filter((m) => m.winner && [r.opening[0]!.nationId, r.opening[7]!.nationId].every((id) => id === m.host || id === m.away)).map((m) => (m.winner === r.opening[0]!.nationId ? 1 : 0) as number));
const fewest = Math.min(...real.map((r) => r.fewestAvailable)), away = Math.max(...real.map((r) => r.mostAwayPerClub)), squads = real.flatMap((r) => r.squads), slow = Math.max(...real.map((r) => r.seasonMs));
line("seasons finished", String(real.length), null);
line("fewest players a club had available (at least 14)", String(fewest), fewest >= 14);
line("most away from one club in a window (at most 6)", String(away), away <= 6);
line("nations changing place a season (1.5 to 4)", mean(moved).toFixed(1), mean(moved) >= 1.5 && mean(moved) <= 4);
line("nations that led the ranking", [...new Set(real.flatMap((r) => [r.opening[0]!, r.closing[0]!].map((x) => nameOf(x.nationId))))].join(", "), null);
if (ends.length > 0) line("first beats eighth (60 to 85%)", `${Math.round(100 * mean(ends))}% of ${ends.length}`, mean(ends) >= 0.6 && mean(ends) <= 0.85);
line("longest season (under 150 s of processor time)", `${Math.round(slow / 1000)} s`, slow < 150_000);
line("squads short of thirteen", String(squads.filter((s) => s.size < 13).length), squads.every((s) => s.size >= 13));
line("juniors who played", `${real.reduce((n, r) => n + r.juniorsPlayed, 0)} of ${squads.filter((s) => s.junior).length} named`, null);
for (const [i, name] of names.entries()) {
  const id = `nation-0${i + 1}`, mine = squads.filter((s) => s.nationId === id), played = real.flatMap((r) => r.matches).filter((m) => m.host === id || m.away === id);
  console.log(`      ${name.padEnd(13)} invented in a squad ${mean(mine.map((s) => s.home)).toFixed(1).padStart(4)} (${Math.min(...mine.map((s) => s.home))} to ${Math.max(...mine.map((s) => s.home))})  won ${played.filter((m) => m.winner === id).length} of ${played.length}  points ${real.map((r) => r.closing.find((c) => c.nationId === id)!.points).join(" ")}  club players ${real.map((r) => r.clubPlayers[id] ?? 0).join(" ")}`);
}
const key = (r: NationsRow) => `${r.seed}:${r.season}`, firstNaming = (r: NationsRow) => r.club.filter((c) => c[0] < [...new Set(r.club.map((x) => x[0]))].sort()[4]!);
for (const old of rows.filter((r) => r.version === "V27" && r.season === 1)) {
  const now = real.find((r) => key(r) === key(old)), a = firstNaming(old), b = now && firstNaming(now);
  if (b) line(`club matches before the first call-ups the same as V27, ${old.seed}`, `${a.filter((c, i) => JSON.stringify(c) === JSON.stringify(b[i])).length} of ${a.length}`, JSON.stringify(a) === JSON.stringify(b));
}
