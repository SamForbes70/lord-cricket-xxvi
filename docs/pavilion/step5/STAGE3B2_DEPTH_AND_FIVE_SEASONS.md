# Plan step 5, stage 3B part 2: nation depth, free-agent pick order and the five-season run (headless)

Branch `step5/simulation-b2`, from `main` at `2c93f71`. Inputs: the stage 3B report (`docs/pavilion/step5/STAGE3B_ECONOMY_AND_LIFECYCLE.md`), the design (`docs/design/MULTI_TIER_WORLD_AND_INTERNATIONALS.md`, sections 6, 11 and 13), ADR 050, `docs/pavilion/step5/STAGE3A_SEASON_SIMULATION.md` and the owner's fourth answer of 9 December (`docs/decisions/OWNER_DECISIONS_2026-12-07.md`, items 25 and 26).

The work is headless and in memory. Nothing new is saved, exported or shown in the user interface. All new code is on the `./tiered` entries. No schema, pack, money figure or eight-team rule changed.

**Headline: all three seeds now complete five seasons.** Stage 3B stopped in season 2 on every seed with `INTERNATIONAL_SQUAD_BELOW_MINIMUM`. With the owner's layered fix and pick order, the pinned seed `lcxxvi-step5-stage3b-run-v1` and seeds `-v2` and `-v3` each played 5 seasons and 5 rollovers with every driver invariant holding. Every season and rollover took under 93 s against the 150,000 ms budget. Nation pools stayed between 54 and 69 players.

## What was built

| Area | Files |
| --- | --- |
| Free agents to 20, weakest club first | `packages/simulation/src/tiered-economy.ts` (`TIERED_FREE_AGENT_SIGNING_TARGET`, `tieredFreeAgentPickOrder`, a new `finalTables` input to `advanceTieredCareerAtRollover`) |
| Fuller call-up search, short squads | `packages/simulation/src/tiered-call-ups.ts` (`FULLER_SEARCH_ELEVEN_LIMIT`; an optional `fullerSearch` note on a squad) |
| Nationality lean | `packages/simulation/src/tiered-nationality.ts` (`NATION_POOL_TARGET`, `leanedPlayerNation`, `nationPoolCounts`; an optional `poolCounts` for `appendNationalityEntries`) |
| Career driver | `packages/simulation/src/tiered-career.ts` (passes the final tables and the pool counts) |
| Five-season script | `scripts/step5/tiered-career-run.ts` (reports nation pools, short squads, searches, call-ups by nation, protection hits by club, cash by club and each club's tier history; summary version `LC_STEP5_STAGE3B_TIERED_CAREER_RUN_V2`) |
| Tests | `tests/unit/tiered-depth.test.ts` (11 tests, new); `tests/unit/tiered-economy.test.ts` (passes the final tables) |
| CI weights | `scripts/ci-unit-weights.json` (one entry, 5 s, measured locally) |
| Decisions | `docs/decisions/OWNER_DECISIONS_2026-12-07.md`, "Fourth answer, 9 December" |

1. **Layer 1: free agents to 20.** In the 24-club rollover, computer clubs sign free agents while they have fewer than 20 players (stage 3B used the eight-team 19). The eight-team season close is untouched and keeps 19.
2. **Pick order.** Clubs take their squad turns at the rollover weakest first: tier 3 from last place up, then tier 2, then tier 1, so the tier 1 champion picks last. The order follows the final tables just finished. The squads are then put back in team id order.
3. **Layer 2: the fuller search.** The stage 3A pass-over rule runs first. If it names a legal eleven, that eleven is kept, so a season it can name keeps its bytes. If it fails, a breadth-first search runs over sets of left-out players, fewest first. When an eleven breaks a club's floor, the search branches on each member of the conflict: the violating player and the earlier players of the same club in that eleven. A legal squad cannot hold the whole conflict, so the search finds a legal eleven whenever one exists.
4. **Layer 3: the nationality lean.** A created player keeps the nation the design gives it (academy club's home nation, or the seeded draw) unless that nation already has 60 or more players while another nation has fewer. Then it takes a seeded draw among the nations below 60, weighted by how many players each is short.
5. **Layer 4: short squads, and the stop below 11.** The keeper and bowler covers stay optional, so a squad can be 11, 12 or 13. A nation with no legal eleven stops the season with a clear error: `INTERNATIONAL_SQUAD_BELOW_MINIMUM:<nation>:window-<n>: no legal eleven under club protection (fuller search tried <k> elevens)`. No forfeit rule was added.

## Five-season evidence

Machine: Linux container, Intel Xeon at 2.30 GHz, 4 logical CPUs, 16 GB memory, Node v22.23.4. Command, for each seed:

```
node --import tsx scripts/step5/tiered-career-run.ts --seasons 5 --seed <seed> [--output <summary.json>] [--final-world <world.json>]
```

The managed club was `team-17`, starting on 2027-03-01. The runs did not have the machine to themselves: each shared it with another run or the unit suite (two workers), so the times are upper estimates. The pinned seed ran twice (at `ed653c4` and at `cd352cf`); both runs gave the same five `careerSeasonSha256` values and the same final world (SHA-256 of the file `554c5ec5…a05b4`). Seed `-v2` ran at `ed653c4`; seeds `-v1` (the second run) and `-v3` ran at `cd352cf`. The two revisions differ only in a code comment and the CI weights file.

| Seed | Exit | Seasons | Driver failures | `runSha256` | Season 1 `resultSha256` |
| --- | --- | --- | --- | --- | --- |
| `lcxxvi-step5-stage3b-run-v1` (pinned) | 0 | 5 | 0 | `6fe617ca…eb5df0` | `3540aba6…70d998` |
| `lcxxvi-step5-stage3b-run-v2` | 0 | 5 | 0 | `6b200646…f9e359` | `811f0f07…7ed91f` |
| `lcxxvi-step5-stage3b-run-v3` | 0 | 5 | 0 | `e362cf75…4d892a` | `f973218e…37691c` |

### Time and heap against the 150,000 ms budget

Season is the 192 matches; rollover is money, the lifecycle and the season-close steps for 24 clubs. Heap is the driver's `heapUsed` after the season, with every finished season held in memory.

| Season | v1 season + rollover (ms) | v1 heap (MiB) | v2 season + rollover (ms) | v2 heap | v3 season + rollover (ms) | v3 heap |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 76,392 + 1,779 = 78,171 | 217 | 90,026 + 1,987 = 92,013 | 138 | 84,630 + 2,052 = 86,682 | 206 |
| 2 | 81,156 + 1,903 = 83,059 | 226 | 89,878 + 2,069 = 91,947 | 188 | 84,120 + 2,144 = 86,264 | 233 |
| 3 | 83,636 + 2,014 = 85,650 | 258 | 87,016 + 2,087 = 89,103 | 147 | 83,233 + 2,487 = 85,720 | 257 |
| 4 | 84,101 + 2,383 = 86,484 | 277 | 89,539 + 2,487 = 92,026 | 330 | 88,033 + 2,333 = 90,366 | 266 |
| 5 | 85,963 + 2,369 = 88,332 | 284 | 88,585 + 2,867 = 91,452 | 332 | 81,445 + 2,224 = 83,669 | 283 |

Every season is within budget; the slowest is 92,026 ms, 61% of it. The rollover grows from about 1.8 s to 2.9 s over five seasons. The fuller search added no visible time.

### Title winners and concentration

| Season | v1: tier 1, 2, 3 | v2: tier 1, 2, 3 | v3: tier 1, 2, 3 |
| --- | --- | --- | --- |
| 1 | team-05, team-12, team-21 | team-01, team-16, team-21 | team-01, team-16, team-21 |
| 2 | team-05, team-21, team-19 | team-01, team-14, team-19 | team-05, team-14, team-23 |
| 3 | team-05, team-17, team-18 | team-05, team-23, team-18 | team-05, team-19, team-22 |
| 4 | team-05, team-13, team-22 | team-01, team-18, team-22 | team-01, team-22, team-04 |
| 5 | team-03, team-23, team-07 | team-05, team-17, team-07 | team-19, team-04, team-18 |

- **Tier 1 is concentrated.** On the pinned seed team-05 won four titles in a row; two clubs shared all five on v2 (team-01 three, team-05 two), and on v3 team-01 and team-05 won two each before team-19 won season 5.
- **Tiers 2 and 3 never repeat a winner** within a tier, on any seed: 5 different winners each time. Several tier 3 winners went on to win tier 2 the next season: team-21 on v1, team-18 on v2, team-22 and team-04 on v3.

### Cash by tier and the repeat champion

Cash after each rollover, grouped by the tier the club played in that season (thousands; total for the tier, then the largest balance):

| Season | v1 tier 1 | v1 tier 2 | v1 tier 3 | v2 tier 1 | v2 tier 2 | v2 tier 3 | v3 tier 1 | v3 tier 2 | v3 tier 3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 4,325; 2,375 | 6,876; 3,875 | 4,950; 3,975 | 4,325; 2,375 | 6,876; 3,875 | 4,950; 3,975 | 4,325; 2,375 | 6,876; 3,875 | 4,950; 3,975 |
| 2 | 10,825; 4,850 | 12,726; 7,850 | 6,202; 3,975 | 10,825; 4,850 | 12,201; 3,875 | 6,202; 3,975 | 9,575; 3,250 | 13,251; 4,850 | 6,202; 3,975 |
| 3 | 17,175; 7,225 | 17,126; 4,850 | 7,992; 3,975 | 11,950; 4,125 | 20,426; 5,913 | 7,555; 3,975 | 18,550; 4,750 | 13,701; 4,850 | 8,530; 3,975 |
| 4 | 27,125; 9,500 | 18,552; 5,476 | 8,530; 3,975 | 21,000; 6,500 | 15,576; 7,850 | 12,855; 5,476 | 24,250; 4,225 | 16,426; 7,850 | 10,829; 6,013 |
| 5 | 26,751; 8,875 | 20,751; 9,263 | 17,208; 5,139 | 29,175; 7,475 | 15,751; 4,850 | 14,208; 5,139 | 32,225; 7,225 | 16,890; 9,888 | 12,243; 4,851 |

Clubs holding cash after season 5: 19 (v1), 21 (v2), 19 (v3) of 24. No balance went below 0.

**Repeat champions (owner decision N6).** Balance after each rollover, in thousands:

| Club (seed) | Titles | After s1 | s2 | s3 | s4 | s5 |
| --- | --- | --- | --- | --- | --- | --- |
| team-05 (v1) | tier 1 in seasons 1 to 4 | 2,375 | 4,750 | 7,125 | 9,500 | 8,875 |
| team-01 (v2) | tier 1 in seasons 1, 2, 4 | 2,375 | 4,750 | 4,125 | 6,500 | 7,475 |
| team-21 (v1) | tier 3 in 1, tier 2 in 2 (then tier 1) | 3,975 | 7,850 | 7,225 | 8,200 | 9,263 |
| team-04 (v3) | tier 3 in 4, tier 2 in 5 | 0 | 975 | 2,038 | 6,013 | 9,888 |

- A repeat tier 1 champion gains exactly 2,375k a title season (3,000k bonus less the 625k top-up), as the design estimated. A season without a title costs it 625k.
- The largest balance after five seasons is 9,888k (team-04 on v3), a club that climbed from tier 3 to tier 1 in two seasons.

### Promotions, relegations and stuck clubs

Movements by season (up to tier 1; down to tier 2; up to tier 2; down to tier 3):

| Season | v1 | v2 | v3 |
| --- | --- | --- | --- |
| 1 | 12, 15; 07, 02; 21, 23; 10, 13 | 16, 15; 02, 07; 21, 23; 13, 10 | 16, 15; 07, 02; 21, 24; 11, 10 |
| 2 | 21, 14; 06, 12; 19, 17; 07, 16 | 14, 09; 03, 16; 19, 24; 11, 07 | 14, 21; 08, 04; 23, 19; 24, 07 |
| 3 | 17, 19; 14, 08; 18, 13; 11, 06 | 23, 19; 08, 06; 18, 17; 02, 16 | 19, 23; 06, 16; 22, 17; 02, 04 |
| 4 | 13, 09; 21, 15; 22, 20; 12, 18 | 18, 24; 09, 15; 22, 20; 08, 12 | 22, 13; 15, 03; 04, 24; 08, 16 |
| 5 | 23, 22; 09, 17; 07, 16; 21, 02 | 17, 22; 04, 01; 07, 11; 06, 20 | 04, 24; 14, 21; 18, 10; 15, 09 |

(Club numbers are `team-NN`.)

- **Never moved in six seasons of tiers (seasons 1 to 6):** v1: team-01, team-03, team-04, team-05 (all tier 1) and team-24 (tier 3); v2: team-05 (tier 1); v3: team-01, team-05 (tier 1), team-12 (tier 2) and team-20 (tier 3).
- **Bounced straight back** (up then down, or down then up, the next season): v1: team-09, team-12, team-14, team-18; v2: team-16, team-20; v3: team-04, team-24. No club bounced twice.
- **Climbers:** clubs that went from tier 3 to tier 1 in consecutive seasons: team-19 and team-22 on all three seeds; team-13 and team-17 on v1; team-18 on v2; team-23 and team-04 (after falling from tier 1) on v3.
- **Sinkers:** the original tier 1 clubs team-02 and team-07 reached tier 3 on every seed (team-02 on v1 only for season 6), team-06 on v1 and v2, and team-08 on v2 and v3. team-16, which started in tier 2, reached tier 3 on every seed.

### Call-ups, protection, short squads and the fuller search

| Seed | Call-ups in 5 seasons | Protection hits | Short squads named | Fuller searches |
| --- | --- | --- | --- | --- |
| v1 | 1,037 | 248 | 3 (12 players each) | 0 |
| v2 | 1,036 | 250 | 4 (12 each) | 2 (season 2, nation-08, both windows; 1,099 elevens tried each) |
| v3 | 1,034 | 289 | 6 (12 each) | 0 |

By season:

| Season | v1 call-ups, hits, short | v2 call-ups, hits, short | v3 call-ups, hits, short |
| --- | --- | --- | --- |
| 1 | 206, 51, nation-08 w1 and w2 | 206, 52, nation-08 w1 and w2 | 206, 51, nation-08 w1 and w2 |
| 2 | 207, 101, nation-07 w2 | 206, 72, nation-08 w1 and w2 (search) | 204, 108, nation-06 and nation-08, both windows |
| 3 | 208, 34, none | 208, 50, none | 208, 34, none |
| 4 | 208, 22, none | 208, 34, none | 208, 56, none |
| 5 | 208, 40, none | 208, 42, none | 208, 40, none |

- **No squad of 11** was needed, and no nation failed to name a legal eleven. Every short squad was 12 players (one cover missing).
- **The fuller search was needed twice in 30 seasons of windows** (10 window namings a seed x 8 nations x 3 seeds is 240 nation squads): v2, season 2, nation-08. The pass-over rule failed there, as it did in stage 3B, and the search found a legal eleven after 1,099 elevens. On the pinned seed, layers 1 and 3 alone kept the pass-over rule working.
- **Season 2 is the tight season** on every seed (72 to 108 hits, mostly `MIN_BOWLING_CAPABLE`), after the first rollover's large turnover (108 to 114 retirements). Hits fall to 22 to 56 from season 3.
- **Call-ups per nation** over five seasons: 130 for every nation except where a short squad was named (nation-08: 128, 126, 126; nation-07: 129 on v1; nation-06: 128 on v3).

Call-ups per club over five seasons, with protection hits in brackets:

| Club | v1 | v2 | v3 | Club | v1 | v2 | v3 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| team-01 | 50 (4) | 42 (12) | 56 (8) | team-13 | 34 (17) | 32 (2) | 44 (16) |
| team-02 | 28 (2) | 26 (2) | 44 (0) | team-14 | 48 (6) | 52 (6) | 52 (16) |
| team-03 | 38 (12) | 44 (6) | 42 (8) | team-15 | 46 (21) | 46 (24) | 30 (20) |
| team-04 | 58 (10) | 58 (10) | 56 (20) | team-16 | 58 (11) | 50 (8) | 32 (16) |
| team-05 | 42 (46) | 54 (24) | 58 (30) | team-17 | 48 (14) | 40 (28) | 56 (18) |
| team-06 | 56 (10) | 56 (12) | 58 (20) | team-18 | 36 (0) | 46 (22) | 28 (0) |
| team-07 | 34 (12) | 26 (2) | 46 (8) | team-19 | 52 (20) | 60 (22) | 44 (18) |
| team-08 | 42 (16) | 56 (14) | 48 (16) | team-20 | 42 (0) | 50 (6) | 36 (0) |
| team-09 | 46 (10) | 42 (4) | 54 (10) | team-21 | 26 (2) | 26 (2) | 30 (6) |
| team-10 | 46 (10) | 50 (16) | 48 (6) | team-22 | 42 (2) | 28 (0) | 30 (14) |
| team-11 | 48 (1) | 38 (2) | 20 (1) | team-23 | 38 (10) | 30 (18) | 50 (16) |
| team-12 | 34 (10) | 44 (4) | 28 (10) | team-24 | 45 (2) | 40 (4) | 44 (12) |

The spread per club per season narrowed from 0 to 12 in season 1 (stage 3A's finding) to 2 to 12 or 4 to 12 later, because the lifecycle changes squads. team-05, the repeat champion on v1, took 46 protection hits.

### Nation pools (do they stay near 60?)

Club players by nation at the start of each season (pack nationality, then the ledger):

| Seed, season | 01 | 02 | 03 | 04 | 05 | 06 | 07 | 08 | Range |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| all, 1 | 60 | 60 | 60 | 60 | 60 | 60 | 60 | 60 | 60 |
| v1, 2 | 57 | 61 | 69 | 63 | 60 | 54 | 55 | 61 | 54 to 69 |
| v1, 3 | 58 | 54 | 68 | 63 | 55 | 61 | 61 | 60 | 54 to 68 |
| v1, 4 | 60 | 58 | 62 | 64 | 55 | 59 | 65 | 57 | 55 to 65 |
| v1, 5 | 60 | 62 | 60 | 61 | 62 | 58 | 63 | 54 | 54 to 63 |
| v1, after 5 | 58 | 66 | 55 | 60 | 62 | 62 | 55 | 60 | 55 to 66 |
| v2, 2 | 55 | 59 | 64 | 60 | 63 | 62 | 59 | 58 | 55 to 64 |
| v2, 3 | 58 | 59 | 67 | 58 | 56 | 63 | 58 | 61 | 56 to 67 |
| v2, 4 | 57 | 60 | 65 | 55 | 60 | 62 | 60 | 61 | 55 to 65 |
| v2, 5 | 62 | 60 | 60 | 59 | 62 | 61 | 59 | 57 | 57 to 62 |
| v2, after 5 | 62 | 59 | 57 | 61 | 61 | 59 | 59 | 62 | 57 to 62 |
| v3, 2 | 62 | 60 | 67 | 63 | 55 | 55 | 60 | 58 | 55 to 67 |
| v3, 3 | 63 | 54 | 67 | 57 | 60 | 63 | 57 | 59 | 54 to 67 |
| v3, 4 | 62 | 57 | 61 | 60 | 57 | 63 | 61 | 59 | 57 to 63 |
| v3, 5 | 60 | 62 | 57 | 59 | 59 | 63 | 61 | 59 | 57 to 63 |
| v3, after 5 | 56 | 61 | 64 | 57 | 59 | 63 | 62 | 56 | 56 to 64 |

- Stage 3B's pinned run had nation-07 at 51 after the first rollover. Here no nation fell below 54, and by season 5 every pool on every seed is within 54 to 63.
- The first rollover's spread (54 to 69) comes mostly from retirements; the lean acts on players created at that rollover, and a youth prospect joins a squad only at the next rollover. The spread narrows from season 3.

### Free agents and squads at each rollover

| Rollover after season | v1 pool, generated, signed | v2 pool, generated, signed | v3 pool, generated, signed |
| --- | --- | --- | --- |
| 1 | 48, 24, 91 | 48, 25, 91 | 48, 27, 90 |
| 2 | 48, 23, 51 | 48, 21, 57 | 48, 21, 52 |
| 3 | 48, 7, 54 | 48, 11, 58 | 48, 10, 53 |
| 4 | 48, 19, 59 | 48, 18, 52 | 48, 14, 54 |
| 5 | 48, 11, 62 | 48, 14, 64 | 48, 15, 57 |

- The pool ends every rollover at its lower bound of 48, and between 7 and 27 free agents are generated each time to refill it (stage 3B: 48 with none generated).
- Every squad was 20 after rollovers 1 to 4 on every seed. After rollover 5, team-10 and team-24 had 19 (v1) and team-20 had 18 (v3); all others 20. No minimum-floor rookie was signed.

### Tier strength: the round robin on the pinned seed's world after season 5

Command: `node --import tsx scripts/step5/tier-gradient-round-robin.ts --world <world after season 5>`, on the world written by the driver's `--final-world` (not committed; canonical SHA-256 `ac25c1fe…cf9e53`). The tiers are those of season 6.

| Pairing | Stage 2 (start world) | 3B (after season 1) | After season 5: wins, ties | Per 100 decided | 95% interval |
| --- | --- | --- | --- | --- | --- |
| Tier 1 v tier 2 | 60.6 | 71.9 | 85 to 41, 2 ties | 67.5 | 58.9 to 75.0 |
| Tier 1 v tier 3 | 64.1 | 74.2 | 84 to 42, 2 ties | 66.7 | 58.1 to 74.3 |
| Tier 2 v tier 3 | 52.4 | 53.5 | 80 to 47, 1 tie | 63.0 | 54.3 to 70.9 |

The descriptive strength index (the driver's mean of each club's policy V2 eleven) at the start of season 5 on the pinned seed was 66.4 (tier 1), 64.8 (tier 2) and 65.1 (tier 3).

## Invariant evidence

| Invariant | Evidence |
| --- | --- |
| The eight-team world is byte-identical | `npm run season:fixtures`, `npm run career:fixtures` and `npm run schemas:check` pass, with a clean tree afterwards. No eight-team file changed (`git diff --name-only origin/main` lists only the files above). A new test runs the eight-team season close (`advanceLifecycleAndEconomyAtSeasonClose`) and checks that clubs that sign free agents stop at 19. |
| Stage 3A's pinned season is unchanged | `npx vitest run tests/unit/tiered-season-run.test.ts`: 7 tests pass, including the pinned `resultSha256` `326409e6…1b53`. The pass-over result is kept wherever it is legal, and the search note is added to a squad only when the search ran. |
| The same seed gives the same seasons | Two runs of the pinned seed gave the same five `careerSeasonSha256` values (`c3e4f917…`, `cd3c1dd6…`, `0f62d024…`, `d57cb8b7…`, `15d87f43…`) and byte-identical final worlds. Unit tests repeat the lean draws, the ledger, and the constructed call-up case byte for byte. |
| Every nation names a legal squad every window | All 240 namings on the three seeds: at least 11 with a keeper and five bowling-capable players (asserted in `nameWindowSquads`); every club keeps 14 available, a keeper and 6 bowling-capable players. |
| No cash balance below 0; no club overspent; ledgers verify | Checked by the driver on fresh copies before and after every rollover, on all three seeds: 0 failures. |
| The economy constant is unchanged | Canonical hash `8c3dda70…fb94b`, asserted by the test and every season by the driver and the career. `packages/data` is unchanged. |
| Every active player has a nationality | Asserted before each season and after each rollover. |

## Checks

Revisions: the code at `cd352cf`; the report commit adds only this file.

| Check | Command | Result |
| --- | --- | --- |
| Build | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | PASS, exit 0 |
| Typecheck | `npm run typecheck` | PASS, exit 0 |
| Lint and boundaries | `npm run lint` | PASS, exit 0 |
| New tests alone | `npx vitest run tests/unit/tiered-depth.test.ts` | PASS, 11 tests, about 6 s |
| Stage 3A pinned season | `npx vitest run tests/unit/tiered-season-run.test.ts` | PASS, 7 tests, pinned hash unchanged |
| Full unit suite | `npx vitest run --maxWorkers=2` | PASS, exit 0: 220 files, 2,058 tests, 1,392 s |
| Vectors | `npm run vectors:check` | PASS |
| Schemas | `npm run schemas:check` | PASS |
| World | `npm run world:check` | PASS |
| Tiered world | `npm run world:check:tiers` | PASS |
| Season fixtures | `npm run season:fixtures` | PASS, tree clean afterwards |
| Career fixtures | `npm run career:fixtures` | PASS, tree clean afterwards |
| Bundle budgets | `npm run build && node scripts/bundle-budgets.mjs` | PASS, 71 metrics within budget, without `--update` |
| T20 inventory | `npm run t20:inventory` | FAIL, as on `main`: a file-by-file check finds the same 10 drifted schema files; none of this branch's files is in the inventory |
| Five-season run, pinned seed | `node --import tsx scripts/step5/tiered-career-run.ts --seasons 5` | PASS, exit 0, 5 seasons |
| Five-season run, seed 2 | `... --seasons 5 --seed lcxxvi-step5-stage3b-run-v2` | PASS, exit 0, 5 seasons |
| Five-season run, seed 3 | `... --seasons 5 --seed lcxxvi-step5-stage3b-run-v3` | PASS, exit 0, 5 seasons |
| Round robin after season 5 | `node --import tsx scripts/step5/tier-gradient-round-robin.ts --world <world>` | PASS, exit 0, 384 matches |
| Hosted `pr-gate` | on `94d24fe` | PASS: run 48308340934 |
| Hosted full suite | `gh workflow run verify.yml --ref step5/simulation-b2`, on `94d24fe` | PASS after one re-run of one job: run 48308331589. First attempt: `pass07a`, Windows core and Windows Firefox passed; Windows Chromium (job 148318524215) failed one test. Re-run of that job only (job 148381961233) passed, and so did `windows-browser-acceptance` (job 148434605349). See "The Windows Chromium failure" below. |

### The Windows Chromium failure

On the first attempt of run 48308331589, `tests/m6g/settings-scale.spec.ts:3` ("115 percent career text persists across navigation and roster careers") timed out at 120 s waiting for the Aster Harbour career button. The other 185 match-ui tests and 11 career tests passed. It was judged not to be this branch's, and that one job was re-run once, as the reviewer agreed:

1. **The web build is byte-identical to `main`.** `npm run build` on `main` at `2c93f71` and on this branch at `cd352cf` (later commits are docs only), each in a clean worktree, gave the same SHA-256 for all 30 files under `apps/web/dist`. The career suite serves that build (`scripts/ui-preview-server.mjs`). The branch changes no web or user-interface file.
2. **Hosted Windows Chromium is intermittently red elsewhere.** Of the last 60 completed `verify.yml` runs, 9 had a failed or cancelled Chromium leg, including `main` runs 48208186728, 47990736796, 47807662110, 47501267844 and 47472926008 (mostly `tests/ui/directives-bowling-line-yorkers.spec.ts`, once `net::ERR_CONNECTION_FAILED` in `tests/ui/career-copy.spec.ts`). This spec was not among them, so it has not been shown to fail on `main` before.

The re-run (job 148381961233) passed. The test was not skipped or changed. The evidence is also in a comment on the pull request.

## Deviations

The smallest consistent choices where the owner's decision or the design is silent. None changes a money figure, the protection rule or the economy constant.

1. **Where the 20 lives.** `TIERED_FREE_AGENT_SIGNING_TARGET` is a constant in the tiered rollover, not a field of the economy constant, so the constant's hash does not move.
2. **What the pick order covers.** Each club's whole squad turn follows it: youth contracts, free-agent signings and the squad floor. Renewals stay in team id order, since each club renews on its own budget and nothing is shared. Contract ids are numbered in the new order.
3. **Which tables.** The pick order uses the tiers the clubs played in that season, before promotion and relegation, in table order. The rollover now takes these tables (`finalTables`) and refuses tables that do not match the season's tiers and winners.
4. **The search method.** Breadth first over sets of left-out players, fewest first; children in the order of the conflict (earlier players of the club in the eleven, then the violator); a set reached twice is tried once. It runs only when the pass-over rule fails. It stops with `INTERNATIONAL_SQUAD_SEARCH_LIMIT` after 20,000 elevens; the most it needed was 1,099.
5. **Protection hits on the search path.** The hits recorded are the left-out players of the eleven the search accepted, each with the violator's reason. The pass-over rule's hits from its failed attempt are not recorded.
6. **Covers after a search** skip the players left out at the eleven stage, as stage 3A's covers do.
7. **The minimum squad** is a legal eleven: policy V2's eleven (a keeper and at least five non-keeper bowling-capable players) under protection. Below that the season stops with the error above; no forfeit or cancelled series.
8. **Search note.** A squad named by the search carries `fullerSearch: { elevensTried }`. It is an in-memory field on a type that is not persisted, and it is absent otherwise, so stage 3A's pinned season keeps its bytes.
9. **The lean's rule.** The design's nation is kept unless it has 60 or more while some nation has fewer than 60; then a seeded draw among the nations below 60, weighted by the shortfall (stage `nationality-lean`, one draw addressed by the player id). Counts are club players with a known nation after the rollover, plus each created player as it is given a nation, in player id order. The lean applies to every created player: youth prospects, emergency youth, generated free agents and minimum-floor rookies. At career start every pool is 60, so the first ledger is unchanged and the lean is not applied there.
10. **Ledger reasons are unchanged.** A youth prospect that leans to another nation is still recorded as `YOUTH_PROSPECT` with its academy club, so the ledger schema is not widened. Design section 4.2 ("a youth prospect takes the home nation") is superseded by layer 3 for these players.
11. **Driver summary version.** The script's JSON summary is now `LC_STEP5_STAGE3B_TIERED_CAREER_RUN_V2` because its shape grew. It is a script output, not a persisted format.

## Stage 3B's open questions, re-answered with measurements

- **Question 2, tier strength.** After five seasons on the pinned seed, tier 1 beats tier 2 in 67.5 of 100 decided matches and tier 3 in 66.7; tier 2 beats tier 3 in 63.0. Against 3B (after one season) tier 1's lead over the lower tiers is smaller (71.9 and 74.2), and tier 2's lead over tier 3 is larger (53.5). All three pairings now sit near the design's 60 to 70 target band, which was set for tier 1 against tier 3. No figure change is proposed.
- **Question 4, the free-agent pool at its floor.** It stays at the floor. At every rollover on every seed the pool ended at 48, and 7 to 27 generated free agents topped it up (stage 3B had 0 generated, because clubs stopped at 19). Signing to 20 drains the pool each year.

## Owner questions

1. **N6 revisit (cash caps).** A repeat tier 1 champion gains 2,375k a title season, measured: team-05 reached 9,500k after four titles on the pinned seed. Tier 1 cash totals grew to 26,751k to 32,225k after five seasons. Does the owner want a cap or a reduced repeat payment now?
2. **Tier 1 concentration.** Two clubs (team-01 and team-05, both original tier 1 clubs) won 13 of 15 tier 1 titles over the three seeds, and on the pinned seed four tier 1 clubs never left tier 1. Is that acceptable, or should it be revisited with N6?
3. **The free-agent pool at its floor.** Should the 24-club pool stay at 48 with a yearly top-up of generated players, or should its bounds change?
4. **No squad of 11 and no failed nation was seen,** so the stop below 11 has not been met in play. If it is met in a longer run, the owner would need to choose a rule (for example a forfeit or a cancelled series); none is invented here.
