import type { TieredView } from "../tiered/tiered-runtime.js";
import SeasonParty from "./SeasonParty.js";

/** The party for a three-tier club that won its tier or goes up, loaded only at the end of a season. */
export default function TieredParty({ v }: { v: TieredView }) {
  const own = v.tiers.flatMap((t) => t.rows).find((row) => row.isUser), kind = own?.isChampion ? (v.tierNumber === 1 ? "TOP" : "WON") : own?.place === "PROMOTION" ? "PROMOTED" : null;
  return kind && <SeasonParty save={v.saveId} season={v.seasonNumber} party={{ kind, club: { teamId: v.clubId, name: v.clubName }, competition: `Tier ${v.tierNumber}`, season: `Season ${v.seasonNumber}`, squad: v.players, captainId: v.morale?.captainId ?? null }} />;
}
