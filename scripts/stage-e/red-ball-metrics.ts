/**
 * Stage E research slice E1: five-day (Test) match metrics, computed the same way for real (Cricsheet) and game matches.
 *
 * RESEARCH ONLY. Pure functions over a small per-match record (`RedMatchRecord`) that both
 * scripts/stage-e/e1-real-extract.py (real) and scripts/stage-e/e1-red-game.ts (game) write, so one code path gives
 * both sides' numbers. Tested by tests/unit/stage-e-red-ball-metrics.test.ts. Nothing in the game imports this file.
 * The red-ball counterpart of scripts/stage-d/odi-metrics.ts.
 *
 * Definitions (docs/pavilion/stage-e/E1_RED_BALL_CALIBRATION.md section 2):
 *  - phase of a ball: by legal balls bowled in the innings before it, overs 1 to 20 (< 120), 21 to 80 (< 480), 81 on
 *    (the game offers a new ball after 80 overs; real sides take it at or soon after 80 overs);
 *  - legal ball: not a wide and not a no-ball;
 *  - dot: a legal ball on which no run of any kind is scored (a wicket ball with no run is a dot);
 *  - four, six: a legal ball with 4 or 6 off the bat as a boundary;
 *  - wicket: any dismissal except retired hurt and retired not out;
 *  - innings end: ALL_OUT (10 wickets, or fewer with the rest absent hurt), DECLARED, TARGET_REACHED (the last innings
 *    of a match won by wickets) or MATCH_ENDED (stopped by the end of the match: a draw, or an abandoned innings);
 *    an innings is "completed" when it ended ALL_OUT, DECLARED or TARGET_REACHED.
 */

export const PHASES = ["overs1to20", "overs21to80", "overs81on"] as const;
export type PhaseCounts = {
  balls: number;
  legal: number;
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
  /** Wickets caught (caught and caught and bowled), and bowled or lbw, by phase. */
  caught: number;
  bowledLbw: number;
  /** Bowled and lbw wickets separately, by phase (added for E2; records written before E2 lack them). */
  bowled: number;
  lbw: number;
};
export type DismissalCounts = { caught: number; bowled: number; lbw: number; runOut: number; stumped: number; other: number };
export type InningsEnd = "ALL_OUT" | "DECLARED" | "TARGET_REACHED" | "MATCH_ENDED";
export type RedInningsRecord = {
  battingTeam: string;
  bowlingTeam: string;
  /** Runs of every kind, plus any innings-level penalty runs. */
  runs: number;
  wickets: number;
  legalBalls: number;
  end: InningsEnd;
  /** Runs needed to win (fourth innings), else null. */
  target: number | null;
  phases: [PhaseCounts, PhaseCounts, PhaseCounts];
  /** Legal balls bowled in the innings when each wicket fell, in order. */
  fow: number[];
  dismissals: DismissalCounts;
};
export type RedMatchRecord = {
  matchId: string;
  date: string | null;
  teams: [string, string];
  /** NO_RESULT: abandoned with no ball bowled (left out of every metric). */
  result: "WIN" | "DRAW" | "TIE" | "NO_RESULT";
  winner: string | null;
  winBy: "INNINGS" | "RUNS" | "WICKETS" | null;
  innings: RedInningsRecord[];
};

export function emptyPhase(): PhaseCounts {
  return { balls: 0, legal: 0, runs: 0, batRuns: 0, wkts: 0, dots: 0, ones: 0, twos: 0, threes: 0, fours: 0, sixes: 0, wides: 0, noBalls: 0, byes: 0, legByes: 0, caught: 0, bowledLbw: 0, bowled: 0, lbw: 0 };
}
export function emptyDismissals(): DismissalCounts {
  return { caught: 0, bowled: 0, lbw: 0, runOut: 0, stumped: 0, other: 0 };
}
export function phaseIndex(legalBallsBefore: number): 0 | 1 | 2 {
  return legalBallsBefore < 120 ? 0 : legalBallsBefore < 480 ? 1 : 2;
}

/** One delivery, in the common shape used to build a record. */
export type RedBall = {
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

/** Fold one delivery into an innings record. The same fold as add_ball in scripts/stage-e/e1-real-extract.py. */
export function addBall(inn: RedInningsRecord, ball: RedBall): void {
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
    if (k === "caught" || k === "caught and bowled") { inn.dismissals.caught += 1; p.caught += 1; }
    else if (k === "bowled") { inn.dismissals.bowled += 1; p.bowledLbw += 1; p.bowled += 1; }
    else if (k === "lbw") { inn.dismissals.lbw += 1; p.bowledLbw += 1; p.lbw += 1; }
    else if (k === "run out") inn.dismissals.runOut += 1;
    else if (k === "stumped") inn.dismissals.stumped += 1;
    else inn.dismissals.other += 1;
  }
}
export function emptyInnings(battingTeam: string, bowlingTeam: string, target: number | null): RedInningsRecord {
  return { battingTeam, bowlingTeam, runs: 0, wickets: 0, legalBalls: 0, end: "MATCH_ENDED", target,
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
export const completed = (x: RedInningsRecord) => x.end !== "MATCH_ENDED";
const fullPhase = (x: RedInningsRecord) => x.phases.reduce(addPhase, emptyPhase());

/** Fourth-innings target bands (runs needed to win). */
export const CHASE_BANDS = [
  { id: "under150", low: 0, high: 149 },
  { id: "150to249", low: 150, high: 249 },
  { id: "250to349", low: 250, high: 349 },
  { id: "350plus", low: 350, high: Infinity },
] as const;

export type Metrics = Record<string, number>;

/** Matches that enter the metrics: every match with at least one ball (abandoned matches are left out). */
export const played = (matches: readonly RedMatchRecord[]) => matches.filter((x) => x.result !== "NO_RESULT");

/** Whether the follow-on was available: two completed innings and the side batting first ahead by 200 or more. */
export function followOnAvailable(x: RedMatchRecord): boolean {
  const [a, b] = x.innings;
  return !!a && !!b && completed(a) && completed(b) && a.battingTeam !== b.battingTeam && a.runs - b.runs >= 200;
}
export function followOnEnforced(x: RedMatchRecord): boolean {
  const [, b, c] = x.innings;
  return !!b && !!c && c.battingTeam === b.battingTeam;
}
/** The chase (fourth innings) outcome for the chasing side: 1 won, 0.5 tie, 0 lost, null drawn. */
export function chaseOutcome(x: RedMatchRecord): 1 | 0.5 | 0 | null {
  const c = x.innings[3]!;
  if (x.result === "TIE") return 0.5;
  if (x.result === "DRAW") return null;
  return x.winner === c.battingTeam ? 1 : 0;
}

/** Every E1 metric for a set of matches. */
export function computeMetrics(all: readonly RedMatchRecord[]): Metrics {
  const m: Metrics = {};
  const matches = played(all);
  m["matches"] = matches.length;
  for (let k = 0; k < 4; k += 1) {
    const tag = `inn${k + 1}`;
    const started = matches.map((x) => x.innings[k]).filter((x): x is RedInningsRecord => x !== undefined);
    const done = started.filter(completed);
    m[`${tag}.started`] = started.length;
    m[`${tag}.completed`] = done.length;
    const p = started.map(fullPhase).reduce(addPhase, emptyPhase());
    m[`${tag}.runRate`] = p.legal ? (6 * p.runs) / p.legal : NaN;
    m[`${tag}.wicketsPer10Overs`] = p.legal ? (60 * p.wkts) / p.legal : NaN;
    m[`${tag}.runsPerWicket`] = p.wkts ? p.runs / p.wkts : NaN;
    if (k === 3) continue;
    const runs = done.map((x) => x.runs);
    m[`${tag}.runs.mean`] = mean(runs);
    m[`${tag}.runs.sd`] = sd(runs);
    m[`${tag}.runs.p10`] = quantile(runs, 0.1);
    m[`${tag}.runs.p50`] = quantile(runs, 0.5);
    m[`${tag}.runs.p90`] = quantile(runs, 0.9);
    m[`${tag}.overs.mean`] = mean(done.map((x) => x.legalBalls / 6));
    m[`${tag}.wickets.mean`] = mean(done.map((x) => x.wickets));
    m[`${tag}.allOut.rate`] = mean(done.map((x) => (x.end === "ALL_OUT" ? 1 : 0)));
    m[`${tag}.declared.rate`] = mean(done.map((x) => (x.end === "DECLARED" ? 1 : 0)));
  }
  // Every ball of every innings: the ball mix, phase rates, extras and dismissal kinds.
  const innings = matches.flatMap((x) => x.innings);
  for (const [pi, phase] of PHASES.entries()) {
    const p = innings.map((x) => x.phases[pi]!).reduce(addPhase, emptyPhase());
    m[`${phase}.runRate`] = p.legal ? (6 * p.runs) / p.legal : NaN;
    m[`${phase}.wicketsPer10Overs`] = p.legal ? (60 * p.wkts) / p.legal : NaN;
    m[`${phase}.dotPct`] = p.legal ? (100 * p.dots) / p.legal : NaN;
    m[`${phase}.fourPct`] = p.legal ? (100 * p.fours) / p.legal : NaN;
    m[`${phase}.sixPct`] = p.legal ? (100 * p.sixes) / p.legal : NaN;
    m[`${phase}.caughtPer10Overs`] = p.legal ? (60 * p.caught) / p.legal : NaN;
    m[`${phase}.bowledLbwPer10Overs`] = p.legal ? (60 * p.bowledLbw) / p.legal : NaN;
    m[`${phase}.bowledPer10Overs`] = p.legal ? (60 * p.bowled) / p.legal : NaN;
    m[`${phase}.lbwPer10Overs`] = p.legal ? (60 * p.lbw) / p.legal : NaN;
    m[`${phase}.onePct`] = p.legal ? (100 * p.ones) / p.legal : NaN;
    m[`${phase}.twoThreePct`] = p.legal ? (100 * (p.twos + p.threes)) / p.legal : NaN;
    m[`${phase}.nonBoundaryRunsPerBall`] = p.legal ? (p.runs - 4 * p.fours - 6 * p.sixes) / p.legal : NaN;
  }
  const p = innings.map(fullPhase).reduce(addPhase, emptyPhase());
  m["all.innings"] = innings.length;
  m["all.runRate"] = p.legal ? (6 * p.runs) / p.legal : NaN;
  m["all.runsPerWicket"] = p.wkts ? p.runs / p.wkts : NaN;
  m["all.ballsPerWicket"] = p.wkts ? p.legal / p.wkts : NaN;
  m["all.dotPct"] = p.legal ? (100 * p.dots) / p.legal : NaN;
  m["all.onePct"] = p.legal ? (100 * p.ones) / p.legal : NaN;
  m["all.twoThreePct"] = p.legal ? (100 * (p.twos + p.threes)) / p.legal : NaN;
  m["all.fourPct"] = p.legal ? (100 * p.fours) / p.legal : NaN;
  m["all.sixPct"] = p.legal ? (100 * p.sixes) / p.legal : NaN;
  const hundredOvers = p.legal / 600 || NaN;
  m["all.extras.per100Overs"] = (p.wides + p.noBalls + p.byes + p.legByes) / hundredOvers;
  m["all.wides.per100Overs"] = p.wides / hundredOvers;
  m["all.noBalls.per100Overs"] = p.noBalls / hundredOvers;
  m["all.byes.per100Overs"] = p.byes / hundredOvers;
  m["all.legByes.per100Overs"] = p.legByes / hundredOvers;
  const d = innings.reduce((acc, x) => {
    for (const k of Object.keys(acc) as (keyof DismissalCounts)[]) acc[k] += x.dismissals[k];
    return acc;
  }, emptyDismissals());
  const dt = sum(Object.values(d));
  for (const k of Object.keys(d) as (keyof DismissalCounts)[]) m[`dismissal.${k}.share`] = dt ? d[k] / dt : NaN;

  // Results.
  const n = matches.length || NaN;
  const count = (f: (x: RedMatchRecord) => boolean) => matches.filter(f).length;
  m["result.draw.rate"] = count((x) => x.result === "DRAW") / n;
  m["result.tie.rate"] = count((x) => x.result === "TIE") / n;
  m["result.batFirstWin.rate"] = count((x) => x.result === "WIN" && x.winner === x.innings[0]?.battingTeam) / n;
  m["result.batSecondWin.rate"] = count((x) => x.result === "WIN" && x.winner !== x.innings[0]?.battingTeam) / n;
  m["result.inningsWin.rate"] = count((x) => x.winBy === "INNINGS") / n;
  m["result.runsWin.rate"] = count((x) => x.winBy === "RUNS") / n;
  m["result.wicketsWin.rate"] = count((x) => x.winBy === "WICKETS") / n;
  m["match.innings.mean"] = mean(matches.map((x) => x.innings.length));
  m["match.overs.mean"] = mean(matches.map((x) => sum(x.innings.map((i) => i.legalBalls)) / 6));
  const decided = matches.filter((x) => x.result === "WIN" || x.result === "TIE");
  m["match.oversDecided.mean"] = mean(decided.map((x) => sum(x.innings.map((i) => i.legalBalls)) / 6));

  // Follow-on and first-innings lead.
  const available = matches.filter(followOnAvailable);
  m["followOn.available.rate"] = available.length / n;
  m["followOn.enforced.rate"] = count(followOnEnforced) / n;
  m["followOn.enforcedGivenAvailable"] = available.length ? available.filter(followOnEnforced).length / available.length : NaN;
  const leads = matches.filter((x) => x.innings.length >= 2 && completed(x.innings[0]!) && completed(x.innings[1]!));
  m["lead.inn1.absMean"] = mean(leads.map((x) => Math.abs(x.innings[0]!.runs - x.innings[1]!.runs)));

  // Fourth-innings chases.
  const chases = matches.filter((x) => x.innings.length === 4 && x.innings[3]!.target !== null);
  const won = (xs: RedMatchRecord[]) => (xs.length ? mean(xs.map((x) => chaseOutcome(x) ?? 0)) : NaN);
  const drawn = (xs: RedMatchRecord[]) => (xs.length ? mean(xs.map((x) => (chaseOutcome(x) === null ? 1 : 0))) : NaN);
  m["chase.matches"] = chases.length;
  m["chase.rate"] = chases.length / n;
  m["chase.target.mean"] = mean(chases.map((x) => x.innings[3]!.target!));
  m["chase.win.rate"] = won(chases);
  m["chase.draw.rate"] = drawn(chases);
  for (const band of CHASE_BANDS) {
    const inBand = chases.filter((x) => x.innings[3]!.target! >= band.low && x.innings[3]!.target! <= band.high);
    m[`chase.${band.id}.matches`] = inBand.length;
    m[`chase.${band.id}.share`] = chases.length ? inBand.length / chases.length : NaN;
    m[`chase.${band.id}.win`] = won(inBand);
    m[`chase.${band.id}.draw`] = drawn(inBand);
  }

  Object.assign(m, teamSpread(matches));
  return m;
}

/**
 * Between-team spread, by method of moments (observed variance of the team means minus the mean sampling variance), as
 * in D1: per team, points per match (win 1, tie and draw 0.5, loss 0) and runs per wicket scored and conceded per
 * match (a match's runs over its wickets, matches with at least one wicket). Teams with fewer than `minMatches`
 * matches are left out.
 */
export function teamSpread(matches: readonly RedMatchRecord[], minMatches = 20): Metrics {
  const points = new Map<string, number[]>(), scored = new Map<string, number[]>(), conceded = new Map<string, number[]>();
  const push = (map: Map<string, number[]>, k: string, v: number) => { const a = map.get(k) ?? []; a.push(v); map.set(k, a); };
  for (const x of played(matches)) {
    for (const t of x.teams) {
      push(points, t, x.result === "WIN" ? (x.winner === t ? 1 : 0) : 0.5);
      const bat = x.innings.filter((i) => i.battingTeam === t), bowl = x.innings.filter((i) => i.bowlingTeam === t);
      const bw = sum(bat.map((i) => i.wickets)), cw = sum(bowl.map((i) => i.wickets));
      if (bw > 0) push(scored, t, sum(bat.map((i) => i.runs)) / bw);
      if (cw > 0) push(conceded, t, sum(bowl.map((i) => i.runs)) / cw);
    }
  }
  const eligible = [...points.keys()].filter((t) => points.get(t)!.length >= minMatches).sort();
  const trueSd = (map: Map<string, number[]>) => {
    const teams = eligible.filter((t) => (map.get(t)?.length ?? 0) >= 2);
    if (teams.length < 3) return NaN;
    const means = teams.map((t) => mean(map.get(t)!));
    const noise = mean(teams.map((t) => sd(map.get(t)!) ** 2 / map.get(t)!.length));
    return Math.sqrt(Math.max(0, sd(means) ** 2 - noise));
  };
  const shares = eligible.map((t) => mean(points.get(t)!));
  return {
    "teams.count": eligible.length,
    "teams.points.trueSd": trueSd(points),
    "teams.points.range": eligible.length ? Math.max(...shares) - Math.min(...shares) : NaN,
    "teams.runsPerWicketScored.trueSd": trueSd(scored),
    "teams.runsPerWicketConceded.trueSd": trueSd(conceded),
  };
}

/**
 * Rare events (owner decision of 1 December 2026, section 1): reported as a count over a base, with a Wilson 95%
 * interval, because a +/-5% claim on few cases means nothing. Each returns [events, base].
 */
export const RARE_EVENTS: Record<string, { label: string; count: (ms: readonly RedMatchRecord[]) => [number, number] }> = {
  "chase350.success": {
    label: "fourth-innings chases of 350 or more that succeeded, of such chases",
    count: (ms) => { const c = played(ms).filter((x) => x.innings.length === 4 && (x.innings[3]!.target ?? 0) >= 350); return [c.filter((x) => chaseOutcome(x) === 1).length, c.length]; },
  },
  "chase350.perMatch": {
    label: "successful fourth-innings chases of 350 or more, per match",
    count: (ms) => { const p = played(ms); return [p.filter((x) => x.innings.length === 4 && (x.innings[3]!.target ?? 0) >= 350 && chaseOutcome(x) === 1).length, p.length]; },
  },
  "chase350.draw": {
    label: "fourth-innings chases of 350 or more that were drawn, of such chases",
    count: (ms) => { const c = played(ms).filter((x) => x.innings.length === 4 && (x.innings[3]!.target ?? 0) >= 350); return [c.filter((x) => chaseOutcome(x) === null).length, c.length]; },
  },
  "followOn.enforced": {
    label: "follow-on enforced, per match",
    count: (ms) => { const p = played(ms); return [p.filter(followOnEnforced).length, p.length]; },
  },
  "followOn.enforcedGivenAvailable": {
    label: "follow-on enforced, of matches where it was available (lead of 200 or more)",
    count: (ms) => { const a = played(ms).filter(followOnAvailable); return [a.filter(followOnEnforced).length, a.length]; },
  },
  "result.draw": { label: "draws, per match", count: (ms) => { const p = played(ms); return [p.filter((x) => x.result === "DRAW").length, p.length]; } },
  "result.tie": { label: "ties, per match", count: (ms) => { const p = played(ms); return [p.filter((x) => x.result === "TIE").length, p.length]; } },
  "result.inningsWin": { label: "innings victories, per match", count: (ms) => { const p = played(ms); return [p.filter((x) => x.winBy === "INNINGS").length, p.length]; } },
  "inn1.600plus": {
    label: "completed first innings of 600 or more",
    count: (ms) => { const f = played(ms).map((x) => x.innings[0]).filter((x): x is RedInningsRecord => !!x && completed(x)); return [f.filter((x) => x.runs >= 600).length, f.length]; },
  },
  "allOut.under100": {
    label: "all-out innings under 100, of all-out innings",
    count: (ms) => { const a = played(ms).flatMap((x) => x.innings).filter((x) => x.end === "ALL_OUT"); return [a.filter((x) => x.runs < 100).length, a.length]; },
  },
};

/** Wilson score interval for k events in n trials (z = 1.96). */
export function wilson(k: number, n: number, z = 1.959964): [number, number] {
  if (n === 0) return [NaN, NaN];
  const ph = k / n, z2 = z * z, den = 1 + z2 / n;
  const centre = (ph + z2 / (2 * n)) / den;
  const half = (z * Math.sqrt((ph * (1 - ph)) / n + z2 / (4 * n * n))) / den;
  return [Math.max(0, centre - half), Math.min(1, centre + half)];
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
export function bootstrapMetrics(matches: readonly RedMatchRecord[], reps: number, seed: number): Record<string, [number, number, number, number]> {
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
export function jsonMetrics(m: Metrics, digits = 4): Record<string, number | null> {
  return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, Number.isFinite(v) ? round(v, digits) : null]));
}

/** Rare-event rows: counts, rates and Wilson 95% intervals for a set of matches. */
export function rareEvents(matches: readonly RedMatchRecord[]) {
  return Object.fromEntries(Object.entries(RARE_EVENTS).map(([id, e]) => {
    const [k, n] = e.count(matches);
    const [lo, hi] = wilson(k, n);
    return [id, { label: e.label, events: k, base: n, rate: n ? round(k / n, 4) : null, wilson95: n ? [round(lo, 4), round(hi, 4)] : null }];
  }));
}

/** The headline metrics of the gap table (E1 section 2), in report order. */
export const HEADLINE_METRICS = [
  "inn1.runs.mean", "inn2.runs.mean", "inn3.runs.mean", "inn1.runs.sd", "inn1.runs.p10", "inn1.runs.p50", "inn1.runs.p90",
  "inn1.overs.mean", "inn2.overs.mean", "inn3.overs.mean",
  "inn1.runRate", "inn2.runRate", "inn3.runRate", "inn4.runRate",
  "inn1.wicketsPer10Overs", "inn2.wicketsPer10Overs", "inn3.wicketsPer10Overs", "inn4.wicketsPer10Overs",
  "overs1to20.runRate", "overs21to80.runRate", "overs81on.runRate",
  "overs1to20.wicketsPer10Overs", "overs21to80.wicketsPer10Overs", "overs81on.wicketsPer10Overs",
  "all.runsPerWicket", "all.dotPct", "all.onePct", "all.fourPct", "all.sixPct",
  "all.extras.per100Overs", "all.wides.per100Overs", "all.noBalls.per100Overs", "all.byes.per100Overs", "all.legByes.per100Overs",
  "dismissal.caught.share", "dismissal.bowled.share", "dismissal.lbw.share", "dismissal.runOut.share", "dismissal.stumped.share",
  "inn1.allOut.rate", "inn1.declared.rate", "inn2.allOut.rate", "inn3.declared.rate",
  "result.draw.rate", "result.batFirstWin.rate", "result.batSecondWin.rate", "result.inningsWin.rate",
  "match.overs.mean", "lead.inn1.absMean", "followOn.available.rate",
  "chase.rate", "chase.target.mean", "chase.win.rate", "chase.draw.rate",
  "chase.under150.win", "chase.150to249.win", "chase.250to349.win",
  "teams.points.trueSd", "teams.runsPerWicketScored.trueSd", "teams.runsPerWicketConceded.trueSd",
] as const;
