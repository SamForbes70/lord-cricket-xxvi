import type { AudioCueKind, AudioPreferences, DeliveryHighlightCue } from "@lcxxvi/contracts";

/**
 * P1 item 4 (match audio): the sound design of a match, as pure data. Which sound a ball makes, how loud each layer
 * is, how the crowd bed ducks under it and how loud the bed sits in each phase of the game are decided here; the
 * audio manager only renders the result with Web Audio. Everything is synthesised in the browser from oscillators and
 * filtered deterministic noise: no recorded, downloaded or purchased audio, and no music (CD-043 is the owner's call).
 *
 * Display and audio only. The inputs are the committed delivery record as the field presentation already projects it
 * (`DeliveryHighlightCue`) and the innings state the match screen already shows; nothing here draws a random number,
 * reads a clock or feeds anything back into the match.
 */

/** What the bat did, read from the recorded trajectory, runs and boundary. */
export type BatContact = "NONE" | "DEFENCE" | "PUSH" | "MIDDLED" | "LOFTED" | "EDGE";

/** How the wicket sounds, read from the recorded dismissal kind. */
export type WicketSound = "STUMPS" | "PAD_APPEAL" | "CATCH" | "BAILS";

/** The facts of one ball that its sound depends on. */
export interface DeliverySoundFacts {
  readonly batRuns: number;
  readonly boundary: "NONE" | "FOUR" | "SIX";
  readonly legality: "LEGAL" | "WIDE" | "NO_BALL" | "DEAD";
  readonly trajectory: "GROUND" | "AERIAL" | "EDGE" | null;
  readonly dismissalKind: "BOWLED" | "LBW" | "CAUGHT" | "RUN_OUT" | "STUMPED" | "HIT_WICKET" | null;
  readonly fieldOutcome: "NONE" | "STOP" | "DROP" | "CATCH" | "MISS" | "RUN_OUT";
}

export function soundFactsFromHighlight(h: DeliveryHighlightCue): DeliverySoundFacts {
  return {
    batRuns: h.batRuns,
    boundary: h.boundary,
    legality: h.legality,
    trajectory: h.trajectory,
    dismissalKind: h.dismissalKind,
    fieldOutcome: h.fieldOutcome,
  };
}

/** The sound facts of the recent balls the field presentation carries, by event sequence. */
export function soundFactsBySequence(
  highlights: readonly DeliveryHighlightCue[] | null | undefined,
): ReadonlyMap<number, DeliverySoundFacts> {
  const out = new Map<number, DeliverySoundFacts>();
  for (const h of highlights ?? []) out.set(h.sequence, soundFactsFromHighlight(h));
  return out;
}

export function batContactFor(f: DeliverySoundFacts): BatContact {
  if (f.trajectory === "EDGE") return "EDGE";
  if (f.boundary === "SIX" || f.trajectory === "AERIAL") return "LOFTED";
  if (f.boundary === "FOUR") return "MIDDLED";
  // No recorded stroke and nothing off the bat: a leave, a play and miss, a wide or a bye. The keeper takes it.
  if (f.trajectory === null && f.batRuns === 0) return "NONE";
  if (f.batRuns === 0) return "DEFENCE";
  if (f.batRuns === 1) return "PUSH";
  return "MIDDLED";
}

export function wicketSoundFor(kind: DeliverySoundFacts["dismissalKind"]): WicketSound {
  switch (kind) {
    case "LBW":
      return "PAD_APPEAL";
    case "CAUGHT":
      return "CATCH";
    case "RUN_OUT":
    case "STUMPED":
      return "BAILS";
    default:
      // BOWLED, HIT_WICKET, and a wicket whose record is not to hand (the sound the game has always made).
      return "STUMPS";
  }
}

/** Which bus (volume slider) a layer follows. */
export type SoundBus = "EFFECTS" | "CROWD" | "INTERFACE";

export type SoundLayer =
  | {
      readonly source: "tone";
      readonly wave: "sine" | "triangle";
      readonly startHz: number;
      readonly endHz: number;
      readonly delaySec: number;
      readonly attackSec: number;
      readonly decaySec: number;
      readonly level: number;
      readonly bus: SoundBus;
    }
  | {
      readonly source: "noise";
      readonly filter: "bandpass" | "lowpass" | "highpass";
      readonly startHz: number;
      readonly endHz: number;
      /** Band-pass Q; for low-pass and high-pass, Web Audio reads Q as resonance in dB, and these layers use 0 (no boost). */
      readonly q: number;
      readonly delaySec: number;
      readonly attackSec: number;
      readonly decaySec: number;
      readonly level: number;
      readonly bus: SoundBus;
    };

/** How the crowd bed moves under a cue: down to `depth` of its level, held, then back. */
export interface DuckPlan {
  readonly depth: number;
  readonly attackSec: number;
  readonly holdSec: number;
  readonly releaseSec: number;
}

export interface SoundPlan {
  readonly cueKind: AudioCueKind;
  /** A short name for the sound chosen, shown in the audio panel's record for tests (for example "STUMPS"). */
  readonly variant: string;
  readonly layers: readonly SoundLayer[];
  readonly duck: DuckPlan | null;
}

/** Every cue layer's level is multiplied by this and by its bus volume (the old cues used 0.4). */
export const CUE_HEADROOM = 0.45;
/** No cue's summed layers may peak above this at 100% volumes, before the limiter (about -4.4 dBFS). */
export const CUE_PEAK_CEILING = 0.6;
/** The crowd bed's level at 100% crowd volume and an ordinary phase of play (about -21 dBFS). */
export const AMBIENCE_BASE_LEVEL = 0.085;
/** The bed's phase multiplier never goes outside this range. */
export const AMBIENCE_MULTIPLIER_RANGE = [0.35, 1.3] as const;

const tone = (
  startHz: number,
  endHz: number,
  delaySec: number,
  decaySec: number,
  level: number,
  bus: SoundBus = "EFFECTS",
  wave: "sine" | "triangle" = "sine",
  attackSec = 0.002,
): SoundLayer => ({ source: "tone", wave, startHz, endHz, delaySec, attackSec, decaySec, level, bus });

const noise = (
  filter: "bandpass" | "lowpass" | "highpass",
  startHz: number,
  delaySec: number,
  attackSec: number,
  decaySec: number,
  level: number,
  bus: SoundBus = "EFFECTS",
  q = 1,
  endHz = startHz,
): SoundLayer => ({ source: "noise", filter, startHz, endHz, q, delaySec, attackSec, decaySec, level, bus });

/** The bat (or the keeper's gloves when the bat made no contact). */
function batLayers(contact: BatContact, delaySec = 0): SoundLayer[] {
  switch (contact) {
    case "NONE":
      // Ball into the keeper's gloves: a soft, low leather thud.
      return [noise("lowpass", 650, delaySec + 0.18, 0.002, 0.07, 0.34, "EFFECTS", 0), tone(150, 110, delaySec + 0.18, 0.06, 0.16)];
    case "DEFENCE":
      // A dead bat: dull, short, little ring.
      return [
        noise("bandpass", 1400, delaySec, 0.001, 0.03, 0.38, "EFFECTS", 1),
        tone(700, 520, delaySec, 0.05, 0.22, "EFFECTS", "triangle"),
        tone(190, 150, delaySec, 0.04, 0.18),
      ];
    case "PUSH":
      return [
        noise("bandpass", 2000, delaySec, 0.001, 0.035, 0.48, "EFFECTS", 1.1),
        tone(1050, 900, delaySec, 0.07, 0.28),
        tone(220, 170, delaySec, 0.04, 0.2),
      ];
    case "MIDDLED":
      // The sweet spot: a bright crack, a ringing body and a low knock.
      return [
        noise("bandpass", 2600, delaySec, 0.001, 0.04, 0.6, "EFFECTS", 1.2),
        tone(1250, 1080, delaySec, 0.09, 0.34),
        tone(2480, 2300, delaySec, 0.05, 0.13),
        tone(240, 180, delaySec, 0.05, 0.24),
      ];
    case "LOFTED":
      return [
        noise("bandpass", 2400, delaySec, 0.001, 0.05, 0.64, "EFFECTS", 1),
        tone(1150, 980, delaySec, 0.12, 0.36),
        tone(2300, 2150, delaySec, 0.06, 0.15),
        tone(230, 170, delaySec, 0.06, 0.28),
      ];
    case "EDGE":
      // A thin, high nick with almost no body.
      return [noise("bandpass", 4200, delaySec, 0.001, 0.018, 0.42, "EFFECTS", 2), tone(2900, 2600, delaySec, 0.03, 0.14)];
  }
}

/** Claps at fixed offsets (a table, not random): `count` claps spread from `fromSec` over `spanSec`. */
function claps(count: number, fromSec: number, spanSec: number, level: number): SoundLayer[] {
  const out: SoundLayer[] = [];
  for (let i = 0; i < count; i += 1) {
    // A fixed irregular spacing so the claps do not sound like a metronome.
    const jitter = ((i * 37) % 11) / 11 - 0.5;
    const t = fromSec + (spanSec * (i + 0.5 + jitter * 0.6)) / count;
    const hz = 1800 + ((i * 53) % 7) * 120;
    const fade = 1 - (0.5 * i) / Math.max(1, count);
    out.push(noise("bandpass", hz, t, 0.001, 0.03, level * fade, "CROWD", 1.4));
  }
  return out;
}

/** A crowd swell: voices (two bands), a low rumble and applause. `size` 1 is a four, about 1.4 a six. */
function crowdSwell(delaySec: number, size: number, clapCount: number): SoundLayer[] {
  return [
    noise("bandpass", 700, delaySec, 0.18 * size, 1.2 * size, 0.4, "CROWD", 0.6),
    noise("bandpass", 1600, delaySec + 0.02, 0.22 * size, 1.0 * size, 0.2, "CROWD", 0.8),
    noise("lowpass", 320, delaySec, 0.25 * size, 1.3 * size, 0.2, "CROWD", 0),
    ...claps(clapCount, delaySec + 0.2, 0.9 * size, 0.12),
  ];
}

/** The fielders' and crowd's appeal: a rising shout in two formant bands [an impression of "Howzat", not a voice]. */
function appeal(delaySec: number): SoundLayer[] {
  return [
    noise("bandpass", 720, delaySec, 0.06, 0.5, 0.4, "CROWD", 2.5, 1080),
    noise("bandpass", 1450, delaySec, 0.06, 0.45, 0.2, "CROWD", 2, 1850),
  ];
}

/** The groan when a catch goes down or an edge flies past. */
function ooh(delaySec: number): SoundLayer[] {
  return [
    noise("bandpass", 430, delaySec, 0.18, 0.8, 0.42, "CROWD", 3, 350),
    noise("bandpass", 900, delaySec, 0.2, 0.7, 0.2, "CROWD", 2, 760),
  ];
}

/** Ball hitting the stumps and the bails flying. */
function stumps(delaySec: number, level = 1): SoundLayer[] {
  return [
    noise("bandpass", 1800, delaySec, 0.001, 0.025, 0.5 * level, "EFFECTS", 2),
    tone(640, 600, delaySec, 0.12, 0.32 * level),
    tone(1320, 1290, delaySec, 0.07, 0.16 * level),
    ...[0.06, 0.11, 0.17].map((t, i) => noise("bandpass", 3800 - i * 300, delaySec + t, 0.001, 0.02, (0.24 - i * 0.06) * level, "EFFECTS", 3)),
  ];
}

function chord(hz: readonly number[], stepSec: number, decaySec: number, level: number, bus: SoundBus): SoundLayer[] {
  return hz.map((f, i) => tone(f, f, i * stepSec, decaySec, level, bus, "sine", 0.012));
}

/** The latest time any layer is still sounding. */
export function planDurationSec(layers: readonly SoundLayer[]): number {
  return layers.reduce((max, l) => Math.max(max, l.delaySec + l.attackSec + l.decaySec), 0);
}

/**
 * A safe upper bound on the plan's summed peak (layer levels, before volumes): at each layer's peak, the sum of every
 * layer sounding at that instant at its full level. Envelopes only fall after their peak, so the true sum is lower.
 */
export function planPeakLevel(layers: readonly SoundLayer[]): number {
  let peak = 0;
  for (const at of layers) {
    const t = at.delaySec + at.attackSec;
    let sum = 0;
    for (const l of layers) {
      if (t >= l.delaySec && t <= l.delaySec + l.attackSec + l.decaySec) sum += l.level;
    }
    peak = Math.max(peak, sum);
  }
  return peak;
}

/** Scales a plan down (never up) so it cannot peak above the cue ceiling at full volume. */
function normalise(layers: SoundLayer[]): SoundLayer[] {
  const peak = planPeakLevel(layers) * CUE_HEADROOM;
  if (peak <= CUE_PEAK_CEILING) return layers;
  const k = CUE_PEAK_CEILING / peak;
  return layers.map((l) => ({ ...l, level: l.level * k }));
}

const DUCK_SWELL: DuckPlan = { depth: 0.5, attackSec: 0.06, holdSec: 0.8, releaseSec: 1.2 };
const DUCK_WICKET: DuckPlan = { depth: 0.3, attackSec: 0.03, holdSec: 0.9, releaseSec: 1.4 };
const DUCK_RESULT: DuckPlan = { depth: 0.35, attackSec: 0.1, holdSec: 1.4, releaseSec: 1.5 };

/**
 * The sound for a cue. `facts` are the ball's recorded facts when the field presentation has them; without them a
 * cue makes its standard sound (the bat knock of its kind, stumps for a wicket). Pure.
 */
export function soundPlanFor(cueKind: AudioCueKind, facts: DeliverySoundFacts | null): SoundPlan {
  const plan = (variant: string, layers: SoundLayer[], duck: DuckPlan | null = null): SoundPlan => ({
    cueKind,
    variant,
    layers: normalise(layers),
    duck,
  });
  const dropped = facts?.fieldOutcome === "DROP";
  switch (cueKind) {
    case "BAT_BALL_DOT": {
      const contact = facts ? batContactFor(facts) : "DEFENCE";
      const layers = batLayers(contact);
      // An edge that carries: the gloves (or a slip's hands) just after the nick.
      if (contact === "EDGE") layers.push(...batLayers("NONE", -0.06));
      if (dropped) layers.push(...ooh(0.35));
      return plan(dropped ? `${contact}+DROP` : contact, layers, dropped ? DUCK_SWELL : null);
    }
    case "BAT_BALL_SINGLE": {
      const contact = facts ? batContactFor(facts) : "PUSH";
      const layers = batLayers(contact === "NONE" ? "PUSH" : contact);
      if (dropped) layers.push(...ooh(0.45));
      return plan(dropped ? `${contact}+DROP` : contact, layers, dropped ? DUCK_SWELL : null);
    }
    case "BOUNDARY_FOUR": {
      const contact = facts ? batContactFor(facts) : "MIDDLED";
      return plan(contact, [...batLayers(contact), ...crowdSwell(0.08, 1, 8)], DUCK_SWELL);
    }
    case "BOUNDARY_SIX":
      return plan("LOFTED", [...batLayers("LOFTED"), ...crowdSwell(0.1, 1.45, 12)], DUCK_SWELL);
    case "WICKET_FALL": {
      const sound = wicketSoundFor(facts?.dismissalKind ?? null);
      switch (sound) {
        case "STUMPS":
          return plan(sound, [...stumps(0), ...crowdSwell(0.3, 1.1, 6)], DUCK_WICKET);
        case "PAD_APPEAL":
          return plan(sound, [
            noise("lowpass", 450, 0, 0.002, 0.06, 0.48, "EFFECTS", 0),
            tone(120, 90, 0, 0.07, 0.28),
            ...appeal(0.14),
            ...crowdSwell(0.75, 1, 6),
          ], DUCK_WICKET);
        case "CATCH": {
          const contact: BatContact = facts?.trajectory === "EDGE" ? "EDGE" : "LOFTED";
          return plan(sound, [...batLayers(contact), ...crowdSwell(0.55, 1.1, 8)], DUCK_WICKET);
        }
        case "BAILS":
          return plan(sound, [...stumps(0, 0.7), ...crowdSwell(0.25, 1, 6)], DUCK_WICKET);
      }
      break;
    }
    case "MILESTONE_CHIME":
      return plan("STANDARD", [...chord([523, 659, 784], 0.1, 0.28, 0.32, "CROWD"), ...crowdSwell(0.05, 1.1, 10)], DUCK_SWELL);
    case "OVER_BELL":
      return plan("STANDARD", chord([660, 880], 0.08, 0.16, 0.42, "EFFECTS"));
    case "INNINGS_CHANGE":
      return plan("STANDARD", [...chord([392, 494, 587], 0.12, 0.3, 0.34, "CROWD"), ...claps(10, 0.1, 1.4, 0.1)]);
    case "MATCH_COMPLETE":
      return plan("STANDARD", [...chord([523, 659, 784, 1046], 0.11, 0.36, 0.34, "CROWD"), ...crowdSwell(0.15, 1.6, 16)], DUCK_RESULT);
    case "UI_CLICK":
      return plan("STANDARD", [tone(740, 420, 0, 0.035, 0.35, "INTERFACE")]);
  }
  return plan("STANDARD", batLayers("DEFENCE"));
}

/** A layer's linear gain at the player's volumes: level x bus volume x headroom. Zero when muted. */
export function layerGain(prefs: AudioPreferences, layer: SoundLayer): number {
  if (prefs.muted) return 0;
  const volume = layer.bus === "CROWD" ? prefs.crowdVolume : layer.bus === "INTERFACE" ? prefs.interfaceVolume : prefs.effectsVolume;
  return layer.level * (volume / 100) * CUE_HEADROOM;
}

/** The same bound as `planPeakLevel`, with each layer at its gain for these preferences. */
export function planPeakGain(prefs: AudioPreferences, plan: SoundPlan): number {
  return planPeakLevel(plan.layers.map((l) => ({ ...l, level: layerGain(prefs, l) })));
}

/** Every cue sound the game can make: each kind with each variant its facts can select. For tests and the docs. */
export function allSoundPlans(): SoundPlan[] {
  const base: DeliverySoundFacts = { batRuns: 0, boundary: "NONE", legality: "LEGAL", trajectory: "GROUND", dismissalKind: null, fieldOutcome: "NONE" };
  const factSets: DeliverySoundFacts[] = [
    { ...base, trajectory: null },
    base,
    { ...base, batRuns: 1 },
    { ...base, batRuns: 2 },
    { ...base, trajectory: "AERIAL", batRuns: 1 },
    { ...base, trajectory: "EDGE" },
    { ...base, fieldOutcome: "DROP", trajectory: "AERIAL" },
    { ...base, batRuns: 4, boundary: "FOUR" },
    { ...base, batRuns: 4, boundary: "FOUR", trajectory: "EDGE" },
    { ...base, batRuns: 6, boundary: "SIX", trajectory: "AERIAL" },
    ...(["BOWLED", "LBW", "CAUGHT", "RUN_OUT", "STUMPED", "HIT_WICKET"] as const).map((dismissalKind) => ({ ...base, dismissalKind })),
    { ...base, dismissalKind: "CAUGHT" as const, trajectory: "EDGE" as const },
  ];
  const kinds: AudioCueKind[] = ["BAT_BALL_DOT", "BAT_BALL_SINGLE", "BOUNDARY_FOUR", "BOUNDARY_SIX", "WICKET_FALL", "MILESTONE_CHIME", "OVER_BELL", "INNINGS_CHANGE", "MATCH_COMPLETE", "UI_CLICK"];
  const out: SoundPlan[] = [];
  const seen = new Set<string>();
  for (const kind of kinds) {
    for (const facts of [null, ...factSets]) {
      const p = soundPlanFor(kind, facts);
      const key = `${kind}:${p.variant}`;
      if (!seen.has(key)) {
        seen.add(key);
        out.push(p);
      }
    }
  }
  return out;
}

/** The match situation the crowd bed follows. Read from the innings the match screen shows. */
export interface AmbienceSituation {
  readonly format: "T20" | "ODI" | "RED_BALL";
  readonly live: boolean;
  readonly legalBalls: number;
  readonly allocatedBalls: number | null;
  readonly runs: number;
  readonly targetToWin: number | null;
}

export type AmbiencePhase = "OFF" | "POWERPLAY" | "MIDDLE" | "DEATH" | "TIGHT_CHASE" | "SESSION";

export interface AmbienceProfile {
  readonly phase: AmbiencePhase;
  /** Multiplier on the base bed level; 0 when the match is not live. */
  readonly multiplier: number;
}

const FORMAT_BASE = { T20: 1, ODI: 0.9, RED_BALL: 0.7 } as const;

/**
 * How loud the crowd is in this phase of play. A white-ball crowd is livelier in the powerplay, quieter through the
 * middle overs and loudest at the death or in a close chase; a red-ball crowd is a steady, lower murmur. `calm`
 * (reduced motion) keeps the bed steady: no lifts above the format's base. `quiet` (a batched advance) halves it.
 */
export function ambienceProfile(s: AmbienceSituation, options: { calm?: boolean; quiet?: boolean } = {}): AmbienceProfile {
  if (!s.live) return { phase: "OFF", multiplier: 0 };
  const base = FORMAT_BASE[s.format];
  let phase: AmbiencePhase = "SESSION";
  let lift = 1;
  if (s.format !== "RED_BALL" && s.allocatedBalls !== null && s.allocatedBalls > 0) {
    const powerplayBalls = s.format === "T20" ? 36 : 60;
    const deathBalls = s.format === "T20" ? 24 : 60;
    const left = Math.max(0, s.allocatedBalls - s.legalBalls);
    if (s.legalBalls < powerplayBalls) {
      phase = "POWERPLAY";
      lift = 1.08;
    } else if (left <= deathBalls) {
      phase = "DEATH";
      lift = 1.18;
    } else {
      phase = "MIDDLE";
      lift = 0.9;
    }
    if (s.targetToWin !== null) {
      const need = s.targetToWin - s.runs;
      // A chase still alive near the end: the runs needed are within two a ball of the balls left.
      if (need > 0 && left > 0 && left <= (s.format === "T20" ? 36 : 60) && need <= left * 2) {
        phase = "TIGHT_CHASE";
        lift = 1.28;
      }
    }
  }
  let multiplier = base * (options.calm ? Math.min(1, lift) : lift);
  if (options.quiet) multiplier *= 0.5;
  const [lo, hi] = AMBIENCE_MULTIPLIER_RANGE;
  return { phase, multiplier: Math.min(hi, Math.max(lo, multiplier)) };
}

/** The bed's linear gain for these preferences and this profile. Zero when muted, at zero crowd volume or switched off. */
export function ambienceGain(prefs: AudioPreferences, profile: AmbienceProfile, bedEnabled: boolean): number {
  if (!bedEnabled || prefs.muted || prefs.crowdVolume <= 0 || profile.multiplier <= 0) return 0;
  return AMBIENCE_BASE_LEVEL * profile.multiplier * (prefs.crowdVolume / 100);
}

/** How long the bed ducks under spoken narration, in seconds: about a word every 0.35 s at the speaking rate used. */
export function narrationDuckSec(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.min(12, 0.6 + words * 0.35);
}

/** The per-browser switch for the crowd bed. A display preference like the moments setting: never in a save. */
export const AMBIENCE_STORAGE_KEY = "lcxxvi-crowd-ambience";

export function readAmbienceEnabled(): boolean {
  try {
    return localStorage.getItem(AMBIENCE_STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

export function writeAmbienceEnabled(on: boolean): void {
  try {
    localStorage.setItem(AMBIENCE_STORAGE_KEY, on ? "on" : "off");
  } catch {
    /* Storage blocked: the setting lasts for this page only. */
  }
}

/** One step of the 32-bit linear congruential generator used for every noise buffer: deterministic, never Math.random. */
function lcg(seed: number): number {
  return (Math.imul(1664525, seed) + 1013904223) >>> 0;
}

/**
 * Two seconds of soft crowd murmur, made once: deterministic low-passed noise in slow swells. The last fifth of a second
 * is crossfaded into the start, so the loop has no click at the join. (Owner order of 20 November 2026, step 4; moved
 * here from `ui-sound.ts`, which re-exports it, so the match bed can build on it.)
 */
export function crowdBed(sampleRate: number, seconds = 2): Float32Array {
  const n = Math.max(2, Math.floor(sampleRate * seconds));
  const fade = Math.max(1, Math.floor(sampleRate * 0.2));
  const raw = new Float32Array(n + fade);
  let seed = 0x2545f491;
  let brown = 0;
  for (let i = 0; i < raw.length; i += 1) {
    seed = lcg(seed);
    const white = (seed / 0xffffffff) * 2 - 1;
    brown = (brown + 0.02 * white) / 1.02; // Low-passed "brown" noise reads as distant voices.
    raw[i] = brown * 3.2;
  }
  const out = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const swell = 0.75 + 0.25 * Math.sin((2 * Math.PI * i) / n); // One gentle swell per loop.
    const sample = i < fade ? raw[i]! * (i / fade) + raw[n + i]! * (1 - i / fade) : raw[i]!;
    out[i] = Math.max(-1, Math.min(1, sample * swell));
  }
  return out;
}

/** Where the distant claps fall in the match bed, as fractions of the loop (a fixed table). */
const BED_CLAPS: readonly number[] = [0.07, 0.11, 0.29, 0.33, 0.36, 0.52, 0.61, 0.64, 0.78, 0.83, 0.9];

/**
 * The match crowd bed: four seconds that loop without a click. Three layers, all deterministic: the low murmur of
 * `crowdBed`, a band of mid-range chatter whose loudness drifts with slow modulators (each a whole number of cycles per
 * loop, so the join is seamless), and a few distant claps. Peak at most 0.95. Exported for tests.
 */
export function matchCrowdBed(sampleRate: number, seconds = 4): Float32Array {
  const n = Math.max(2, Math.floor(sampleRate * seconds));
  const murmur = crowdBed(sampleRate, seconds);
  const fade = Math.max(1, Math.floor(sampleRate * 0.25));
  // Chatter: white noise band-limited by the difference of two one-pole low-passes (about 250 Hz to 1.6 kHz).
  const a1 = 1 - Math.exp((-2 * Math.PI * 1600) / sampleRate);
  const a2 = 1 - Math.exp((-2 * Math.PI * 250) / sampleRate);
  const chatterRaw = new Float32Array(n + fade);
  let seed = 0x6d2b79f5;
  let lp1 = 0;
  let lp2 = 0;
  for (let i = 0; i < chatterRaw.length; i += 1) {
    seed = lcg(seed);
    const white = (seed / 0xffffffff) * 2 - 1;
    lp1 += a1 * (white - lp1);
    lp2 += a2 * (white - lp2);
    chatterRaw[i] = (lp1 - lp2) * 1.6;
  }
  const out = new Float32Array(n);
  const clapLen = Math.max(1, Math.floor(sampleRate * 0.018));
  const clapStarts = BED_CLAPS.map((f) => Math.floor(f * n));
  let peak = 0;
  for (let i = 0; i < n; i += 1) {
    const chatter = i < fade ? chatterRaw[i]! * (i / fade) + chatterRaw[n + i]! * (1 - i / fade) : chatterRaw[i]!;
    const p = i / n;
    const drift = 0.55 + 0.25 * Math.sin(2 * Math.PI * 3 * p) + 0.15 * Math.sin(2 * Math.PI * 7 * p + 1.3);
    let clap = 0;
    for (let c = 0; c < clapStarts.length; c += 1) {
      const k = i - clapStarts[c]!;
      if (k >= 0 && k < clapLen) {
        seed = lcg(seed + c);
        clap += ((seed / 0xffffffff) * 2 - 1) * Math.exp((-5 * k) / clapLen) * (0.18 + 0.04 * (c % 3));
      }
    }
    const v = murmur[i]! * 0.7 + chatter * drift * 0.5 + clap;
    out[i] = v;
    peak = Math.max(peak, Math.abs(v));
  }
  if (peak > 0.95) {
    const k = 0.95 / peak;
    for (let i = 0; i < n; i += 1) out[i] = out[i]! * k;
  }
  return out;
}

/** The cue kinds a single ball makes. */
export const BALL_CUE_KINDS: ReadonlySet<AudioCueKind> = new Set(["BAT_BALL_DOT", "BAT_BALL_SINGLE", "BOUNDARY_FOUR", "BOUNDARY_SIX", "WICKET_FALL"]);

/** How long after the ball's own sound the over bell rings when both come from one ball. */
export const OVER_BELL_AFTER_BALL_SEC = 0.45;

/**
 * The last ball of an over gives two cues, the ball's and the over's. On a single step the dispatcher plays the newest
 * cue, the over bell, so the ball's own sound (a six, a wicket) used to be lost. This finds that ball's cue, so it can
 * sound first and the bell after it. Only for a single step: `batch` is every cue the dispatcher saw as new this time
 * (the one it plays and the ones it skipped); a larger batch is a fast-forward, which keeps its one cue.
 */
export function ballCueBeforeBell<C extends { readonly cueId: string; readonly sequence: number; readonly cueKind: AudioCueKind }>(
  played: C,
  batch: readonly C[],
): C | null {
  if (played.cueKind !== "OVER_BELL" || batch.length > 2) return null;
  let best: C | null = null;
  for (const c of batch) {
    if (c.cueId === played.cueId || !BALL_CUE_KINDS.has(c.cueKind) || c.sequence >= played.sequence) continue;
    if (!best || c.sequence > best.sequence) best = c;
  }
  return best;
}

/** A ball's sound followed by the over bell, as one plan, scaled so the two together stay under the cue ceiling. */
export function ballThenBell(ball: SoundPlan, bell: SoundPlan = soundPlanFor("OVER_BELL", null)): SoundPlan {
  const shifted = bell.layers.map((l) => ({ ...l, delaySec: l.delaySec + OVER_BELL_AFTER_BALL_SEC }));
  return { cueKind: ball.cueKind, variant: ball.variant, layers: normalise([...ball.layers, ...shifted]), duck: ball.duck };
}
