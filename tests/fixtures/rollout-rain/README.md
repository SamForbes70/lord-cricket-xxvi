# Rollout step 5 rain fixtures

Written by `scripts/rollout/rain-fixtures-from-main.ts` on main at `c3371dcca5b25bfab3eedc5361fa7c325273dcd7` (before the rain rollout), and run twice there with byte-identical files:

    npx vitest run --config scripts/rollout/rain-fixtures.vitest.config.ts

A rain or player-review exhibition is stored only as an IndexedDB row (`projections` store, scope `RAIN_MATCHES_V1`); there is no file export. These files are those rows as that build wrote them.

| File | What it is |
| --- | --- |
| `stored-rows.json` | four matches part-way through their second innings, stored as the rain screen stores them (canonical payload and its SHA-256): a T20 with rain (`LC_RAIN_MATCH_RECORD_V1`; one stoppage already applied, a second still to come), a T20 with rain and player reviews and a T20 with player reviews only (`LC_EXTRA_RULES_RECORD_V1`), and a one-day match with rain (`LC_RAIN_MATCH_RECORD_V1`; one stoppage applied, one to come) |
| `expected.json` | what that build produced when it carried each on to the end with both sides on the automatic captain ("Simulate to the end"): the final record's command count and state hash, result, stoppages, innings, review log and the stored row's SHA-256 |

`tests/unit/rollout-rain-compat.test.ts` and `tests/ui/rollout-rain.spec.ts` check them. Do not regenerate them on a later build: they are the record of what main produced.
