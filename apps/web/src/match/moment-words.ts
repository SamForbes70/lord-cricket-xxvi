import type { LimitedOversMomentEvent, Red5MomentEvent } from "@lcxxvi/contracts";
import { consequenceSentence, MOMENT_REPORT, momentReport } from "@lcxxvi/data/moments";

type Happened = LimitedOversMomentEvent | Red5MomentEvent;
/** ADR 052: the commentary's line for a moment that counts. It is said whether or not the filmed scenes are on. */
export function momentWords(payload: unknown): string {
  const m = payload as Happened;
  return `${MOMENT_REPORT[m.id]}. ${consequenceSentence(m)}`;
}
/** The moment as the page gets it, with its card's sentence and its line in the report ready made, so the page needs no words of its own. */
export type ToldMoment = Happened & { card: string; report: string };
export const toldMoment = (m: Happened | null): ToldMoment | null => m && { ...structuredClone(m), card: consequenceSentence(m), report: momentReport(m) };
