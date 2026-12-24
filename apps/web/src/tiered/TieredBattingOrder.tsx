import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { T20TeamSelection } from "@lcxxvi/contracts";

/** The eleven for the club's next match as the player has it, beside the computer's suggestion for the same 11. */
export type OwnEleven = { eleven: T20TeamSelection; suggested: T20TeamSelection };

/**
 * Items 230 to 234 (docs/pavilion/step5/TIER_BATTING_ORDER_STAGE1.md): the batting order, keeper and captain for a match
 * the player plays. The page above holds the order, so another starting order can be put there; when it holds none, this
 * list asks the worker for the suggested one. A match already started only shows what it started with.
 */
export function BattingOrder({ xi, own, setOwn, started, players, clubCaptain, busy, suggest }: {
  xi: readonly string[]; own: OwnEleven | null; setOwn: (own: OwnEleven) => void; started: T20TeamSelection | null;
  players: readonly { playerId: string; name: string; role: string }[]; clubCaptain: { captainId: string; captainName: string } | null;
  busy: boolean; suggest: (playerIds: string[]) => Promise<T20TeamSelection | null>;
}) {
  const [open, setOpen] = useState(false);
  const [said, setSaid] = useState("");
  const focusId = useRef<string | null>(null);
  const picked = xi.join();
  useEffect(() => {
    setSaid("");
    if (!open || own || started || xi.length !== 11) return;
    let live = true;
    void suggest([...xi]).then((eleven) => { if (live && eleven) setOwn({ eleven, suggested: eleven }); });
    return () => { live = false; };
  }, [open, own === null, started === null, picked]);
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
    setOwn({ ...own!, eleven: { ...own!.eleven, ...part } });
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
  const keepers = players.filter((p) => p.role === "Wicketkeeper" && xi.includes(p.playerId));
  return (
    <div>
      <button type="button" aria-expanded={open} data-testid="tiered-set-order" onClick={() => setOpen(!open)}>Set batting order</button>
      {open && !eleven && <p>{xi.length === 11 ? "Working out the suggested order..." : "Pick 11 players to set their order."}</p>}
      {open && own && eleven && (
        <section aria-labelledby="tiered-order-heading">
          <h4 id="tiered-order-heading">Batting order</h4>
          <p>This order is for this match only, and only if you play it. If you change it, your two openers go in on their own while the computer makes your routine picks.</p>
          <ol data-testid="tiered-order">
            {eleven.playerIds.map((id, i) => (
              <li key={id} data-player={id}>
                {nameOf(id)}{" "}
                {([-1, 1] as const).map((step) => {
                  const word = step < 0 ? "up" : "down";
                  const buttonId = `tiered-order-${word}-${id}`;
                  return <button key={word} type="button" id={buttonId} disabled={busy} aria-disabled={i + step < 0 || i + step > 10 || undefined} aria-label={`Move ${nameOf(id)} ${word}`} onClick={() => move(i, step, buttonId)}>{step < 0 ? "Up" : "Down"}</button>;
                })}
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
          <p>The captain on the day is for the record. It does not change play.
            {clubCaptain && !xi.includes(clubCaptain.captainId) && ` Your club captain, ${clubCaptain.captainName}, is not in this eleven, so the keeper is suggested as captain.`}</p>
          <button type="button" disabled={busy} data-testid="tiered-order-reset" onClick={() => { setOwn({ ...own, eleven: own.suggested }); setSaid("The suggested order is back."); }}>Use the suggested order</button>
        </section>
      )}
    </div>
  );
}
