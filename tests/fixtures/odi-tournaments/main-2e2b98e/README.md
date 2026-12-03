# One-day tournament fixtures written by main at 2e2b98e

Written by `scripts/stage-d/odi-tournament-fixtures-from-main.ts` on main at `2e2b98eff522d05c9d322c91191b9f88e59375e8` (after the one-day exhibition release, ADR 045, and before the one-day tournament rollout, ADR 046), and run twice there with byte-identical files:

    npx vitest run --config scripts/stage-d/odi-tournament-fixtures.vitest.config.ts

As for the T20 fixtures in `tests/fixtures/rollout-tournaments/`, there is no file export of a whole tournament: a run, a user tournament, a tour and an auction are IndexedDB rows, and the only file a tournament produces is the single-match export of a fixture the player plays on the match screen. These files are those records as that build wrote them.

| File | What it is |
| --- | --- |
| `stored-rows.json` | IndexedDB `projections` rows exactly as `IndexedDbSaveRepository` writes them (canonical payload and its SHA-256): three `LC_TOURNAMENT_RUN_V1` one-day runs part-way through (the curated Larchwood v Westmere one-day series after 1 match, a three-match one-day tour after 1, an auctioned one-day round robin with a final after 1), the user tournament, the tour and the auction (`LC_TOURNAMENT_AUCTION_V1`) |
| `curated-odi-played-match.lcxxvi` | the curated series' next fixture (match 2) played as the match screen plays it and exported after 70 engine commands, in the first innings (`LC_ARCHIVE_V1`) |
| `tour-odi-played-match.lcxxvi` | the tour's next fixture (match 2) on its generated roster, exported after 70 engine commands, in the first innings (`LC_ARCHIVE_V3_ROSTER`, an `LC_ODI_ROSTER_SETUP_V2` match) |
| `expected.json` | what that build produced when it carried each run on to its end: the played matches finished and recorded as the Tournaments screen records them, every other fixture simulated as the tournament worker simulates it (fixture autopilot V1, synthetic-alpha-01); the final results, outcome and the SHA-256 of the stored run |

`tests/unit/rollout-odi-tournaments-compat.test.ts` checks them; see `docs/decisions/ADR-046-GAMEPLAY-MODEL-ONE-DAY-TOURNAMENTS.md`. Do not regenerate them on a later build: they are the record of what main produced.
