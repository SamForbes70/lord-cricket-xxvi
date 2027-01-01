import { PlayerRates, ScoreBadge, ScoreHelp } from "../world/ScoreBadge.js";
import { scoreOfLine } from "../world/player-score.js";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useScenes } from "../scenes/scene-setting.js";
import "../scenes/scenes.css";
import type { TieredWorkerDone } from "./tiered-career.worker.js";
import type { AuctionRoomView } from "./tiered-auction.js";
import { DROPOUT_TEXT, DROPOUT_THRESHOLDS, autoDropReason, type DropoutReason } from "./auction-dropout.js";

/**
 * Plan step 6 (docs/pavilion/step6/STAGE6_AUCTION_ROOM.md; owner items 49 to 55, 72 and 73): the auction room of the
 * three-tier career, its own page chunk, loaded when the player opens it. The worker runs the auction; this page shows
 * the lot under the hammer (with the player's club's scouted ranges, never a true rating), the current bid, its
 * leader and the next legal bid, Bid and Drop out, the clock, every club's cash and squad needs, and the results.
 *
 * The clock (item 72) is the page's alone: 20 seconds by default, or 60, 200 or Off, kept in this browser. When it runs
 * out the page sends a drop-out, exactly as the Drop out button does; the auction records only the decision (item 53).
 * It is announced at the start of each decision and at 10 and 5 seconds left, never every second, and it waits while
 * the worker is busy. With the clock Off the player decides each lot in their own time.
 *
 * Stage 7E (items 100 to 103, auction-dropout.ts): a threshold on the club's believed role rating, the squad stop at 20
 * and "Drop out of the rest" answer D at once, without the clock, through the same `send` as the Drop out button. They
 * are this component's state only: a reload resets them, and the decisions already sent stay recorded.
 */
type Decide = (command: { type: "AUCTION"; decision: "B" | "D" | null }) => Promise<TieredWorkerDone | null>;

/** The room as pictures (scenes/), beside the lot. It is told what the page shows and sends nothing back. */
const Floor = lazy(() => import("../scenes/AuctionFloor.js").catch(() => ({ default: () => null })));

const CLOCK_KEY = "lcxxvi-auction-clock";
const CLOCKS: [string, string][] = [["20", "20 seconds (Recommended)"], ["60", "60 seconds"], ["200", "200 seconds"], ["off", "Off"]];
const money = (k: number | null) => (k === null ? "none" : `$${k.toLocaleString("en-AU")}k`);

function readClock(): string {
  try {
    const value = localStorage.getItem(CLOCK_KEY);
    return CLOCKS.some(([v]) => v === value) ? value! : "20";
  } catch {
    return "20";
  }
}

export default function TieredAuctionRoom({ run, done }: { run: Decide; done: () => void }) {
  const [room, setRoom] = useState<AuctionRoomView | null>(null);
  const [busy, setBusy] = useState(true);
  const [clock, setClock] = useState(readClock);
  // The seconds left, with the decision they belong to, so a count left over from the last decision never acts on the next.
  const [timer, setTimer] = useState<{ prompt: string | null; left: number | null }>({ prompt: null, left: null });
  const [said, setSaid] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const busyRef = useRef(true);
  const [threshold, setThreshold] = useState<number | null>(null);
  const [rest, setRest] = useState(false);
  // Each lot settled by an automatic drop-out, with its reason; and the decision last answered, so none is answered twice.
  const [auto, setAuto] = useState<Record<number, DropoutReason>>({});
  const autoAt = useRef("");

  async function send(decision: "B" | "D" | null, timedOut = false, why: DropoutReason | null = null) {
    if (busyRef.current && decision !== null) return;
    busyRef.current = true;
    setBusy(true);
    const r = await run({ type: "AUCTION", decision });
    busyRef.current = false;
    setBusy(false);
    if (!r?.room) return;
    setRoom(r.room);
    const lot = r.room.lot;
    setSaid((timedOut ? "Time is up: you dropped out of that lot. " : why ? `Dropped out automatically: ${DROPOUT_TEXT[why]}. ` : "") + (lot
      ? `Lot ${r.room.lotNumber} of ${r.room.lotCount}: ${lot.name}, ${lot.roleText}. ${lot.leader ? `${lot.leaderIsUser ? "You lead" : `${lot.leader} leads`} at ${money(lot.currentK)}.` : "No bid yet."} Next bid ${money(lot.nextK)}.`
      : `The auction is over. ${r.room.summary.sold} players sold for ${money(r.room.summary.feesK)} in all.`));
  }

  useEffect(() => {
    heading.current?.focus();
    void send(null);
  }, []);

  // The clock restarts each time the auction asks for a decision, and stands still while the worker is busy.
  const prompt = room?.lot ? `${room.lotNumber}:${room.decisions}` : null;
  useEffect(() => setTimer({ prompt, left: prompt && clock !== "off" ? Number(clock) : null }), [prompt, clock]);
  const left = timer.prompt === prompt ? timer.left : null;
  const yourSize = room?.clubs.find((c) => c.isUser)?.size ?? 0;
  useEffect(() => {
    const why = room?.lot && !busy && prompt !== autoAt.current ? autoDropReason({ estimate: room.lot.yourEstimate, needed: room.lot.needed }, yourSize, threshold, rest) : null;
    if (!why || !room) return;
    autoAt.current = prompt!;
    setAuto((a) => ({ ...a, [room.lotNumber]: why }));
    void send("D", false, why);
  }, [prompt, busy, threshold, rest]);
  useEffect(() => {
    if (left === null || busy) return;
    if (left <= 0) {
      setTimer({ prompt, left: null });
      void send("D", true);
      return;
    }
    if (left === 10 || left === 5) setSaid(`${left} seconds left on this lot.`);
    const t = setTimeout(() => setTimer((x) => (x.prompt === prompt && x.left !== null ? { prompt, left: x.left - 1 } : x)), 1000);
    return () => clearTimeout(t);
  }, [left, busy, prompt]);

  function chooseClock(value: string) {
    setClock(value);
    try { localStorage.setItem(CLOCK_KEY, value); } catch { /* the choice then lasts only this visit */ }
  }

  const filmed = useScenes() === "all";
  const lot = room?.lot ?? null;
  const decide = (d: "B" | "D") => () => { if (!busyRef.current) void send(d); };
  return (
    <section className="career-panel" aria-labelledby="tiered-auction-heading" data-testid="tiered-auction-room">
      <h2 id="tiered-auction-heading" ref={heading} tabIndex={-1}>Auction room{room ? `, season ${room.seasonNumber}` : ""}</h2>
      <p>Players not renewed and free agents are auctioned one at a time. A winning bid is a one-off signing fee from club cash; wages follow the player's asking wage.</p>
      <p aria-live="polite" role="status" data-testid="tiered-auction-announce">{said}</p>
      <label>
        Clock per lot{" "}
        <select value={clock} data-testid="tiered-auction-clock" onChange={(e) => chooseClock(e.currentTarget.value)}>
          {CLOCKS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
        </select>
      </label>
      <label>
        Drop out automatically below your scouts' rating{" "}
        <select value={threshold ?? "off"} data-testid="tiered-auction-threshold" onChange={(e) => setThreshold(e.currentTarget.value === "off" ? null : Number(e.currentTarget.value))}>
          <option value="off">Off</option>
          {DROPOUT_THRESHOLDS.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </label>
      <p>At 20 players the room drops out for you, except on a keeper or bowler your squad needs. These settings last for this auction only.</p>
      {!room && <p>Opening the auction room...</p>}
      <div className={filmed ? "scene-beside" : undefined}>
      <div>
      {lot && room && (
        <section className="career-panel emphasis" aria-labelledby="tiered-auction-lot" data-testid="tiered-auction-lot">
          <h3 id="tiered-auction-lot">Lot {room.lotNumber} of {room.lotCount}: {lot.name}</h3>
          <p>{lot.roleText}{lot.age !== null && `, age ${lot.age}`}. Last club: {lot.lastClub}. Asking wage {money(lot.askingWageK)} a season.</p>
          <p className="score-name"><ScoreBadge size="large" score={scoreOfLine(lot.roleText, lot.scouted)} /><PlayerRates sums={lot.figures?.sums} label={lot.figures?.label ?? "Club matches"} /></p>
          <ScoreHelp scouted />
          <p data-testid="tiered-auction-scouted">Your scouts: {lot.scouted}.</p>
          {lot.character && <p data-testid="tiered-auction-character">Character: {lot.character}.</p>}
          <p data-testid="tiered-auction-estimate">Your scouts' role rating: {lot.yourEstimate ?? "none"}{lot.needed && ". Your squad needs this player"}.</p>
          <p data-testid="tiered-auction-bid">
            Current bid: {money(lot.currentK)}{lot.leader && `, ${lot.leaderIsUser ? "your club leads" : `${lot.leader} leads`}`}. Next legal bid: {money(lot.nextK)}. Your cash: {money(room.yourCashK)}.
          </p>
          <p role="timer" data-testid="tiered-auction-timer">{left === null ? "Clock off: take your time." : `${left} seconds left`}</p>
          <div className="action-row">
            <button type="button" className="primary" aria-disabled={busy} data-testid="tiered-auction-bid-button" onClick={decide("B")}>Bid {money(lot.nextK)}</button>
            <button type="button" aria-disabled={busy} data-testid="tiered-auction-drop" onClick={decide("D")}>Drop out</button>
            <button type="button" aria-pressed={rest} data-testid="tiered-auction-rest" onClick={() => setRest(!rest)}>Drop out of the rest</button>
          </div>
        </section>
      )}
      {room?.complete && (
        <section className="career-panel emphasis" aria-labelledby="tiered-auction-summary" data-testid="tiered-auction-summary">
          <h3 id="tiered-auction-summary">Auction results</h3>
          <p>{room.summary.sold} sold and {room.summary.unsold} unsold (they stay free agents). Fees paid: {money(room.summary.feesK)}. Top fee: {room.summary.topFee}.</p>
          <p>Your signings: {room.summary.yours.length ? room.summary.yours.join("; ") : "none"}.</p>
          <button type="button" className="primary" data-testid="tiered-auction-done" onClick={done}>Start the new season</button>
        </section>
      )}
      </div>
      {filmed && room && <Suspense fallback={<div className="scene-inline" />}><Floor room={room} /></Suspense>}
      </div>
      {room && (
        <>
          <div className="table-wrap">
            <table className="data-table" data-testid="tiered-auction-clubs">
              <caption>Clubs, in pick order: cash and squad needs</caption>
              <thead><tr><th scope="col">Club</th><th scope="col" className="num">Cash</th><th scope="col" className="num">Squad</th><th scope="col">Needs</th></tr></thead>
              <tbody>
                {room.clubs.map((c) => (
                  <tr key={c.teamId} data-user={c.isUser || undefined}>
                    <th scope="row">{c.name}{c.isUser && " (your club)"}</th><td className="num">{money(c.cashK)}</td><td className="num">{c.size}</td><td>{c.needs}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h3>Lots settled</h3>
          <ol reversed data-testid="tiered-auction-results">
            {room.results.map((r) => <li key={r.lotNumber} value={r.lotNumber}>{r.name}: {r.outcome}{r.yours && " (your club)"}{auto[r.lotNumber] && `. Dropped out automatically: ${DROPOUT_TEXT[auto[r.lotNumber]!]}`}</li>)}
          </ol>
        </>
      )}
    </section>
  );
}
