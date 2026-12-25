import { groundCharacter, groundReport, livePitchReport, pitchScore, pitchSelectionAdvice } from "@lcxxvi/projections";
import type { ReactNode } from "react";
import type { View } from "./protocol.js";
import type { TieredPitchView } from "../tiered/tiered-pitch-view.js";

/**
 * Plan step 9, stage 9A (owner item 171, docs/pavilion/step9/STAGE9A_PITCH_DISPLAY.md): every stage 9A panel in one
 * lazy chunk, so the match screen and the three-tier career share it and the words of `ground-report.ts` once. Words
 * only: nothing here changes a pick, a save, a ball or a result.
 */

/** A3: the live pitch on the match screen and the frozen wear rule, from the numbers the engine holds (`View.livePitch`). */
export function LivePitch({ format, pitch }: { format: View["format"]; pitch: NonNullable<View["livePitch"]> }) {
  const report = livePitchReport({ format, ...pitch });
  return (
    <details className="career-panel" data-testid="live-pitch-panel" data-wear={pitch.wearPoints}>
      <summary>The pitch now: {report.headline.toLowerCase()}</summary>
      {report.lines.map((line) => <p key={line}>{line}</p>)}
    </details>
  );
}

/** A1 and C1: the three-tier career's pitch report for the next fixture, with selection advice for the user's XI. */
export function NextPitch({ pitch, xi, unavailable, note }: { pitch: TieredPitchView; xi: readonly string[] | null; unavailable: readonly string[]; note?: ReactNode }) {
  const next = pitch.next;
  if (!next) return null;
  const g = next.ground;
  const report = groundReport(g.seamBp, g.turnBp, "T20");
  const count = (ids: (p: TieredPitchView["squad"][number]) => boolean) => ({
    pace: pitch.squad.filter((p) => ids(p) && p.bowling === "PACE").length,
    spin: pitch.squad.filter((p) => ids(p) && p.bowling === "SPIN").length,
  });
  const advice = xi && pitchSelectionAdvice({
    seamBp: g.seamBp, turnBp: g.turnBp,
    picked: count((p) => xi.includes(p.playerId)),
    available: count((p) => !unavailable.includes(p.playerId)),
  });
  return (
    <section className="career-panel" aria-labelledby="tiered-pitch-heading" data-testid="tiered-pitch-report" data-tendency={report.tendency}>
      <h3 id="tiered-pitch-heading">Pitch report, round {next.roundNumber}</h3>
      <p><strong>{g.groundName}</strong>, {g.clubName}'s home ground{next.home ? " (your home match)" : ""}.</p>
      <p data-testid="tiered-pitch-verdict"><strong>{report.headline}.</strong> {report.detail}</p>
      <p data-testid="tiered-pitch-words">{report.words} {report.overallText}</p>
      {note}
      {advice && (
        <div data-testid="tiered-selection-advice" role="note" aria-label="Selection advice">
          <h4>Selection advice</h4>
          {advice.lines.map((line) => <p key={line}>{line}</p>)}
        </div>
      )}
      <details className="technical-details">
        <summary>The numbers behind this</summary>
        <p data-testid="tiered-pitch-numbers">{report.numbers} They are the same for every club and every season.</p>
        <p data-testid="tiered-pitch-wear">{report.wear}</p>
      </details>
    </section>
  );
}

/** A1: every club's home ground character, on the three-tier Tables screen. */
export function GroundGuide({ pitch }: { pitch: TieredPitchView }) {
  return (
    <section className="career-panel" aria-labelledby="tiered-grounds-heading" data-testid="tiered-ground-guide">
      <h3 id="tiered-grounds-heading">Home grounds</h3>
      <p>Each club plays its home matches at its own ground. Seam and spin help are out of 100, with 50 neutral.</p>
      <div className="table-wrap">
        <table className="data-table">
          <caption>Home ground character of all 24 clubs</caption>
          <thead>
            <tr><th scope="col">Club</th><th scope="col" className="num">Tier</th><th scope="col">Ground</th><th scope="col">Character</th><th scope="col" className="num">Seam</th><th scope="col" className="num">Spin</th></tr>
          </thead>
          <tbody>
            {pitch.grounds.map((g) => {
              const c = groundCharacter(g.seamBp, g.turnBp);
              return (
                <tr key={g.teamId} className={g.isUser ? "managed-fixture" : undefined} data-tendency={c.tendency}>
                  <th scope="row">{g.clubName}{g.isUser ? " (your club)" : ""}</th><td className="num">{g.tierNumber}</td><td>{g.groundName}</td>
                  <td>{c.headline}</td><td className="num">{pitchScore(g.seamBp)}</td><td className="num">{pitchScore(g.turnBp)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

