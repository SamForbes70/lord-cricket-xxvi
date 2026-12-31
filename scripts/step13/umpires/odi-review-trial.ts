/**
 * The trial of LC_ODI_MATCH_V3 against LC_ODI_MATCH_V2 (docs/pavilion/step13/ODI_V3_PASS_MARKS.md, which this follows to the letter).
 *
 *   node --import tsx scripts/step13/umpires/odi-review-trial.ts run <first repeat> <repeats> <folder> --worker=<k>/<n> [--parts=<most>] [--result]
 *   node --import tsx scripts/step13/umpires/odi-review-trial.ts read <first repeat> <repeats> <folder>
 *   node --import tsx scripts/step13/umpires/odi-review-trial.ts check <matches>
 *
 * One file for each 25 set-ups of a repeat, written when they are done, so a run that stops goes on from the next part and plays
 * nothing twice. `--parts` ends a run after so many. Repeats 500 to 529 are for tuning. Repeats 600 to 609 are the result and need
 * `--result`; `read` refuses a set with a part missing. `check` plays tuning matches with and without the state fingerprints, receipts and commands, and
 * compares every ball. The files are working files and are not committed.
 */
import { withoutHashes } from "./odi-review-fast.js";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { canonicalJson, type DeliveryRecorded } from "@lcxxvi/contracts";
import type { ODIAppealEvent, ODIReviewEvent } from "@lcxxvi/contracts/odi-review";
import { MATCH_UMPIRE_IDS, verdictOf, type MatchUmpireId } from "@lcxxvi/contracts/t20-review";
import type { ODISession } from "@lcxxvi/simulation";
import type { ODISessionV3 } from "@lcxxvi/simulation/odi-review";
const { generateDelivery } = await import("@lcxxvi/simulation"), { odiGeneratorRequest, odiReviewMatchAsV2, odiReviewNoteFor } = await import("@lcxxvi/simulation/odi-review");
const { captainReviewsODI } = await import("@lcxxvi/ai/odi-review-captain"), { UMPIRE_NUMBERS } = await import("@lcxxvi/data/umpires"), { homeGroundOf, playV2, playV3, startV2, startV3 } = await import("./odi-review-game.js");

type Verdict = "OUT" | "NOT_OUT" | "UMPIRES_CALL";
type Seen = Readonly<{ kind: ODIAppealEvent["kind"]; verdict: Verdict; onField: "OUT" | "NOT_OUT"; outcome: ODIReviewEvent["outcome"]; umpire: MatchUmpireId; /** The side it went against: 0 is the set-up's first team. */ against: 0 | 1; /** The dismissal the generator bowled and the one that was written. */ bowled: string | null; written: string | null }>;
type Totals = Readonly<{ runs: number; wickets: number; lbw: number; behind: number; chase: number }>;
type Row = Readonly<{ index: number; repeat: number; seed: string; user: 0 | 1; home: 0 | 1 | null; ends: readonly MatchUmpireId[]; v2: Totals; v3: Totals; appeals: readonly Seen[]; ranOut: boolean; swaps: number; swapsChanged: number }>;
type File = Readonly<{ revision: string; result: boolean; rows: readonly Row[] }>;

function totals(s: Pick<ODISession, "events" | "core" | "setup">): Totals {
  const balls = s.events.flatMap((e) => (e.type === "DELIVERY_RECORDED" ? [(e.payload as unknown as { event: DeliveryRecorded }).event] : [])), keepers = new Set(s.setup.teams.map((t) => t.keeperId));
  const [a, b] = s.core.innings.map((l) => l.innings), w = s.core.result!.winnerTeamId;
  return { runs: a!.runs + b!.runs, wickets: a!.wickets + b!.wickets, lbw: balls.filter((d) => d.dismissal?.kind === "LBW").length, behind: balls.filter((d) => d.dismissal?.kind === "CAUGHT" && keepers.has(d.dismissal.fielderId!)).length,
    chase: w === null ? 0.5 : w === b!.battingTeamId ? 1 : 0 };
}
const PLACES = { pitch: null, impact: { distanceMm: 1000, lineMm: 0, heightMm: 300 }, stumps: { lineMm: 0, heightMm: 300 } };
const ANSWERS: readonly unknown[] = [{ verdict: "OUT", edge: true, places: PLACES }, { verdict: "NOT_OUT", edge: false, places: { ...PLACES, impact: { ...PLACES.impact, lineMm: 400 } } }, { verdict: "UMPIRES_CALL", edge: false, places: { ...PLACES, stumps: { lineMm: 130, heightMm: 300 } } }];
/** O10: the note and the choice with each verdict put in the waiting match's place for an answer, and under a seed that would give another ball. */
function swapped(s: ODISessionV3): boolean {
  const note = odiReviewNoteFor(s)!, was = canonicalJson([note, captainReviewsODI(note)]);
  return ANSWERS.every((answer, n) => {
    const other = { ...s, answer, setup: { ...s.setup, seed: `${s.setup.seed}-other-${n}` }, core: { ...s.core, answer } } as unknown as ODISessionV3, again = odiReviewNoteFor(other)!;
    return canonicalJson([again, captainReviewsODI(again)]) === was;
  });
}
function one(index: number, repeat: number): Row {
  const a = startV2(index, repeat), b = startV3(index, repeat), teams = b.setup.teams.map((t) => t.teamId), user = (repeat % 2) as 0 | 1, label = teams[user]!, swap = repeat % 100 === 0;
  const home = teams.map((id) => homeGroundOf(id) === b.setup.ground.groundId), appeals: Seen[] = [];
  let swaps = 0, swapsChanged = 0;
  const step = (was: ODISessionV3, is: ODISessionV3) => {
    const at = is.events.findIndex((e, i) => i >= was.events.length && e.type === "REVIEW_DECIDED");
    if (at < 0) return;
    // The state before the ball is the state while it waited: the appeal and the review change neither the players nor the pitch.
    const r = is.events[at]!.payload as unknown as ODIReviewEvent, p = is.events[at - 1]!.payload as unknown as ODIAppealEvent, written = (is.events[at + 1]!.payload as unknown as { event: DeliveryRecorded }).event;
    appeals.push({ kind: p.kind, verdict: verdictOf(r.evidence), onField: r.onField, outcome: r.outcome, umpire: p.umpire, against: teams.indexOf(p.reviewTeamId) as 0 | 1,
      bowled: generateDelivery(odiGeneratorRequest(odiReviewMatchAsV2(was) as ODISession)).resolution.dismissal?.kind ?? null, written: written.dismissal?.kind ?? null });
  };
  const [v2, v3] = withoutHashes(() => [playV2(a, label, undefined, true), playV3(b, { user: label, lean: true, step, choose: (s) => { if (swap) { swaps += 1; swapsChanged += Number(!swapped(s)); } return captainReviewsODI(odiReviewNoteFor(s)!); } })] as const);
  return { index, repeat, seed: b.setup.seed, user, home: home[0] === home[1] ? null : home[0] ? 0 : 1, ends: b.setup.umpires.ends.map((u) => u.id), v2: totals(v2), v3: totals(v3 as never), appeals, ranOut: Object.values(v3.core.reviews.reviewsLeft).includes(0) || appeals.some((x) => x.outcome === "NO_REVIEWS_LEFT"), swaps, swapsChanged };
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
  const ratio = (f: (t: Totals) => number) => ratioOf(rows.map((r) => [f(r.v3), f(r.v2)])), per = (f: (a: Seen, r: Row) => boolean) => meanOf(rows.map((r) => count(r.appeals, (a) => f(a, r))));
  console.log(`${rows.length} seeds, ${rows.length * 2} matches, ${all.length} close appeals`);
  // The wicket marks compare what was written with what was bowled on the same balls (the paper says why).
  const bowledAs = (r: Row, of: (kind: string | null) => boolean, written: number) => written + sum(r.appeals.map((a) => Number(of(a.bowled)) - Number(of(a.written))));
  const lbw = ratioOf(rows.map((r) => [r.v3.lbw, bowledAs(r, (k) => k === "LBW", r.v3.lbw)])), wickets = ratioOf(rows.map((r) => [r.v3.wickets, bowledAs(r, (k) => k !== null, r.v3.wickets)]));
  const runs = ratio((t) => t.runs), arms = ratio((t) => t.wickets);
  mark("O1 leg-before wickets, written over bowled", inside(lbw, 0.95, 1.05), lbw, [0.95, 1.05]);
  mark("O2 all wickets, written over bowled", inside(wickets, 0.98, 1.02), wickets, [0.98, 1.02]);
  mark("O3a runs, V3 over V2", inside(runs, 0.98, 1.02), runs, [0.98, 1.02]);
  mark("O3b all wickets, V3 over V2", inside(arms, 0.97, 1.03), arms, [0.97, 1.03]);
  const balance = (of: (a: Seen) => boolean) => { const outs = count(all, (a) => of(a) && isWrong(a) && a.onField === "OUT"), nots = count(all, (a) => of(a) && isWrong(a) && a.onField === "NOT_OUT"), larger = outs >= nots ? "OUT" : "NOT_OUT";
    return { outs, nots, r: ratioOf(rows.map((r) => [count(r.appeals, (a) => of(a) && isWrong(a) && a.onField === larger), count(r.appeals, (a) => of(a) && isWrong(a) && a.onField !== larger)])) }; };
  const o4 = balance(() => true);
  mark(`O4 wrong out ${o4.outs}, wrong not out ${o4.nots}, larger over smaller`, o4.r.value <= 1.15, o4.r, [1.15]);
  const overturned = per((a) => a.outcome === "OVERTURNED"), taken = per((a) => a.outcome !== "NOT_REVIEWED" && a.outcome !== "NO_REVIEWS_LEFT");
  mark("O5 decisions overturned a match", inside(overturned, 0.8, 1.2), overturned, [0.8, 1.2]);
  mark("O6 reviews taken a match", inside(taken, 2, 4.5), taken, [2, 4.5]);
  const turned = ratioOf(rows.map((r) => [count(r.appeals, (a) => a.kind === "LBW" && a.verdict === "OUT" && a.onField === "NOT_OUT"), count(r.appeals, (a) => a.kind === "LBW" && a.verdict === "OUT")]));
  mark("O7 clear leg befores given not out, in 100", inside(turned, 0.13, 0.21), turned, [0.13, 0.21], 100);
  const side = (of: (r: Row) => 0 | 1 | null) => meanOf(rows.filter((r) => of(r) !== null).map((r) => { const s = of(r); return count(r.appeals, (a) => isWrong(a) && a.against === s) - count(r.appeals, (a) => isWrong(a) && a.against !== s); }));
  const home = side((r) => r.home), user = side((r) => r.user), zero = (r: Reading) => r.low <= 0 && r.high >= 0;
  console.log(`O9a mistakes against home less away, ${count(rows, (r) => r.home !== null)} matches: ${zero(home) ? "PASS" : "MISS"} ${at(home)}`);
  console.log(`O9b mistakes against the player's side less the computer's: ${zero(user) ? "PASS" : "MISS"} ${at(user)}`);
  const ten = MATCH_UMPIRE_IDS.map((id) => ({ id, number: UMPIRE_NUMBERS.umpires[id].clearMistakesBp / 100, r: ratioOf(rows.filter((r) => r.ends.includes(id)).map((r) => [count(r.appeals, (a) => a.umpire === id && isWrong(a)), count(r.appeals, (a) => a.umpire === id)])) }));
  const near = (u: (typeof ten)[number]) => Math.abs(u.r.value * 100 - u.number) <= 3;
  const all8 = meanOf(rows.map((r) => sum(r.appeals.map((a) => Number(isWrong(a)) - UMPIRE_NUMBERS.umpires[a.umpire].clearMistakesBp / 10000)))), less = (100 * all8.value * rows.length) / all.length;
  console.log(`O8a clear mistakes in 100 close appeals less the umpires' numbers: ${Math.abs(less) <= 1 ? "PASS" : "MISS"} ${less.toFixed(4)}`);
  console.log(`O8b each umpire within 3 in 100 of their number: ${ten.every(near) ? "PASS" : "MISS"}`);
  for (const u of ten) console.log(`   ${u.id}: ${near(u) ? "PASS" : "MISS"} number ${u.number}, measured ${at(u.r, 100, 2)}${[u.number - 3, u.number + 3].some((l) => u.r.low * 100 < l && l < u.r.high * 100) ? ", not separated" : ""}`);
  const swaps = sum(rows.map((r) => r.swaps)), changed = sum(rows.map((r) => r.swapsChanged));
  console.log(`O10 choices with the answer swapped, ${count(rows, (r) => r.repeat % 100 === 0)} matches: ${swaps > 0 && changed === 0 ? "PASS" : "MISS"} ${changed} of ${swaps} changed`);
  console.log("O11 is tests/unit/odi-review-goldens.test.ts");
  console.log("\nAlso reported");
  for (const kind of [null, ...kinds]) {
    const of = (a: Seen) => kind === null || a.kind === kind, b = balance(of), rate = (v: Verdict, on: Seen["onField"]) => ratioOf(rows.map((r) => [count(r.appeals, (a) => of(a) && a.verdict === v && a.onField === on), count(r.appeals, (a) => of(a) && a.verdict === v)]));
    console.log(`${kind ?? "both kinds"}: a match ${at(per(of))} close appeals, ${at(per((a) => of(a) && isWrong(a)))} clear mistakes, ${at(per((a) => of(a) && a.verdict === "UMPIRES_CALL"))} umpire's calls`);
    console.log(`   clearly out ${count(all, (a) => of(a) && a.verdict === "OUT")}, given not out in 100: ${at(rate("OUT", "NOT_OUT"), 100, 2)}; clearly not out ${count(all, (a) => of(a) && a.verdict === "NOT_OUT")}, given out in 100: ${at(rate("NOT_OUT", "OUT"), 100, 2)}`);
    console.log(`   wrong out ${b.outs}, wrong not out ${b.nots}, larger over smaller ${at(b.r)}`);
  }
  const behind = ratio((t) => t.behind);
  console.log(`wickets caught by the keeper, V3 over V2: ${at(behind)}`);
  console.log(`totals a match V2 ${JSON.stringify(avg(rows.map((r) => r.v2)))}\ntotals a match V3 ${JSON.stringify(avg(rows.map((r) => r.v3)))}`);
  console.log(`chases won in 100: V2 ${at(meanOf(rows.map((r) => r.v2.chase)), 100, 2)}, V3 ${at(meanOf(rows.map((r) => r.v3.chase)), 100, 2)}, V3 less V2 ${at(meanOf(rows.map((r) => r.v3.chase - r.v2.chase)), 100, 2)}`);
  console.log(`clear mistakes nobody put right, a match: ${at(per((a) => isWrong(a) && a.outcome !== "OVERTURNED"))}; matches in which a side ran out of reviews, in 100: ${at(meanOf(rows.map((r) => Number(r.ranOut))), 100, 2)}`);
  for (const outcome of ["OVERTURNED", "STRUCK_DOWN", "UMPIRES_CALL", "NOT_REVIEWED", "NO_REVIEWS_LEFT"] as const) console.log(`${outcome}: ${count(all, (a) => a.outcome === outcome)}, batting side's ${count(all, (a) => a.outcome === outcome && a.onField === "OUT")}, bowling side's ${count(all, (a) => a.outcome === outcome && a.onField === "NOT_OUT")}`);
  console.log(`overturned by umpire: ${MATCH_UMPIRE_IDS.map((id) => `${id} ${count(all, (a) => a.umpire === id && a.outcome === "OVERTURNED")} of ${count(all, (a) => a.umpire === id)}`).join(", ")}`);
  console.log(`overturned against home ${count(rows.flatMap((r) => r.appeals.filter((a) => r.home !== null && a.outcome === "OVERTURNED" && a.against === r.home)), () => true)}, away ${count(rows.flatMap((r) => r.appeals.filter((a) => r.home !== null && a.outcome === "OVERTURNED" && a.against !== r.home)), () => true)}`);
}
const avg = (ts: readonly Totals[]) => Object.fromEntries((["runs", "wickets", "lbw", "behind"] as const).map((k) => [k, Number((sum(ts.map((t) => t[k])) / ts.length).toFixed(4))]));

const [mode, firstArg, repeatsArg, folder, ...flags] = process.argv.slice(2), PART = 25, first = Number(firstArg), repeats = Number(repeatsArg), last = first + repeats - 1;
const strip = (s: { events: readonly { type: string; payload: unknown }[] }) => canonicalJson(s.events.map((e) => [e.type, { ...(e.payload as object), traceHash: null }]));
if (mode === "check") {
  for (let index = 0; index < first; index += 1) {
    const same = strip(playV3(startV3(index, 529))) === strip(withoutHashes(() => playV3(startV3(index, 529), { lean: true }))) && strip(playV2(startV2(index, 529))) === strip(withoutHashes(() => playV2(startV2(index, 529), null, undefined, true)));
    if (!same) throw new Error(`match ${index} is not the same without fingerprints`);
  }
  console.log(`${first} matches of each arm are the same with and without fingerprints`);
} else {
  const result = first === 600 && repeats === 10, parts = Array.from({ length: Math.max(0, repeats) * (100 / PART) }, (_, i) => ({ repeat: first + Math.floor(i / (100 / PART)), from: (i % (100 / PART)) * PART })), name = (p: { repeat: number; from: number }) => `${folder}/r${p.repeat}-${p.from}.json`;
  if (!folder || !(result || (first >= 500 && last <= 529))) throw new Error("usage: run | read <first repeat> <repeats> <folder>, repeats 500 to 529, or 600 to 609 whole");
  if (mode === "run") {
    if (result !== flags.includes("--result")) throw new Error("the result repeats need --result, and tuning must not have it");
    const git = (...args: string[]) => execFileSync("git", args, { encoding: "utf8" }).trim(), revision = git("rev-parse", "HEAD");
    if (result && git("status", "--porcelain") !== "") throw new Error("the result is played from a committed tree only");
    const flag = (f: string, or: string) => flags.find((x) => x.startsWith(`--${f}=`))?.split("=")[1] ?? or, [k, n] = flag("worker", "0/1").split("/").map(Number) as [number, number];
    let most = Number(flag("parts", "1000"));
    mkdirSync(folder, { recursive: true });
    for (const [i, p] of parts.entries()) {
      if (i % n !== k || existsSync(name(p))) continue;
      if (most-- <= 0) break;
      const rows = Array.from({ length: PART }, (_, at) => one(p.from + at, p.repeat));
      writeFileSync(`${name(p)}.part`, JSON.stringify({ revision, result, rows } satisfies File));
      renameSync(`${name(p)}.part`, name(p));
    }
    console.log(`worker ${k} of ${n}: ${parts.filter((p, i) => i % n === k && existsSync(name(p))).length} of ${parts.filter((_, i) => i % n === k).length} parts are there`);
  } else if (mode === "read") {
    const missing = parts.filter((p) => !existsSync(name(p)));
    if (missing.length) throw new Error(`not complete: ${missing.length} parts missing`);
    const files = parts.map((p) => JSON.parse(readFileSync(name(p), "utf8")) as File), rows = files.flatMap((f) => f.rows);
    if (new Set(rows.map((r) => r.seed)).size !== rows.length) throw new Error("a seed is counted twice");
    const whole = JSON.stringify(files);
    console.log(`revisions ${[...new Set(files.map((f) => f.revision))].join(", ")}; machine ${cpus().length} × ${cpus()[0]?.model}; working files' SHA-256 ${createHash("sha256").update(whole).digest("hex")}`);
    read(rows);
  } else throw new Error("usage: run | read | check");
}
