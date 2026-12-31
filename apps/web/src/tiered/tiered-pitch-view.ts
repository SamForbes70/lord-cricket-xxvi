import type { TieredOpeningState } from "@lcxxvi/contracts/tiered";

/**
 * Plan step 9, stage 9A (owner item 171): the three-tier career's pitch data for the page. Read only and never saved.
 * Grounds are public world-pack data, so every club's home ground and its seam and spin numbers are shown; of players,
 * only the user's own squad appears, with nothing but whether each bowls pace or spin (the engine's own split). No
 * rating, skill or scouted value of anyone is carried (the step 7B rule). The words are worked out on the page, in a
 * lazy chunk, from `@lcxxvi/projections` (`ground-report.ts`).
 */
export type TieredPitchGround = {
  teamId: string; clubName: string; tierNumber: number; groundId: string; groundName: string; seamBp: number; turnBp: number; isUser: boolean;
};
export type TieredPitchView = {
  /** The user's next tier fixture and the ground it is played at (the home club's ground), or null when none is left. */
  next: { roundNumber: number; date: string; home: boolean; opponent: string; ground: TieredPitchGround;
    /** How many of the other club's squad bowl pace and spin (bowlers and all-rounders). What a player bowls is on their page for anyone; no rating is counted. */
    opponentBowlers: { pace: number; spin: number } } | null;
  /** The user's own squad: who bowls pace and who bowls spin (null: does not bowl). */
  squad: { playerId: string; bowling: "PACE" | "SPIN" | null }[];
  /** Every club's home ground, by tier then club as the season has them. */
  grounds: TieredPitchGround[];
};

export function tieredPitchView(opening: TieredOpeningState, lastPlayedDate: string | null): TieredPitchView {
  const world = opening.lifecycle.activeWorld;
  const clubId = opening.controlledTeamId;
  const season = opening.currentSeason;
  const teamName = (id: string) => world.teams.find((t) => t.teamId === id)?.name ?? id;
  const groundOf = new Map(world.grounds.map((g) => [g.groundId, g]));
  const grounds = season.tiers.flatMap((tier, i) => tier.teamIds.map((teamId): TieredPitchGround => {
    const groundId = tier.schedule.homeGroundIds[teamId]!;
    const g = groundOf.get(groundId);
    return {
      teamId, clubName: teamName(teamId), tierNumber: i + 1, groundId, groundName: g?.name ?? groundId,
      seamBp: g?.pitchPrior.seamBp ?? 5000, turnBp: g?.pitchPrior.turnBp ?? 5000, isUser: teamId === clubId,
    };
  }));
  const fixture = season.tiers.flatMap((t) => t.schedule.fixtures)
    .filter((f) => (f.homeTeamId === clubId || f.awayTeamId === clubId) && (lastPlayedDate === null || f.matchDayDate > lastPlayedDate))
    .sort((a, b) => (a.matchDayDate < b.matchDayDate ? -1 : a.matchDayDate > b.matchDayDate ? 1 : 0))[0];
  const home = grounds.find((g) => g.teamId === fixture?.homeTeamId);
  const players = new Map(world.players.map((p) => [p.playerId, p]));
  const squadIds = world.teams.find((t) => t.teamId === clubId)?.squadIds ?? [];
  const rivals = world.teams.find((t) => t.teamId === (fixture?.homeTeamId === clubId ? fixture?.awayTeamId : fixture?.homeTeamId))?.squadIds ?? [];
  const pace = rivals.map((id) => players.get(id)!).filter((p) => p.bowlingStyle !== null && (p.role === "BOWLER" || p.role === "ALLROUNDER")).map((p) => p.bowlingStyle === "FAST" || p.bowlingStyle === "MEDIUM");
  return {
    next: fixture && home ? {
      roundNumber: fixture.roundNumber, date: fixture.matchDayDate, home: fixture.homeTeamId === clubId,
      opponent: teamName(fixture.homeTeamId === clubId ? fixture.awayTeamId : fixture.homeTeamId),
      ground: home, opponentBowlers: { pace: pace.filter(Boolean).length, spin: pace.filter((p) => !p).length },
    } : null,
    squad: squadIds.map((playerId) => {
      const style = players.get(playerId)?.bowlingStyle ?? null;
      return { playerId, bowling: style === null ? null : style === "FAST" || style === "MEDIUM" ? "PACE" : "SPIN" };
    }),
    grounds,
  };
}
