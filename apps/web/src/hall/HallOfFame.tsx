import { useMemo } from "react";
import { buildPavilionHall, type PavilionSeason } from "@lcxxvi/projections";
import type { CareerMatchDigest } from "@lcxxvi/contracts";
import { HallPage, type HallPageProps } from "./HallPage.js";

export type HallProps = Pick<HallPageProps, "ready" | "person" | "club" | "openPlayer" | "linkId"> & {
  seasons: readonly PavilionSeason[];
  digests: ReadonlyMap<string, CareerMatchDigest>;
  retired: ReadonlySet<string>;
  /** The user's own club, picked out in the lists. */
  ownTeamId: string | null;
};

/** The eight-team career's Hall of Fame, worked out on the page from its saved seasons. */
export default function HallOfFame({ seasons, digests, retired, ownTeamId, ...page }: HallProps) {
  const hall = useMemo(() => buildPavilionHall({ seasons, digests, retiredPlayerIds: retired }), [seasons, digests, retired]);
  return (
    <HallPage {...page} hall={hall} own={(p) => p.teamId === ownTeamId} gone={(id) => (retired.has(id) ? "retired" : null)} hasPage={(id) => page.person(id) !== null}
      intro="The best Twenty20 players this career has seen, rated out of 1,000. Every point is earned on the field." />
  );
}
