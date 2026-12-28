import { Suspense, lazy, useMemo } from "react";
import type { HallProps } from "../hall/HallOfFame.js";
import type { CareerApplicationService } from "./service.js";

const HallOfFame = lazy((): Promise<{ default: (props: HallProps) => React.ReactNode }> => import("../hall/HallOfFame.js").catch(() => ({ default: () => <p role="alert">The Hall of Fame could not be loaded.</p> })));

/** The eight-team career's Hall of Fame. `version` moves when the saved matches have been read. */
export function CareerHall({ service, version, controlledTeam, openPlayer }: { service: CareerApplicationService; version: number; controlledTeam: string | null; openPlayer: (playerId: string) => void }) {
  const revision = service.getState()?.revision;
  const from = useMemo(() => {
    const source = service.careerHistorySource();
    if (!source) return null;
    return {
      seasons: source.seasons.map((s) => ({ seasonNumber: s.seasonNumber, calendarYear: s.calendarYear, complete: s.phase === "COMPLETE", matches: s.completedMatches })),
      digests: source.digestsByFixtureId ?? new Map(),
      ready: source.digestsByFixtureId !== undefined || service.getArchiveListError() !== "",
      retired: new Set((source.retiredPlayers ?? []).map((r) => r.playerId)),
    };
  }, [service, version, revision]);
  if (!from) return <p>The Hall of Fame opens with a club career.</p>;
  return (
    <Suspense fallback={<p role="status">Opening the Hall of Fame...</p>}>
      <HallOfFame
        {...from}
        person={(id) => service.findPlayerIncludingRetired(id)?.player ?? null}
        club={(id) => service.getWorld().teams.find((team) => team.teamId === id) ?? { teamId: id, name: service.teamName(id), colours: [] }}
        ownTeamId={controlledTeam}
        openPlayer={openPlayer}
        linkId={(id) => `player-link-HALL-${id}`}
      />
    </Suspense>
  );
}
