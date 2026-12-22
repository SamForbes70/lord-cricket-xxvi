import type { TieredWeatherView } from "../tiered/tiered-weather-view.js";

/** Stage 9B: the forecast's words (docs/pavilion/step9/STAGE9B_WASHOUT_PLAN.md, section 7.1). */
const BAND_NAME = { FAIR: "Fair", UNSETTLED: "Unsettled", WET: "Wet" } as const;
export const wholePercent = (bp: number) => Math.round(bp / 100);

/** A band in words with its chance, from the numbers the worker read from the weather rules. */
export function forecastText(weather: Pick<TieredWeatherView, "chanceBp">, band: keyof typeof BAND_NAME): string {
  const bp = weather.chanceBp[band];
  return `${BAND_NAME[band]}: ${bp < 100 ? "less than a 1%" : `about a ${wholePercent(bp)}%`} chance of no play`;
}
