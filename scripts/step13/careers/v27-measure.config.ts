/** For scripts/step13/careers/v27-measure.ts only: lets the measuring program read how a season is planned, which the game's packages keep to themselves. */
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [{
    name: "measure-reads-the-season-plan",
    transform: (code, id) => (id.endsWith("/simulation/dist/tiered-world-state.js") ? `${code}\nexport { planTieredWorldSeason as measurePlan, pressPlayOf as measurePress };\n` : null),
  }],
});
