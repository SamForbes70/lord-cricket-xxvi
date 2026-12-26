/**
 * A tired bowler in words, for a match that records its balls: there the page is sent a stand-in for the computer side's
 * tiredness, which must never be printed as a figure (side-view.ts). The limits are the engine's `t20StaminaLabel`.
 */
export const staminaNote = (fatigueBp: number): string | null => (fatigueBp > 6500 ? "Nearly spent" : fatigueBp > 3500 ? "Tiring" : null);
