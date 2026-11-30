import { defineConfig } from "vitest/config";
// Only for writing tests/fixtures/rollout-careers (see career-fixtures-from-main.ts). Not part of `npm test`.
export default defineConfig({ test: { include: ["scripts/rollout/career-fixtures-from-main.ts"], testTimeout: 600_000 } });
