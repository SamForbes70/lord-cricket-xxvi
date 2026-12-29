import {
  AUDIO_PRESENTATION_VERSION,
  AudioPreferencesSchema,
  type AudioAssetProvenance,
  type AudioChannel,
  type AudioCue,
  type AudioCueKind,
  type AudioPlaybackDecisionStatus,
  type AudioPreferences,
  type AudioProvenanceManifest,
} from "@lcxxvi/contracts";
import {
  DEFAULT_AUDIO_PREFERENCES,
  DEFAULT_FAST_FORWARD_BATCH_THRESHOLD,
  ORIGINAL_AUDIO_PROVENANCE_MANIFEST,
  findAudioAssetByCueKind,
  findAudioAssetById,
  selectDispatchableAudioCues,
} from "@lcxxvi/projections";
import type { MomentKind } from "./match-moments.js";
import { MOMENT_STING_LEAD_SEC, momentStingTones, type MomentStingMode } from "./moment-sound.js";
import {
  ambienceGain,
  ballCueBeforeBell,
  ballThenBell,
  layerGain,
  matchCrowdBed,
  narrationDuckSec,
  planPeakGain,
  soundPlanFor,
  type AmbiencePhase,
  type AmbienceProfile,
  type DeliverySoundFacts,
  type DuckPlan,
  type SoundPlan,
} from "./match-sound-design.js";

export const AUDIO_PREFERENCES_STORAGE_KEY = "lcxxvi-audio-preferences";

export type AudioDecisionRecord = {
  readonly cueId: string;
  readonly sequence: number;
  readonly assetId: string;
  readonly channel: AudioChannel;
  readonly cueKind: AudioCueKind;
  readonly status: AudioPlaybackDecisionStatus;
  readonly caption: string;
};

/** CP09: what happened to the last match moment's sting. Not a cue: it adds no caption and is never queued. */
export type MomentStingStatus = "PLAYED" | "MUTED_OR_ZERO_VOLUME" | "AWAITING_GESTURE" | "BACKGROUND_TAB_SUPPRESSED" | "UNAVAILABLE";

export type MomentStingRecord = {
  readonly kind: MomentKind;
  readonly mode: MomentStingMode;
  readonly status: MomentStingStatus;
};

/** P1 item 4: the last cue's chosen sound. `peakGain` is the safe upper bound on its summed linear peak (at most 0.6). */
export type LastSoundRecord = {
  readonly cueKind: AudioCueKind;
  readonly variant: string;
  readonly status: AudioPlaybackDecisionStatus;
  readonly peakGain: number;
  /** True when the over bell rang after this ball's sound (the last ball of an over, on a single step). */
  readonly withOverBell: boolean;
};

/** P1 item 4: what the crowd bed is doing. Same vocabulary as the cues, plus OFF (no live match, or switched off). */
export type AmbienceStatus = "OFF" | "PLAYING" | "MUTED_OR_ZERO_VOLUME" | "AWAITING_GESTURE" | "BACKGROUND_TAB_SUPPRESSED" | "UNAVAILABLE";

export type AmbienceRecord = {
  readonly status: AmbienceStatus;
  readonly phase: AmbiencePhase;
  /** The bed's linear gain at its undocked level (0 when not playing), to four places. */
  readonly level: number;
  readonly enabled: boolean;
};

export type AudioManagerSnapshot = {
  readonly playbackArmed: boolean;
  readonly degradedReason: string | null;
  readonly failedAssetIds: readonly string[];
  readonly playedCount: number;
  readonly expiredCount: number;
  readonly dedupSkippedCount: number;
  readonly lastCaption: string | null;
  readonly lastStatus: AudioPlaybackDecisionStatus | null;
  readonly recentDecisions: readonly AudioDecisionRecord[];
  readonly lastMomentSting: MomentStingRecord | null;
  readonly lastSound: LastSoundRecord | null;
  readonly ambience: AmbienceRecord;
};

export interface AudioParamPort {
  setValueAtTime(value: number, startTime: number): void;
  exponentialRampToValueAtTime?(value: number, endTime: number): void;
  setTargetAtTime?(value: number, startTime: number, timeConstant: number): void;
  cancelScheduledValues?(startTime: number): void;
}

export interface AudioGainPort {
  gain: AudioParamPort;
  connect(destination: unknown): void;
}

export interface AudioFilterPort {
  type: BiquadFilterType;
  frequency: AudioParamPort;
  Q?: AudioParamPort;
  connect(destination: unknown): void;
}

/** A dynamics compressor used as the master limiter. Optional: without one the mix still stays under full scale. */
export interface AudioCompressorPort {
  threshold: AudioParamPort;
  knee: AudioParamPort;
  ratio: AudioParamPort;
  attack: AudioParamPort;
  release: AudioParamPort;
  connect(destination: unknown): void;
}

export interface AudioOscillatorPort {
  type: OscillatorType;
  frequency: AudioParamPort;
  connect(destination: unknown): void;
  start(when?: number): void;
  stop(when?: number): void;
}

export interface AudioBufferSourcePort {
  buffer: unknown;
  loop?: boolean;
  connect(destination: unknown): void;
  start(when?: number, offset?: number): void;
  stop(when?: number): void;
}

export interface AudioContextPort {
  readonly currentTime: number;
  readonly state: AudioContextState | string;
  readonly destination: unknown;
  readonly sampleRate: number;
  resume?: () => Promise<void> | void;
  suspend?: () => Promise<void> | void;
  close?: () => Promise<void> | void;
  createOscillator: () => AudioOscillatorPort;
  createGain: () => AudioGainPort;
  createBiquadFilter?: () => AudioFilterPort;
  createBuffer?: (
    channels: number,
    length: number,
    sampleRate: number,
  ) => { getChannelData(channel: number): Float32Array };
  createBufferSource?: () => AudioBufferSourcePort;
  createDynamicsCompressor?: () => AudioCompressorPort;
  decodeAudioData?: (data: ArrayBuffer) => Promise<unknown>;
}

export interface SpeechSynthesisPort {
  speak(text: string, volume: number): void;
  cancel(): void;
}

export type AudioManagerDependencies = {
  readonly manifest?: AudioProvenanceManifest;
  readonly createAudioContext?: () => AudioContextPort | null;
  readonly speechSynthesis?: SpeechSynthesisPort | null;
  readonly getVisibilityState?: () => "visible" | "hidden";
  readonly now?: () => number;
  readonly missingAssetIds?: ReadonlySet<string>;
  readonly failDecodeAssetIds?: ReadonlySet<string>;
  readonly decodeAssetPayload?: (
    asset: AudioAssetProvenance,
    ctx: AudioContextPort,
  ) => Promise<boolean> | boolean;
};

export function loadStoredAudioPreferences(): AudioPreferences {
  if (typeof window === "undefined" || typeof window.localStorage === "undefined") {
    return DEFAULT_AUDIO_PREFERENCES;
  }
  try {
    const raw = window.localStorage.getItem(AUDIO_PREFERENCES_STORAGE_KEY);
    if (!raw) return DEFAULT_AUDIO_PREFERENCES;
    const parsed = AudioPreferencesSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : DEFAULT_AUDIO_PREFERENCES;
  } catch {
    return DEFAULT_AUDIO_PREFERENCES;
  }
}

export function saveStoredAudioPreferences(preferences: AudioPreferences): void {
  if (typeof window === "undefined" || typeof window.localStorage === "undefined") {
    return;
  }
  try {
    const validated = AudioPreferencesSchema.parse({
      ...preferences,
      version: AUDIO_PRESENTATION_VERSION,
    });
    window.localStorage.setItem(AUDIO_PREFERENCES_STORAGE_KEY, JSON.stringify(validated));
  } catch {
    // Ignore quota or storage restriction errors.
  }
}

function defaultCreateAudioContext(): AudioContextPort | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (typeof Ctor !== "function") return null;
  try {
    return new Ctor() as unknown as AudioContextPort;
  } catch {
    return null;
  }
}

function defaultSpeechSynthesis(): SpeechSynthesisPort | null {
  if (typeof window === "undefined" || typeof window.speechSynthesis === "undefined") {
    return null;
  }
  const synth = window.speechSynthesis;
  if (typeof SpeechSynthesisUtterance === "undefined") return null;
  return {
    speak(text: string, volume: number) {
      try {
        synth.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.volume = Math.max(0, Math.min(1, volume));
        utterance.rate = 1.04;
        synth.speak(utterance);
      } catch {
        // Ignore speech synthesis errors on restricted hosts.
      }
    },
    cancel() {
      try {
        synth.cancel();
      } catch {
        // Ignore cancel errors.
      }
    },
  };
}

function channelVolumeFor(preferences: AudioPreferences, channel: AudioChannel): number {
  switch (channel) {
    case "CROWD":
      return preferences.crowdVolume;
    case "EFFECTS":
      return preferences.effectsVolume;
    case "COMMENTARY":
      return preferences.commentaryVolume;
    case "INTERFACE":
      return preferences.interfaceVolume;
  }
}

/** Seconds of deterministic white noise shared by every noise layer (each starts at its own offset). */
const NOISE_SECONDS = 2;

/** The master chain: everything (cues, stings, crowd bed) sums into `input`, then a limiter, then the speakers. */
type MixerChain = { readonly ctx: AudioContextPort; readonly input: AudioGainPort; noise: unknown | null };

function buildMixer(ctx: AudioContextPort): MixerChain {
  const input = ctx.createGain();
  input.gain.setValueAtTime(1, ctx.currentTime);
  const compressor = ctx.createDynamicsCompressor?.();
  if (compressor) {
    // A gentle limiter: transparent below -3 dBFS, so overlapping tails from quick clicks cannot clip.
    compressor.threshold.setValueAtTime(-3, ctx.currentTime);
    compressor.knee.setValueAtTime(2, ctx.currentTime);
    compressor.ratio.setValueAtTime(20, ctx.currentTime);
    compressor.attack.setValueAtTime(0.002, ctx.currentTime);
    compressor.release.setValueAtTime(0.15, ctx.currentTime);
    input.connect(compressor);
    compressor.connect(ctx.destination);
  } else {
    input.connect(ctx.destination);
  }
  return { ctx, input, noise: null };
}

function noiseBuffer(mixer: MixerChain): unknown | null {
  const { ctx } = mixer;
  if (mixer.noise) return mixer.noise;
  if (!ctx.createBuffer) return null;
  const rate = ctx.sampleRate || 22050;
  const buffer = ctx.createBuffer(1, Math.floor(rate * NOISE_SECONDS), rate);
  const data = buffer.getChannelData(0);
  // Deterministic pseudo-noise (LCG) so synthesis never calls Math.random.
  let seed = 0x9e3779b9;
  for (let i = 0; i < data.length; i += 1) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    data[i] = (seed / 0xffffffff) * 2 - 1;
  }
  mixer.noise = buffer;
  return buffer;
}

/** Attack and decay on a gain: a short rise and an exponential fall, so no layer clicks on or off. */
function envelope(gain: AudioGainPort, start: number, peak: number, attackSec: number, decaySec: number): void {
  const p = Math.max(0.0002, peak);
  if (gain.gain.exponentialRampToValueAtTime) {
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(p, start + Math.max(0.001, attackSec));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + Math.max(0.001, attackSec) + decaySec);
  } else {
    gain.gain.setValueAtTime(p, start);
  }
}

/** Renders a sound plan at the player's volumes. Layers on a silent bus are skipped. */
function renderSoundPlan(mixer: MixerChain, plan: SoundPlan, preferences: AudioPreferences): void {
  const { ctx } = mixer;
  const now = ctx.currentTime;
  plan.layers.forEach((layer, index) => {
    const gainValue = layerGain(preferences, layer);
    if (gainValue <= 0) return;
    const start = now + Math.max(0, layer.delaySec);
    const end = start + layer.attackSec + layer.decaySec;
    const env = ctx.createGain();
    envelope(env, start, gainValue, layer.attackSec, layer.decaySec);
    env.connect(mixer.input);
    if (layer.source === "tone") {
      const osc = ctx.createOscillator();
      osc.type = layer.wave;
      osc.frequency.setValueAtTime(layer.startHz, start);
      if (layer.endHz !== layer.startHz) osc.frequency.exponentialRampToValueAtTime?.(Math.max(40, layer.endHz), end);
      osc.connect(env);
      osc.start(start);
      osc.stop(end + 0.02);
      return;
    }
    const buffer = noiseBuffer(mixer);
    if (!buffer || !ctx.createBufferSource) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    if (ctx.createBiquadFilter) {
      const filter = ctx.createBiquadFilter();
      filter.type = layer.filter;
      filter.frequency.setValueAtTime(layer.startHz, start);
      if (layer.endHz !== layer.startHz) filter.frequency.exponentialRampToValueAtTime?.(layer.endHz, end);
      filter.Q?.setValueAtTime(layer.q, start);
      src.connect(filter);
      filter.connect(env);
    } else {
      src.connect(env);
    }
    // Each layer reads the shared noise from its own fixed offset, so layers are not copies of each other.
    const offset = ((index * 0.173) % (NOISE_SECONDS - 0.5 > 0 ? NOISE_SECONDS - 0.5 : 1));
    src.start(start, offset);
    src.stop(end + 0.02);
  });
}

/** Moves the crowd bed's gain toward `target` with an approach time `tau` (seconds), from `at`. */
function glide(param: AudioParamPort, target: number, at: number, tau: number): void {
  if (param.setTargetAtTime) param.setTargetAtTime(Math.max(0.0001, target), at, Math.max(0.005, tau));
  else param.setValueAtTime(Math.max(0.0001, target), at);
}

export class CricketAudioManager {
  private readonly manifest: AudioProvenanceManifest;
  private readonly createAudioContext: () => AudioContextPort | null;
  private readonly speechSynthesis: SpeechSynthesisPort | null;
  private readonly getVisibilityState: () => "visible" | "hidden";
  private readonly now: () => number;
  private readonly missingAssetIds: ReadonlySet<string>;
  private readonly failDecodeAssetIds: ReadonlySet<string>;
  private readonly decodeAssetPayload?: (
    (
      asset: AudioAssetProvenance,
      ctx: AudioContextPort,
    ) => Promise<boolean> | boolean
  ) | undefined;

  private preferences: AudioPreferences;
  private audioContext: AudioContextPort | null = null;
  private playbackArmed = false;
  private degradedReason: string | null = null;
  private readonly failedAssetIds = new Set<string>();
  private activeMatchId: string | null = null;
  private lastPlayedSequence = 0;
  private readonly playedCueIds = new Set<string>();
  private playedCount = 0;
  private expiredCount = 0;
  private dedupSkippedCount = 0;
  private lastCaption: string | null = null;
  private lastStatus: AudioPlaybackDecisionStatus | null = null;
  private readonly recentDecisions: AudioDecisionRecord[] = [];
  private lastMomentSting: MomentStingRecord | null = null;
  private lastSound: LastSoundRecord | null = null;
  private mixer: MixerChain | null = null;
  private readonly soundFacts = new Map<number, DeliverySoundFacts>();
  private ambienceProfile: AmbienceProfile = { phase: "OFF", multiplier: 0 };
  private ambienceEnabled = true;
  private ambienceRecord: AmbienceRecord = { status: "OFF", phase: "OFF", level: 0, enabled: true };
  private bed: { source: AudioBufferSourcePort; gain: AudioGainPort; level: number } | null = null;
  private uiClickSeq = 0;
  private queuedAwaitingGesture: AudioCue | null = null;
  private readonly listeners = new Set<() => void>();

  constructor(
    initialPreferences: AudioPreferences = DEFAULT_AUDIO_PREFERENCES,
    deps: AudioManagerDependencies = {},
  ) {
    this.preferences = AudioPreferencesSchema.parse(initialPreferences);
    this.manifest = deps.manifest ?? ORIGINAL_AUDIO_PROVENANCE_MANIFEST;
    this.createAudioContext = deps.createAudioContext ?? defaultCreateAudioContext;
    this.speechSynthesis =
      deps.speechSynthesis === undefined ? defaultSpeechSynthesis() : deps.speechSynthesis;
    this.getVisibilityState =
      deps.getVisibilityState ??
      (() =>
        typeof document !== "undefined" && document.visibilityState === "hidden"
          ? "hidden"
          : "visible");
    this.now = deps.now ?? (() => Date.now());
    this.missingAssetIds = deps.missingAssetIds ?? new Set<string>();
    this.failDecodeAssetIds = deps.failDecodeAssetIds ?? new Set<string>();
    this.decodeAssetPayload = deps.decodeAssetPayload;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    for (const listener of this.listeners) {
      try {
        listener();
      } catch {
        // Ignore subscriber errors.
      }
    }
  }

  private recordDecision(record: AudioDecisionRecord): void {
    this.lastStatus = record.status;
    this.lastCaption = record.caption;
    this.recentDecisions.unshift(record);
    if (this.recentDecisions.length > 24) {
      this.recentDecisions.length = 24;
    }
  }

  getSnapshot(): AudioManagerSnapshot {
    return {
      playbackArmed: this.playbackArmed,
      degradedReason: this.degradedReason,
      failedAssetIds: [...this.failedAssetIds],
      playedCount: this.playedCount,
      expiredCount: this.expiredCount,
      dedupSkippedCount: this.dedupSkippedCount,
      lastCaption: this.lastCaption,
      lastStatus: this.lastStatus,
      recentDecisions: [...this.recentDecisions],
      lastMomentSting: this.lastMomentSting,
      lastSound: this.lastSound,
      ambience: this.ambienceRecord,
    };
  }

  getPreferences(): AudioPreferences {
    return this.preferences;
  }

  setPreferences(next: AudioPreferences): void {
    this.preferences = AudioPreferencesSchema.parse(next);
    if (this.preferences.muted) {
      this.speechSynthesis?.cancel();
    }
    this.applyAmbience();
    this.notify();
  }

  /** The master chain for the current context, built once per context. */
  private ensureMixer(): MixerChain | null {
    const ctx = this.audioContext;
    if (!ctx) return null;
    if (!this.mixer || this.mixer.ctx !== ctx) this.mixer = buildMixer(ctx);
    return this.mixer;
  }

  /**
   * P1 item 4: the crowd bed under a live match. `profile` comes from `ambienceProfile` (phase of play, reduced motion,
   * batched advance); `enabled` is the player's crowd bed switch. The bed follows the crowd volume and mute, waits for
   * the first click or key press like every cue, stops in a background tab and fades out when the match ends.
   */
  setAmbience(profile: AmbienceProfile, enabled: boolean): AmbienceRecord {
    this.ambienceProfile = profile;
    this.ambienceEnabled = enabled;
    this.applyAmbience();
    this.notify();
    return this.ambienceRecord;
  }

  private stopBed(fadeSec = 0.4): void {
    const bed = this.bed;
    this.bed = null;
    if (!bed || !this.audioContext) return;
    const at = this.audioContext.currentTime;
    try {
      bed.gain.gain.cancelScheduledValues?.(at);
      glide(bed.gain.gain, 0.0001, at, fadeSec / 3);
      bed.source.stop(at + fadeSec * 2);
    } catch {
      // Already stopped.
    }
  }

  private applyAmbience(): void {
    const profile = this.ambienceProfile;
    const level = ambienceGain(this.preferences, profile, this.ambienceEnabled);
    const record = (status: AmbienceStatus, playing = 0): void => {
      this.ambienceRecord = {
        status,
        phase: profile.phase,
        level: Math.round(playing * 10_000) / 10_000,
        enabled: this.ambienceEnabled,
      };
    };
    if (!this.ambienceEnabled || profile.multiplier <= 0) {
      this.stopBed(profile.multiplier <= 0 ? 1.2 : 0.4);
      return record("OFF");
    }
    if (level <= 0) {
      this.stopBed();
      return record("MUTED_OR_ZERO_VOLUME");
    }
    if (this.getVisibilityState() === "hidden") return record("BACKGROUND_TAB_SUPPRESSED");
    if (!this.playbackArmed) return record("AWAITING_GESTURE");
    const mixer = this.ensureMixer();
    const ctx = this.audioContext;
    if (!mixer || !ctx) return record("UNAVAILABLE");
    if (this.bed) {
      this.bed.level = level;
      this.bed.gain.gain.cancelScheduledValues?.(ctx.currentTime);
      glide(this.bed.gain.gain, level, ctx.currentTime, 0.6);
      return record("PLAYING", level);
    }
    if (!ctx.createBuffer || !ctx.createBufferSource) return record("UNAVAILABLE");
    try {
      const rate = ctx.sampleRate || 22050;
      const samples = matchCrowdBed(rate);
      const buffer = ctx.createBuffer(1, samples.length, rate);
      buffer.getChannelData(0).set(samples);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      glide(gain.gain, level, ctx.currentTime, 0.8);
      if (ctx.createBiquadFilter) {
        // Take the top off the bed so it sits under the cues and never hisses.
        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(2400, ctx.currentTime);
        filter.Q?.setValueAtTime(0, ctx.currentTime);
        source.connect(filter);
        filter.connect(gain);
      } else {
        source.connect(gain);
      }
      gain.connect(mixer.input);
      source.start(ctx.currentTime);
      this.bed = { source, gain, level };
      return record("PLAYING", level);
    } catch {
      this.bed = null;
      return record("UNAVAILABLE");
    }
  }

  /** Dips the crowd bed under a cue or narration, then brings it back. */
  private duckBed(plan: DuckPlan): void {
    const bed = this.bed;
    const ctx = this.audioContext;
    if (!bed || !ctx) return;
    const at = ctx.currentTime;
    bed.gain.gain.cancelScheduledValues?.(at);
    glide(bed.gain.gain, bed.level * plan.depth, at, plan.attackSec / 3);
    glide(bed.gain.gain, bed.level, at + plan.attackSec + plan.holdSec, plan.releaseSec / 3);
  }

  /** Set while Dot and Barney are heard: the browser's own voice then keeps quiet. */
  voicesOn = false;
  /** Where the commentators' recordings play: the same mixer as everything else, once sound has been allowed. */
  voiceOutput(): { ctx: AudioContextPort; input: unknown; level: number } | null {
    const mixer = this.playbackArmed && !this.preferences.muted && this.getVisibilityState() !== "hidden" ? this.ensureMixer() : null;
    return mixer && { ctx: mixer.ctx, input: mixer.input, level: this.preferences.commentaryVolume / 100 };
  }
  /** Keeps the crowd under the commentators for this long. */
  holdCrowd(holdSec: number): void {
    this.duckBed({ depth: 0.45, attackSec: 0.15, holdSec, releaseSec: 0.8 });
  }

  handleVisibilityChange(): void {
    if (this.getVisibilityState() === "hidden") {
      this.speechSynthesis?.cancel();
      this.queuedAwaitingGesture = null;
      if (this.audioContext && typeof this.audioContext.suspend === "function") {
        try {
          const result = this.audioContext.suspend();
          if (result && typeof (result as Promise<void>).catch === "function") {
            void (result as Promise<void>).catch(() => undefined);
          }
        } catch {
          // Ignore background suspend failures.
        }
      }
      this.applyAmbience();
      this.notify();
    } else if (
      this.playbackArmed &&
      this.audioContext &&
      this.audioContext.state === "suspended" &&
      typeof this.audioContext.resume === "function"
    ) {
      try {
        const result = this.audioContext.resume();
        if (result && typeof (result as Promise<void>).catch === "function") {
          void (result as Promise<void>).catch(() => undefined);
        }
      } catch {
        // Ignore foreground resume failures.
      }
      this.applyAmbience();
      this.notify();
    } else {
      this.applyAmbience();
      this.notify();
    }
  }

  unlockFromUserGesture(): boolean {
    this.playbackArmed = true;
    if (!this.audioContext) {
      try {
        this.audioContext = this.createAudioContext();
      } catch {
        this.degradedReason = "AudioContext unavailable; running in caption-only silent mode.";
        this.audioContext = null;
      }
    }
    if (
      this.audioContext &&
      this.audioContext.state === "suspended" &&
      typeof this.audioContext.resume === "function"
    ) {
      try {
        const result = this.audioContext.resume();
        if (result && typeof (result as Promise<void>).catch === "function") {
          void (result as Promise<void>).catch(() => {
            this.degradedReason = "AudioContext resume rejected; running in caption-only silent mode.";
            this.notify();
          });
        }
      } catch {
        this.degradedReason = "AudioContext resume failed; running in caption-only silent mode.";
      }
    }
    if (!this.audioContext && !this.degradedReason) {
      this.degradedReason = "Web Audio API unavailable in this browser; captions remain active.";
    }
    this.applyAmbience();
    const pending = this.queuedAwaitingGesture;
    this.queuedAwaitingGesture = null;
    if (pending) {
      void this.dispatchSingleCue(pending);
    } else {
      this.notify();
    }
    return this.playbackArmed;
  }

  seedCommittedHistory(matchId: string, cues: readonly AudioCue[]): void {
    if (this.activeMatchId !== matchId) {
      this.activeMatchId = matchId;
      this.lastPlayedSequence = 0;
      this.playedCueIds.clear();
      this.queuedAwaitingGesture = null;
      this.recentDecisions.length = 0;
    }
    let maxSeq = this.lastPlayedSequence;
    for (const cue of cues) {
      this.playedCueIds.add(cue.cueId);
      if (cue.sequence > maxSeq) maxSeq = cue.sequence;
    }
    this.lastPlayedSequence = maxSeq;
    const latest = cues[cues.length - 1];
    if (latest) {
      this.lastCaption = latest.caption;
      this.lastStatus = "DEDUP_SKIPPED";
    }
    this.notify();
  }

  async processCueQueue(input: {
    readonly matchId: string;
    readonly cues: readonly AudioCue[];
    readonly cueQueuedAtMsById?: Readonly<Record<string, number>>;
    readonly fastForwardThreshold?: number;
    /** P1 item 4: the recorded facts of recent balls by event sequence (from the field presentation), for their sound. */
    readonly soundFacts?: ReadonlyMap<number, DeliverySoundFacts>;
  }): Promise<AudioDecisionRecord | null> {
    if (input.soundFacts) {
      for (const [sequence, facts] of input.soundFacts) this.soundFacts.set(sequence, facts);
      if (this.soundFacts.size > 96) {
        const keep = [...this.soundFacts.entries()].slice(-48);
        this.soundFacts.clear();
        for (const [k, v] of keep) this.soundFacts.set(k, v);
      }
    }
    if (this.activeMatchId !== input.matchId) {
      this.seedCommittedHistory(input.matchId, input.cues);
      return null;
    }

    const nowMs = this.now();
    const cueAgesMsById: Record<string, number> = {};
    if (input.cueQueuedAtMsById) {
      for (const cue of input.cues) {
        const queuedAt = input.cueQueuedAtMsById[cue.cueId];
        if (typeof queuedAt === "number") {
          cueAgesMsById[cue.cueId] = Math.max(0, nowMs - queuedAt);
        }
      }
    }

    const selection = selectDispatchableAudioCues({
      cues: input.cues,
      playedCueIds: this.playedCueIds,
      lastPlayedSequence: this.lastPlayedSequence,
      fastForwardThreshold: input.fastForwardThreshold ?? DEFAULT_FAST_FORWARD_BATCH_THRESHOLD,
      cueAgesMsById,
    });

    this.dedupSkippedCount += selection.dedupSkippedCueIds.length;
    this.expiredCount += selection.expiredCueIds.length;
    for (const expiredId of selection.expiredCueIds) {
      this.playedCueIds.add(expiredId);
    }
    if (selection.maxSeenSequence > this.lastPlayedSequence) {
      this.lastPlayedSequence = selection.maxSeenSequence;
    }

    if (!selection.playCue) {
      if (selection.expiredCueIds.length > 0) {
        const lastExpiredCue = input.cues.find(
          (cue) => cue.cueId === selection.expiredCueIds[selection.expiredCueIds.length - 1],
        );
        if (lastExpiredCue) {
          const expiredRecord: AudioDecisionRecord = {
            cueId: lastExpiredCue.cueId,
            sequence: lastExpiredCue.sequence,
            assetId: lastExpiredCue.assetId,
            channel: lastExpiredCue.channel,
            cueKind: lastExpiredCue.cueKind,
            status: "EXPIRED_FAST_FORWARD",
            caption: lastExpiredCue.caption,
          };
          this.recordDecision(expiredRecord);
          this.notify();
          return expiredRecord;
        }
      }
      return null;
    }

    this.playedCueIds.add(selection.playCue.cueId);
    if (this.playedCueIds.size > 400) {
      const recent = [...this.playedCueIds].slice(-200);
      this.playedCueIds.clear();
      for (const id of recent) this.playedCueIds.add(id);
    }

    // The last ball of an over, on a single step: the ball's own sound first, then the bell.
    const batchIds = new Set([selection.playCue.cueId, ...selection.expiredCueIds]);
    const companion = ballCueBeforeBell(selection.playCue, input.cues.filter((cue) => batchIds.has(cue.cueId)));
    return this.dispatchSingleCue(selection.playCue, companion);
  }

  async playUiFeedback(caption = "Setting updated"): Promise<AudioDecisionRecord | null> {
    if (!this.playbackArmed) return null;
    const asset = findAudioAssetByCueKind("UI_CLICK", this.manifest);
    if (!asset) return null;
    this.uiClickSeq += 1;
    const cue: AudioCue = {
      cueId: `ui:${this.uiClickSeq}:UI_CLICK`,
      sequence: this.uiClickSeq,
      channel: "INTERFACE",
      cueKind: "UI_CLICK",
      assetId: asset.assetId,
      priority: 10,
      caption,
      ttlMs: 1_500,
    };
    return this.dispatchSingleCue(cue);
  }

  /**
   * CP09: the sting for a match moment, at the effects volume. It follows the same rules as the cues: silent while
   * muted or at zero effects volume, never before the player's first click or key press (browser autoplay policy;
   * a moment seen before then is not saved up to play later), and not in a background tab. Pure presentation.
   */
  playMomentSting(kind: MomentKind, mode: MomentStingMode): MomentStingRecord {
    const finish = (status: MomentStingStatus): MomentStingRecord => {
      this.lastMomentSting = { kind, mode, status };
      this.notify();
      return this.lastMomentSting;
    };
    if (this.getVisibilityState() === "hidden") return finish("BACKGROUND_TAB_SUPPRESSED");
    if (this.preferences.muted || this.preferences.effectsVolume <= 0) return finish("MUTED_OR_ZERO_VOLUME");
    if (!this.playbackArmed) return finish("AWAITING_GESTURE");
    if (!this.audioContext) {
      try {
        this.audioContext = this.createAudioContext();
      } catch {
        this.audioContext = null;
      }
    }
    const ctx = this.audioContext;
    if (!ctx) return finish("UNAVAILABLE");
    try {
      const start = ctx.currentTime + MOMENT_STING_LEAD_SEC;
      const master = ctx.createGain();
      master.gain.setValueAtTime(Math.max(0.001, Math.min(0.65, (this.preferences.effectsVolume / 100) * 0.4)), ctx.currentTime);
      master.connect(this.ensureMixer()?.input ?? ctx.destination);
      for (const t of momentStingTones(kind, mode)) {
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.type = t.type;
        osc.frequency.setValueAtTime(t.hz, start + t.delaySec);
        // A short attack and an exponential fall, so no note clicks on or off.
        env.gain.setValueAtTime(0.0001, start + t.delaySec);
        env.gain.exponentialRampToValueAtTime?.(t.level, start + t.delaySec + 0.012);
        env.gain.exponentialRampToValueAtTime?.(0.0001, start + t.delaySec + t.durationSec);
        osc.connect(env);
        env.connect(master);
        osc.start(start + t.delaySec);
        osc.stop(start + t.delaySec + t.durationSec + 0.02);
      }
      return finish("PLAYED");
    } catch {
      return finish("UNAVAILABLE");
    }
  }

  private async dispatchSingleCue(cue: AudioCue, companion: AudioCue | null = null): Promise<AudioDecisionRecord> {
    const plan = soundPlanFor(cue.cueKind, this.soundFacts.get(cue.sequence) ?? null);
    const ballPlan = companion ? ballThenBell(soundPlanFor(companion.cueKind, this.soundFacts.get(companion.sequence) ?? null), plan) : null;
    const finalize = (status: AudioPlaybackDecisionStatus): AudioDecisionRecord => {
      const shown = ballPlan ?? plan;
      this.lastSound = {
        cueKind: shown.cueKind,
        variant: shown.variant,
        status,
        peakGain: status === "PLAYED" ? Math.round(planPeakGain(this.preferences, shown) * 10_000) / 10_000 : 0,
        withOverBell: ballPlan !== null,
      };
      const record: AudioDecisionRecord = {
        cueId: cue.cueId,
        sequence: cue.sequence,
        assetId: cue.assetId,
        channel: cue.channel,
        cueKind: cue.cueKind,
        status,
        caption: cue.caption,
      };
      this.recordDecision(record);
      this.notify();
      return record;
    };

    if (this.getVisibilityState() === "hidden") {
      return finalize("BACKGROUND_TAB_SUPPRESSED");
    }

    const volumePercent = channelVolumeFor(this.preferences, cue.channel);
    if (this.preferences.muted || volumePercent <= 0) {
      return finalize("MUTED_OR_ZERO_VOLUME");
    }

    if (!this.playbackArmed) {
      this.queuedAwaitingGesture = cue;
      return finalize("QUEUED_AWAITING_GESTURE");
    }

    const asset = findAudioAssetById(cue.assetId, this.manifest);
    if (!asset || this.missingAssetIds.has(cue.assetId)) {
      this.failedAssetIds.add(cue.assetId);
      this.degradedReason = `Audio asset ${cue.assetId} missing; caption fallback active.`;
      return finalize("MISSING_ASSET_FALLBACK");
    }

    if (!this.audioContext) {
      try {
        this.audioContext = this.createAudioContext();
      } catch {
        this.audioContext = null;
      }
    }

    if (!this.audioContext) {
      this.degradedReason = "Web Audio unavailable; silent caption mode active.";
      return finalize("DECODE_FAILED_FALLBACK");
    }

    if (this.failDecodeAssetIds.has(cue.assetId)) {
      this.failedAssetIds.add(cue.assetId);
      this.degradedReason = `Audio decode fallback triggered for ${cue.assetId}; gameplay unaffected.`;
      return finalize("DECODE_FAILED_FALLBACK");
    }

    try {
      if (this.decodeAssetPayload) {
        const decoded = await this.decodeAssetPayload(asset, this.audioContext);
        if (!decoded) {
          this.failedAssetIds.add(cue.assetId);
          this.degradedReason = `Audio decode rejected for ${cue.assetId}; gameplay unaffected.`;
          return finalize("DECODE_FAILED_FALLBACK");
        }
      }
      const mixer = this.ensureMixer();
      // On the last ball of an over the ball's own sound plays first and the bell after it, as one plan.
      if (mixer) renderSoundPlan(mixer, ballPlan ?? plan, this.preferences);
      const duck = ballPlan?.duck ?? plan.duck;
      if (duck) this.duckBed(duck);
      this.playedCount += 1;
      if (
        this.preferences.narrationEnabled && !this.voicesOn &&
        this.preferences.commentaryVolume > 0 &&
        cue.narrationText &&
        this.speechSynthesis
      ) {
        this.speechSynthesis.speak(cue.narrationText, this.preferences.commentaryVolume / 100);
        // Keep the crowd under the spoken line.
        this.duckBed({ depth: 0.5, attackSec: 0.15, holdSec: narrationDuckSec(cue.narrationText), releaseSec: 0.8 });
      }
      return finalize("PLAYED");
    } catch {
      this.failedAssetIds.add(cue.assetId);
      this.degradedReason = `Audio synthesis fallback for ${cue.assetId}; silent captions remain active.`;
      return finalize("DECODE_FAILED_FALLBACK");
    }
  }

  dispose(): void {
    this.speechSynthesis?.cancel();
    this.stopBed(0.1);
    if (this.audioContext && typeof this.audioContext.close === "function") {
      try {
        const result = this.audioContext.close();
        if (result && typeof (result as Promise<void>).catch === "function") {
          void (result as Promise<void>).catch(() => undefined);
        }
      } catch {
        // Ignore close errors.
      }
    }
    this.audioContext = null;
    this.mixer = null;
    this.listeners.clear();
  }
}
