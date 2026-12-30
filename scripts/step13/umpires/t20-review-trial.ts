/**
 * The trial of LC_T20_MATCH_V6 against LC_T20_MATCH_V5 (docs/pavilion/step13/T20_V6_PASS_MARKS.md, which this follows to the letter).
 *
 *   node --import tsx scripts/step13/umpires/t20-review-trial.ts run <first repeat> <repeats> <folder> --worker=<k>/<n> [--result]
 *   node --import tsx scripts/step13/umpires/t20-review-trial.ts read <first repeat> <repeats> <folder>
 *
 * One file for each repeat of the 100 set-ups, written when all of them are done, so a run that stops goes on from the next
 * repeat and plays nothing twice. Repeats 500 to 549 are for tuning. Repeats 600 to 699 are the result and need `--result`; `read`
 * refuses a set with a repeat missing. No clock in the output. The files are working files and are not committed.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { canonicalJson, type DeliveryRecorded } from "@lcxxvi/contracts";
import { MATCH_UMPIRE_IDS, verdictOf, type MatchUmpireId, type T20AppealEvent, type T20ReviewEvent, type T20ReviewEvidence } from "@lcxxvi/contracts/t20-review";
import { captainReviews } from "@lcxxvi/ai/review-captain";
import { UMPIRE_NUMBERS } from "@lcxxvi/data/umpires";
import type { T20Session } from "@lcxxvi/simulation";
import { t20ReviewNoteFor, type T20SessionV6 } from "@lcxxvi/simulation/t20-review";
import { homeGroundOf, playV5, playV6, startV5, startV6 } from "./t20-review-game.js";

type Verdict = "OUT" | "NOT_OUT" | "UMPIRES_CALL";
type Seen = Readonly<{ kind: T20AppealEvent["kind"]; verdict: Verdict; onField: "OUT" | "NOT_OUT"; outcome: T20ReviewEvent["outcome"]; umpire: MatchUmpireId; /** The side it went against: 0 is the set-up's first team. */ against: 0 | 1; fullToss: boolean }>;
type Totals = Readonly<{ runs: number; wickets: number; lbw: number; behind: number; chase: number }>;
type Row = Readonly<{ index: number; repeat: number; seed: string; user: 0 | 1; home: 0 | 1 | null; ends: readonly MatchUmpireId[]; v5: Totals; v6: Totals; appeals: readonly Seen[]; ranOut: boolean; swaps: number; swapsChanged: number }>;
type File = Readonly<{ revision: string; result: boolean; rows: readonly Row[] }>;

function totals(s: Pick<T20Session, "events" | "core" | "setup">): Totals {
  const balls = s.events.flatMap((e) => (e.type === "DELIVERY_RECORDED" ? [(e.payload as unknown as { event: DeliveryRecorded }).event] : [])), keepers = new Set(s.setup.teams.map((t) => t.keeperId));
  const [a, b] = s.core.innings.map((l) => l.innings), w = s.core.result!.winnerTeamId;
  return { runs: a!.runs + b!.runs, wickets: a!.wickets + b!.wickets, lbw: balls.filter((d) => d.dismissal?.kind === "LBW").length, behind: balls.filter((d) => d.dismissal?.kind === "CAUGHT" && keepers.has(d.dismissal.fielderId!)).length,
    chase: w === null ? 0.5 : w === b!.battingTeamId ? 1 : 0 };
}
const PLACES = { pitch: null, impact: { distanceMm: 1000, lineMm: 0, heightMm: 300 }, stumps: { lineMm: 0, heightMm: 300 } };
const ANSWERS: readonly unknown[] = [{ verdict: "OUT", edge: true, places: PLACES }, { verdict: "NOT_OUT", edge: false, places: { ...PLACES, impact: { ...PLACES.impact, lineMm: 400 } } }, { verdict: "UMPIRES_CALL", edge: false, places: { ...PLACES, stumps: { lineMm: 130, heightMm: 300 } } }];
/** U9: the note and the choice with each verdict put in the waiting match's place for an answer, and under a seed that would give another ball. */
function swapped(s: T20SessionV6): boolean {
  const note = t20ReviewNoteFor(s)!, was = canonicalJson([note, captainReviews(note)]);
  return ANSWERS.every((answer, n) => {
    const other = { ...s, answer, setup: { ...s.setup, seed: `${s.setup.seed}-other-${n}` }, core: { ...s.core, answer } } as unknown as T20SessionV6, again = t20ReviewNoteFor(other)!;
    return canonicalJson([again, captainReviews(again)]) === was;
  });
}
function one(index: number, repeat: number): Row {
  const a = startV5(index, repeat), b = startV6(index, repeat), teams = b.setup.teams.map((t) => t.teamId), user = (repeat % 2) as 0 | 1, label = teams[user]!, swap = repeat % 100 < 10;
  const home = teams.map((id) => homeGroundOf(id) === b.setup.ground.groundId);
  let swaps = 0, swapsChanged = 0;
  const v5 = playV5(a, label), v6 = playV6(b, { user: label, choose: (s) => { if (swap) { swaps += 1; swapsChanged += Number(!swapped(s)); } return captainReviews(t20ReviewNoteFor(s)!); } });
  const appeals = v6.events.flatMap((e, i): Seen[] => {
    if (e.type !== "REVIEW_DECIDED") return [];
    const r = e.payload as unknown as T20ReviewEvent, p = v6.events[i - 1]!.payload as unknown as T20AppealEvent, evidence: T20ReviewEvidence = r.evidence;
    return [{ kind: p.kind, verdict: verdictOf(evidence), onField: r.onField, outcome: r.outcome, umpire: p.umpire, against: teams.indexOf(p.reviewTeamId) as 0 | 1, fullToss: evidence.kind === "LBW" && evidence.places.pitch === null }];
  });
  return { index, repeat, seed: b.setup.seed, user, home: home[0] === home[1] ? null : home[0] ? 0 : 1, ends: b.setup.umpires.ends.map((u) => u.id), v5: totals(v5), v6: totals(v6 as never), appeals, ranOut: Object.values(v6.core.reviews.reviewsLeft).includes(0) || appeals.some((x) => x.outcome === "NO_REVIEWS_LEFT"), swaps, swapsChanged };
}

const isWrong = (a: Seen) => a.verdict !== "UMPIRES_CALL" && a.verdict !== a.onField, count = <T,>(xs: readonly T[], f: (x: T) => boolean) => xs.reduce((n, x) => n + Number(f(x)), 0), sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
type Reading = Readonly<{ value: number; low: number; high: number }>;
function meanOf(xs: readonly number[]): Reading {
  const m = sum(xs) / xs.length, h = 1.96 * Math.sqrt(sum(xs.map((x) => (x - m) ** 2)) / (xs.length - 1) / xs.length);
  return { value: m, low: m - h, high: m + h };
}
function ratioOf(rows: readonly (readonly [number, number])[]): Reading {
  const n = rows.length, b = sum(rows.map((r) => r[1])), R = sum(rows.map((r) => r[0])) / b, h = (1.96 * Math.sqrt(sum(rows.map((r) => (r[0] - R * r[1]) ** 2)) / (n - 1) / n)) / (b / n);
  return { value: R, low: R - h, high: R + h };
}
function read(rows: readonly Row[]): void {
  const at = (r: Reading, scale = 1, digits = 4) => `${(r.value * scale).toFixed(digits)} (${(r.low * scale).toFixed(digits)} to ${(r.high * scale).toFixed(digits)})`;
  const mark = (name: string, pass: boolean, r: Reading, limits: readonly number[], scale = 1) => console.log(`${name}: ${pass ? "PASS" : "MISS"} ${at(r, scale)}${limits.some((l) => r.low < l && l < r.high) ? ", not separated" : ""}`);
  const inside = (r: Reading, low: number, high: number) => r.value >= low && r.value <= high, all = rows.flatMap((r) => r.appeals), kinds = ["LBW", "CAUGHT_BEHIND"] as const;
  const ratio = (f: (t: Totals) => number) => ratioOf(rows.map((r) => [f(r.v6), f(r.v5)])), per = (f: (a: Seen, r: Row) => boolean) => meanOf(rows.map((r) => count(r.appeals, (a) => f(a, r))));
  console.log(`${rows.length} seeds, ${rows.length * 2} matches, ${all.length} close appeals`);
  const lbw = ratio((t) => t.lbw), wickets = ratio((t) => t.wickets), runs = ratio((t) => t.runs);
  mark("U1 leg-before wickets, V6 over V5", inside(lbw, 0.95, 1.05), lbw, [0.95, 1.05]);
  mark("U2 all wickets, V6 over V5", inside(wickets, 0.98, 1.02), wickets, [0.98, 1.02]);
  mark("U3 runs, V6 over V5", inside(runs, 0.99, 1.01), runs, [0.99, 1.01]);
  const balance = (of: (a: Seen) => boolean) => { const outs = count(all, (a) => of(a) && isWrong(a) && a.onField === "OUT"), nots = count(all, (a) => of(a) && isWrong(a) && a.onField === "NOT_OUT"), larger = outs >= nots ? "OUT" : "NOT_OUT";
    return { outs, nots, r: ratioOf(rows.map((r) => [count(r.appeals, (a) => of(a) && isWrong(a) && a.onField === larger), count(r.appeals, (a) => of(a) && isWrong(a) && a.onField !== larger)])) }; };
  const u4 = balance(() => true);
  mark(`U4 wrong out ${u4.outs}, wrong not out ${u4.nots}, larger over smaller`, u4.r.value <= 1.1, u4.r, [1.1]);
  const overturned = per((a) => a.outcome === "OVERTURNED"), taken = per((a) => a.outcome !== "NOT_REVIEWED" && a.outcome !== "NO_REVIEWS_LEFT");
  mark("U5 decisions overturned a match", inside(overturned, 0.35, 0.65), overturned, [0.35, 0.65]);
  mark("U6 reviews taken a match", inside(taken, 1, 2.5), taken, [1, 2.5]);
  const side = (of: (r: Row) => 0 | 1 | null) => meanOf(rows.filter((r) => of(r) !== null).map((r) => { const s = of(r); return count(r.appeals, (a) => isWrong(a) && a.against === s) - count(r.appeals, (a) => isWrong(a) && a.against !== s); }));
  const home = side((r) => r.home), user = side((r) => r.user), zero = (r: Reading) => r.low <= 0 && r.high >= 0;
  console.log(`U7a mistakes against home less away, ${count(rows, (r) => r.home !== null)} matches: ${zero(home) ? "PASS" : "MISS"} ${at(home)}`);
  console.log(`U7b mistakes against the player's side less the computer's: ${zero(user) ? "PASS" : "MISS"} ${at(user)}`);
  const ten = MATCH_UMPIRE_IDS.map((id) => ({ id, number: UMPIRE_NUMBERS.umpires[id].clearMistakesBp / 100, r: ratioOf(rows.filter((r) => r.ends.includes(id)).map((r) => [count(r.appeals, (a) => a.umpire === id && isWrong(a)), count(r.appeals, (a) => a.umpire === id)])) }));
  const near = (u: (typeof ten)[number]) => Math.abs(u.r.value * 100 - u.number) <= 2;
  console.log(`U8 each umpire within 2 in 100 of their number: ${ten.every(near) ? "PASS" : "MISS"}`);
  for (const u of ten) console.log(`   ${u.id}: ${near(u) ? "PASS" : "MISS"} number ${u.number}, measured ${at(u.r, 100, 2)}${[u.number - 2, u.number + 2].some((l) => u.r.low * 100 < l && l < u.r.high * 100) ? ", not separated" : ""}`);
  const swaps = sum(rows.map((r) => r.swaps)), changed = sum(rows.map((r) => r.swapsChanged));
  console.log(`U9 choices with the answer swapped, ${count(rows, (r) => r.repeat % 100 < 10)} matches: ${swaps > 0 && changed === 0 ? "PASS" : "MISS"} ${changed} of ${swaps} changed`);
  console.log("U10 review scene frame rate: NOT RUN (no screen yet)");
  console.log("\nAlso reported");
  for (const kind of [null, ...kinds]) {
    const of = (a: Seen) => kind === null || a.kind === kind, b = balance(of), rate = (v: Verdict, on: Seen["onField"]) => ratioOf(rows.map((r) => [count(r.appeals, (a) => of(a) && a.verdict === v && a.onField === on), count(r.appeals, (a) => of(a) && a.verdict === v)]));
    console.log(`${kind ?? "both kinds"}: a match ${at(per(of))} close appeals, ${at(per((a) => of(a) && isWrong(a)))} clear mistakes, ${at(per((a) => of(a) && a.verdict === "UMPIRES_CALL"))} umpire's calls`);
    console.log(`   clearly out ${count(all, (a) => of(a) && a.verdict === "OUT")}, given not out in 100: ${at(rate("OUT", "NOT_OUT"), 100, 2)}; clearly not out ${count(all, (a) => of(a) && a.verdict === "NOT_OUT")}, given out in 100: ${at(rate("NOT_OUT", "OUT"), 100, 2)}`);
    console.log(`   wrong out ${b.outs}, wrong not out ${b.nots}, larger over smaller ${at(b.r)}`);
  }
  const behind = ratio((t) => t.behind);
  console.log(`wickets caught by the keeper, V6 over V5: ${at(behind)}`);
  console.log(`totals a match V5 ${JSON.stringify(avg(rows.map((r) => r.v5)))}\ntotals a match V6 ${JSON.stringify(avg(rows.map((r) => r.v6)))}`);
  console.log(`chases won in 100: V5 ${at(meanOf(rows.map((r) => r.v5.chase)), 100, 2)}, V6 ${at(meanOf(rows.map((r) => r.v6.chase)), 100, 2)}, V6 less V5 ${at(meanOf(rows.map((r) => r.v6.chase - r.v5.chase)), 100, 2)}`);
  console.log(`clear mistakes nobody put right, a match: ${at(per((a) => isWrong(a) && a.outcome !== "OVERTURNED"))}; matches in which a side ran out of reviews, in 100: ${at(meanOf(rows.map((r) => Number(r.ranOut))), 100, 2)}`);
  for (const outcome of ["OVERTURNED", "STRUCK_DOWN", "UMPIRES_CALL", "NOT_REVIEWED", "NO_REVIEWS_LEFT"] as const) console.log(`${outcome}: ${count(all, (a) => a.outcome === outcome)}, batting side's ${count(all, (a) => a.outcome === outcome && a.onField === "OUT")}, bowling side's ${count(all, (a) => a.outcome === outcome && a.onField === "NOT_OUT")}`);
  console.log(`overturned by umpire: ${MATCH_UMPIRE_IDS.map((id) => `${id} ${count(all, (a) => a.umpire === id && a.outcome === "OVERTURNED")} of ${count(all, (a) => a.umpire === id)}`).join(", ")}`);
  console.log(`overturned against home ${count(rows.flatMap((r) => r.appeals.filter((a) => r.home !== null && a.outcome === "OVERTURNED" && a.against === r.home)), () => true)}, away ${count(rows.flatMap((r) => r.appeals.filter((a) => r.home !== null && a.outcome === "OVERTURNED" && a.against !== r.home)), () => true)}`);
  console.log(`full tosses among leg-before appeals: ${count(all, (a) => a.fullToss)}, all without a pitching place`);
}
const avg = (ts: readonly Totals[]) => Object.fromEntries((["runs", "wickets", "lbw", "behind"] as const).map((k) => [k, Number((sum(ts.map((t) => t[k])) / ts.length).toFixed(4))]));

const [mode, firstArg, repeatsArg, folder, ...flags] = process.argv.slice(2), first = Number(firstArg), repeats = Number(repeatsArg), last = first + repeats - 1, name = (repeat: number) => `${folder}/r${repeat}.json`;
const result = first >= 600 && last <= 699;
if (!folder || !Number.isInteger(first) || !Number.isInteger(repeats) || !(result || (first >= 500 && last <= 549))) throw new Error("usage: run | read <first repeat> <repeats> <folder>, repeats 500 to 549 or 600 to 699");
if (mode === "run") {
  if (result !== flags.includes("--result")) throw new Error("the result repeats need --result, and tuning must not have it");
  const git = (...args: string[]) => execFileSync("git", args, { encoding: "utf8" }).trim(), revision = git("rev-parse", "HEAD");
  if (result && git("status", "--porcelain") !== "") throw new Error("the result is played from a committed tree only");
  const [k, n] = (flags.find((f) => f.startsWith("--worker="))?.slice(9) ?? "0/1").split("/").map(Number) as [number, number], cases = Number(flags.find((f) => f.startsWith("--cases="))?.slice(8) ?? 100);
  if (result && cases !== 100) throw new Error("the result plays every set-up");
  mkdirSync(folder, { recursive: true });
  for (let repeat = first; repeat <= last; repeat += 1) {
    if (repeat % n !== k || existsSync(name(repeat))) continue;
    const rows = Array.from({ length: cases }, (_, index) => one(index, repeat));
    writeFileSync(`${name(repeat)}.part`, JSON.stringify({ revision, result, rows } satisfies File));
    renameSync(`${name(repeat)}.part`, name(repeat));
  }
  console.log(`worker ${k} of ${n} done`);
} else if (mode === "read") {
  const missing = Array.from({ length: repeats }, (_, i) => first + i).filter((r) => !existsSync(name(r)));
  if (missing.length || (result && repeats !== 100)) throw new Error(`not complete: ${missing.length} repeats missing`);
  const files = Array.from({ length: repeats }, (_, i) => JSON.parse(readFileSync(name(first + i), "utf8")) as File), rows = files.flatMap((f) => f.rows);
  if (new Set(rows.map((r) => r.seed)).size !== rows.length) throw new Error("a seed is counted twice");
  const whole = JSON.stringify(files);
  writeFileSync(`${folder}/all.json`, whole);
  console.log(`revisions ${[...new Set(files.map((f) => f.revision))].join(", ")}; machine ${cpus().length} × ${cpus()[0]?.model}; working file ${folder}/all.json, SHA-256 ${createHash("sha256").update(whole).digest("hex")}`);
  read(rows);
} else throw new Error("usage: run | read");
