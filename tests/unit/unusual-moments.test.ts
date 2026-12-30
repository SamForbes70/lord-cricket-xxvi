import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { executeT20Command, fixtureAutopilotStep } from "@lcxxvi/simulation";
import { tieredSeasonIds } from "@lcxxvi/simulation/tiered";
import { matchKits } from "../../apps/web/src/club-art/kit.js";
import { createMatchController } from "../../apps/web/src/match/controller.js";
import { UI_VERSION, type View } from "../../apps/web/src/match/protocol.js";
import { drawScene, sceneMs, startOf } from "../../apps/web/src/scenes/director.js";
import { mayInterrupt, oversDone, safeOver } from "../../apps/web/src/scenes/interrupt.js";
import { STREAKER_ONE_IN, streakerBall } from "@lcxxvi/data/moments";
import { streakerInput } from "../../apps/web/src/scenes/match-input.js";
import {
  careerMatchNumber, careerOrder, careerPlace, stoppagesOf, UNUSUAL_ONE_IN, UNUSUAL_SLOTS, UNUSUAL_VERSION, unusualFor, type Notes, type Owed, type Plan,
} from "../../apps/web/src/match/unusual-choice.js";
import { umpirePanelFor as panelFor } from "@lcxxvi/data/umpire-draw";
import { MOMENT_IDS, MOMENTS, reportLine, type MomentId } from "../../apps/web/src/scenes/unusual-list.js";
import { makeUnusual } from "../../apps/web/src/scenes/unusual-scenes.js";
import { BALLOON, LIGHTS, WITH, WITHOUT } from "../ui/match-name-helpers.js";

/** The unusual moments (docs/pavilion/step13/UNUSUAL_MOMENTS_DESIGN.md): which matches, which moment, when, and what they look like. */
const notes = (): Notes & { kept: Map<string, Owed> } => { const kept = new Map<string, Owed>(); return { kept, read: (id) => kept.get(id) ?? null, write: (id, owed) => { kept.set(id, owed); } }; };
const match = (matchId: string | undefined, format: View["format"] = "T20") => ({ matchId, format, ground: "Aster Quay", teams: [{ id: "team-01" }, { id: "team-02" }] });
const exhibition = (i: number) => `match-${i.toString(16).padStart(24, "0")}`;
type Played = { n: number; plan: Plan; runner: boolean };
/** Plays a career's matches in order and says what each one shows. */
function career(saveId: string, matches: number, memory = notes()): { shown: Played[]; runners: number[] } {
  const shown: Played[] = [], runners: number[] = [];
  for (let n = 1; n <= matches; n += 1) {
    const season = Math.ceil(n / 14), seasonId = tieredSeasonIds("world-x", saveId, season).seasonId, matchId = `m-${saveId}-${n}`, launch = { matchId, saveId, seasonId, roundNumber: ((n - 1) % 14) + 1 };
    const plan = unusualFor(match(matchId), launch, memory), runner = streakerBall(matchId) !== null;
    // Opening the same match again gives the same answer.
    expect(unusualFor(match(matchId), launch, memory)).toEqual(plan);
    if (runner) runners.push(n);
    if (plan) shown.push({ n, plan, runner });
  }
  return { shown, runners };
}

describe("LC_UNUSUAL_MOMENT_DRAW_V1", () => {
  it("keeps its list, its version and its answers", () => {
    expect(UNUSUAL_VERSION).toBe("LC_UNUSUAL_MOMENT_DRAW_V1");
    expect(MOMENT_IDS).toEqual(["bees", "toast", "wombat", "dog", "sprinklers", "lights", "balloon", "kangaroo", "tent", "car", "proposal"]);
    expect(unusualFor(match(`match-${BALLOON}`), null, notes())).toEqual({ id: "balloon", innings: 0, over: 4 });
    expect(unusualFor(match(`match-${LIGHTS}`), null, notes())).toEqual({ id: "lights", innings: 0, over: 4 });
    for (const token of [WITH, WITHOUT]) expect(unusualFor(match(`match-${token}`), null, notes())).toBeNull();
    expect(careerOrder("save-a")).toEqual(careerOrder("save-a"));
    expect([...careerOrder("save-a")].sort()).toEqual([...MOMENT_IDS].sort());
    expect(careerOrder("save-a")).not.toEqual(careerOrder("save-b"));
  });
  it("counts a career's matches from the real season names", () => {
    const at = (season: number, roundNumber: number) => careerMatchNumber({ seasonId: tieredSeasonIds("world-abc", "career-abc", season).seasonId, roundNumber });
    expect([at(1, 1), at(1, 14), at(2, 1), at(3, 5), at(120, 14)]).toEqual([1, 14, 15, 33, 1680]);
    expect(careerMatchNumber({ seasonId: "season-8f2c", roundNumber: 3 })).toBe(3);
    for (const bad of [{}, { seasonId: "x-s001" }, { seasonId: "x-s001", roundNumber: 0 }, { seasonId: "x-s001", roundNumber: 15 }, { seasonId: 4, roundNumber: 1 }]) expect(careerMatchNumber(bad)).toBeNull();
  });
  it("gives every career one moment in every 23 matches, never in the runner's match, and no repeat until all have been seen", () => {
    let clashes = 0;
    for (let c = 0; c < 60; c += 1) {
      const id = `save-${c}`, blocks = 26, { shown } = career(id, blocks * UNUSUAL_ONE_IN);
      expect(shown.map((s) => Math.floor((s.n - 1) / UNUSUAL_ONE_IN))).toEqual(Array.from({ length: blocks }, (_, i) => i));
      for (const [i, s] of shown.entries()) {
        expect(s.runner).toBe(false);
        const { slot, place } = careerPlace(id, s.n);
        expect(slot).toBeLessThan(UNUSUAL_SLOTS);
        if (place !== slot) { clashes += 1; expect(place).toBeGreaterThan(slot); }
        if (i) expect(s.n - shown[i - 1]!.n).toBeGreaterThan(0);
        expect(shown.slice(Math.max(0, i - MOMENT_IDS.length + 1), i).map((x) => x.plan.id)).not.toContain(s.plan.id);
      }
      const gaps = shown.slice(1).map((s, i) => s.n - shown[i]!.n);
      expect(Math.min(...gaps)).toBeGreaterThanOrEqual(UNUSUAL_ONE_IN - UNUSUAL_SLOTS + 1);
      expect(Math.max(...gaps)).toBeLessThanOrEqual(2 * UNUSUAL_ONE_IN - 1);
    }
    // About one in 27 of them had to move on.
    expect(clashes).toBeGreaterThan(20);
    expect(clashes).toBeLessThan(110);
  });
  it("moves a pushed-out moment to the next match and nowhere else, and skipping a match does not", () => {
    let id = "", n = 0;
    for (let c = 0; !n; c += 1) { id = `save-${c}`; for (let k = 1; k <= 460 && !n; k += 1) { const { place, slot } = careerPlace(id, k); if (place === slot && streakerBall(`m-${id}-${k}`) !== null && streakerBall(`m-${id}-${k + 1}`) === null) n = k; } }
    const launch = (k: number) => ({ matchId: `m-${id}-${k}`, saveId: id, seasonId: `w-s${String(Math.ceil(k / 14)).padStart(3, "0")}`, roundNumber: ((k - 1) % 14) + 1 }), ask = (k: number, memory: Notes) => unusualFor(match(`m-${id}-${k}`), launch(k), memory);
    const memory = notes();
    expect(ask(n, memory)).toBeNull();
    const moved = ask(n + 1, memory);
    expect(moved).not.toBeNull();
    expect(ask(n + 2, memory)).toBeNull();
    expect(ask(n + 1, memory)).toEqual(moved);
    // The runner's match was never opened, or storage is blocked: nothing is owed.
    expect(ask(n + 1, notes())).toBeNull();
    expect(ask(n + 1, { read: () => null, write: () => undefined })).toBeNull();
  });
  it("gives about one exhibition in 23 a moment, and none a runner too", () => {
    const plans = Array.from({ length: 23_000 }, (_, i) => ({ id: exhibition(i), plan: unusualFor(match(exhibition(i)), null, notes()) })).filter((p) => p.plan);
    const wanted = 1000 * (1 - 1 / STREAKER_ONE_IN);
    expect(plans.length).toBeGreaterThan(wanted * 0.88);
    expect(plans.length).toBeLessThan(wanted * 1.12);
    for (const p of plans) expect(streakerBall(p.id)).toBeNull();
    expect(new Set(plans.map((p) => p.plan!.id)).size).toBe(MOMENT_IDS.length);
  });
  it("tells one tournament's match from another's by its clubs, and leaves scenarios and strangers alone", () => {
    const pairs = Array.from({ length: 400 }, (_, i) => unusualFor({ ...match("tour-m4"), teams: [{ id: `team-${i}` }, { id: "team-x" }] }, null, notes())).filter(Boolean).length;
    expect(pairs).toBeGreaterThan(4);
    expect(pairs).toBeLessThan(40);
    for (const id of [undefined, "", "human-t20", "human-odi", "human-red5", "m-abc-1", "match-xyz"]) for (const format of ["T20", "ODI", "RED_BALL"] as const) expect(unusualFor(match(id, format), null, notes())).toBeNull();
    // A launch left over from another match is not this match's.
    expect(unusualFor(match("m-abc-1"), { matchId: "m-abc-2", saveId: "save-1", seasonId: "w-s001", roundNumber: 1 }, notes())).toBeNull();
  });
  it("plans an over every format can reach, and keeps the lights to matches with lamps", () => {
    const seen = { T20: [4, 16, 4, 10], ODI: [8, 40, 8, 25], RED_BALL: [10, 70, 10, 70] } as const;
    for (const format of ["T20", "ODI", "RED_BALL"] as const) {
      const plans = Array.from({ length: 12_000 }, (_, i) => unusualFor(match(exhibition(i), format), null, notes())).filter((p): p is Plan => p !== null), [a, b, c, d] = seen[format];
      expect(new Set(plans.map((p) => p.innings))).toEqual(new Set([0, 1]));
      for (const p of plans) { expect(p.over).toBeGreaterThanOrEqual(p.innings ? c : a); expect(p.over).toBeLessThanOrEqual(p.innings ? d : b); }
      const lights = plans.filter((p) => p.id === "lights");
      if (format === "RED_BALL") expect(lights).toEqual([]);
      else expect(lights.length).toBeGreaterThan(0);
      if (format === "ODI") for (const p of lights) expect(p.innings).toBe(1);
    }
  });
  it("writes one plain line for the report", () => {
    expect(reportLine({ match: "m", id: "bees", innings: 0, over: 12 })).toBe("Bees stopped play. It was after the 12th over of the first innings, and no overs were lost.");
    expect(reportLine({ match: "m", id: "dog", innings: 1, over: 3 })).toContain("after the 3rd over of the second innings");
    for (const [n, word] of [[1, "1st"], [2, "2nd"], [11, "11th"], [13, "13th"], [21, "21st"], [22, "22nd"], [111, "111th"]] as const) expect(reportLine({ match: "m", id: "car", innings: 0, over: n })).toContain(`the ${word} over`);
  });
});

describe("may I interrupt now", () => {
  const at = (more: { phase?: string; legalBalls?: number; runs?: number; targetToWin?: number | null; legality?: string; format?: View["format"]; clock?: string } = {}) => ({
    phase: more.phase ?? "READY", format: more.format ?? "T20", activeIndex: 0, innings: [{ innings: { legalBalls: more.legalBalls ?? 36, runs: more.runs ?? 50, targetToWin: more.targetToWin ?? null } }],
    fieldPresentation: { latestHighlight: { legality: more.legality ?? "LEGAL" } }, redBall: more.clock ? { clockPhase: more.clock } : null,
  }) as unknown as View;
  it("knows a safe over", () => {
    expect(oversDone(at({ legalBalls: 41 }))).toEqual({ innings: 0, over: 6 });
    for (const phase of ["READY", "AWAITING_BOWLER", "AWAITING_INNINGS"]) expect(safeOver(at({ phase }))).toBe(true);
    for (const phase of ["TOSS", "AWAITING_BATTER", "COMPLETE"]) expect(safeOver(at({ phase }))).toBe(false);
    expect(safeOver(at({ legalBalls: 37 }))).toBe(false);
    expect(safeOver(at({ legalBalls: 0 }))).toBe(false);
    // A wide as the first ball of an over leaves the same number of legal balls.
    expect(safeOver(at({ legality: "WIDE" }))).toBe(false);
    for (const clock of ["RAIN", "LUNCH", "TEA", "STUMPS"]) expect(safeOver(at({ format: "RED_BALL", clock }))).toBe(false);
    expect(safeOver(at({ format: "RED_BALL", clock: "PLAY" }))).toBe(true);
  });
  it("keeps out of the end of a chase", () => {
    expect(safeOver(at({ targetToWin: 150, legalBalls: 102 }))).toBe(true);
    expect(safeOver(at({ targetToWin: 150, legalBalls: 108 }))).toBe(false);
    expect(safeOver(at({ targetToWin: 62, legalBalls: 36 }))).toBe(false);
    expect(safeOver(at({ targetToWin: 63, legalBalls: 36 }))).toBe(true);
    expect(safeOver(at({ targetToWin: 150, legalBalls: 108, format: "ODI" }))).toBe(true);
  });
  it("lets nothing in over another scene, during a batch, or against the setting", () => {
    const clear = { view: at(), scenes: "all" as const, batching: false, covered: false };
    for (const what of ["replay", "runner", "moment"] as const) {
      expect(mayInterrupt(what, clear)).toBe(true);
      for (const no of [{ scenes: "parties" as const }, { scenes: "off" as const }, { batching: true }, { covered: true }]) expect(mayInterrupt(what, { ...clear, ...no })).toBe(false);
    }
    const over = { ...clear, view: at({ phase: "COMPLETE" }) };
    expect([mayInterrupt("replay", over), mayInterrupt("runner", over), mayInterrupt("moment", over)]).toEqual([true, false, false]);
  });
});

describe("a match does not know", () => {
  const worldBytes = new Uint8Array(readFileSync("packages/data/worlds/fictional-eight-01.json")), manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));
  const freeze = (o: unknown): void => { if (o && typeof o === "object" && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } };
  const matchId = `match-${BALLOON}`;
  /** One whole match by the computer. `watched` does all that the page does for a moment, with every view frozen so that nothing could be written back. */
  function play(watched: boolean) {
    const ctl = createMatchController(worldBytes, manifest, () => "unusual-moments-seed", () => ({ gameId: "game-unusual", matchId })), teams = ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "BOOT" }).catalog!;
    ctl.handle({ version: UI_VERSION, requestId: "ui-2", expectedRevision: 0, type: "START", format: "T20", selections: [teams.teams[0]!.suggested, teams.teams[1]!.suggested], groundId: teams.grounds[0]!.id });
    let safe = 0, planned: Plan | null = null, s = ctl.snapshot()!;
    for (let step = 0; s.core.phase !== "COMPLETE" && step < 2000; step += 1) {
      s = executeT20Command(s, fixtureAutopilotStep(s)).session;
      if (!watched || step % 10) continue;
      ctl.restore(s);
      const view = ctl.currentResponse("ui-3").view!; freeze(view);
      planned = unusualFor(view, null, notes()); oversDone(view); if (safeOver(view)) safe += 1; streakerInput(view);
    }
    return { events: JSON.stringify(s.events), hash: s.lastEventHash, result: JSON.stringify(s.core.result), planned, safe };
  }
  it("gives identical events, hashes and results with a moment and without", () => {
    const off = play(false), on = play(true);
    expect(on.planned?.id).toBe("balloon");
    expect(on.safe).toBeGreaterThan(0);
    expect({ events: on.events, hash: on.hash, result: on.result }).toEqual({ events: off.events, hash: off.hash, result: off.result });
  }, 120_000);
  it("never touches the match's random numbers or Math.random, and imports no engine", () => {
    for (const file of ["../match/unusual-choice.ts", "unusual-list.ts", "unusual-scenes.ts", "unusual-more.ts", "unusual-props.ts", "unusual-company.ts", "outfield.ts", "interrupt.ts", "match-input.ts", "UnusualPlayer.tsx", "MomentLine.tsx"]) {
      const text = readFileSync(`apps/web/src/scenes/${file}`, "utf8");
      expect(text, file).not.toMatch(/Math\.random|getRandomValues|from "@lcxxvi\/simulation|postMessage/);
      expect(text, file).not.toMatch(/[\u2013\u2014]/);
    }
  });
});

describe("what the drawings are told", () => {
  const seen = (matchId: string, moment?: unknown) => stoppagesOf({ ...match(matchId), ...(moment === undefined ? {} : { moment }) } as unknown as View);
  it("is the V1 picture and the runner of an older match, and one answer for as long as it is on show", () => {
    let pictures = 0;
    for (let i = 0; i < 3000; i += 1) {
      const id = exhibition(i), told = seen(id), plan = unusualFor(match(id), null, notes());
      expect(told).toEqual({ runnerAt: streakerBall(id), moment: plan, counts: false });
      expect(seen(id).moment).toBe(told.moment);
      if (plan) pictures += 1;
    }
    expect(pictures).toBeGreaterThan(0);
  });
  it("is only what has happened in a match whose moment counts, with its card's sentence", () => {
    expect(seen(`match-${LIGHTS}`, null)).toEqual({ runnerAt: streakerBall(`match-${LIGHTS}`), moment: null, counts: true });
    expect(seen(`match-${LIGHTS}`, { id: "lights", innings: 0, over: 5, card: "Each side lost one over.", report: "x" }).moment).toEqual({ id: "lights", innings: 0, over: 5, after: "Each side lost one over." });
  });
});

describe("the scenes of the unusual moments, frame by frame", () => {
  const before = { document: globalThis.document, Path2D: globalThis.Path2D };
  let texts: string[] = [];
  /** A canvas that draws nothing, remembers the words and refuses a number that is not one. */
  const pen = (): CanvasRenderingContext2D => new Proxy({} as Record<string, unknown>, {
    get: (o, key) => key in o ? o[key as string] : (...args: unknown[]) => { if (key === "fillText") texts.push(String(args[0])); for (const a of args) if (typeof a === "number" && !Number.isFinite(a)) throw new Error(`${String(key)} was given ${a}`); if (["arc", "ellipse", "createRadialGradient"].includes(String(key))) for (const i of key === "arc" ? [2] : key === "ellipse" ? [2, 3] : [2, 5]) if ((args[i] as number) < 0) throw new Error(`${String(key)} was given the radius ${String(args[i])}`); return key === "measureText" ? { width: String(args[0]).length * 14 } : { addColorStop: () => undefined }; },
    set: (o, key, v) => { o[key as string] = v; return true; },
  }) as unknown as CanvasRenderingContext2D;
  beforeAll(() => { Object.assign(globalThis, { document: { createElement: () => ({ width: 0, height: 0, getContext: pen }) }, Path2D: class { constructor() { return pen(); } } }); });
  afterAll(() => { Object.assign(globalThis, before); });
  const A = { teamId: "team-01", name: "Aster Harbour" }, B = { teamId: "team-02", name: "Copper Vale" }, [a, b] = matchKits(A, B), team = ["Ed Moss", "Theo Lark", "Vik Rao", "Ben Ash"].map((name, i) => ({ playerId: `p${i}`, name, role: "Batter" }));
  /** The two local animals say whose story it was, so the card never claims something that did not happen. */
  const story = (id: MomentId) => { const m = MOMENTS[id]; return "was" in m ? ["TRUE STORY, LOCAL CAST", `Back then it was a ${m.was}.`] : ["THIS REALLY HAPPENED"]; };
  it.each(MOMENT_IDS)("draws %s from start to finish, and ends on the true story", async (id: MomentId) => {
    const s = await makeUnusual(id, { batting: { club: A, kit: a }, bowling: { club: B, kit: b, team }, batter: id === "bees" ? null : team[0]!, hour: id === "lights" ? "night" : "day", whites: id !== "lights", seed: `unusual|${id}`, umpires: panelFor(id) }, null, async () => undefined);
    expect(sceneMs(s.shots)).toBeGreaterThanOrEqual(8_000);
    expect(sceneMs(s.shots)).toBeLessThanOrEqual(13_500);
    for (const line of [s.label, ...s.shots.flatMap((x) => [x.words, ...(x.captions ?? []).flatMap((c) => [c.text, c.sub ?? ""])])]) expect(line).not.toMatch(/[\u2013\u2014]|undefined|null|NaN/);
    expect(s.shots[0]!.captions!.some((c) => c.text === "PLAY STOPPED")).toBe(true);
    expect(s.shots.at(-1)!.id).toBe("fact");
    expect(s.still.shot).toBe("fact");
    for (const shot of s.shots) for (const w of [720, 1600, 1800]) for (const part of [0, 0.08, 0.2, 0.33, 0.45, 0.58, 0.7, 0.82, 0.95, 0.999]) {
      texts = []; drawScene(pen(), s, w, startOf(s, shot.id) + shot.ms * part);
      if (shot.id === "fact") expect(texts).toEqual(expect.arrayContaining([...story(id), `${MOMENTS[id].place}, ${MOMENTS[id].year}`]));
    }
  });
});
