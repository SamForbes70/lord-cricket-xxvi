import { readFileSync } from "node:fs";
import { afterAll, beforeAll, expect, it } from "vitest";
import { executeT20Command, fixtureAutopilotStep } from "@lcxxvi/simulation";
import { createMatchController } from "../../apps/web/src/match/controller.js";
import { UI_VERSION } from "../../apps/web/src/match/protocol.js";
import { drawScene, sceneMs, type Scene } from "../../apps/web/src/scenes/director.js";
import { replayFor } from "../../apps/web/src/scenes/moments.js";
import { makeReplay } from "../../apps/web/src/scenes/replay.js";
import { replayInput } from "../../apps/web/src/scenes/replay-input.js";
import { umpirePanelFor } from "@lcxxvi/data/umpire-draw";
import { FACTS } from "../../apps/web/src/scenes/umpire-list.js";

/** The umpires (docs/pavilion/step13/UMPIRES_AND_REVIEWS_DESIGN.md, layer A) are pictures: one match, whether its replays are played, skipped or switched off, ends the same. */
const before = { document: globalThis.document, Path2D: globalThis.Path2D };
let texts: string[] = [];
const pen = (): CanvasRenderingContext2D => new Proxy({} as Record<string, unknown>, {
  get: (o, key) => key in o ? o[key as string] : (...args: unknown[]) => { if (key === "fillText") texts.push(String(args[0])); return key === "measureText" ? { width: 10 } : { addColorStop: () => undefined }; },
  set: (o, key, v) => { o[key as string] = v; return true; },
}) as unknown as CanvasRenderingContext2D;
beforeAll(() => { Object.assign(globalThis, { document: { createElement: () => ({ width: 0, height: 0, getContext: pen }) }, Path2D: class { constructor() { return pen(); } } }); });
afterAll(() => { Object.assign(globalThis, before); });

const worldBytes = new Uint8Array(readFileSync("packages/data/worlds/fictional-eight-01.json")), manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));
const freeze = (o: unknown): void => { if (o && typeof o === "object" && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } };

/** One whole match by the computer. Every view the page would be given is frozen, so a scene that wrote to one would fail. */
async function play(scenes: "off" | "skipped" | "on", seed: string) {
  const ctl = createMatchController(worldBytes, manifest, () => seed, () => ({ gameId: "game-umpires", matchId: `match-${seed}` })), teams = ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "BOOT" }).catalog!;
  ctl.handle({ version: UI_VERSION, requestId: "ui-2", expectedRevision: 0, type: "START", format: "T20", selections: [teams.teams[0]!.suggested, teams.teams[1]!.suggested], groundId: teams.grounds[0]!.id });
  const shown = { LBW: 0, UPSTAIRS: 0 };
  let s = ctl.snapshot()!, last = 0;
  for (let step = 0; s.core.phase !== "COMPLETE" && step < 2000; step += 1) {
    const known = s.events.length;
    s = executeT20Command(s, fixtureAutopilotStep(s)).session;
    if (scenes === "off" || !/"(LBW|RUN_OUT|STUMPED)"/.test(JSON.stringify(s.events.slice(known)))) continue;
    ctl.restore(s);
    const view = ctl.currentResponse("ui-3").view!, balls = view.fieldPresentation?.recentHighlights ?? [], cue = balls.at(-1);
    if (!cue || cue.sequence === last) continue;
    last = cue.sequence; freeze(view);
    // Every leg-before wicket is looked at here, not only the one in five the match shows.
    const kind = cue.dismissalKind === "LBW" ? "LBW" : replayFor(cue, balls);
    if (kind !== "LBW" && kind !== "RUN_OUT" && kind !== "STUMPED") continue;
    const input = replayInput(view, cue, kind, false, umpirePanelFor(view.matchId))!, scene: Scene = await makeReplay(input, { batting: null, bowling: null }, async () => undefined), end = scenes === "on" ? sceneMs(scene.shots) : 100;
    texts = [];
    for (let t = 0; t < end; t += 300) drawScene(pen(), scene, 1600, t);
    // The record says out, for that batter, and so does the umpire.
    expect(cue.dismissalKind).toBe(kind);
    if (scenes === "on") { expect(texts).toContain(kind === "LBW" ? FACTS[input.umpires.ends[Number.parseInt(cue.overBallLabel, 10) % 2]!].out : FACTS[input.umpires.upstairs].out); expect(texts.join("|")).toContain(input.batter.name); }
    shown[kind === "LBW" ? "LBW" : "UPSTAIRS"] += 1;
  }
  return { fingerprint: s.lastEventHash, events: JSON.stringify(s.events), result: JSON.stringify(s.core.result), shown };
}

it("gives a match the same final fingerprint with its umpires on, off and skipped", async () => {
  const seen = { LBW: 0, UPSTAIRS: 0 };
  for (const seed of ["umpires-1", "umpires-95"]) {
    const { shown: none, ...off } = await play("off", seed), { shown, ...on } = await play("on", seed), { shown: skips, ...skipped } = await play("skipped", seed);
    expect(none).toEqual({ LBW: 0, UPSTAIRS: 0 });
    expect(on).toEqual(off);
    expect(skipped).toEqual(off);
    expect(skips).toEqual(shown);
    seen.LBW += shown.LBW; seen.UPSTAIRS += shown.UPSTAIRS;
  }
  expect(seen.LBW).toBeGreaterThan(0);
  expect(seen.UPSTAIRS).toBeGreaterThan(0);
}, 180_000);
