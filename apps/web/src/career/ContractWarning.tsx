import { PlayerScore } from "../world/ScoreBadge.js";
import { useEffect, useRef } from "react";
import { ROLE_LABEL } from "../world/player-visuals.js";
import type { ContractLeaver } from "./service.js";

/** The key under which "play on without renewing" is remembered, one per career season. */
export const contractWarningKey = (saveId: string, seasonId: string) => JSON.stringify(["lcxxvi-contract-warning", saveId, seasonId]);

export function readContractWarningAnswered(key: string): boolean {
  try {
    return localStorage.getItem(key) === "answered";
  } catch {
    return false;
  }
}

export function writeContractWarningAnswered(key: string): void {
  try {
    localStorage.setItem(key, "answered");
  } catch {
    /* the page still remembers the answer until it is closed */
  }
}

const players = (count: number) => `${count} ${count === 1 ? "player" : "players"}`;

function LeaverList({ leavers, showAsking }: { leavers: readonly ContractLeaver[]; showAsking: boolean }) {
  return (
    <ul className="contract-leavers">
      {leavers.map((leaver) => (
        <li key={leaver.player.playerId} data-testid={`contract-leaver-${leaver.player.playerId}`} data-eleven={leaver.inBestEleven ? "true" : undefined}>
          <span className="score-name"><PlayerScore player={leaver.player} /><strong>{leaver.player.name}</strong></span>
          <span>
            {ROLE_LABEL[leaver.player.role] ?? leaver.player.role}
            {leaver.inBestEleven && <> · <b>best XI</b></>}
          </span>
          {showAsking && <small>Asks ${leaver.askingWageK}k a season, now ${leaver.currentWageK}k{leaver.offerWaiting ? " · your offer is not settled yet" : ""}</small>}
        </li>
      ))}
    </ul>
  );
}

/** Shown before the first match of a season while any of the club's contracts ends that season. */
export function ContractWarning({ leavers, windowOpen, round, maxRounds, spaceK, result, locked, onReview, onRenew, onPlayOn }: {
  leavers: readonly ContractLeaver[];
  windowOpen: boolean;
  round: number;
  maxRounds: number;
  spaceK: number;
  /** What "Renew my best XI" has just done, if it was pressed. */
  result: string | null;
  locked: boolean;
  onReview: () => void;
  onRenew: () => void;
  onPlayOn: () => void;
}) {
  const eleven = leavers.filter((leaver) => leaver.inBestEleven);
  const extraK = eleven.reduce((sum, leaver) => sum + Math.max(0, leaver.askingWageK - leaver.currentWageK), 0);
  return (
    <section className="career-panel contract-warning" data-testid="contract-warning" aria-labelledby="contract-warning-heading">
      <h3 id="contract-warning-heading">{players(leavers.length)} will leave after this season</h3>
      {result && <p role="status" data-testid="contract-warning-result">{result}</p>}
      <p>
        {windowOpen
          ? "Their contracts end this season. You can renew them now. The contract window closes when you move on to the first match, and it stays closed until next season."
          : "Their contracts end this season, and the contract window has closed until next season."}
      </p>
      <LeaverList leavers={leavers} showAsking={windowOpen} />
      <div className="action-row">
        <button type="button" className={windowOpen ? "primary" : undefined} onClick={onReview}>Review contracts</button>
        {windowOpen && eleven.length > 0 && (
          <button type="button" disabled={locked} onClick={onRenew}>Renew my best XI at the asking wage</button>
        )}
        <button type="button" disabled={locked} onClick={onPlayOn}>Play on without renewing</button>
      </div>
      {windowOpen && eleven.length > 0 && (
        <small>
          Renewing your best XI covers {players(eleven.length)} and {extraK > 0 ? `adds $${extraK}k a season to your wages. You have $${spaceK}k to spend` : "adds nothing to your wages"}. It uses negotiation round {round} of {maxRounds}, in which other clubs make their offers too.
        </small>
      )}
    </section>
  );
}

/** Shown when the player asks to close a season while anyone is about to leave. */
export function SeasonCloseWarning({ leavers, locked, onConfirm, onCancel }: {
  leavers: readonly ContractLeaver[];
  locked: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <section className="contract-warning" data-testid="season-close-warning" aria-labelledby="season-close-warning-heading">
      <h4 id="season-close-warning-heading" tabIndex={-1} ref={heading}>{players(leavers.length)} will leave when you close this season</h4>
      <p>Their contracts have ended. They become free agents, and any club can sign them. Older players may also retire.</p>
      <LeaverList leavers={leavers} showAsking={false} />
      <div className="action-row">
        <button type="button" onClick={onCancel}>Not yet</button>
        <button type="button" className="primary" disabled={locked} data-testid="confirm-close-season" onClick={onConfirm}>
          Close the season and let {leavers.length === 1 ? "this player" : `these ${leavers.length} players`} go
        </button>
      </div>
    </section>
  );
}
