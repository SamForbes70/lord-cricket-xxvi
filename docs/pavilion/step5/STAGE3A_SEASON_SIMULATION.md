# Plan step 5, stage 3A: tiered season, internationals and call-ups (headless)

Branch `step5/simulation-a`, from `main` at `59e6ec3`. Design: `docs/design/MULTI_TIER_WORLD_AND_INTERNATIONALS.md` (stage 3, part A of section 11), ADR 050, and `docs/decisions/OWNER_DECISIONS_2026-12-07.md`.

This part is headless and in memory only. **No save, export, persisted format, schema, pack or user interface changes.** Money is part B; world state V8, export V9, archive storage and the nationality ledger are part C; the user interface is stage 4.

## What was built

| Area | Files |
| --- | --- |
| Tier schedules | `packages/simulation/src/tiered-season-schedule.ts` |
| International calendar | `packages/simulation/src/tiered-international-calendar.ts` |
| Call-ups and protection | `packages/simulation/src/tiered-call-ups.ts` |
| Club availability, condition and fatigue | `packages/simulation/src/tiered-career-condition.ts` |
| Match simulation, digests and the keep rule | `packages/simulation/src/tiered-match.ts` |
| Tables, statistics and season end | `packages/simulation/src/tiered-tables.ts` |
| Season and three-season drivers | `packages/simulation/src/tiered-season.ts`; `scripts/step5/tiered-season-run.ts` |
| Entry | `packages/simulation/src/tiered.ts` (re-exports the new modules; the package `index.ts` is unchanged, so the web bundle is unchanged) |
| Tests | `tests/unit/tiered-season-components.test.ts` (14 tests), `tests/unit/tiered-season-run.test.ts` (7 tests, one full season) |
| CI weights | `scripts/ci-unit-weights.json` (two new entries) |

1. **Tier schedules.** Each tier is a double round robin on `CIRCLE_REVERSE_VENUES_V1` with its own seed, derived from the season seed and the tier id. All three tiers use the same 14 match days. Fixture ids carry the tier (`fx-<season>-t1-r01-m01`), so they are unique across tiers. Every schedule validates against the stage 2 `LC_T20_TIER_SEASON_SCHEDULE_V1` schema.
2. **International calendar.** There are 8 nations and 2 windows. Each window has four 3-match T20 series (24 matches a season). Squads are named after rounds 4 and 9, and matches are played on days with no club fixture. The calendar validates against `LC_INTERNATIONAL_T20_CALENDAR_V1`.
3. **Call-ups.** A squad is 13 players: the policy V2 eleven plus a spare keeper and a spare bowler. The protection rule leaves every club at least 14 available players, an available keeper and 6 bowling-capable players. Club availability marks called-up players unavailable for rounds 5, 6, 10 and 11. The record validates against `LC_INTERNATIONAL_CALL_UPS_V1`. The existing availability pack is not changed; call-up entries are a separate list.
4. **Simulation** runs on `calibrated-t20-03` with `fixtureAutopilotStepV2`.
   - International matches add fatigue to the players' club condition.
   - International statistics are kept apart from club statistics.
   - For each match that does not keep an archive, a match digest is written at simulation time, using the same rule as `deriveCareerMatchDigest`. For now the keep rule is only a classification.
5. **Season end.** The tool builds a table for each tier and names the tier 1 winner champion. Two clubs go up and two go down at each boundary, with no playoff, and the result gives the tiers for the next season.
6. **Drivers.** `playTieredSeason` plays one season of 192 matches. `playTieredSeasonAsync` does the same but yields between days (the full-season test uses it to stay inside the vitest worker limit). `runTieredSeasonsAsync` runs three seasons and rolls the tiers from each season into the next. Money is not included.

## Measurements

Machine: Linux container, Intel Xeon at 2.30 GHz, 4 logical CPUs, 16 GB memory, Node v22.23.4. Command:

```
node --import tsx scripts/step5/tiered-season-run.ts --seasons 3
```

The run used seed `lcxxvi-step5-stage3a-run-v1`, managed club `team-17`, and source identical to `c113ee5`. It exited 0, and every invariant the driver checks held.

| Season | Wall time (ms) | Budget (ms) | Heap after (MiB) | Club matches | Internationals | Champion |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 86,977 | 150,000 | 69 | 168 | 24 | team-05 |
| 2 | 85,272 | 150,000 | 60 | 168 | 24 | team-05 |
| 3 | 83,716 | 150,000 | 86 | 168 | 24 | team-08 |

An earlier single-season run took 89,864 ms. The same season inside vitest (`tiered-season-run.test.ts`) took about 94 s, and the whole file took about 126 s.

Each season:
- **Call-ups:** 206 (103 a window). Every squad has 13 players except nation-08's, which have 12 (see findings).
- **Availability:** no club had fewer than 14 available players for any fixture. The floor checked is 11.
- **Archives:** 68 matches kept archives (56 in the managed tier and 12 internationals involving the managed club's players). Digests were written for the other 124.

Season 1 movements:
- Tier 1 to 2: team-04 and team-07. Tier 2 to 1: team-15 and team-14.
- Tier 2 to 3: team-13 and team-10. Tier 3 to 2: team-21 and team-17.
- Tier winners: team-05, team-15 and team-21.

### Call-ups per club, each season

The numbers were the same in all three seasons.

| Club | Call-ups | Club | Call-ups | Club | Call-ups |
| --- | --- | --- | --- | --- | --- |
| team-01 | 10 | team-09 | 12 | team-17 | 10 |
| team-02 | 8 | team-10 | 6 | team-18 | 0 |
| team-03 | 12 | team-11 | 8 | team-19 | 12 |
| team-04 | 12 | team-12 | 8 | team-20 | 6 |
| team-05 | 12 | team-13 | 8 | team-21 | 6 |
| team-06 | 12 | team-14 | 10 | team-22 | 2 |
| team-07 | 4 | team-15 | 10 | team-23 | 6 |
| team-08 | 12 | team-16 | 12 | team-24 | 8 |

### Protection hits, each season

There were 51 hits a season, the same in all three seasons.

| Club | Hits |
| --- | --- |
| team-15 | 12 |
| team-05 | 10 |
| team-08 | 6 |
| team-09 | 4 |
| team-16 | 4 |
| team-01, team-03, team-04, team-06, team-07, team-12, team-23 | 2 each |
| team-11 | 1 |

- **By reason:** `MIN_AVAILABLE_PLAYERS` 22, `MIN_BOWLING_CAPABLE` 17, `NO_AVAILABLE_KEEPER` 12.
- **By stage:** choosing the eleven 34, bowler cover 13, keeper cover 4.

## Invariant evidence

| Invariant | Evidence |
| --- | --- |
| The eight-team world is byte-identical | `npm run season:fixtures` and `npm run career:fixtures` pass, and `git status` is clean afterwards. `npm run schemas:check` passes. `git diff --name-only 59e6ec3` lists only the new files above, `tiered.ts` and the CI weights. |
| A new eight-team career's first save is unchanged | A throwaway test (not committed) created a new career through the app's career service on `main` (`59e6ec3`) and on this branch. Both gave revision 0 of `LC_PERSISTENT_WORLD_STATE_V7` with `stateSha256` `0738dd2c…eabf` and canonical state SHA-256 `88048cff…0396`. The portable export is the same length (229,216 bytes) on both. Its SHA-256 changes between two runs on `main` itself, so the export contains a time-dependent field and its hash is not compared. |
| The same seed gives the same season, byte for byte | The full-season test pins the result's SHA-256 at `326409e6…1b53`. A second run of the same input, stopped after day 13, matches the first run's progress record for that day exactly. The three-season run repeated the same call-up and protection counts in each season. |
| No club has fewer than 11 available players | `selectTieredEleven` throws below 11. Both test files and the driver assert that the minimum available for every club fixture is at least 14. |
| Every fixture id is unique | Tested across all three tier schedules and the international calendar, and checked by the driver on every season. |
| Exactly 2 up and 2 down at each boundary | Tested in `seasonEnd`, and checked by the driver on every season (8 movements, next tiers of 8 clubs each). |

## Checks

All checks ran at revision `c113ee5` unless stated otherwise. The report commit adds only this file.

| Check | Command | Result |
| --- | --- | --- |
| Build | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | PASS |
| Typecheck | `npm run typecheck` | PASS |
| Lint and boundaries | `npm run lint` | PASS |
| Full unit suite | `npx vitest run --maxWorkers=2` | PASS, exit 0: 218 files, 2,035 tests, 1,409 s |
| Vectors | `npm run vectors:check` | PASS |
| Schemas | `npm run schemas:check` | PASS |
| World | `npm run world:check` | PASS |
| Tiered world | `npm run world:check:tiers` | PASS |
| Season fixtures | `npm run season:fixtures` | PASS, tree clean afterwards |
| Career fixtures | `npm run career:fixtures` | PASS, tree clean afterwards |
| Bundle budgets | `npm run build && node scripts/bundle-budgets.mjs` | PASS, 71 metrics within budget, without `--update` |
| T20 inventory | `npm run t20:inventory` | FAIL, as on `main`: the same 10 drifted schema files, none added |
| Hosted verify | `gh workflow run verify.yml --ref step5/simulation-a` | See the pull request |

## Deviations

These are the smallest consistent choices where the design is silent. None changes a figure or a rule.

1. **International matches use a roster pack for each window.** The engine plays matches from a roster pack, so each window builds one from the nation teams and the named squads, using the existing staged pack builder. The pack's source id is `international-<game>-w<n>`.
2. **Hosts and pairings.** Series pairings use the circle method over the 8 nations, with step `((season - 1) * 2 + (window - 1)) mod 7`. The host is the circle's home side in odd seasons and the away side in even seasons. Match n of a series is played at the host nation's n-th club ground, in team id order.
3. **Seeds and ids.** A tier's seed is the hash of the schedule version, the season seed and the tier id. Fixture ids carry a tier token (`t1`, `t2`, `t3`). The schedule's `seasonSeedHash` is the hash of the season seed.
4. **Outcome records.** The in-memory outcome records carry the version strings `LC_T20_TIER_OFFSCREEN_FIXTURE_V1` and `LC_T20_INTERNATIONAL_OFFSCREEN_FIXTURE_V1`. They have no schemas because they are never persisted. Their hash fills the completion's `sourceCompletionSha256`.
5. **How protection works.**
   - The nation picks its eleven by policy V2.
   - The first player in that eleven whose call-up would break the club floor is left out, and the eleven is picked again. This repeats until no player breaks the floor.
   - Keeper cover is then chosen by batting score, and bowler cover by bowling score, skipping any player who breaks the floor.
   - Every exclusion is recorded with its reason and stage.
   - A nation that cannot name a legal eleven stops the season with `INTERNATIONAL_SQUAD_BELOW_MINIMUM`. This did not happen.
6. **Naming time.** Squads are named from each player's condition at the end of the naming day.
7. **Table rule.** The boundary rules stop simulation importing projections, so the table rule is copied into simulation. A test checks that it agrees with `seasonTableAfter` in projections.
8. **The three-season run** keeps squads unchanged. It has no lifecycle, economy or nationality ledger. Each season's seed is the hash of the run seed, the world, the season number and the previous season's result hash. Each season starts on the same date a year later.
9. **Training.** All training directives are rest, since no club is managed in part A.
10. **International digests** use the international fixture id.
11. **Manual availability.** No tiered availability pack exists, so the manual availability list is empty.
12. **Statistics.** Player statistics use a simple shape for each player (matches, runs, balls faced, dismissals, wickets, legal balls bowled, runs conceded), held separately for club and international play.
13. **Managed club.** The managed club (`team-17` in the run) only decides which matches keep archives. Every match is played by the computer.
14. **CI weights.** The two new CI weights were measured locally, and the weights file says so.

## Findings for the owner

These are reported for information only. No figure or rule was changed.

1. **Call-ups repeat every time.** Selection depends on skill, and squads do not change in part A, so the same players are called up in every window and every season. Once part C adds the lifecycle and the nationality ledger, this should vary.
2. **Call-ups are uneven.** Clubs lose between 0 and 12 call-ups a season, against the design's estimate of about 4 a club a window. The total of 103 a window matches that estimate, but the spread does not. Strong tier 1 and tier 2 clubs supply most players, and team-18 supplies none.
3. **Nation-08 names 12, not 13.** For one of its two spare places, every remaining candidate would break a club's protection floor, so that place stays empty. The nation still names a legal side (at least 11 players, a keeper and enough bowlers), which the code checks.
4. **Protection hits concentrate in tiers 1 and 2.** team-15 and team-05 account for 22 of the 51 hits.
