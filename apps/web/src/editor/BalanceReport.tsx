import { useMemo, useState } from "react";
import type { WorldPack } from "@lcxxvi/contracts";
import { BALANCE_AGE_YEAR, strengthAndAgeReport, type BalanceFlag, type BalanceReport as Report } from "@lcxxvi/simulation/balance";

const FLAG_WORDS: Record<BalanceFlag["code"], string> = { B1: "Well ahead and young", B2: "Far ahead in five seasons", B3: "Tiers out of order" };
const STICKY = { position: "sticky", left: 0, background: "var(--surface)" } as const;
const one = (value: number) => value.toFixed(1);
const whole = (value: number) => Math.round(value).toLocaleString("en-AU");

/**
 * Plan step 10, stage 10B (docs/pavilion/step10/STAGE10B_BALANCE_REPORT.md): the strength and age report of the edit set
 * on screen, or of the shipped world under it. Read-only; the flags warn and never stop a save (owner item 192 Q4). It
 * shows every club's true figures, so it belongs to the Player Editor only and never to a career page (items 59, 65, 85).
 */
export default function BalanceReport({ base, world, tiers, ratingCeiling, problems }: Readonly<{ base: WorldPack; world: WorldPack; tiers: readonly (readonly string[])[] | null; ratingCeiling: number | null; problems: boolean }>) {
  const [original, setOriginal] = useState(false);
  const threeTier = tiers !== null;
  const report = useMemo((): Report | null => {
    try {
      return strengthAndAgeReport(original ? base : world, { ...(tiers ? { tiers } : {}), ratingCeiling: original ? null : ratingCeiling });
    } catch { return null; }
  }, [original, base, world, tiers, ratingCeiling]);
  const tierName = (tier: number) => (threeTier ? `Tier ${tier}` : "The league");
  const names = new Map(report?.tiers.flatMap((tier) => tier.clubs.map((club) => [club.teamId, club.name] as const)));

  return (
    <div id="pe-balance" data-testid="balance-report">
      <p>How strong and how old each club is at the start of {BALANCE_AGE_YEAR}. It warns only: it never stops you saving, and it changes nothing in the game.</p>
      <fieldset className="pe-formats">
        <legend>Show</legend>
        <label><input type="radio" name="pe-balance-world" checked={!original} onChange={() => setOriginal(false)} /> This edit set</label>
        <label><input type="radio" name="pe-balance-world" checked={original} onChange={() => setOriginal(true)} /> The original world</label>
      </fieldset>
      {!original && problems && <p role="note">This set has problems to fix before it can be saved, so read these figures as a guide.</p>}
      {report === null ? <p role="alert">The report could not be worked out for this set.</p> : (
        <>
          <h3>Warnings</h3>
          <div role="status" data-testid="balance-flags">
            {report.flags.length === 0 ? <p>No warnings.</p> : (
              <ul>{report.flags.map((flag) => <li key={`${flag.code}-${flag.teamId}`}><strong>Warning: {FLAG_WORDS[flag.code].toLowerCase()}.</strong> {flag.message}</li>)}</ul>
            )}
          </div>
          <div className="table-wrap" role="region" aria-label={threeTier ? "Tier summary table" : "League summary table"} tabIndex={0}>
            <table className="data-table lead-1">
              <caption>{threeTier ? "Tier by tier" : "The league"}</caption>
              <thead><tr>
                <th scope="col" style={STICKY}>{threeTier ? "Tier" : "League"}</th><th scope="col">Average top 11</th><th scope="col">Spread (SD)</th><th scope="col">Average age</th><th scope="col">Strongest club</th>
                <th scope="col">Lead over second</th><th scope="col">Lead over average</th><th scope="col">Expected strongest in five seasons</th><th scope="col">Expected lead</th>
              </tr></thead>
              <tbody>{report.tiers.map((tier) => (
                <tr key={tier.tier}>
                  <th scope="row" style={STICKY}>{tierName(tier.tier)}</th><td>{one(tier.top11Mean)}</td><td>{one(tier.top11Sd)}</td><td>{one(tier.meanAge)}</td><td>{names.get(tier.leaderTeamId)}</td>
                  <td>{tier.lead}</td><td>{one(tier.leadOverMean)}</td><td>{names.get(tier.fiveSeasonsLeaderTeamId)}</td><td>{tier.fiveSeasonsLead}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          {report.tiers.map((tier) => (
            <div key={tier.tier} className="table-wrap" role="region" aria-label={`${tierName(tier.tier)} clubs table`} tabIndex={0}>
              <table className="data-table lead-2">
                <caption>{tierName(tier.tier)}: clubs</caption>
                <thead><tr>
                  <th scope="col" style={STICKY}>Club</th><th scope="col">Warning</th><th scope="col">Top 11</th><th scope="col">Top 15</th><th scope="col">Average age</th><th scope="col">25 or under</th>
                  <th scope="col">31 or over</th><th scope="col">Keepers</th><th scope="col">Bowlers</th><th scope="col">Top 11 in five seasons (expected)</th>
                </tr></thead>
                <tbody>{tier.clubs.map((club) => (
                  <tr key={club.teamId}>
                    <th scope="row" style={STICKY}>{club.name}</th>
                    <td>{report.flags.filter((flag) => flag.teamId === club.teamId).map((flag) => FLAG_WORDS[flag.code]).join("; ") || "None"}</td>
                    <td>{whole(club.top11)}</td><td>{whole(club.top15)}</td><td>{one(club.top15MeanAge)}</td><td>{club.aged25OrUnder}</td>
                    <td>{club.aged31OrOver}</td><td>{club.keepers}</td><td>{club.bowlers}</td><td>{whole(club.fiveSeasonsOn)}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ))}
          <h3>How to read this</h3>
          <ul>
            <li><strong>Top 11 and top 15:</strong> a club's 11 or 15 best players by the sum of seven T20 ratings: timing, power, defence, strike rotation, control, movement and variation.</li>
            <li><strong>Ages</strong> are for the top 15. Keepers and bowlers (anyone who can bowl) are counted over the whole squad.</li>
            <li><strong>Five seasons on is an expectation by age, not a simulation or a forecast.</strong> It gives every player the average yearly change for that age, as a regular on a computer club's training. It leaves out retirement, transfers, auctions, youth players and luck.</li>
          </ul>
        </>
      )}
    </div>
  );
}
