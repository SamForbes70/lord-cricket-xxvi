import type { ManagedMatchBindings } from "@lcxxvi/persistence";

type Links = Pick<ManagedMatchBindings, "get" | "reopenApplied">;
/**
 * Before Play match: true when the fixture's finished match was still linked to the damaged career this copy was made
 * from, and the link is now the copy's, to be settled. Any other career's link is left alone (`BINDING_ALREADY_APPLIED`).
 */
export async function takeFinishedMatch(links: Links, launch: { saveId: string; fixtureId: string; matchGameId: string }, isCopyOf: (sourceId: string) => Promise<boolean>): Promise<boolean> {
  const link = await links.get(launch.matchGameId);
  if (link?.status !== "APPLIED" || link.careerSaveId === launch.saveId) return false;
  if (link.fixtureId !== launch.fixtureId || !(await isCopyOf(link.careerSaveId))) throw new Error(`BINDING_ALREADY_APPLIED: ${launch.fixtureId} belongs to another career.`);
  return links.reopenApplied(link.careerSaveId, launch.saveId, launch.fixtureId);
}
