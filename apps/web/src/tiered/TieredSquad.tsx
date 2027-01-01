import { useEffect, useState, type ReactNode } from "react";
import type { T20TeamSelection } from "@lcxxvi/contracts";
import { SelectionBoard } from "../selection/SelectionBoard.js";
import type { SelectionRow } from "../selection/selection-rows.js";
import { staminaCounts } from "../world/freshness.js";
import { roleOfLabel, scoreOfLine } from "../world/player-score.js";
import type { TieredPitchView } from "./tiered-pitch-view.js";
import type { ClubPlayerView, DutyView } from "./tiered-views.js";

/** The user's own squad for the selection list: known exactly (item 61), so every row has its facts and an exact score. */
const rowOf = (p: ClubPlayerView): SelectionRow[] => {
  const f = p.facts, score = scoreOfLine(p.role, p.ratings);
  return f && typeof score === "number" ? [{
    id: p.playerId, name: p.name, role: roleOfLabel(p.role), score, batHand: f.batHand, bowlHand: f.bowlHand, bowlingStyle: f.bowlingStyle, skills: f,
    batting: f.bat, bowling: f.bowl, fielding: f.fielding, keeping: f.keeping, rates: f.figures, days: f.days, lately: f.lately, freshness: f.freshness,
  }] : [];
};

/**
 * The selection room's squad list: the shared selection list with the career's own facts, and where each picked player
 * bats. Only the user's own squad comes here; no other club's player does.
 */
export function SquadPicker({ players, xi, picking, order, fixtureId, disabled, unavailable, toggle, suggest, name, duty, pitch, modelId }: {
  players: readonly ClubPlayerView[]; xi: readonly string[]; picking: boolean; order: T20TeamSelection | null; fixtureId: string | null; disabled: boolean;
  unavailable: readonly string[]; toggle: (playerId: string) => void; suggest: (playerIds: string[]) => Promise<readonly string[] | null>;
  name: (p: ClubPlayerView) => ReactNode; duty: (duty: DutyView | null) => ReactNode; pitch: TieredPitchView | null | undefined; modelId: string;
}) {
  // Where the eleven would bat when the order editor has not been opened: shown here only, never sent with the match.
  const [asked, setAsked] = useState<{ key: string; playerIds: string[] } | null>(null);
  const picked = [...xi].sort().join();
  const key = `${fixtureId}:${picked}`;
  useEffect(() => {
    if (!picking || order || xi.length !== 11 || asked?.key === key) return;
    let live = true;
    void suggest([...xi]).then((playerIds) => { if (live && playerIds) setAsked({ key, playerIds: [...playerIds] }); });
    return () => { live = false; };
  }, [picking, order, key]);
  const bats = order && xi.length === 11 ? order.playerIds : asked?.key === key ? asked.playerIds : null;
  const next = pitch?.next, known = new Map(players.map((p) => [p.playerId, p]));
  return (
    <SelectionBoard
      rows={players.flatMap(rowOf)} picked={xi} order={bats} picking={picking} disabled={disabled} format="T20" label="your squad" toggle={toggle}
      match={next ? {
        title: `Round ${next.roundNumber}, ${next.home ? "home to" : "away to"} ${next.opponent}`, groundName: next.ground.groundName, ground: next.ground,
        opponent: { name: next.opponent, ...next.opponentBowlers, of: "squad" },
      } : null}
      stamina={staminaCounts(modelId)} testId="tiered-squad" sortTestId="tiered-squad-sort" rowTestId={(id) => `tiered-squad-${id}`} pickTestId={(id) => `tiered-pick-${id}`}
      extra={({ id }) => {
        const p = known.get(id)!;
        return {
          name: name(p), unavailable: unavailable.includes(id), ...(p.duty ? { note: duty(p.duty) } : {}),
          detail: <p>{p.role}, {p.age}. {p.ratings}.{p.position !== null && ` Usually bats at ${p.position}.`}</p>,
        };
      }}
    />
  );
}
