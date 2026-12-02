import type { AudioPreferences } from "@lcxxvi/contracts";
import { loadStoredAudioPreferences, saveStoredAudioPreferences } from "./match/audio-manager.js";

/**
 * Menu sound (owner order of 20 November 2026, step 4: free sound). Everything is synthesised in the browser with Web
 * Audio, like the match cues: no recorded or downloaded audio. The match crowd bed moved to the match audio manager. It follows the same stored
 * preferences as the match audio, so one switch (the title screen's Sound button or the match's audio panel) turns all
 * of it on or off. Sound starts muted, as before.
 */

let ctx: AudioContext | null = null;

function context(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      ctx = new Ctor();
    } catch {
      return null;
    }
  }
  if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);
  return ctx;
}

export function soundOn(prefs: AudioPreferences = loadStoredAudioPreferences()): boolean {
  return !prefs.muted;
}

/** Per-browser flag: the player has answered the first-run sound question (E5). Never part of a save. */
export const SOUND_ASKED_KEY = "lcxxvi-sound-asked";

export function soundQuestionAnswered(): boolean {
  try {
    return localStorage.getItem(SOUND_ASKED_KEY) === "1";
  } catch {
    return true; // Storage blocked: do not keep asking.
  }
}

export function markSoundQuestionAnswered(): void {
  try {
    localStorage.setItem(SOUND_ASKED_KEY, "1");
  } catch {
    /* Storage blocked: the question shows again next time, which is harmless. */
  }
}

/** Turns all game sound on or off and returns the new preferences. */
export function setSoundOn(on: boolean): AudioPreferences {
  const next = { ...loadStoredAudioPreferences(), muted: !on };
  saveStoredAudioPreferences(next);
  if (on) playUiClick(next);
  return next;
}

/** A short soft click for menu buttons, at the interface volume. */
export function playUiClick(prefs: AudioPreferences = loadStoredAudioPreferences()): void {
  if (prefs.muted || prefs.interfaceVolume <= 0) return;
  const c = context();
  if (!c) return;
  const now = c.currentTime;
  const osc = c.createOscillator();
  const env = c.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(880, now);
  osc.frequency.exponentialRampToValueAtTime(520, now + 0.05);
  env.gain.setValueAtTime(0.12 * (prefs.interfaceVolume / 100), now);
  env.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
  osc.connect(env).connect(c.destination);
  osc.start(now);
  osc.stop(now + 0.07);
}

/**
 * The crowd murmur generator now lives with the match sound design (`match/match-sound-design.ts`), which builds the
 * match crowd bed on it; the bed itself is played by the match audio manager, under the same mixer as the cues, so it
 * ducks under them and waits for the player's first click (P1 item 4). Re-exported for existing callers and tests.
 */
export { crowdBed } from "./match/match-sound-design.js";
