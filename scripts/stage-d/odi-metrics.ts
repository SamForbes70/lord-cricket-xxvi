/**
 * Stage D research slice D1: one-day match metrics, computed the same way for real (Cricsheet) and game matches.
 *
 * RESEARCH ONLY. Pure functions over a small per-match record (`OdiMatchRecord`) that both
 * scripts/stage-d/d1-real-extract.py (real) and scripts/stage-d/d1-odi-game.ts (game) write, so one code path gives
 * both sides' numbers. Tested by tests/unit/stage-d-odi-metrics.test.ts. Nothing in the game imports this file.
 *
 * Definitions (docs/pavilion/stage-d/D1_ODI_CALIBRATION.md section 2):
 *  - phase of a ball: by legal balls bowled before it, overs 1 to 10 (< 60), 11 to 40 (< 240), 41 to 50;
 *  - legal ball: not a wide and not a no-ball;
 *  - dot: a legal ball on which no run of any kind is scored (a wicket ball with no run is a dot);
 *  - four, six: a legal ball with 4 or 6 off the bat as a boundary;
 *  - wicket: any dismissal except retired hurt and retired not out;
 *  - an innings is counted only when its record says so (`counted`): see the extraction rules.
 */

export const PHASES = ["overs1to10", "overs11to40", "overs41to50"] as const;
export type PhaseCounts = {
  /** Every delivery, legal or not. */
  balls: number;
  legal: number;
  /** Runs of every kind (bat, wides, no-balls, byes, leg-byes, penalties). */
  runs: number;
  batRuns: number;
  wkts: number;
  dots: number;
  ones: number;
  twos: number;
  threes: number;
  fours: number;
  sixes: number;
  wides: number;
  noBalls: number;
  byes: number;
  legByes: number;
};
export type DismissalCounts = { caught: number; bowled: number; lbw: number; runOut: number; stumped: number; other: number };
export type OdiInningsRecord = {
  battingTeam: string;
  bowlingTeam: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  allOut: boolean;
  /** Runs needed to win (second innings), else null. */
  target: number | null;
  /** Whether the innings enters the metrics (real: section 1 rules; game: always). */
  counted: boolean;
  phases: [PhaseCounts, PhaseCounts, PhaseCounts];
  /** Legal balls bowled when each wicket fell (the wicket ball included when legal), in order. */
  fow: number[];
  dismissals: DismissalCounts;
};
export type OdiMatchRecord = {
  matchId: string;
  date: string | null;
  teams: [string, string];
  result: "WIN" | "TIE" | "NO_RESULT";
  winner: string | null;
  innings: OdiInningsRecord[];
};

export function emptyPhase(): PhaseCounts {
  return { balls: 0, legal: 0, runs: 0, batRuns: 0, wkts: 0, dots: 0, ones: 0, twos: 0, threes: 0, fours: 0, sixes: 0, wides: 0, noBalls: 0, byes: 0, legByes: 0 };
}
export function emptyDismissals(): DismissalCounts {
  return { caught: 0, bowled: 0, lbw: 0, runOut: 0, stumped: 0, other: 0 };
}
export function phaseIndex(legalBallsBefore: number): 0 | 1 | 2 {
  return legalBallsBefore < 60 ? 0 : legalBallsBefore < 240 ? 1 : 2;
}

/** One delivery, in the common shape used to build a record. */
export type OdiBall = {
  legal: boolean;
  batRuns: number;
  wides: number;
  noBalls: number;
  byes: number;
  legByes: number;
  penalties: number;
  boundary: "NONE" | "FOUR" | "SIX";
  /** Dismissal kind (lower case, Cricsheet wording) or null. Retirements must already be removed. */
  dismissal: string | null;
};

/** Fold one delivery into an innings record (phase counts, totals, fall of wickets, dismissal kinds). */
export function addBall(inn: OdiInningsRecord, ball: OdiBall): void {
  const p = inn.phases[phaseIndex(inn.legalBalls)];
  const runs = ball.batRuns + ball.wides + ball.noBalls + ball.byes + ball.legByes + ball.penalties;
  p.balls += 1;
  p.runs += runs;
  p.batRuns += ball.batRuns;
  p.wides += ball.wides;
  p.noBalls += ball.noBalls;
  p.byes += ball.byes;
  p.legByes += ball.legByes;
  inn.runs += runs;
  if (ball.legal) {
    p.legal += 1;
    inn.legalBalls += 1;
    if (runs === 0) p.dots += 1;
    if (ball.boundary === "FOUR") p.fours += 1;
    else if (ball.boundary === "SIX") p.sixes += 1;
    else if (ball.batRuns === 1) p.ones += 1;
    else if (ball.batRuns === 2) p.twos += 1;
    else if (ball.batRuns === 3) p.threes += 1;
  }
  if (ball.dismissal !== null) {
    p.wkts += 1;
    inn.wickets += 1;
    inn.fow.push(inn.legalBalls);
    const k = ball.dismissal;
    if (k === "caught" || k === "caught and bowled") inn.dismissals.caught += 1;
    else if (k === "bowled") inn.dismissals.bowled += 1;
    else if (k === "lbw") inn.dismissals.lbw += 1;
    else if (k === "run out") inn.dismissals.runOut += 1;
    else if (k === "stumped") inn.dismissals.stumped += 1;
    else inn.dismissals.other += 1;
  }
}
export function emptyInnings(battingTeam: string, bowlingTeam: string, target: number | null): OdiInningsRecord {
  return { battingTeam, bowlingTeam, runs: 0, wickets: 0, legalBalls: 0, allOut: false, target, counted: true,
    phases: [emptyPhase(), emptyPhase(), emptyPhase()], fow: [], dismissals: emptyDismissals() };
}

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
const mean = (xs: readonly number[]) => (xs.length ? sum(xs) / xs.length : NaN);
function sd(xs: readonly number[]): number {
  if (xs.length < 2) return NaN;
  const m = mean(xs);
  return Math.sqrt(sum(xs.map((x) => (x - m) ** 2)) / (xs.length - 1));
}
/** Linear-interpolated quantile (the numpy default), q in [0, 1]. */
export function quantile(xs: readonly number[], q: number): number {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const pos = (s.length - 1) * q, lo = Math.floor(pos), hi = Math.ceil(pos);
  return s[lo]! + (s[hi]! - s[lo]!) * (pos - lo);
}
function addPhase(a: PhaseCounts, b: PhaseCounts): PhaseCounts {
  const out = emptyPhase();
  for (const k of Object.keys(out) as (keyof PhaseCounts)[]) out[k] = a[k] + b[k];
  return out;
}

/** Chase target bands (runs needed to win = first-innings total + 1). */
export const CHASE_BANDS = [
  { id: "under200", low: 0, high: 199 },
  { id: "200to249", low: 200, high: 249 },
  { id: "250to299", low: 250, high: 299 },
  { id: "300to349", low: 300, high: 349 },
  { id: "350plus", low: 350, high: Infinity },
] as const;

/** Metric values keyed by a stable id. NaN means not measurable (no data); it is written as null. */
export type Metrics = Record<string, number>;

/**
 * Every D1 metric for a set of matches. Innings-level figures use counted innings; chases use matches whose both
 * innings are counted and that ended in a result or a tie (a tie counts half a win).
 */
export function computeMetrics(matches: readonly OdiMatchRecord[]): Metrics {
  const m: Metrics = {};
  const inns = [0, 1].map((i) => matches.map((x) => x.innings[i]).filter((x): x is OdiInningsRecord => x !== undefined && x.counted));
  for (const i of [0, 1]) {
    const tag = `inn${i + 1}`, list = inns[i]!;
    const runs = list.map((x) => x.runs);
    m[`${tag}.innings`] = list.length;
    m[`${tag}.runs.mean`] = mean(runs);
    m[`${tag}.runs.sd`] = sd(runs);
    m[`${tag}.runs.p10`] = quantile(runs, 0.1);
    m[`${tag}.runs.p50`] = quantile(runs, 0.5);
    m[`${tag}.runs.p90`] = quantile(runs, 0.9);
    m[`${tag}.wickets.mean`] = mean(list.map((x) => x.wickets));
    m[`${tag}.allOut.rate`] = mean(list.map((x) => (x.allOut ? 1 : 0)));
    m[`${tag}.overs.mean`] = mean(list.map((x) => x.legalBalls / 6));
    for (const [pi, phase] of PHASES.entries()) {
      const p = list.map((x) => x.phases[pi]!).reduce(addPhase, emptyPhase());
      m[`${tag}.${phase}.runRate`] = p.legal ? (6 * p.runs) / p.legal : NaN;
      m[`${tag}.${phase}.wicketsPer10Overs`] = p.legal ? (60 * p.wkts) / p.legal : NaN;
      m[`${tag}.${phase}.dotPct`] = p.legal ? (100 * p.dots) / p.legal : NaN;
      m[`${tag}.${phase}.fourPct`] = p.legal ? (100 * p.fours) / p.legal : NaN;
      m[`${tag}.${phase}.sixPct`] = p.legal ? (100 * p.sixes) / p.legal : NaN;
    }
    const totalWkts = sum(list.map((x) => x.wickets));
    for (const [pi, phase] of PHASES.entries())
      m[`${tag}.wicketShare.${phase}`] = totalWkts ? sum(list.map((x) => x.phases[pi]!.wkts)) / totalWkts : NaN;
    for (let k = 1; k <= 10; k += 1) {
      const fell = list.filter((x) => x.fow.length >= k);
      m[`${tag}.fow${k}.share`] = list.length ? fell.length / list.length : NaN;
      m[`${tag}.fow${k}.over`] = fell.length ? mean(fell.map((x) => x.fow[k - 1]! / 6)) : NaN;
    }
  }
  // Both counted innings together: the ball mix, extras and dismissal kinds.
  const all = [...inns[0]!, ...inns[1]!];
  const p = all.flatMap((x) => x.phases).reduce(addPhase, emptyPhase());
  m["all.innings"] = all.length;
  m["all.dotPct"] = p.legal ? (100 * p.dots) / p.legal : NaN;
  m["all.fourPct"] = p.legal ? (100 * p.fours) / p.legal : NaN;
  m["all.sixPct"] = p.legal ? (100 * p.sixes) / p.legal : NaN;
  m["all.boundaryPct"] = p.legal ? (100 * (p.fours + p.sixes)) / p.legal : NaN;
  m["all.onePct"] = p.legal ? (100 * p.ones) / p.legal : NaN;
  m["all.twoThreePct"] = p.legal ? (100 * (p.twos + p.threes)) / p.legal : NaN;
  m["all.wicketPct"] = p.legal ? (100 * p.wkts) / p.legal : NaN;
  m["all.runsPerOver"] = p.legal ? (6 * p.runs) / p.legal : NaN;
  const n = all.length || NaN;
  m["all.extras.perInnings"] = (p.wides + p.noBalls + p.byes + p.legByes) / n;
  m["all.wides.perInnings"] = p.wides / n;
  m["all.noBalls.perInnings"] = p.noBalls / n;
  m["all.byes.perInnings"] = p.byes / n;
  m["all.legByes.perInnings"] = p.legByes / n;
  const d = all.reduce((acc, x) => {
    for (const k of Object.keys(acc) as (keyof DismissalCounts)[]) acc[k] += x.dismissals[k];
    return acc;
  }, emptyDismissals());
  const dt = sum(Object.values(d));
  for (const k of Object.keys(d) as (keyof DismissalCounts)[]) m[`dismissal.${k}.share`] = dt ? d[k] / dt : NaN;

  // Chases.
  const chases = matches.filter((x) => x.innings.length === 2 && x.innings[0]!.counted && x.innings[1]!.counted && x.result !== "NO_RESULT");
  const won = (x: OdiMatchRecord) => (x.result === "TIE" ? 0.5 : x.winner === x.innings[1]!.battingTeam ? 1 : 0);
  m["chase.matches"] = chases.length;
  m["chase.success"] = chases.length ? mean(chases.map(won)) : NaN;
  for (const band of CHASE_BANDS) {
    const inBand = chases.filter((x) => x.innings[0]!.runs + 1 >= band.low && x.innings[0]!.runs + 1 <= band.high);
    m[`chase.${band.id}.matches`] = inBand.length;
    m[`chase.${band.id}.share`] = chases.length ? inBand.length / chases.length : NaN;
    m[`chase.${band.id}.success`] = inBand.length ? mean(inBand.map(won)) : NaN;
  }

  // Spread across teams.
  const teams = teamSpread(matches);
  Object.assign(m, teams);
  return m;
}

/**
 * Between-team spread, by method of moments (observed variance of the team means minus the mean sampling variance):
 * first-innings runs scored and conceded per team, and the win share of matches with a result (a tie is half).
 * Teams with fewer than `minMatches` result matches are left out.
 */
export function teamSpread(matches: readonly OdiMatchRecord[], minMatches = 20): Metrics {
  const scored = new Map<string, number[]>(), conceded = new Map<string, number[]>(), wins = new Map<string, number[]>();
  const push = (map: Map<string, number[]>, k: string, v: number) => { const a = map.get(k) ?? []; a.push(v); map.set(k, a); };
  for (const x of matches) {
    const first = x.innings[0];
    if (first?.counted) { push(scored, first.battingTeam, first.runs); push(conceded, first.bowlingTeam, first.runs); }
    if (x.result !== "NO_RESULT" && x.innings.length === 2 && x.innings[0]!.counted && x.innings[1]!.counted)
      for (const t of x.teams) push(wins, t, x.result === "TIE" ? 0.5 : x.winner === t ? 1 : 0);
  }
  const eligible = [...wins.keys()].filter((t) => wins.get(t)!.length >= minMatches).sort();
  const trueSd = (map: Map<string, number[]>) => {
    const teams = eligible.filter((t) => (map.get(t)?.length ?? 0) >= 2);
    if (teams.length < 3) return NaN;
    const means = teams.map((t) => mean(map.get(t)!));
    const noise = mean(teams.map((t) => sd(map.get(t)!) ** 2 / map.get(t)!.length));
    return Math.sqrt(Math.max(0, sd(means) ** 2 - noise));
  };
  const shares = eligible.map((t) => mean(wins.get(t)!));
  const winNoise = mean(eligible.map((t) => { const s = mean(wins.get(t)!); return (s * (1 - s)) / wins.get(t)!.length; }));
  return {
    "teams.count": eligible.length,
    "teams.inn1RunsScored.trueSd": trueSd(scored),
    "teams.inn1RunsConceded.trueSd": trueSd(conceded),
    "teams.winShare.trueSd": eligible.length >= 3 ? Math.sqrt(Math.max(0, sd(shares) ** 2 - winNoise)) : NaN,
    "teams.winShare.range": eligible.length ? Math.max(...shares) - Math.min(...shares) : NaN,
  };
}

/** A deterministic 32-bit generator (mulberry32) for the match bootstrap. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Match bootstrap: the P2.5, P10, P90 and P97.5 of each metric over `reps` resamples of whole matches. */
export function bootstrapMetrics(matches: readonly OdiMatchRecord[], reps: number, seed: number): Record<string, [number, number, number, number]> {
  const rng = mulberry32(seed);
  const draws: Metrics[] = [];
  for (let r = 0; r < reps; r += 1) {
    const sample = Array.from({ length: matches.length }, () => matches[Math.floor(rng() * matches.length)]!);
    draws.push(computeMetrics(sample));
  }
  const out: Record<string, [number, number, number, number]> = {};
  for (const k of Object.keys(draws[0] ?? {})) {
    const xs = draws.map((d) => d[k]!).filter((v) => Number.isFinite(v));
    out[k] = [quantile(xs, 0.025), quantile(xs, 0.1), quantile(xs, 0.9), quantile(xs, 0.975)];
  }
  return out;
}

export type GapRow = { id: string; real: number | null; game: number | null; gapPct: number | null; withinTolerance: boolean | null };
/** Relative gap of game against real per metric, and whether it lies inside +/- tolerance (0.05 = 5%). */
export function compareMetrics(real: Metrics, game: Metrics, ids: readonly string[], tolerance = 0.05): GapRow[] {
  return ids.map((id) => {
    const r = real[id], g = game[id];
    const ok = r !== undefined && g !== undefined && Number.isFinite(r) && Number.isFinite(g);
    if (!ok) return { id, real: finite(r), game: finite(g), gapPct: null, withinTolerance: null };
    if (r === 0) return { id, real: r, game: g, gapPct: null, withinTolerance: g === 0 };
    const gap = g / r - 1;
    return { id, real: r, game: g, gapPct: round(100 * gap, 2), withinTolerance: Math.abs(gap) <= tolerance + 1e-12 };
  });
}
function finite(v: number | undefined): number | null {
  return v !== undefined && Number.isFinite(v) ? v : null;
}
export function round(v: number, digits = 4): number {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}
/** Metrics with NaN as null and values rounded, for JSON. */
export function jsonMetrics(m: Metrics, digits = 4): Record<string, number | null> {
  return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, Number.isFinite(v) ? round(v, digits) : null]));
}

/** The headline metrics of the gap table (D1 section 3), in report order. */
export const HEADLINE_METRICS = [
  "inn1.runs.mean", "inn2.runs.mean", "inn1.runs.sd", "inn1.runs.p10", "inn1.runs.p50", "inn1.runs.p90",
  "inn1.overs1to10.runRate", "inn1.overs11to40.runRate", "inn1.overs41to50.runRate",
  "inn2.overs1to10.runRate", "inn2.overs11to40.runRate", "inn2.overs41to50.runRate",
  "inn1.wickets.mean", "inn2.wickets.mean",
  "inn1.wicketShare.overs1to10", "inn1.wicketShare.overs11to40", "inn1.wicketShare.overs41to50",
  "inn1.fow1.over", "inn1.fow3.over", "inn1.fow5.over", "inn1.fow7.over",
  "all.dotPct", "all.fourPct", "all.sixPct", "all.boundaryPct",
  "all.extras.perInnings", "all.wides.perInnings", "all.noBalls.perInnings", "all.byes.perInnings", "all.legByes.perInnings",
  "inn1.allOut.rate", "inn2.allOut.rate",
  "chase.success", "chase.under200.success", "chase.200to249.success", "chase.250to299.success", "chase.300to349.success", "chase.350plus.success",
  "teams.inn1RunsScored.trueSd", "teams.inn1RunsConceded.trueSd", "teams.winShare.trueSd",
] as const;
