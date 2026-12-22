import type { TieredWeatherView } from "./tiered-weather-view.js";
import { forecastText, wholePercent } from "./forecast-words.js";

/**
 * Stage 9B: the forecast for the club's next fixture, then each fixture of that match day in its tier. It shows inside
 * the pitch report, but is kept out of that chunk, which exhibitions and the eight-team career load too.
 */
export function Forecast({ weather }: { weather: TieredWeatherView }) {
  const text = (i: number) => forecastText(weather, weather.forecasts[i]!.band);
  const own = weather.fixtures.findIndex((f) => f.isUser);
  return (
    <div data-testid="tiered-forecast">
      <h4>Weather forecast</h4>
      {own >= 0 && <p data-testid="tiered-forecast-own"><strong>{text(own)}.</strong></p>}
      <p>Your tier's next match day:</p>
      <ul data-testid="tiered-forecast-list">
        {weather.fixtures.map((f, i) => <li key={f.fixtureId}>{f.home} v {f.away}. {text(i)}.</li>)}
      </ul>
      <p>Wash-outs are fictional: each fixture has a {wholePercent(weather.washoutBp)}% chance. The forecast is a guide, not a promise.</p>
    </div>
  );
}
