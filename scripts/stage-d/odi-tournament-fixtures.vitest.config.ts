import { defineConfig } from "vitest/config";
// Only for writing tests/fixtures/odi-tournaments (see odi-tournament-fixtures-from-main.ts). Not part of `npm test`.
export default defineConfig({ test: { include: ["scripts/stage-d/odi-tournament-fixtures-from-main.ts"], testTimeout: 1_200_000 } });
