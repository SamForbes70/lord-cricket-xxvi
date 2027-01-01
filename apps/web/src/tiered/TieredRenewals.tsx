import { useEffect, useRef, useState } from "react";
import { PlayerRates, ScoreBadge, ScoreHelp } from "../world/ScoreBadge.js";
import { scoreOfLine } from "../world/player-score.js";
import type { TieredRenewalDecision } from "@lcxxvi/contracts/tiered";
import type { TieredWorkerDone } from "./tiered-career.worker.js";
import type { RenewalPlayerView, RenewalsView } from "./tiered-runtime.js";

/**
 * Plan step 7, stage 7F (docs/pavilion/step7/STAGE7F_RENEWALS.md; owner items 107 to 112): the renewal screen of the
 * three-tier career, its own page chunk, shown at a season end before the auction room. For each of the club's
 * expiring players the user keeps him for 1, 2 or 3 seasons at his asking wage, lets him go, or leaves him to the
 * computer's usual rule. There is no negotiation. The page refuses, with the reason, a choice that takes next season's
 * wages over the 90% ceiling or the squad over 22 (item 111); the worker checks again. Each choice is saved at once.
 * Once confirmed the choices are final, and only then is it shown who refused (item 112).
 * Stage 8A (items 133 and 136): with morale, each player's morale, band and reason and his chance of refusing; the draw
 * itself stays hidden until the renewals are confirmed. Stage 8B (item 155): with traits, the chance also shows loyalty's
 * part of it ("14% (morale 50, itchy feet +4)").
 */
type Send = (command: { type: "RENEWALS"; change: { decisions: TieredRenewalDecision[]; confirm: boolean } | null }) => Promise<TieredWorkerDone | null>;

const money = (k: number) => `$${k.toLocaleString("en-AU")}k`;
const CHOICES: [string, string][] = [["", "Leave to the computer"], ["0", "Let go"], ["1", "Keep 1 season"], ["2", "Keep 2 seasons"], ["3", "Keep 3 seasons"]];

function outcome(p: RenewalPlayerView): string {
  if (p.decision === null) return "Left to the computer's usual rule";
  if (p.decision === 0) return "Let go: into the auction";
  return p.refused ? "Refused your offer: into the auction" : `Kept for ${p.decision} season${p.decision === 1 ? "" : "s"} at ${money(p.askingWageK)}`;
}

export default function TieredRenewals({ run, openAuction }: { run: Send; openAuction: () => void }) {
  const [view, setView] = useState<RenewalsView | null>(null);
  const [busy, setBusy] = useState(true);
  const [problem, setProblem] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  async function send(change: { decisions: TieredRenewalDecision[]; confirm: boolean } | null) {
    setBusy(true);
    const r = await run({ type: "RENEWALS", change });
    setBusy(false);
    if (r?.renewals) setView(r.renewals);
  }

  useEffect(() => {
    heading.current?.focus();
    void send(null);
  }, []);

  const decisionsOf = (players: readonly RenewalPlayerView[]): TieredRenewalDecision[] =>
    players.filter((p) => p.decision !== null).map((p) => [p.playerId, p.decision!] as TieredRenewalDecision);
  const kept = view ? view.players.filter((p) => p.decision !== null && p.decision > 0) : [];
  const wagesK = view ? view.committedK + kept.reduce((sum, p) => sum + p.askingWageK, 0) : 0;
  const squad = view ? view.squadCount + kept.length : 0;

  function choose(playerId: string, value: string) {
    if (!view || busy) return;
    const players = view.players.map((p) => (p.playerId === playerId ? { ...p, decision: value === "" ? null : Number(value) } : p));
    const keeps = players.filter((p) => p.decision !== null && p.decision > 0);
    const wages = view.committedK + keeps.reduce((sum, p) => sum + p.askingWageK, 0);
    const name = view.players.find((p) => p.playerId === playerId)?.name ?? "that player";
    if (wages > view.ceilingK) {
      setProblem(`You cannot keep ${name}: next season's wages would be ${money(wages)}, over the ${view.ceilingPercent}% ceiling of ${money(view.ceilingK)}. Let someone go or keep fewer.`);
      return;
    }
    if (view.squadCount + keeps.length > view.squadMax) {
      setProblem(`You cannot keep ${name}: the squad would have ${view.squadCount + keeps.length} players under contract, over the limit of ${view.squadMax}.`);
      return;
    }
    setProblem(null);
    void send({ decisions: decisionsOf(players), confirm: false });
  }

  // Stage 8A (items 133 and 136): a career with morale shows each player's morale and his own chance of refusing.
  const morale = view?.players.some((p) => p.morale) ?? false;
  const refusals = view?.confirmed ? view.players.filter((p) => p.refused) : [];
  return (
    <section className="career-panel" aria-labelledby="tiered-renewals-heading" data-testid="tiered-renewals">
      <h2 id="tiered-renewals-heading" ref={heading} tabIndex={-1}>Renewals{view ? `, season ${view.seasonNumber} (${view.calendarYear})` : ""}</h2>
      <p>
        These players' contracts end with the season. Keep a player for 1, 2 or 3 seasons at his asking wage, or let him go into the auction. There is
        no negotiation: the asking wage is the same whatever the length. A player you leave to the computer is decided by its usual rule.
      </p>
      {view && <p>{morale ? "Each player you keep may refuse: the less happy he is, the likelier." : `Each player you keep has a ${view.refusalPercent} in 100 chance of refusing;`} A player who refuses goes into the auction. You see who refused when you confirm.</p>}
      {!view && <p role="status">Opening the renewals...</p>}
      {view && (
        <>
          <p data-testid="tiered-renewals-limits" aria-live="polite">
            Next season's wages with the players you keep: {money(wagesK)} of {money(view.ceilingK)} ({view.ceilingPercent}% of the wage budget of {money(view.budgetK)}).
            Squad under contract: {squad} of {view.squadMax}.
          </p>
          {problem && <p role="alert" className="career-error" data-testid="tiered-renewals-problem">{problem}</p>}
          <ScoreHelp />
          <div className="table-wrap">
            <table className="data-table" data-testid="tiered-renewals-table">
              <caption>Expiring contracts, {view.clubName}</caption>
              <thead>
                <tr>
                  <th scope="col">Player</th><th scope="col">Role</th><th scope="col" className="num">Age</th><th scope="col">Ratings</th><th scope="col">Last season</th>
                  <th scope="col" className="num">Wage now</th><th scope="col" className="num">Asking wage</th><th scope="col" className="num">Wants</th><th scope="col">Suggested</th>
                  {morale && <><th scope="col">Morale</th><th scope="col" className="num">Chance he refuses</th></>}
                  <th scope="col">{view.confirmed ? "Outcome" : "Your choice"}</th>
                </tr>
              </thead>
              <tbody>
                {view.players.map((p) => (
                  <tr key={p.playerId} data-testid="tiered-renewals-row">
                    <th scope="row"><span className="score-name"><ScoreBadge size="small" score={scoreOfLine(p.role, p.ratings)} />{p.name}</span></th><td>{p.role}</td><td className="num">{p.age}</td><td>{p.ratings}</td>
                    <td>{p.matches} matches, {p.runs} runs, {p.wickets} wickets{p.figures && <><br /><PlayerRates sums={p.figures.sums} /></>}</td>
                    <td className="num">{money(p.currentWageK)}</td><td className="num">{money(p.askingWageK)}</td>
                    <td className="num">{p.preferredTerm} season{p.preferredTerm === 1 ? "" : "s"}</td><td>{p.suggestedKeep ? "Keep" : "Let go"}</td>
                    {morale && <><td data-testid="tiered-renewals-morale">{p.morale ? `${p.morale.value}, ${p.morale.band}. ${p.morale.reason}` : ""}</td>
                      <td className="num" data-testid="tiered-renewals-chance">{p.morale ? `${p.morale.refusalPercent}%${p.morale.loyalty !== undefined ? ` (morale ${p.morale.value}${p.morale.loyalty ? `, ${p.morale.loyalty}` : ""})` : ""}` : ""}</td></>}
                    <td>
                      {view.confirmed ? outcome(p) : (
                        <select aria-label={`Your choice for ${p.name}`} value={p.decision === null ? "" : String(p.decision)} disabled={busy}
                          data-testid={`tiered-renewals-choice-${p.playerId}`} onChange={(e) => choose(p.playerId, e.currentTarget.value)}>
                          {CHOICES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                        </select>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {view.players.length === 0 && <p>No contract at your club ends this season.</p>}
          {!view.confirmed && (
            <div className="action-row">
              <button type="button" className="primary" disabled={busy} data-testid="tiered-renewals-confirm"
                onClick={() => { setProblem(null); void send({ decisions: decisionsOf(view.players), confirm: true }); }}>Confirm renewals</button>
            </div>
          )}
          {view.confirmed && (
            <section className="career-panel emphasis" aria-labelledby="tiered-renewals-done" data-testid="tiered-renewals-done">
              <h3 id="tiered-renewals-done">Renewals confirmed</h3>
              <p role="status" data-testid="tiered-renewals-refusals">
                {refusals.length === 0 ? "Nobody refused." : `Refused your offer and go into the auction: ${refusals.map((p) => p.name).join(", ")}.`}
              </p>
              <button type="button" className="primary" data-testid="tiered-renewals-auction" onClick={openAuction}>Open the auction room</button>
            </section>
          )}
        </>
      )}
    </section>
  );
}
