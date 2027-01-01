import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { T20TeamSelection } from "@lcxxvi/contracts";
import { battingFigures, bowlingFigures, jobsText, suggestJobs } from "../match/squad-numbers.js";
import { ScoreBadge } from "../world/ScoreBadge.js";
import { scoreOfLine } from "../world/player-score.js";
import type { ClubPlayerView } from "./tiered-views.js";
import type { TieredOrderView } from "./tiered-runtime.js";

/**
 * Items 230 to 234 (docs/pavilion/step5/TIER_BATTING_ORDER_STAGE1.md): the batting order, keeper and captain for a match
 * the player plays. The page above holds the order; when it holds none, this list asks the worker for the one to start
 * from: the computer's, or (items 235 to 239, TIER_SAVED_ORDER_STAGE2.md) the one the career remembers, which is asked
 * for with the list closed too, to say who is new to it. A match already started only shows what it started with.
 */
export function BattingOrder({ xi, own, setOwn, started, players, fixtureId, remembers, busy, suggest }: {
  xi: readonly string[]; own: TieredOrderView | null; setOwn: (own: TieredOrderView) => void; started: T20TeamSelection | null;
  players: readonly ClubPlayerView[]; fixtureId: string; remembers: boolean;
  busy: boolean; suggest: (playerIds: string[], quiet: boolean) => Promise<TieredOrderView | null>;
}) {
  const [open, setOpen] = useState(false);
  const [said, setSaid] = useState("");
  const focusId = useRef<string | null>(null);
  const picked = xi.join();
  useEffect(() => {
    setSaid("");
    if (!(open || remembers) || own || started || xi.length !== 11) return;
    let live = true;
    void suggest([...xi], !open).then((order) => { if (live && order) setOwn(order); });
    return () => { live = false; };
  }, [open, own === null, started === null, picked, fixtureId, remembers]);
  // A row that moves down is put back into the page, which drops its focus.
  useLayoutEffect(() => {
    if (focusId.current) document.getElementById(focusId.current)?.focus();
    focusId.current = null;
  }, [own]);

  const nameOf = (id: string) => players.find((p) => p.playerId === id)?.name ?? id;
  if (started) return (
    <p data-testid="tiered-started">
      This match has already been started, so it keeps the eleven, order, keeper and captain it started with. Press Play match to go on with it.
      Batting order: {started.playerIds.map(nameOf).join(", ")}. Keeper: {nameOf(started.keeperId)}. Captain: {nameOf(started.captainId)}.
    </p>
  );
  const change = (part: Partial<T20TeamSelection>, words: string) => {
    setOwn({ ...own!, eleven: { ...own!.eleven, ...part }, notes: [] });
    setSaid(words);
  };
  const move = (from: number, step: -1 | 1, buttonId: string) => {
    const ids = [...own!.eleven.playerIds];
    const to = from + step;
    if (to < 0 || to >= ids.length) return;
    [ids[from], ids[to]] = [ids[to]!, ids[from]!];
    focusId.current = buttonId;
    change({ playerIds: ids }, `${nameOf(ids[to]!)} now bats ${to + 1} of 11.`);
  };
  const eleven = own?.eleven;
  const facts = new Map(players.flatMap((p) => (p.facts && xi.includes(p.playerId) ? [[p.playerId, p.facts] as const] : [])));
  const jobs = suggestJobs([...facts].map(([playerId, f]) => ({ playerId, role: f.role, bowlingStyle: f.bowlingStyle, skills: f })), "T20");
  /** What helps to place a player: the jobs, the batting numbers and the figures so far. */
  const about = (id: string) => {
    const f = facts.get(id);
    if (!f) return null;
    const line = [f.figures && battingFigures(f.figures.sums), f.bowlingStyle && f.figures && bowlingFigures(f.figures.sums)].filter(Boolean).join("; ");
    return <small className="order-facts"><b>{jobsText(jobs.get(id))}.</b> {f.batHand === "L" ? "Left" : "Right"}-hand, batting {f.bat}, v pace {f.vsPace}, v spin {f.vsSpin}, power {f.power}.{line && ` ${f.figures!.label}: ${line}.`}</small>;
  };
  const keepers = players.filter((p) => p.role === "Wicketkeeper" && xi.includes(p.playerId));
  return (
    <div>
      <button type="button" aria-expanded={open} data-testid="tiered-set-order" onClick={() => setOpen(!open)}>Set batting order</button>
      {own && (own.notes.length > 0 || own.remembered) && <p data-testid="tiered-order-notes">{[...(own.remembered ? ["Your remembered order is filled in."] : []), ...own.notes].join(" ")}</p>}
      {open && !eleven && <p>{xi.length === 11 ? "Working out the suggested order..." : "Pick 11 players to set their order."}</p>}
      {open && own && eleven && (
        <section aria-labelledby="tiered-order-heading">
          <h4 id="tiered-order-heading">Batting order</h4>
          <p>{remembers
            ? "This order is used only if you play the match. If you change it, the order, keeper and captain are remembered once the match is over or rained off, and your two openers go in on their own while the computer makes your routine picks. A captain is remembered only for matches your club captain misses."
            : "This order is for this match only, and only if you play it. If you change it, your two openers go in on their own while the computer makes your routine picks."}</p>
          <ol data-testid="tiered-order">
            {eleven.playerIds.map((id, i) => (
              <li key={id} data-player={id}>
                {(() => { const p = players.find((x) => x.playerId === id); return p && <ScoreBadge size="small" score={scoreOfLine(p.role, p.ratings)} />; })()}{" "}
                {nameOf(id)}{" "}
                {([-1, 1] as const).map((step) => {
                  const word = step < 0 ? "up" : "down";
                  const buttonId = `tiered-order-${word}-${id}`;
                  return <button key={word} type="button" id={buttonId} disabled={busy} aria-disabled={i + step < 0 || i + step > 10 || undefined} aria-label={`Move ${nameOf(id)} ${word}`} onClick={() => move(i, step, buttonId)}>{step < 0 ? "Up" : "Down"}</button>;
                })}
                {about(id)}
              </li>
            ))}
          </ol>
          <p role="status" data-testid="tiered-order-status">{said}</p>
          {keepers.length > 1 ? (
            <label>Keeper{" "}
              <select data-testid="tiered-order-keeper" disabled={busy} value={eleven.keeperId} onChange={(e) => change({ keeperId: e.currentTarget.value }, "")}>
                {keepers.map((p) => <option key={p.playerId} value={p.playerId}>{p.name}</option>)}
              </select>
            </label>
          ) : <p>Keeper: {nameOf(eleven.keeperId)}.</p>}{" "}
          <label>Captain on the day{" "}
            <select data-testid="tiered-order-captain" disabled={busy} value={eleven.captainId} onChange={(e) => change({ captainId: e.currentTarget.value }, "")}>
              {eleven.playerIds.map((id) => <option key={id} value={id}>{nameOf(id)}</option>)}
            </select>
          </label>
          <p>The captain on the day is for the record. It does not change play.</p>
          <button type="button" disabled={busy} data-testid="tiered-order-reset" onClick={() => { setOwn({ ...own, eleven: own.suggested, remembered: false, forgets: false, notes: [] }); setSaid(`The suggested order is back.${own.forgets ? " Play the match with it and your remembered order is forgotten." : ""}`); }}>Use the suggested order</button>
        </section>
      )}
    </div>
  );
}
