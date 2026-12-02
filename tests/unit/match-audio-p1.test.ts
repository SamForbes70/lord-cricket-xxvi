import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  AudioProvenanceManifestSchema,
  WorldPackSchema,
  type AudioCue,
  type AudioPreferences,
  type T20Command,
  type T20TeamSelection,
} from "@lcxxvi/contracts";
import { DEFAULT_AUDIO_PREFERENCES, ORIGINAL_AUDIO_PROVENANCE_MANIFEST, findAudioAssetByCueKind } from "@lcxxvi/projections";
import { CricketAudioManager, type AudioContextPort } from "../../apps/web/src/match/audio-manager.js";
import { createMatchController } from "../../apps/web/src/match/controller.js";
import {
  AMBIENCE_BASE_LEVEL,
  AMBIENCE_MULTIPLIER_RANGE,
  CUE_PEAK_CEILING,
  allSoundPlans,
  ambienceGain,
  ballCueBeforeBell,
  ballThenBell,
  ambienceProfile,
  batContactFor,
  layerGain,
  matchCrowdBed,
  narrationDuckSec,
  planDurationSec,
  planPeakGain,
  soundFactsBySequence,
  soundPlanFor,
  wicketSoundFor,
  type AmbienceSituation,
  type DeliverySoundFacts,
} from "../../apps/web/src/match/match-sound-design.js";
import { momentStingTones, type StingTone } from "../../apps/web/src/match/moment-sound.js";
import { MOMENT_WEIGHT, type MomentKind } from "../../apps/web/src/match/match-moments.js";
import { UI_VERSION } from "../../apps/web/src/match/protocol.js";

/** P1 item 4 (match audio): the sound chosen for each ball, the mix and the crowd bed. Display and audio only. */

const AUDIBLE: AudioPreferences = { ...DEFAULT_AUDIO_PREFERENCES, muted: false };
const FULL: AudioPreferences = { ...AUDIBLE, crowdVolume: 100, effectsVolume: 100, interfaceVolume: 100, commentaryVolume: 100 };
const BASE: DeliverySoundFacts = { batRuns: 0, boundary: "NONE", legality: "LEGAL", trajectory: "GROUND", dismissalKind: null, fieldOutcome: "NONE" };

describe("P1 match audio: which sound a ball makes", () => {
  it("reads the bat contact from the recorded trajectory, runs and boundary", () => {
    expect(batContactFor({ ...BASE, trajectory: null })).toBe("NONE");
    expect(batContactFor({ ...BASE, trajectory: null, legality: "WIDE" })).toBe("NONE");
    expect(batContactFor(BASE)).toBe("DEFENCE");
    expect(batContactFor({ ...BASE, batRuns: 1 })).toBe("PUSH");
    expect(batContactFor({ ...BASE, batRuns: 3 })).toBe("MIDDLED");
    expect(batContactFor({ ...BASE, batRuns: 2, trajectory: "AERIAL" })).toBe("LOFTED");
    expect(batContactFor({ ...BASE, trajectory: "EDGE" })).toBe("EDGE");
    expect(batContactFor({ ...BASE, batRuns: 4, boundary: "FOUR", trajectory: "EDGE" })).toBe("EDGE");
    expect(batContactFor({ ...BASE, batRuns: 4, boundary: "FOUR" })).toBe("MIDDLED");
    expect(batContactFor({ ...BASE, batRuns: 6, boundary: "SIX" })).toBe("LOFTED");
  });

  it("gives each dismissal kind its own wicket sound, and stumps when the record is not to hand", () => {
    expect(wicketSoundFor("BOWLED")).toBe("STUMPS");
    expect(wicketSoundFor("HIT_WICKET")).toBe("STUMPS");
    expect(wicketSoundFor("LBW")).toBe("PAD_APPEAL");
    expect(wicketSoundFor("CAUGHT")).toBe("CATCH");
    expect(wicketSoundFor("RUN_OUT")).toBe("BAILS");
    expect(wicketSoundFor("STUMPED")).toBe("BAILS");
    expect(wicketSoundFor(null)).toBe("STUMPS");
  });

  it("maps cues and facts to sound plans, with the standard sound when no facts are given", () => {
    expect(soundPlanFor("BAT_BALL_DOT", null).variant).toBe("DEFENCE");
    expect(soundPlanFor("BAT_BALL_SINGLE", null).variant).toBe("PUSH");
    expect(soundPlanFor("BOUNDARY_FOUR", null).variant).toBe("MIDDLED");
    expect(soundPlanFor("BOUNDARY_SIX", null).variant).toBe("LOFTED");
    expect(soundPlanFor("WICKET_FALL", null).variant).toBe("STUMPS");
    expect(soundPlanFor("WICKET_FALL", { ...BASE, dismissalKind: "LBW" }).variant).toBe("PAD_APPEAL");
    expect(soundPlanFor("WICKET_FALL", { ...BASE, dismissalKind: "CAUGHT" }).variant).toBe("CATCH");
    expect(soundPlanFor("BAT_BALL_DOT", { ...BASE, trajectory: null }).variant).toBe("NONE");
    expect(soundPlanFor("BAT_BALL_DOT", { ...BASE, trajectory: "EDGE" }).variant).toBe("EDGE");
    // A dropped catch: the crowd groans and the bed dips under it.
    const drop = soundPlanFor("BAT_BALL_DOT", { ...BASE, trajectory: "AERIAL", fieldOutcome: "DROP" });
    expect(drop.variant).toBe("LOFTED+DROP");
    expect(drop.layers.some((l) => l.bus === "CROWD")).toBe(true);
    expect(drop.duck).not.toBeNull();
    // An LBW appeal is a crowd-bus shout before the crowd swell; a bowled has no appeal, just the stumps.
    const lbw = soundPlanFor("WICKET_FALL", { ...BASE, dismissalKind: "LBW" });
    expect(lbw.layers.some((l) => l.source === "noise" && l.bus === "CROWD" && l.endHz > l.startHz)).toBe(true);
    const bowled = soundPlanFor("WICKET_FALL", { ...BASE, dismissalKind: "BOWLED" });
    expect(bowled.layers.some((l) => l.source === "noise" && l.endHz > l.startHz)).toBe(false);
    // The bat sounds louder for a better-struck ball.
    const peak = (c: DeliverySoundFacts) => planPeakGain(FULL, soundPlanFor("BAT_BALL_SINGLE", c));
    expect(peak({ ...BASE, batRuns: 1, trajectory: "EDGE" })).toBeLessThan(peak({ ...BASE, batRuns: 1 }));
    expect(peak({ ...BASE, batRuns: 1 })).toBeLessThan(peak({ ...BASE, batRuns: 2 }));
  });

  it("is pure: the same cue and facts always give the same plan", () => {
    for (const plan of allSoundPlans()) {
      expect(soundPlanFor(plan.cueKind, null)).toEqual(soundPlanFor(plan.cueKind, null));
    }
    expect(JSON.stringify(allSoundPlans())).toBe(JSON.stringify(allSoundPlans()));
  });

  it("reads the facts of recent balls by sequence from the field presentation", () => {
    const map = soundFactsBySequence([
      { sequence: 9, batRuns: 0, boundary: "NONE", legality: "LEGAL", trajectory: "EDGE", dismissalKind: "CAUGHT", fieldOutcome: "CATCH" },
    ] as never);
    expect(map.get(9)).toEqual({ batRuns: 0, boundary: "NONE", legality: "LEGAL", trajectory: "EDGE", dismissalKind: "CAUGHT", fieldOutcome: "CATCH" });
    expect(soundFactsBySequence(undefined).size).toBe(0);
  });
});

describe("P1 match audio: mixing", () => {
  const plans = allSoundPlans();

  it("covers every cue kind, and every layer is well formed", () => {
    expect(new Set(plans.map((p) => p.cueKind)).size).toBe(10);
    for (const plan of plans) {
      expect(plan.layers.length).toBeGreaterThan(0);
      expect(planDurationSec(plan.layers)).toBeLessThanOrEqual(3);
      for (const l of plan.layers) {
        expect(l.delaySec).toBeGreaterThanOrEqual(0);
        expect(l.attackSec).toBeGreaterThan(0);
        expect(l.decaySec).toBeGreaterThan(0);
        expect(l.level).toBeGreaterThan(0);
        expect(Math.min(l.startHz, l.endHz)).toBeGreaterThanOrEqual(40);
        expect(Math.max(l.startHz, l.endHz)).toBeLessThanOrEqual(8000);
        // Low-pass and high-pass layers have no resonant boost (Web Audio reads their Q in dB).
        if (l.source === "noise" && l.filter !== "bandpass") expect(l.q).toBe(0);
      }
    }
  });

  it("never lets one cue peak above the ceiling at full volume, so cues cannot clip on their own", () => {
    for (const plan of plans) {
      expect(planPeakGain(FULL, plan)).toBeLessThanOrEqual(CUE_PEAK_CEILING + 1e-9);
    }
  });

  it("keeps the worst case of a cue, a moment sting and the crowd bed together under full scale before the limiter", () => {
    const cueMax = Math.max(...plans.map((p) => planPeakGain(FULL, p)));
    // The sting's own bound, as the manager renders it: master gain x the tones sounding together.
    const stingPeak = (tones: readonly StingTone[]) => {
      let peak = 0;
      for (const at of tones) {
        const t = at.delaySec + 0.012;
        peak = Math.max(peak, tones.filter((x) => t >= x.delaySec && t <= x.delaySec + x.durationSec).reduce((s, x) => s + x.level, 0));
      }
      return peak * Math.min(0.65, (FULL.effectsVolume / 100) * 0.4);
    };
    const stingMax = Math.max(...(Object.keys(MOMENT_WEIGHT) as MomentKind[]).map((k) => stingPeak(momentStingTones(k, "full"))));
    const bedMax = ambienceGain(FULL, { phase: "TIGHT_CHASE", multiplier: AMBIENCE_MULTIPLIER_RANGE[1] }, true);
    expect(bedMax).toBeCloseTo(AMBIENCE_BASE_LEVEL * AMBIENCE_MULTIPLIER_RANGE[1], 9);
    expect(cueMax + stingMax + bedMax).toBeLessThan(1);
  });

  it("follows the volumes: muted is silent, and each layer follows its own bus", () => {
    const four = soundPlanFor("BOUNDARY_FOUR", { ...BASE, batRuns: 4, boundary: "FOUR" });
    for (const l of four.layers) expect(layerGain({ ...FULL, muted: true }, l)).toBe(0);
    const noEffects = { ...FULL, effectsVolume: 0 };
    expect(four.layers.filter((l) => l.bus === "EFFECTS").every((l) => layerGain(noEffects, l) === 0)).toBe(true);
    expect(four.layers.filter((l) => l.bus === "CROWD").every((l) => layerGain(noEffects, l) > 0)).toBe(true);
    // Half the volume is half the gain.
    const half = { ...FULL, crowdVolume: 50 };
    const crowdLayer = four.layers.find((l) => l.bus === "CROWD")!;
    expect(layerGain(half, crowdLayer)).toBeCloseTo(layerGain(FULL, crowdLayer) / 2, 9);
  });

  it("ducks the crowd bed under wickets, boundaries and the result, deepest for a wicket, and not under a dot", () => {
    expect(soundPlanFor("BAT_BALL_DOT", null).duck).toBeNull();
    expect(soundPlanFor("OVER_BELL", null).duck).toBeNull();
    const wicket = soundPlanFor("WICKET_FALL", null).duck!;
    const four = soundPlanFor("BOUNDARY_FOUR", null).duck!;
    const result = soundPlanFor("MATCH_COMPLETE", null).duck!;
    expect(wicket.depth).toBeLessThan(four.depth);
    for (const d of [wicket, four, result]) {
      expect(d.depth).toBeGreaterThan(0);
      expect(d.depth).toBeLessThan(1);
      expect(d.attackSec + d.holdSec + d.releaseSec).toBeLessThan(4);
    }
    expect(narrationDuckSec("Driven through cover for four.")).toBeCloseTo(0.6 + 5 * 0.35, 9);
    expect(narrationDuckSec("word ".repeat(200))).toBe(12);
  });
});

describe("P1 match audio: the crowd bed", () => {
  const t20 = (legalBalls: number, runs = 0, targetToWin: number | null = null): AmbienceSituation =>
    ({ format: "T20", live: true, legalBalls, allocatedBalls: 120, runs, targetToWin });

  it("follows the phase of play: powerplay, middle overs, death overs and a close chase", () => {
    expect(ambienceProfile(t20(10)).phase).toBe("POWERPLAY");
    expect(ambienceProfile(t20(60)).phase).toBe("MIDDLE");
    expect(ambienceProfile(t20(100)).phase).toBe("DEATH");
    expect(ambienceProfile(t20(100, 150, 170)).phase).toBe("TIGHT_CHASE");
    // A chase that is lost or won is not tight.
    expect(ambienceProfile(t20(100, 100, 170)).phase).toBe("DEATH");
    const m = (s: AmbienceSituation) => ambienceProfile(s).multiplier;
    expect(m(t20(60))).toBeLessThan(m(t20(10)));
    expect(m(t20(10))).toBeLessThan(m(t20(100)));
    expect(m(t20(100))).toBeLessThan(m(t20(100, 150, 170)));
    // One-day follows the same shape with its own powerplay and death; red ball is a steady, lower session.
    expect(ambienceProfile({ format: "ODI", live: true, legalBalls: 30, allocatedBalls: 300, runs: 0, targetToWin: null }).phase).toBe("POWERPLAY");
    expect(ambienceProfile({ format: "ODI", live: true, legalBalls: 150, allocatedBalls: 300, runs: 0, targetToWin: null }).phase).toBe("MIDDLE");
    const red = ambienceProfile({ format: "RED_BALL", live: true, legalBalls: 400, allocatedBalls: null, runs: 0, targetToWin: 200 });
    expect(red.phase).toBe("SESSION");
    expect(red.multiplier).toBeLessThan(m(t20(60)));
  });

  it("is off when the match is not live; calm (reduced motion) never lifts; quiet (a batched advance) halves", () => {
    expect(ambienceProfile({ ...t20(10), live: false })).toEqual({ phase: "OFF", multiplier: 0 });
    expect(ambienceProfile(t20(100, 150, 170), { calm: true }).multiplier).toBe(1);
    expect(ambienceProfile(t20(60), { calm: true }).multiplier).toBe(ambienceProfile(t20(60)).multiplier);
    expect(ambienceProfile(t20(60), { quiet: true }).multiplier).toBeCloseTo(ambienceProfile(t20(60)).multiplier / 2, 9);
    for (let balls = 0; balls <= 120; balls += 6) {
      for (const opts of [{}, { calm: true }, { quiet: true }, { calm: true, quiet: true }]) {
        const { multiplier } = ambienceProfile(t20(balls, balls, 160), opts);
        expect(multiplier).toBeGreaterThanOrEqual(AMBIENCE_MULTIPLIER_RANGE[0]);
        expect(multiplier).toBeLessThanOrEqual(AMBIENCE_MULTIPLIER_RANGE[1]);
      }
    }
  });

  it("is silent while muted, at zero crowd volume or switched off, and otherwise follows the crowd volume", () => {
    const profile = ambienceProfile(t20(60));
    expect(ambienceGain(DEFAULT_AUDIO_PREFERENCES, profile, true)).toBe(0);
    expect(ambienceGain({ ...AUDIBLE, crowdVolume: 0 }, profile, true)).toBe(0);
    expect(ambienceGain(AUDIBLE, profile, false)).toBe(0);
    expect(ambienceGain(AUDIBLE, profile, true)).toBeCloseTo(AMBIENCE_BASE_LEVEL * profile.multiplier * 0.55, 9);
  });

  it("is a deterministic, bounded loop with no click at the join", () => {
    const a = matchCrowdBed(22050);
    expect(a.length).toBe(88200);
    expect(Array.from(matchCrowdBed(22050).slice(1000, 1064))).toEqual(Array.from(a.slice(1000, 1064)));
    let peak = 0;
    let steps = 0;
    for (let i = 1; i < a.length; i += 1) {
      expect(Number.isFinite(a[i])).toBe(true);
      peak = Math.max(peak, Math.abs(a[i]!));
      steps += Math.abs(a[i]! - a[i - 1]!);
    }
    expect(peak).toBeLessThanOrEqual(0.95 + 1e-6);
    expect(peak).toBeGreaterThan(0.05);
    // The jump from the last sample back to the first is no bigger than a few ordinary steps inside the loop.
    expect(Math.abs(a[0]! - a[a.length - 1]!)).toBeLessThanOrEqual((steps / (a.length - 1)) * 6);
  });
});

/** A fake Web Audio context that records what the manager builds. */
function recordingContext() {
  const log = {
    oscillators: 0,
    noiseSources: 0,
    loopSources: 0,
    compressors: 0,
    targets: [] as { value: number; at: number }[],
    connectedToDestination: [] as string[],
  };
  const param = () => ({
    setValueAtTime() {},
    exponentialRampToValueAtTime() {},
    cancelScheduledValues() {},
    setTargetAtTime(value: number, at: number) {
      log.targets.push({ value, at });
    },
  });
  const destination = { name: "destination" };
  const node = (name: string) => ({
    connect(to: unknown) {
      if (to === destination) log.connectedToDestination.push(name);
    },
  });
  const ctx: AudioContextPort = {
    currentTime: 2,
    state: "running",
    destination,
    sampleRate: 8000,
    createOscillator() {
      log.oscillators += 1;
      return { type: "sine", frequency: param(), ...node("oscillator"), start() {}, stop() {} };
    },
    createGain() {
      return { gain: param(), ...node("gain") };
    },
    createBiquadFilter() {
      return { type: "bandpass", frequency: param(), Q: param(), ...node("filter") };
    },
    createDynamicsCompressor() {
      log.compressors += 1;
      return { threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), ...node("compressor") };
    },
    createBuffer(_channels: number, length: number) {
      const data = new Float32Array(length);
      return { getChannelData: () => data };
    },
    createBufferSource() {
      const src = {
        buffer: null as unknown,
        loop: false,
        ...node("source"),
        start() {
          if (src.loop) log.loopSources += 1;
          else log.noiseSources += 1;
        },
        stop() {},
      };
      return src;
    },
  };
  return { ctx, log };
}

const LIVE_T20 = ambienceProfile({ format: "T20", live: true, legalBalls: 60, allocatedBalls: 120, runs: 60, targetToWin: null });

function cue(sequence: number, cueKind: AudioCue["cueKind"], channel: AudioCue["channel"], caption = "ball"): AudioCue {
  return { cueId: `m:${sequence}:${cueKind}`, sequence, channel, cueKind, assetId: findAudioAssetByCueKind(cueKind)!.assetId, priority: 50, caption, ttlMs: 4_500 };
}

describe("P1 match audio: the manager", () => {
  it("keeps the crowd bed silent until sound is on and the player has clicked, then plays it once, at the profile's level", () => {
    const { ctx, log } = recordingContext();
    let visible: "visible" | "hidden" = "visible";
    const manager = new CricketAudioManager(DEFAULT_AUDIO_PREFERENCES, {
      createAudioContext: () => ctx,
      speechSynthesis: null,
      getVisibilityState: () => visible,
    });
    expect(manager.getSnapshot().ambience.status).toBe("OFF");
    expect(manager.setAmbience(LIVE_T20, true).status).toBe("MUTED_OR_ZERO_VOLUME");
    manager.setPreferences(AUDIBLE);
    expect(manager.getSnapshot().ambience.status).toBe("AWAITING_GESTURE");
    expect(log.loopSources).toBe(0);
    manager.unlockFromUserGesture();
    const playing = manager.getSnapshot().ambience;
    expect(playing.status).toBe("PLAYING");
    expect(playing.phase).toBe("MIDDLE");
    expect(playing.level).toBeCloseTo(ambienceGain(AUDIBLE, LIVE_T20, true), 4);
    expect(log.loopSources).toBe(1);
    // One master limiter, and only it reaches the speakers.
    expect(log.compressors).toBe(1);
    expect(log.connectedToDestination).toEqual(["compressor"]);
    // A new phase moves the same bed; it does not start a second one.
    manager.setAmbience(ambienceProfile({ format: "T20", live: true, legalBalls: 100, allocatedBalls: 120, runs: 60, targetToWin: null }), true);
    expect(manager.getSnapshot().ambience.phase).toBe("DEATH");
    expect(log.loopSources).toBe(1);
    visible = "hidden";
    manager.handleVisibilityChange();
    expect(manager.getSnapshot().ambience.status).toBe("BACKGROUND_TAB_SUPPRESSED");
    visible = "visible";
    manager.handleVisibilityChange();
    expect(manager.getSnapshot().ambience.status).toBe("PLAYING");
    expect(manager.setAmbience(LIVE_T20, false).status).toBe("OFF");
    expect(manager.getSnapshot().ambience.enabled).toBe(false);
    manager.setAmbience(LIVE_T20, true);
    expect(log.loopSources).toBe(2);
    manager.setPreferences({ ...AUDIBLE, crowdVolume: 0 });
    expect(manager.getSnapshot().ambience.status).toBe("MUTED_OR_ZERO_VOLUME");
    manager.setPreferences(AUDIBLE);
    expect(manager.setAmbience({ phase: "OFF", multiplier: 0 }, true).status).toBe("OFF");
    manager.dispose();
  });

  it("plays the sound the ball's record calls for, ducks the bed under it, and keeps the status contract", async () => {
    const { ctx, log } = recordingContext();
    const manager = new CricketAudioManager(AUDIBLE, { createAudioContext: () => ctx, speechSynthesis: null, getVisibilityState: () => "visible" });
    manager.seedCommittedHistory("m", []);
    manager.unlockFromUserGesture();
    manager.setAmbience(LIVE_T20, true);
    const bedLevel = manager.getSnapshot().ambience.level;
    const facts = new Map<number, DeliverySoundFacts>([[5, { ...BASE, dismissalKind: "LBW" }]]);
    const played = await manager.processCueQueue({ matchId: "m", cues: [cue(5, "WICKET_FALL", "EFFECTS", "Wicket! lbw")], soundFacts: facts });
    expect(played?.status).toBe("PLAYED");
    const last = manager.getSnapshot().lastSound!;
    expect(last).toMatchObject({ cueKind: "WICKET_FALL", variant: "PAD_APPEAL", status: "PLAYED" });
    expect(last.peakGain).toBeGreaterThan(0);
    expect(last.peakGain).toBeLessThanOrEqual(CUE_PEAK_CEILING);
    expect(log.noiseSources).toBeGreaterThan(0);
    // The bed went down to the wicket's duck depth and was asked back to its level.
    const duck = soundPlanFor("WICKET_FALL", { ...BASE, dismissalKind: "LBW" }).duck!;
    expect(log.targets.some((t) => Math.abs(t.value - bedLevel * duck.depth) < 1e-3)).toBe(true);
    expect(log.targets.some((t) => Math.abs(t.value - bedLevel) < 1e-3 && t.at > ctx.currentTime)).toBe(true);
    // No facts for a ball: the standard sound for its kind.
    await manager.processCueQueue({ matchId: "m", cues: [cue(5, "WICKET_FALL", "EFFECTS"), cue(6, "BAT_BALL_DOT", "EFFECTS")] });
    expect(manager.getSnapshot().lastSound).toMatchObject({ cueKind: "BAT_BALL_DOT", variant: "DEFENCE", status: "PLAYED" });
    // Muted: no new nodes, the caption still updates, and the status is MUTED_OR_ZERO_VOLUME.
    const before = log.oscillators + log.noiseSources;
    manager.setPreferences({ ...AUDIBLE, muted: true });
    const muted = await manager.processCueQueue({ matchId: "m", cues: [cue(7, "BOUNDARY_SIX", "CROWD", "SIX! over long on")] });
    expect(muted?.status).toBe("MUTED_OR_ZERO_VOLUME");
    expect(manager.getSnapshot().lastSound).toMatchObject({ cueKind: "BOUNDARY_SIX", status: "MUTED_OR_ZERO_VOLUME", peakGain: 0 });
    expect(manager.getSnapshot().lastCaption).toBe("SIX! over long on");
    expect(log.oscillators + log.noiseSources).toBe(before);
    manager.dispose();
  });

  it("with effects at zero, a boundary still plays its crowd and skips its bat layers", async () => {
    const { ctx, log } = recordingContext();
    const manager = new CricketAudioManager({ ...AUDIBLE, effectsVolume: 0 }, { createAudioContext: () => ctx, speechSynthesis: null, getVisibilityState: () => "visible" });
    manager.seedCommittedHistory("m", []);
    manager.unlockFromUserGesture();
    const played = await manager.processCueQueue({ matchId: "m", cues: [cue(3, "BOUNDARY_FOUR", "CROWD", "FOUR!")] });
    expect(played?.status).toBe("PLAYED");
    // The middled four's bat layers are three tones and one noise; with effects at zero no tone is created.
    expect(log.oscillators).toBe(0);
    const crowdLayers = soundPlanFor("BOUNDARY_FOUR", null).layers.filter((l) => l.bus === "CROWD").length;
    expect(log.noiseSources).toBe(crowdLayers);
    manager.dispose();
  });
});

describe("P1 match audio: the last ball of an over", () => {
  it("finds the ball's cue behind the over bell on a single step, and not in a fast-forward", () => {
    const ball = cue(11, "WICKET_FALL", "EFFECTS");
    const bell = cue(12, "OVER_BELL", "EFFECTS");
    expect(ballCueBeforeBell(bell, [ball, bell])).toBe(ball);
    expect(ballCueBeforeBell(ball, [ball, bell])).toBeNull();
    expect(ballCueBeforeBell(bell, [bell])).toBeNull();
    // Finish over: six balls and the bell are a fast-forward batch, which keeps its one cue.
    const over = [6, 7, 8, 9, 10, 11].map((n) => cue(n, "BAT_BALL_DOT", "EFFECTS"));
    expect(ballCueBeforeBell(bell, [...over, bell])).toBeNull();
  });

  it("plays the ball first and the bell after it, as one plan that stays under the ceiling", () => {
    for (const plan of allSoundPlans().filter((p) => ["BAT_BALL_DOT", "BAT_BALL_SINGLE", "BOUNDARY_FOUR", "BOUNDARY_SIX", "WICKET_FALL"].includes(p.cueKind))) {
      const both = ballThenBell(plan);
      expect(both.variant).toBe(plan.variant);
      expect(both.layers.length).toBe(plan.layers.length + soundPlanFor("OVER_BELL", null).layers.length);
      expect(planPeakGain(FULL, both)).toBeLessThanOrEqual(CUE_PEAK_CEILING + 1e-9);
      const firstBell = both.layers.slice(plan.layers.length).map((l) => l.delaySec);
      expect(Math.min(...firstBell)).toBeGreaterThanOrEqual(0.45);
    }
  });

  it("in the manager, the decision stays the bell's and the sound record shows the ball with the bell", async () => {
    const { ctx } = recordingContext();
    const manager = new CricketAudioManager(AUDIBLE, { createAudioContext: () => ctx, speechSynthesis: null, getVisibilityState: () => "visible" });
    manager.seedCommittedHistory("m", []);
    manager.unlockFromUserGesture();
    const facts = new Map<number, DeliverySoundFacts>([[11, { ...BASE, dismissalKind: "BOWLED" }]]);
    const decision = await manager.processCueQueue({ matchId: "m", cues: [cue(11, "WICKET_FALL", "EFFECTS", "Wicket!"), cue(12, "OVER_BELL", "EFFECTS", "Over complete")], soundFacts: facts });
    expect(decision).toMatchObject({ cueKind: "OVER_BELL", status: "PLAYED", caption: "Over complete" });
    expect(manager.getSnapshot().lastSound).toMatchObject({ cueKind: "WICKET_FALL", variant: "STUMPS", status: "PLAYED", withOverBell: true });
    // A plain step after it: no bell.
    await manager.processCueQueue({ matchId: "m", cues: [cue(13, "BAT_BALL_SINGLE", "EFFECTS")] });
    expect(manager.getSnapshot().lastSound).toMatchObject({ cueKind: "BAT_BALL_SINGLE", withOverBell: false });
    manager.dispose();
  });
});

describe("P1 match audio: the asset ledger and the live match", () => {
  it("keeps the provenance manifest schema-valid, original and in step with the sound plans' lengths", () => {
    const parsed = AudioProvenanceManifestSchema.parse(ORIGINAL_AUDIO_PROVENANCE_MANIFEST);
    expect(parsed.assets).toHaveLength(10);
    for (const asset of parsed.assets) {
      expect(asset.origin).toBe("ORIGINAL_PROCEDURAL_SYNTH");
      const longest = Math.max(...allSoundPlans().filter((p) => p.cueKind === asset.cueKind).map((p) => planDurationSec(p.layers)));
      expect(Math.abs(asset.durationMs - longest * 1000)).toBeLessThanOrEqual(10);
    }
  });

  it("has the recorded facts for the ball behind every delivery cue a live T20 shows", () => {
    const repoRoot = resolve(import.meta.dirname, "../..");
    const worldBytes = new Uint8Array(readFileSync(resolve(repoRoot, "packages/data/worlds/fictional-eight-01.json")));
    const manifest = JSON.parse(readFileSync(resolve(repoRoot, "packages/data/worlds/fictional-eight-01.manifest.json"), "utf8"));
    const world = WorldPackSchema.parse(JSON.parse(new TextDecoder().decode(worldBytes)));
    const selection = (i: number): T20TeamSelection => {
      const team = world.teams[i]!;
      const players = team.squadIds.map((id) => world.players.find((p) => p.playerId === id)!);
      const keeper = players.find((p) => p.role === "KEEPER")!;
      const bowlers = players.filter((p) => p.playerId !== keeper.playerId && (p.role === "BOWLER" || p.role === "ALLROUNDER" || p.bowlingStyle !== null)).slice(0, 5);
      const rest = players.filter((p) => p.playerId !== keeper.playerId && !bowlers.includes(p));
      const xi = [keeper, ...bowlers, ...rest].slice(0, 11);
      return { teamId: team.teamId, playerIds: xi.map((p) => p.playerId), captainId: xi[0]!.playerId, keeperId: keeper.playerId };
    };
    const ctl = createMatchController(worldBytes, manifest, () => "p1-audio-seed");
    let n = 0;
    let rev = 0;
    const run = (body: Record<string, unknown>, requestId = `ui-${++n}`) => {
      const r = ctl.handle({ version: UI_VERSION, requestId, expectedRevision: rev, ...body } as never);
      expect(r.error).toBeNull();
      rev = r.revision;
      return r.view!;
    };
    let view = run({ type: "START", format: "T20", selections: [selection(0), selection(1)], groundId: world.grounds[0]!.groundId });
    const act = (command: Omit<T20Command, "commandId" | "expectedRevision">) => {
      const id = `ui-${++n}`;
      view = run({ type: "COMMAND", origin: "HUMAN", command: { ...command, commandId: id, expectedRevision: view.revision } }, id);
    };
    const variants = new Set<string>();
    let checkedBalls = 0;
    for (let i = 0; i < 400 && view.phase !== "COMPLETE" && checkedBalls < 60; i += 1) {
      const team = view.decisionTeamId ?? view.teams[0]!.id;
      if (view.phase === "TOSS") act({ kind: "CALL_TOSS", payload: { teamId: team, call: "HEADS" }, actorId: `USER:${team}` } as never);
      else if (view.phase === "AWAITING_INNINGS") act({ kind: "CHOOSE_INNINGS", payload: { teamId: team, choice: "BAT" }, actorId: `USER:${team}` } as never);
      else if (view.phase === "AWAITING_BATTER") act({ kind: "SET_BATTER", payload: { teamId: team, playerId: view.candidates.find((c) => !c.reason)!.id }, actorId: `USER:${team}` } as never);
      else if (view.phase === "AWAITING_BOWLER") act({ kind: "SET_BOWLER", payload: { teamId: team, bowlerId: view.candidates.find((c) => !c.reason)!.id }, actorId: `USER:${team}` } as never);
      else if (view.phase === "READY") {
        act({ kind: "ADVANCE", payload: { scope: "DELIVERY" }, actorId: "SYSTEM" } as never);
        const latest = (view.audioCues ?? []).at(-1);
        if (latest && ["BAT_BALL_DOT", "BAT_BALL_SINGLE", "BOUNDARY_FOUR", "BOUNDARY_SIX", "WICKET_FALL"].includes(latest.cueKind)) {
          const facts = soundFactsBySequence(view.fieldPresentation?.recentHighlights).get(latest.sequence);
          expect(facts, `facts for sequence ${latest.sequence}`).toBeDefined();
          variants.add(`${latest.cueKind}:${soundPlanFor(latest.cueKind, facts!).variant}`);
          checkedBalls += 1;
        }
      }
    }
    expect(checkedBalls).toBeGreaterThanOrEqual(30);
    // More than one bat sound turns up in ten overs of play.
    expect(variants.size).toBeGreaterThan(1);
  }, 60_000);
});
