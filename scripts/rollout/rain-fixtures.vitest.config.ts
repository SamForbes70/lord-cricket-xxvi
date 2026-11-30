import { defineConfig } from "vitest/config";
// Only for writing tests/fixtures/rollout-rain (see rain-fixtures-from-main.ts). Not part of `npm test`.
export default defineConfig({ test: { include: ["scripts/rollout/rain-fixtures-from-main.ts"], testTimeout: 600_000 } });
