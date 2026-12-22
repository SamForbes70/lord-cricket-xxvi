import { groundCharacter, groundReport, livePitchReport, pitchScore, pitchSelectionAdvice } from "@lcxxvi/projections";
import type { View } from "./protocol.js";
import type { TieredPitchView } from "../tiered/tiered-pitch-view.js";
import type { TieredWeatherView } from "../tiered/tiered-weather-view.js";
import { forecastText, wholePercent } from "./forecast-words.js";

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
      <summary>Pitch wear: {pitch.wearPoints} {pitch.wearPoints === 1 ? "point" : "points"} · seam {pitchScore(pitch.seamBp)} · spin {pitchScore(pitch.turnBp)}</summary>
      {report.lines.map((line) => <p key={line}>{line}</p>)}
    </details>
  );
}

/** Stage 9B: the forecast for the club's next fixture, then each other fixture of that match day in its tier. */
function Forecast({ weather }: { weather: TieredWeatherView }) {
  const bandOf = new Map(weather.forecasts.map((f) => [f.fixtureId, f.band]));
  const own = weather.fixtures.find((f) => f.isUser);
  return (
    <div data-testid="tiered-forecast">
      <h4>Weather forecast</h4>
      {own && <p data-testid="tiered-forecast-own"><strong>{forecastText(weather, bandOf.get(own.fixtureId)!)}.</strong></p>}
      <p>Your tier's next match day:</p>
      <ul data-testid="tiered-forecast-list">
        {weather.fixtures.map((f) => <li key={f.fixtureId}>{f.home} v {f.away}. {forecastText(weather, bandOf.get(f.fixtureId)!)}.</li>)}
      </ul>
      <p>Wash-outs are fictional: each fixture has a {wholePercent(weather.washoutBp)}% chance. The forecast is a guide, not a promise.</p>
    </div>
  );
}

/** Stage 9B (item 206, Q9): the offer to add wash-outs to a career saved before them. */
export function WeatherOffer({ busy, add }: { busy: boolean; add: () => void }) {
  return (
    <p data-testid="tiered-weather-offer">Add wash-outs. Each club fixture has a fictional 5% chance of being abandoned without a ball: no result, 1 point each. A forecast shows before each match day. Nothing else in the career changes. This cannot be undone.{" "}
      <button type="button" disabled={busy} data-testid="tiered-add-weather" onClick={add}>Add wash-outs</button>
    </p>
  );
}

/** A1 and C1: the three-tier career's pitch report for the next fixture, with selection advice for the user's XI. */
export function NextPitch({ pitch, weather, xi, unavailable }: { pitch: TieredPitchView; weather: TieredWeatherView | null; xi: readonly string[] | null; unavailable: readonly string[] }) {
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
      <p data-testid="tiered-pitch-numbers">{report.numbers} {report.overallText}</p>
      <p data-testid="tiered-pitch-wear">{report.wear}</p>
      {weather && weather.forecasts.length > 0 && <Forecast weather={weather} />}
      {advice && (
        <div data-testid="tiered-selection-advice" role="note" aria-label="Selection advice">
          <h4>Selection advice</h4>
          {advice.lines.map((line) => <p key={line}>{line}</p>)}
        </div>
      )}
      <p>50 is neutral; higher numbers give bowlers more help. Ground numbers are the same for every club and every season.</p>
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

