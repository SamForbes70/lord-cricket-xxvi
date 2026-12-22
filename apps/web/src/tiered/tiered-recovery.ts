import { recoveredTitle, type TieredWorldRepository } from "@lcxxvi/persistence/tiered";

/** Said when a career opened at an earlier save is asked to save: nothing can be saved over a damaged newest save. */
export const RECOVERY_READ_ONLY = "The newest save of this career is damaged, so nothing more can be saved to it. Continue from the earlier save in a new copy.";

/**
 * Whether `copyId` is the copy recovered from `sourceId`, proved from what is stored (no save records its source): the
 * copy has the title a recovery gives a copy of that career, and that career still opens only at an earlier save, so
 * its newest one is damaged and nothing can be saved to it. A whole career is never a source, whatever its title. The
 * caller has a match link of the source under the copy's own match id, which is made from the career's and fixture's ids.
 */
export async function isRecoveredCopyOf(repo: TieredWorldRepository, copyId: string, sourceId: string): Promise<boolean> {
  if (copyId === sourceId) return false;
  const [copy, source] = await repo.store.readOnly(["games"], async (tx) => [await tx.get("games", copyId), await tx.get("games", sourceId)]) as ({ title?: unknown } | undefined)[];
  if (typeof source?.title !== "string" || copy?.title !== recoveredTitle(source.title)) return false;
  return (await repo.load(sourceId).catch(() => null))?.recovered === true;
}
