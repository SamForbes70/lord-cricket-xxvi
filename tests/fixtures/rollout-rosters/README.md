# Rollout step 5 imported-roster fixtures

Written by `scripts/rollout/roster-fixtures-from-main.ts` on main at `c3371dcca5b25bfab3eedc5361fa7c325273dcd7` (before the imported-roster rollout), and run twice there with byte-identical files:

    npx vitest run --config scripts/rollout/roster-fixtures.vitest.config.ts

| File | What it is |
| --- | --- |
| `roster-t20.lcxxvi` | an imported-roster T20 exhibition (the fictional world with two clubs renamed, staged through the roster checks), started as the match screen starts it and exported after 60 engine commands (`LC_ARCHIVE_V3_ROSTER`, roster set-up V2 on `synthetic-alpha-01`) |
| `roster-odi.lcxxvi` | the same roster in a one-day exhibition, exported after 80 engine commands (`LC_ARCHIVE_V3_ROSTER`) |
| `expected.json` | each export's SHA-256 and what that build produced when it finished the match with the fixture autopilot: revision, last event hash, result and innings |

`tests/unit/rollout-rosters-compat.test.ts` checks them. Do not regenerate them on a later build: they are the record of what main produced.
