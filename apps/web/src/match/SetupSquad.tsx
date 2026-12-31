import { useMemo } from "react";
import type { WorldPack } from "@lcxxvi/contracts";
import { PLAYER_EDITOR_ROUTE, openPlayerInEditor } from "../editor/editor-route.js";
import { SelectionBoard } from "../selection/SelectionBoard.js";
import type { SelectionRow } from "../selection/selection-rows.js";
import { PlayerPortrait } from "../world/PlayerPortrait.js";
import { fourRatings, playerScore } from "../world/player-score.js";
import type { Catalog, Selection } from "./protocol.js";
import { bowlingKind } from "./player-facts.js";
import { canBowl, type Format } from "./squad-numbers.js";

/** One side's squad on the set-up screen: the shared selection list, with the score for the format chosen. A one-off match keeps no averages, form or freshness. */
export function SetupSquad({ squad, selection, other, groundId, world, format, editable, label, onChange }: {
  squad: Catalog["teams"][number]; selection: Selection; /** The other side, for how many bowl pace and spin. */ other: Selection; groundId: string;
  world: WorldPack; format: Format; editable: boolean; label: string; onChange: (playerIds: string[]) => void;
}) {
  const known = useMemo(() => new Map(world.players.map((p) => [p.playerId, p])), [world]);
  const club = world.teams.find((t) => t.teamId === selection.teamId), ground = world.grounds.find((g) => g.groundId === groundId);
  const rows = useMemo(() => squad.players.flatMap((c): SelectionRow[] => {
    const p = known.get(c.id), skills = p?.skills[format];
    return p && skills ? [{
      id: p.playerId, name: c.name, role: p.role, score: playerScore(p, format), batHand: p.batHand, bowlHand: p.bowlHand, bowlingStyle: p.bowlingStyle, skills,
      ...fourRatings(skills), rates: null, days: null, fresh: null,
    }] : [];
  }), [squad, known, format]);
  const picked = selection.playerIds;
  const kinds = other.playerIds.flatMap((id) => { const p = known.get(id); return p && canBowl(p) ? [bowlingKind(p.bowlingStyle!)] : []; });
  return (
    <SelectionBoard
      rows={rows} picked={picked} order={picked} format={format} label={label} testId="setup-squad"
      toggle={(id) => onChange(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id])}
      match={{
        title: null, groundName: ground?.name ?? null, ground: ground ? { seamBp: ground.pitchPrior.seamBp, turnBp: ground.pitchPrior.turnBp } : null,
        opponent: { name: world.teams.find((t) => t.teamId === other.teamId)?.name ?? "The other side", pace: kinds.filter((k) => k === "pace").length, spin: kinds.filter((k) => k === "spin").length, of: "eleven" },
      }}
      extra={({ id, name, role }) => ({
        face: <PlayerPortrait playerId={id} role={role} kit={club?.colours ?? []} club={club} size={36} />,
        ...(editable ? { action: <a className="button-link" href={PLAYER_EDITOR_ROUTE} aria-label={`Edit ${name} in the player editor`} onClick={() => openPlayerInEditor(id)}>Edit in the player editor</a> } : {}),
      })}
    />
  );
}
