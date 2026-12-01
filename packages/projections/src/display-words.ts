/**
 * Plain words for stored values in display text built by this package (projection text cleanup, CD-030 and CD-031).
 * Display only: the stored values, commands and records are unchanged, so nothing persisted or hashed depends on it.
 */

const PLAN_WORDS: Readonly<Record<string, string>> = Object.freeze({
  OFF: "off stump",
  LEG: "leg stump",
  FULL_TOSS: "full toss",
});

/**
 * A stored plan, style or phase value in words: "STUMPS" becomes "stumps", "OFF" becomes "off stump", "LEG_SPIN"
 * becomes "leg spin". A value that is not an upper-case identifier ("stock") is returned unchanged.
 */
export function planWord(value: string, capitalise = false): string {
  const words = PLAN_WORDS[value] ?? (/^[A-Z0-9_]+$/.test(value) ? value.toLowerCase().replaceAll("_", " ") : value);
  return capitalise ? words.charAt(0).toUpperCase() + words.slice(1) : words;
}

const COMPLETION_REASON_WORDS: Readonly<Record<string, string>> = Object.freeze({
  CHASE_COMPLETE_LEVEL: "scores level",
  CHASE_COMPLETE_SHORT: "chase fell short",
  TARGET_REACHED: "target reached",
  INNINGS_VICTORY: "innings victory",
  TIME_EXPIRED: "time ran out",
});

/** A stored match completion reason in words: "CHASE_COMPLETE_LEVEL" becomes "scores level". */
export function completionReasonWords(reason: string): string {
  return COMPLETION_REASON_WORDS[reason] ?? planWord(reason);
}
