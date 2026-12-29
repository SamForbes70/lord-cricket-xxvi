import type { LimitedOversMomentEvent } from "@lcxxvi/contracts";
import { consequenceSentence, MOMENT_REPORT, momentReport } from "@lcxxvi/data/moments";

/** ADR 052: the commentary's line for a moment that counts. It is said whether or not the filmed scenes are on. */
export function momentWords(payload: unknown): string {
  const m = payload as LimitedOversMomentEvent;
  return `${MOMENT_REPORT[m.id]}. ${consequenceSentence(m)}`;
}
/** The moment as the page gets it, with its card's sentence and its line in the report ready made, so the page needs no words of its own. */
export type ToldMoment = LimitedOversMomentEvent & { card: string; report: string };
export const toldMoment = (m: LimitedOversMomentEvent | null): ToldMoment | null => m && { ...structuredClone(m), card: consequenceSentence(m), report: momentReport(m) };
