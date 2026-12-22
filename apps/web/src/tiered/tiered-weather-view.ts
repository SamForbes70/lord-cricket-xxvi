import type { TieredForecastBand } from "@lcxxvi/contracts/tiered";
import { tieredSaveOpening, type TieredCareerSaveState } from "@lcxxvi/persistence/tiered";
import { TIERED_WEATHER_CONFIG_V1 } from "@lcxxvi/data/tiered";
import { tieredForecastChanceBp, tieredNextForecasts, tieredSaveHasWashouts } from "@lcxxvi/simulation/tiered";

/**
 * Plan step 9, stage 9B (docs/pavilion/step9/STAGE9B_WASHOUT_PLAN.md, section 7): the forecast for the page. Worked out
 * in the worker and never saved. A forecast is a fixture id and its public band, nothing more: no draw, seed or outcome
 * leaves the worker. The chances are the config's, the same for every fixture of a band. The fixtures are the public
 * schedule of the next match day in the club's tier. The words are written on the page, in the pitch report's lazy chunk.
 */
export type TieredWeatherView = {
  /** The chance of a wash-out for any fixture, in basis points. */
  washoutBp: number;
  /** The chance of a wash-out once a band is known, in basis points. */
  chanceBp: Record<TieredForecastBand, number>;
  /** The next match day in the club's tier: each fixture's id and band. Empty when no fixture is left. */
  forecasts: { fixtureId: string; band: TieredForecastBand }[];
  /** The same fixtures by name. */
  fixtures: { fixtureId: string; home: string; away: string; isUser: boolean }[];
};

export function tieredWeatherView(saved: TieredCareerSaveState): TieredWeatherView | null {
  if (!tieredSaveHasWashouts(saved)) return null;
  const opening = tieredSaveOpening(saved);
  const names = new Map(opening.lifecycle.activeWorld.teams.map((t) => [t.teamId, t.name]));
  const scheduled = new Map(opening.currentSeason.tiers.flatMap((t) => t.schedule.fixtures).map((f) => [f.fixtureId, f]));
  const chance = (band: TieredForecastBand) => tieredForecastChanceBp(TIERED_WEATHER_CONFIG_V1, band);
  const forecasts = tieredNextForecasts(saved).map(({ fixtureId, band }) => ({ fixtureId, band }));
  return {
    washoutBp: TIERED_WEATHER_CONFIG_V1.washoutBp, chanceBp: { FAIR: chance("FAIR"), UNSETTLED: chance("UNSETTLED"), WET: chance("WET") }, forecasts,
    fixtures: forecasts.map(({ fixtureId }) => {
      const f = scheduled.get(fixtureId)!;
      return {
        fixtureId, home: names.get(f.homeTeamId) ?? f.homeTeamId, away: names.get(f.awayTeamId) ?? f.awayTeamId,
        isUser: f.homeTeamId === opening.controlledTeamId || f.awayTeamId === opening.controlledTeamId,
      };
    }),
  };
}
