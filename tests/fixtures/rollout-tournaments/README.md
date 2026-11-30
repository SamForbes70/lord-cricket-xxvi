# Rollout step 5 tournament fixtures

Written by `scripts/rollout/tournament-fixtures-from-main.ts` on main at `c3371dcca5b25bfab3eedc5361fa7c325273dcd7` (before the tournaments rollout), and run twice there with byte-identical files:

    npx vitest run --config scripts/rollout/tournament-fixtures.vitest.config.ts

There is no file export of a whole tournament: a run, a user tournament, a tour and an auction are IndexedDB rows, and the only file a tournament produces is the single-match export of a fixture the player plays on the match screen. These files are those records as that build wrote them.

| File | What it is |
| --- | --- |
| `stored-rows.json` | IndexedDB `projections` rows exactly as `IndexedDbSaveRepository` writes them (canonical payload and its SHA-256): five `LC_TOURNAMENT_RUN_V1` runs part-way through (the curated Eight Nations Cup after 7 of its 12 group matches, a user T20 round robin with a final after 3, a five-match T20 tour after 2, an auctioned T20 round robin with a final after 2, a three-match one-day series after 1), the three user tournaments, the tour and the auction (`LC_TOURNAMENT_AUCTION_V1`, the player bidding for one team, then the AI) |
| `curated-t20-played-match.lcxxvi` | the Eight Nations Cup's next fixture (match 8) played as the match screen plays it and exported after 120 engine commands (`LC_ARCHIVE_V1`) |
| `tour-t20-played-match.lcxxvi` | the tour's next fixture (match 3) on its generated roster, exported after 90 engine commands (`LC_ARCHIVE_V3_ROSTER`) |
| `expected.json` | what that build produced when it carried each run on to its end: the played matches finished and recorded as the Tournaments screen records them, every other fixture simulated as the tournament worker simulates it; the final results, outcome and the SHA-256 of the stored run |

`tests/unit/rollout-tournaments-compat.test.ts` and `tests/ui/rollout-tournaments.spec.ts` check them; see `docs/decisions/ADR-038-GAMEPLAY-MODEL-TOURNAMENTS.md`. Do not regenerate them on a later build: they are the record of what main produced.
