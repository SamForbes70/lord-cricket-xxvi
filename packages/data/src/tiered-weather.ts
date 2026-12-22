import { TieredWeatherConfigSchema, type TieredWeatherConfig } from "@lcxxvi/contracts/tiered";

/**
 * Plan step 9, stage 9B (docs/pavilion/step9/STAGE9B_WASHOUT_PLAN.md, sections 3.2 and 7.1): the weather rules of a
 * three-tier career on world state V20, as the owner accepted them (items 171 and 206).
 *
 * The numbers are fictional. Each tier fixture has a 5% chance of a wash-out. The forecast is a second draw read from
 * the column of the outcome, so every band can come before either outcome: about 0.7% of FAIR, 7% of UNSETTLED and 39%
 * of WET fixtures are washed out.
 */
export const TIERED_WEATHER_CONFIG_V1: TieredWeatherConfig = TieredWeatherConfigSchema.parse({
  configVersion: "LC_TIERED_WEATHER_CONFIG_V1",
  drawVersion: "LC_TIERED_WASHOUT_DRAW_V1",
  forecastVersion: "LC_TIERED_WASHOUT_FORECAST_V1",
  washoutBp: 500,
  forecast: [
    { band: "FAIR", ifWashedOutBp: 1000, ifPlayedBp: 7500 },
    { band: "UNSETTLED", ifWashedOutBp: 3000, ifPlayedBp: 2000 },
    { band: "WET", ifWashedOutBp: 6000, ifPlayedBp: 500 },
  ],
});
