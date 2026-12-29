import type { LimitedOversMomentEvent, Red5MomentEvent } from "@lcxxvi/contracts";
import { consequenceSentence, MOMENT_REPORT } from "@lcxxvi/data/moments";

/** ADR 052: the commentary's line for a moment that counts. It is said whether or not the filmed scenes are on. */
export function momentWords(payload: unknown): string {
  const m = payload as LimitedOversMomentEvent | Red5MomentEvent;
  return `${MOMENT_REPORT[m.id]}. ${consequenceSentence(m)}`;
}
