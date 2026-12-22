import type { ManagedMatchBindings } from "@lcxxvi/persistence";

/** Said when a career opened at an earlier save is asked to save: nothing can be saved over a damaged newest save. */
export const RECOVERY_READ_ONLY = "The newest save of this career is damaged, so nothing more can be saved to it. Continue from the earlier save in a new copy.";

/**
 * Match links after a damaged career is continued in a new copy (as the eight-team career's follow its recovered slot).
 *
 * `reopenAppliedMatch`: a three-tier match's id comes from the career, which the copy shares, so the link of a match
 * already added to the damaged career would stop the copy from ever playing that fixture ("already applied"). The
 * link is handed to the copy as pending, and settling it adds the finished match again. Returns whether there was one.
 */
export async function reopenAppliedMatch(bindings: ManagedMatchBindings, from: string, to: string, fixtureId: string): Promise<boolean> {
  const link = (await bindings.list()).bindings.find((b) => b.careerSaveId === from && b.fixtureId === fixtureId && b.status === "APPLIED");
  if (!link) return false;
  await bindings.remove(link.matchGameId);
  await bindings.create({ ...link, careerSaveId: to, launch: { ...(link.launch as Record<string, unknown>), saveId: to } });
  return true;
}
