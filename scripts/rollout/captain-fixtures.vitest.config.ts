import { defineConfig } from "vitest/config";
// Only for writing tests/fixtures/captain-careers (see captain-fixtures-from-main.ts). Not part of `npm test`.
export default defineConfig({ test: { include: ["scripts/rollout/captain-fixtures-from-main.ts"], testTimeout: 600_000 } });
