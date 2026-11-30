# Rollout step 3 career fixtures

Written by `scripts/rollout/career-fixtures-from-main.ts` on main at `193ec53ffcfe6607dccea2a243a885f11d3a8118` (before the careers rollout), and run twice there with identical `expected.json`:

    npx vitest run --config scripts/rollout/career-fixtures.vitest.config.ts

| File | What it is |
| --- | --- |
| `career-v6-season-start.lcxxvi`, `career-v6-mid-season.lcxxvi` | a world state V6 career (the default new career on that main) exported as `LC_PERSISTENT_WORLD_PORTABLE_V7_WORLD_V6` at season start and after three managed rounds (12 fixtures) |
| `career-v6-mid-season.checkpoint.json.gz` | that career's mid-season checkpoint payload as the IndexedDB repository stores it (`persistentWorldStateV6StoredForm`), gzip-compressed |
| `career-v5-season-start.lcxxvi`, `career-v5-mid-season.lcxxvi` | a world state V5 career, exported as `LC_PERSISTENT_WORLD_PORTABLE_V6_WORLD_V5` at the same points |
| `expected.json` | what that build produced after importing each export and playing one (season start) or two (mid-season) more managed rounds |

`tests/unit/rollout-careers-compat.test.ts` checks them; see `docs/decisions/ADR-037-GAMEPLAY-MODEL-CAREERS.md`. Do not regenerate them on a later build: they are the record of what main produced.
