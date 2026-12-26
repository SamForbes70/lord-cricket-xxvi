import { useMemo, useState } from "react";
import type { WorldPack } from "@lcxxvi/contracts";
import { isBowlingCapable } from "@lcxxvi/data";
import { PLAYER_EDITOR_ROUTE, openPlayerInEditor } from "../editor/editor-route.js";
import { enumLabel, roleLabel } from "../display-labels.js";
import { PlayerPortrait } from "../world/PlayerPortrait.js";
import type { Catalog, Selection } from "./protocol.js";
import { bowlingKind, handText } from "./player-facts.js";
import { battingRating, bowlingRating, jobsText, sortByNumber, suggestJobs, type Format } from "./squad-numbers.js";

const SORTS = {
  squad: "Squad list", order: "Batting order", batting: "Batting", vsPace: "Batting v pace", vsSpin: "Batting v spin", power: "Power",
  bowling: "Bowling", control: "Control", movement: "Movement", variation: "Variation", stamina: "Stamina", fielding: "Fielding", keeping: "Keeping",
} as const;
type Sort = keyof typeof SORTS;
type Player = WorldPack["players"][number];
type Skills = NonNullable<Player["skills"][Format]>;

const fieldingRating = (s: Skills) => Math.round((s.catching + s.groundFielding + s.throwing) / 3);
function numberFor(p: Player, s: Skills, sort: Exclude<Sort, "squad" | "order">): number | null {
  if (sort === "batting") return battingRating(s);
  if (sort === "fielding") return fieldingRating(s);
  if (sort === "keeping") return p.role === "KEEPER" ? s.keeping : null;
  if (sort === "vsPace" || sort === "vsSpin" || sort === "power") return s[sort];
  if (!isBowlingCapable(p)) return null;
  return sort === "bowling" ? bowlingRating(s) : s[sort];
}

/** One side's squad on the set-up screen: tick eleven, with the numbers that matter beside each name, in any order. */
export function SetupSquad({ squad, selection, world, format, editable, label, onChange }: {
  squad: Catalog["teams"][number]; selection: Selection; world: WorldPack; format: Format; editable: boolean; label: string; onChange: (playerIds: string[]) => void;
}) {
  const [sort, setSort] = useState<Sort>("squad");
  const known = useMemo(() => new Map(world.players.map((p) => [p.playerId, p])), [world]);
  const club = world.teams.find((t) => t.teamId === selection.teamId);
  const picked = selection.playerIds;
  const jobs = useMemo(() => suggestJobs(squad.players.flatMap((p) => {
    const w = known.get(p.id), skills = w?.skills[format];
    return w && skills && (picked.length !== 11 || picked.includes(p.id)) ? [{ playerId: p.id, role: w.role, bowlingStyle: w.bowlingStyle, skills }] : [];
  }), format), [squad, known, format, picked]);
  const rows = sort === "squad" ? squad.players : sortByNumber(squad.players, (p) => {
    if (sort === "order") return picked.includes(p.id) ? picked.indexOf(p.id) : null;
    const w = known.get(p.id), skills = w?.skills[format];
    return w && skills ? numberFor(w, skills, sort) : null;
  }, sort === "order");
  const attack = picked.flatMap((id) => { const p = known.get(id); return p && id !== selection.keeperId && isBowlingCapable(p) ? [bowlingKind(p.bowlingStyle!)] : []; });
  const count = (kind: string) => attack.filter((k) => k === kind).length;
  return (
    <>
      <p><small>Bowlers in this eleven: {count("pace")} pace, {count("spin")} spin.</small></p>
      <label>
        Sort players by{" "}
        <select aria-label={`Sort players, ${label}`} value={sort} onChange={(e) => setSort(e.currentTarget.value as Sort)}>
          {(Object.keys(SORTS) as Sort[]).map((s) => <option key={s} value={s}>{SORTS[s]}</option>)}
        </select>
      </label>
      <div className="squad">
        {rows.map((p) => {
          const w = known.get(p.id), s = w?.skills[format], place = picked.indexOf(p.id) + 1;
          return (
            <label className="player-choice" key={p.id}>
              <input type="checkbox" checked={place > 0} onChange={(e) => onChange(e.target.checked ? [...picked, p.id] : picked.filter((id) => id !== p.id))} />
              <PlayerPortrait playerId={p.id} role={p.role} kit={club?.colours ?? []} club={club} size={36} />
              <span>
                {p.name}
                <small>{roleLabel(p.role)} · {p.style ? enumLabel(p.style) : "Does not bowl"}</small>
                {jobs.has(p.id) && <small data-testid="setup-jobs"><b>{place > 0 && `Bats ${place}. `}{jobsText(jobs.get(p.id))}</b></small>}
                {w && s && (
                  <>
                    <small>{handText(w.batHand)} {battingRating(s)}: v pace {s.vsPace}, v spin {s.vsSpin}, power {s.power}</small>
                    {isBowlingCapable(w) && <small>Bowling {bowlingRating(s)}: control {s.control}, movement {s.movement}, variation {s.variation}, stamina {s.stamina}</small>}
                    <small>{w.role === "KEEPER" && `Keeping ${s.keeping}, `}{w.role === "KEEPER" ? "fielding" : "Fielding"} {fieldingRating(s)}</small>
                  </>
                )}
              </span>
              {editable && (
                <a className="pe-pencil" href={PLAYER_EDITOR_ROUTE} aria-label={`Edit ${p.name} in the player editor`} title="Edit in the player editor" onClick={() => openPlayerInEditor(p.id)}>
                  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 20 L5 15 L15 5 L19 9 L9 19 Z M13 7 L17 11" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>
                </a>
              )}
            </label>
          );
        })}
      </div>
    </>
  );
}
