import { defineConfig } from "vitest/config";
// Only for writing tests/fixtures/rollout-rosters (see roster-fixtures-from-main.ts). Not part of `npm test`.
export default defineConfig({ test: { include: ["scripts/rollout/roster-fixtures-from-main.ts"], testTimeout: 600_000 } });
