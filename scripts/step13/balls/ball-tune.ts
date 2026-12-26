/**
 * Ball choice trial, tuning only: what a pack would do over saved situations, worked out from chances instead of being
 * played. RESEARCH ONLY. It uses the chooser's straight-line worth, so it is a guide; the marks are read from real balls.
 *
 *   node --import tsx scripts/step13/balls/ball-tune.ts <moments.json,...> [--pack=<values.json>]
 *
 * Values are thousandths of a run a ball to the bowling side (17 is 0.10 runs an over).
 */
import { readFileSync } from "node:fs";
import { ballWorth, bowlerChoice, callsOf, chancesFor, comesOutPercent, conditionPercent, ratedCalls, signatureBall, stockBall, termsFor, type BallCall, type BallSituation, type ChoiceView } from "@lcxxvi/data/balls";
import type { Moment } from "./ball-probe.js";
import { packFrom } from "./ball-values.js";

const [files] = process.argv.slice(2).filter((a) => !a.startsWith("--")), flag = process.argv.find((a) => a.startsWith("--pack="))?.slice(7);
const p = packFrom(flag ? (JSON.parse(readFileSync(flag, "utf8")) as object) : {});
const moments = files!.split(",").flatMap((f) => (JSON.parse(readFileSync(f, "utf8")) as { moments: Moment[] }).moments);
const sums = new Map<string, [number, number]>();
const note = (key: string, x: number) => { const s = sums.get(key) ?? [0, 0]; s[0] += 1; s[1] += x; sums.set(key, s); };
const mean = (key: string) => { const s = sums.get(key); return s ? s[1] / s[0] : NaN; }, count = (key: string) => sums.get(key)?.[0] ?? 0;
const grounds = (what: "turnBp" | "seamBp") => { const all = [...new Map(moments.map((m) => [`${m.turnBp}|${m.seamBp}`, m[what]])).values()].sort((a, b) => b - a); return { most: new Set(all.slice(0, 3)), least: new Set(all.slice(-3)) }; };
const turn = grounds("turnBp"), seam = grounds("seamBp");
for (const m of moments) {
  const s = m.situation, control = s.bowler.control, pace = s.bowler.style === "FAST" || s.bowler.style === "MEDIUM", stock = stockBall(s.bowler.style);
  const grip = new Map(m.set.map((b) => [b.kind, b.grip]));
  // The same worth, but with the batter and plan the match knows.
  const real = (call: BallCall, seen = s.seen, repeatedBp = m.view.repeatedBp, bowler = s.bowler) => ballWorth(p, { situation: { ...s, seen, bowler } as unknown as ChoiceView["situation"], repeatedBp }, call, bowler === s.bowler ? grip.get(call.kind)! : grip.get(call.kind)! + (bowler.control - s.bowler.control));
  const facts = { matchId: m.matchId, attemptOrdinal: m.attemptOrdinal, bowlerId: s.bowler.playerId };
  const rated = ratedCalls(p, m.view, m.set), best = new Map<string, BallCall>();
  for (const r of rated) if (!best.has(r.call.kind)) best.set(r.call.kind, r.call);
  const own = bowlerChoice(p, m.view, facts).call, mix = real(own), all = callsOf(p, m.set);
  note("mix", mix); note(`mix ${pace ? "pace" : "spin"}`, mix); note("best less mix", real(rated[0]!.call) - mix); note("random less mix", all.reduce((a, c) => a + real(c), 0) / all.length - mix);
  if (process.argv.includes("--random")) for (const c of all) note(`R ${pace ? "pace" : "spin"} ${c.kind} ${c.length}`, (real(c) - mix) / all.length);
  note(`use ${own.kind}`, 1); note(`uselength ${pace ? "pace" : "spin"} ${own.length}`, 1);
  const fixed = (name: string, call: BallCall) => { const n = call.length === "YORKER" || call.length === "SHORT" ? 7000 : 0;
    note(`fixed ${name} less mix`, real(call, Array.from({ length: Math.min(12, s.seen.length) }, () => call), { ...m.view.repeatedBp, [call.length]: s.seen.length > 4 ? n : 1400 * (n ? s.seen.length : 0) }) - mix); };
  fixed("stock good", { kind: stock, length: "GOOD" }); fixed("yorker", { kind: stock, length: pace ? "YORKER" : "FULL" }); fixed("short", { kind: stock, length: "SHORT" });
  const sig = signatureBall(m.set); fixed("signature", { kind: sig, length: p.kinds[sig].aims.includes("GOOD") ? "GOOD" : p.kinds[sig].aims[0]! });
  for (const plan of ["SWING", "YORKERS", "SHORT", "CHANGE"] as const) note(`plan ${plan} less mix`, real(bowlerChoice(p, m.view, facts, plan).call) - mix);
  // B3
  const over = Math.floor(s.at.legalBalls / 6) + 1, attacking = s.aggression >= 3, last6 = s.seen.slice(-6), prev = s.seen[s.seen.length - 1], inLast = (k: string) => last6.filter((b) => b.kind === k).length;
  const kinds = new Map([...best].map(([k, c]) => [k as string, real(c)])), lengths = new Map(p.kinds[stock].aims.map((l) => [l as string, real({ kind: stock, length: l })]));
  const against = (v: Map<string, number>, k: string) => { const o = [...v].filter(([q]) => q !== k); return v.get(k)! - o.reduce((a, [, x]) => a + x, 0) / o.length; };
  const place = (good: boolean, poor: boolean) => [...(good ? ["good"] : []), ...(poor ? ["poor"] : []), "any"];
  for (const k of kinds.keys()) {
    const at = k === "STRAIGHT" ? place(m.tail, inLast(k) >= 3) : k === "BREAK" || k === "ARM_BALL" ? place(turn.most.has(m.turnBp), turn.least.has(m.turnBp)) : k.endsWith("SWINGER") ? place(over <= 3, over >= 10)
      : k.endsWith("SEAMER") ? place(seam.most.has(m.seamBp), seam.least.has(m.seamBp)) : k.endsWith("CUTTER") ? place(over >= 10, over <= 3) : ["SLOWER", "OVERSPINNER", "QUICKER"].includes(k) ? place(attacking, !attacking)
        : k === "BOUNCER" ? place(inLast(k) === 0, prev?.kind === k) : place(inLast(k) === 0, inLast(k) >= 2);
    for (const a of at) note(`B3 ${k}|${a}`, against(kinds, k));
  }
  const at: Record<string, string[]> = { YORKER: place(over >= 16, prev?.length === "YORKER"), FULL: place(over <= 3, over >= 16), GOOD: place(over <= 15, attacking && over >= 16), SHORT: place(last6.every((b) => b.length !== "SHORT"), prev?.length === "SHORT") };
  for (const l of lengths.keys()) for (const a of at[l]!) note(`B3 length ${l}|${a}`, against(lengths, l));
  // B4 and B6, on a miss, an edge or a pad
  const meanTerms = (x: BallSituation, call: BallCall, keys: readonly ("MISS" | "EDGE" | "PAD")[]) => { let t = 0; const out = comesOutPercent(p, call.kind, grip.get(call.kind) ?? 60, conditionPercent(p, call.kind, x.at, x.aggression));
    for (const came of [true, false]) { const share = (came ? out : 100 - out) / 100; if (!share) continue; const c = chancesFor(p, x, call.kind, call.length, came);
      for (const [answer, w] of [["FOOLED", c.fooled], ["PICKED", c.picked], ["AS_IT_CAME", 10000 - c.fooled - c.picked]] as const) { const q = termsFor(p, x, call.kind, call.length, came, answer).contact; t += share * (w / 10000) * keys.reduce((a, k) => a + q[k] * ({ MISS: 7.7, EDGE: 6, PAD: 3.1 })[k], 0) / keys.reduce((a, k) => a + ({ MISS: 7.7, EDGE: 6, PAD: 3.1 })[k], 0); } } return t; };
  const others = [...best.values()].filter((c) => c.kind !== own.kind).slice(0, 2), pair = others.length === 2 ? others : [others[0]!, others[0]!];
  const same = meanTerms({ ...s, seen: [...s.seen, own, own] }, own, ["MISS", "EDGE"]), varied = meanTerms({ ...s, seen: [...s.seen, ...pair] }, own, ["MISS", "EDGE"]);
  const charged = own.length === "YORKER" || own.length === "SHORT" ? 2800 : 0;
  note("B4 same less varied, bp", same - varied - charged);
  if (pace && (over <= 3 || (over >= 10 && over <= 15))) { const sw = m.set.find((b) => b.kind.endsWith("SWINGER"))!.kind; for (const length of ["FULL", "GOOD"] as const) note(`B6 swing ${over <= 3 ? "early" : "late"}`, meanTerms(s, { kind: sw, length }, ["MISS", "EDGE", "PAD"]) - meanTerms(s, { kind: "STRAIGHT", length }, ["MISS", "EDGE", "PAD"])); }
  // B5, roughly: the same set, better and worse gripped, against the stock ball
  const as = (r: number) => ({ ...s.bowler, control: r, variation: r }), stockGood: BallCall = { kind: stock, length: "GOOD" };
  note("B5 good less poor", real(own, s.seen, m.view.repeatedBp, as(75)) - real(stockGood, s.seen, m.view.repeatedBp, as(75)) - real(own, s.seen, m.view.repeatedBp, as(50)) + real(stockGood, s.seen, m.view.repeatedBp, as(50)));
}
for (const [k] of [...sums].sort((a, b) => (a[0] < b[0] ? -1 : 1))) if (!k.startsWith("B3") && !k.startsWith("use") && !k.startsWith("R ")) console.log(`${k.padEnd(32)} ${mean(k).toFixed(1)}  (${count(k)})`);
console.log(`use ${[...sums].filter(([k]) => k.startsWith("use")).sort((a, b) => b[1][0] - a[1][0]).map(([k, s]) => `${k.replace(/^use(length)? ?/, "")} ${((100 * s[0]) / moments.length).toFixed(1)}`).join(", ")}`);
for (const k of [...new Set([...sums.keys()].filter((x) => x.startsWith("B3")).map((x) => x.split("|")[0]!))].sort()) {
  const g = mean(`${k}|good`), b = mean(`${k}|poor`);
  console.log(`${k.padEnd(20)} good ${g.toFixed(0).padStart(5)} (${count(`${k}|good`)})  poor ${b.toFixed(0).padStart(5)} (${count(`${k}|poor`)})  any ${mean(`${k}|any`).toFixed(0).padStart(5)}  ${g >= 17 && b <= -17 ? "ok" : "<<"}`);
}
// --random: what each call of a careless caller adds to the loss, and the call's own mean loss.
const parts = [...sums].filter(([k]) => k.startsWith("R ")).sort((a, b) => a[1][1] - b[1][1]);
for (const [k, x] of parts.slice(0, 30)) console.log(`${k.padEnd(30)} ${(x[1] / moments.length).toFixed(1)}`);
