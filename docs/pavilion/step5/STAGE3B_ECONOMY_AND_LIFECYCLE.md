# Plan step 5, stage 3B: tier money, club cash and the lifecycle across seasons (headless)

Branch `step5/simulation-b`, from `main` at `642526e`. Design: `docs/design/MULTI_TIER_WORLD_AND_INTERNATIONALS.md` (stage 3, part B of section 10; sections 6, 8.5 and 13, with 13.9 and the rollover order), ADR 050, `docs/decisions/OWNER_DECISIONS_2026-12-07.md`, `docs/pavilion/step5/STAGE2_CONTRACTS_AND_DATA.md` and `docs/pavilion/step5/STAGE3A_SEASON_SIMULATION.md`.

The work is headless and in memory only. Nothing new is saved, exported or shown in the user interface. All new code is on the `./tiered` entries, so the web bundle does not change.

**Headline: the five-season run is BLOCKED by an owner rule question.** Season 1 and its rollover finish, and every money, cash and lifecycle invariant holds. In season 2, window 1, a nation cannot name a legal international side under club protection. The design treats this as an invariant break (section 6.3, rule 4; section 11, risk 6, "nation depth drift"). Three seeds all break at the same point. Making the run continue needs a rule change, which only the owner can choose (see "Owner questions"). This report gives the season 1 measurements and the evidence for the break.

## What was built

| Area | Files |
| --- | --- |
| New versions (contracts) | `packages/contracts/src/tiered-lifecycle.ts` (on `@lcxxvi/contracts/tiered`); 3 generated schemas in `packages/contracts/schemas/` |
| Tiered lifecycle | `packages/simulation/src/tiered-lifecycle.ts` |
| Tiered economy, cash and rollover | `packages/simulation/src/tiered-economy.ts` |
| Nationality ledger (in memory) | `packages/simulation/src/tiered-nationality.ts` |
| Multi-season career driver | `packages/simulation/src/tiered-career.ts`; `scripts/step5/tiered-career-run.ts` |
| Call-ups read the ledger | `packages/simulation/src/tiered-call-ups.ts`, `packages/simulation/src/tiered-season.ts` (optional input; part A's results and pinned hash are unchanged) |
| Existing helpers exported, no logic change | `packages/simulation/src/squad-economy.ts`: `appendLedgerEntry`, `generateUnattachedFreeAgent`, `buildBalancedFreeAgentAdditions`, `syncLifecycleWithWorldRosterMutation` |
| Entries | `packages/contracts/src/tiered.ts`, `packages/simulation/src/tiered.ts` |
| Tests | `tests/unit/tiered-economy.test.ts` (12 tests); schema counts in `tests/unit/contracts.test.ts` (531 to 534) and `tests/unit/scoring-fixtures.test.ts` (59 to 62 tiered names) |
| CI weights | `scripts/ci-unit-weights.json` (one entry, 23 s, measured locally) |

1. **Money at the rollover, in the design's order:** tables, tier moves, payments, budgets, then the existing season-close steps.
   - Each tier winner gets a title bonus of 3,000k.
   - Each promoted or relegated club gets an assisting fee of 1,500k.
   - Payments go into club cash. Each one is a hash-chained ledger entry: `TITLE_BONUS`, `ASSISTING_FEE`, `WAGE_BUDGET_TOP_UP` or `WAGES_OWED_CHARGE`.
2. **Budgets.** The pure rule `tieredClubBudgetForSeason` sets each club's budget:
   - the tier figure (2,500k, 2,100k or 1,750k), plus the cushion for a relegated club (to 2,300k from tier 1, to 1,925k from tier 2);
   - plus a cash top-up, up to the limit (625k, 525k or 437k). Computer clubs take the most they can. The user's club follows its standing setting (default "as much as allowed"; fixed amount and none are tested);
   - then any wages owed above that total are charged to cash;
   - finally the budget is held at wages owed if it is still below them.

   Cash never goes below 0 and there is no borrowing. The budget basis follows stage 2's precedence rule.
3. **Economy V2 state.** The state has 24 clubs, V2 contracts and free agents, and club cash. Validation checks:
   - the hash and both ledger chains;
   - each budget's recomputation, tier figure, cushion and top-up limit;
   - that cash balances rebuild from the ledger and never go below 0;
   - that the season's cash spends equal the budget fields;
   - that no club has committed wages above its budget.
4. **The existing season-close steps** run on each club's own budget, unchanged in order and rules:
   - lifecycle progression;
   - computer renewals (90% ceiling);
   - expiries to free agency;
   - free-agent ageing and retirement;
   - youth contracts;
   - computer free-agent signing to 19;
   - the minimum floor;
   - the pool bounds (48 to 120);
   - the lifecycle sync.

   The eight-team function is untouched. Only `export` was added to four of its helpers.
5. **Lifecycle across 24 clubs.** The existing lifecycle logic runs on a V2 view of the tiered state. Training is recorded day by day by the computer club policy.
6. **Nationality ledger (in memory).**
   - Youth and emergency youth take their club's home nation (`YOUTH_PROSPECT`).
   - Generated free agents and minimum-floor rookies take a seeded nation (`GENERATED_FREE_AGENT`).
   - Call-ups read the nation pack first, then the ledger.
   - The career starts with 126 entries: 72 academy prospects and 54 free agents.
7. **Driver.** `tieredCareerRunSteps` plays part A's season on the lifecycle's current squads, then the rollover, for any number of seasons. Each season's `careerSeasonSha256` covers the result, the states before and after, the money and the ledger.

## New versions

| Version | Why |
| --- | --- |
| `RetiredPlayerRecordV2Schema` (career clubs up to 24) | Lifecycle V2's retired record caps `careerTeamIds` at 8, which a 24-club career can exceed. A test shows a 12-club record that V1 rejects and V2 accepts; 25 clubs is rejected. |
| `LC_PLAYER_LIFECYCLE_STATE_V3_TIERED` (`PlayerLifecycleStateV3CoreSchema`, `PlayerLifecycleStateV3Schema`) | Carries V2 retired records; otherwise V2's fields. The V2 checks run on a V2 view whose retired records keep their last 8 clubs. |

The 56-match cap on `PlayerSeasonDevelopmentReport` does not limit a tiered season: a player plays at most 14 club matches and 6 internationals. That record is not versioned. World state V8 still names lifecycle V2. Wiring it to V3 is part C's work (stage 2 deviation 11 allows this).

## Measurements (season 1 only; the run is blocked in season 2)

Machine: Linux container, Intel Xeon at 2.30 GHz, 4 logical CPUs, 16 GB memory, Node v22.23.4. Command:

```
node --import tsx scripts/step5/tiered-career-run.ts --seasons 5
```

The run used seed `lcxxvi-step5-stage3b-run-v1` and managed club `team-17`, starting on 2027-03-01. It exited 1 in season 2 with `INTERNATIONAL_SQUAD_BELOW_MINIMUM:nation-07:window-1`.

### Season 1 time

| | Season (ms) | Rollover (ms) | Total (ms) | Budget (ms) | Heap after (MiB) |
| --- | --- | --- | --- | --- | --- |
| First run (alone) | 94,686 | 1,912 | 96,598 | 150,000 | not recorded |
| Second run (three runs in parallel on 4 CPUs) | 99,306 | 2,194 | 101,500 | 150,000 | 198 |

The rollover (money, lifecycle and the season-close steps for 24 clubs, plus training) takes about 2 s. That is 2% of the season's time.

### Money and cash by tier

During season 1, every club's budget was its tier figure (basis `TIER`) and every club had 0 cash. Mean committed wages were 1,624k in tier 1, 1,530k in tier 2 and 1,389k in tier 3. The starting contracts are at most 86% of the tier figure.

At the rollover into season 2, figures are for each club's new tier:

| New tier | Title bonuses | Assisting fees | Cushions | Top-ups | Charged | Budgets (k) | Cash after (k) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Tier 1 | 6,000k | 3,000k | 0 | 1,875k | 0 | 2,500 x5, 3,125 x3 | 0 x5, 2,375, 3,875, 875 |
| Tier 2 | 3,000k | 6,000k | 400k | 2,100k | 0 | 2,100 x4, 2,825 x2, 2,625 x2 | 0 x4, 975 x3, 3,975 |
| Tier 3 | 0 | 3,000k | 350k | 874k | 0 | 1,750 x6, 2,362 x2 | 0 x6, 1,063 x2 |

- **Payments in all:** 21,000k a season (3 bonuses and 8 fees), matching the design.
- **Clubs held at wages owed:** none.
- **Wages owed at the rollover:** between 495k and 943k a club. They were measured before renewals, so only contracts already running into season 2 count.
- **Tier 2 winner (team-12):** promoted with a 3,000k bonus and a 1,500k fee. It took a 625k top-up into tier 1 and keeps 3,875k.
- **Tier 3 winner (team-21):** promoted with the same payments. It took 525k into tier 2 and keeps 3,975k.
- **Relegated clubs:** they get the cushion and the fee, and take the full top-up.

### Lifecycle and market at the first rollover

| Measure | Value |
| --- | --- |
| Computer renewals | 97 |
| Expired to free agency | 61 |
| Retirements | 109 |
| Youth contracts signed | 79 (72 academy, 7 emergency youth) |
| Free-agent signings | 67 |
| Minimum-floor rookies | 0 |
| Free agents generated | 0 |
| Free-agent pool after | 48 (the lower bound) |
| Squads after | 19 every club (from 20) |
| Nationality ledger | 126 to 205 entries (79 added) |
| Cash ledger | 20 entries |

### Strength by tier (season 1)

This is a descriptive index, not a game rule: a player's T20 batting mean, or their bowling mean if higher, averaged over the squad or the policy V2 eleven.

| Tier | Squad index | Eleven index | Call-ups |
| --- | --- | --- | --- |
| Tier 1 | 62.2 | 63.9 | 82 |
| Tier 2 | 61.3 | 63.3 | 74 |
| Tier 3 | 59.5 | 61.5 | 50 |

The tier strength gap: stage 2 measured tier 2 against tier 3 at 52.4 wins per 100 decided matches. The round robin re-measured on the world after season 1's rollover is in the table below. Its method and seed are the same as `scripts/step5/tier-gradient-round-robin.ts`, and its tiers are those of season 2.

| Pairing | Stage 2 (start world), per 100 decided | After season 1 (season 2 tiers): wins, ties | Per 100 decided | 95% interval |
| --- | --- | --- | --- | --- |
| Tier 1 v tier 2 | 60.6 | 92 to 36, 0 ties | 71.9 | 63.5 to 78.9 |
| Tier 1 v tier 3 | 64.1 | 95 to 33, 0 ties | 74.2 | 66.0 to 81.0 |
| Tier 2 v tier 3 | 52.4 | 68 to 59, 1 tie | 53.5 | 44.9 to 62.0 |

The command was `node --import tsx scripts/step5/tier-gradient-round-robin.ts --world <world after season 1>`, on a world written by the driver's `--final-world` option, which is not committed.

- **Tier 1 pulls away.** After one season of the lifecycle and money, tier 1 is clearly stronger than both lower tiers. Promotion moved the two best tier 2 clubs up, and tier 1's eleven index is the highest.
- **Tier 2 against tier 3 stays close to even** (53.5, interval 44.9 to 62.0).

One season and 128 matches a pairing are a small sample.

No figure change is proposed (owner decision N6: measure first).

### Title concentration, movements and call-up spread

There is only one season, so concentration over several seasons cannot be measured.

- **Tier winners:** team-05, team-12 and team-21.
- **Up:** team-12 and team-15 (to tier 1), team-21 and team-23 (to tier 2).
- **Down:** team-07 and team-02 (to tier 2), team-10 and team-13 (to tier 3).
- **Call-ups:** 206 in season 1 with 51 protection hits. The count per club is identical to part A's table (from 0 for team-18 to 12), because season 1's squads are the pack's.

## Why the run stops: nation depth under club protection

| Seed | Season 1 result | Stopped at |
| --- | --- | --- |
| `lcxxvi-step5-stage3b-run-v1` (pinned) | `4f51995a…57b5aa` (the same on both runs) | season 2, window 1: nation-07 |
| `lcxxvi-step5-stage3b-run-v2` | `6e540955…` | season 2, window 1: nation-08 |
| `lcxxvi-step5-stage3b-run-v3` | `f5945f51…` | season 2, window 1: nation-07 |

After the first rollover (pinned seed):

- **Squads.** Every club has 19 players (the eight-team rule signs free agents up to 19), down from the pack's 20. Several clubs have only 7 bowling-capable players (team-02, team-06, team-07, team-13, team-19).
- **What protection allows.** Protection keeps 14 available players, a keeper and 6 bowling-capable players. A 19-player club can release at most 5 players, and a club with 7 bowlers can release only 1 of them.
- **Nation pools.** 109 retirements and 79 youth (all from their club's home nation) moved the pools from 60 each to between 51 and 67. Nation-07 fell to 51 players over 16 clubs (22 bowling-capable, 9 keepers). Nation-03 rose to 67.
- **The failure.** Rule 4 passes over a violating player and takes the next in order, and nations are processed in id order. Nation-07 then runs out of releasable bowlers or a keeper before it has a legal eleven. Policy V2 throws, and the season stops.

This is the risk the design names (section 11, risk 6). The design's mitigation is a soak check, which this run now provides. The fix is a rule or figure choice, so it is left to the owner.

## Invariant evidence

| Invariant | Evidence |
| --- | --- |
| The eight-team world is byte-identical | `npm run season:fixtures`, `npm run career:fixtures` and `npm run schemas:check` all pass, and the tree is clean afterwards. The only change to eight-team code is `export` added to four helpers. |
| A new eight-team career's first save is unchanged | A throwaway test (not committed) created a career through the app's career service, with seed `zz-step5-3b-first-save` and the third team. It gave the same result on `main` (`642526e`) and on this branch: `LC_PERSISTENT_WORLD_STATE_V7`, `stateSha256` `1984b66e…92aa`, canonical state SHA-256 `bb89886a…8f82`, season `stateSha256` `2f2070fe…213a`. |
| The same seed gives the same seasons | Five synthetic rollovers are repeated byte for byte in `tiered-economy.test.ts`. Two runs of the pinned seed gave the same season 1 `careerSeasonSha256` (`4f51995a…57b5aa`) and stopped at the same point. |
| No cash balance below 0; no club overspent | Checked by `validateTieredEconomyState` and by the driver, on fresh copies before and after each rollover, and over five synthetic rollovers in the test. Tampering is refused. |
| Ledger chains verify | Both the economy ledger and the cash ledger, in the test and in the driver. A rewritten cash or nationality ledger is checked for. |
| The economy constant is unchanged | The test pins its canonical hash at `8c3dda70…fb94b`. The driver and the career assert it every season. `packages/data/src/tiered-economy.ts` is unchanged from `main`. |
| Every active player has a nationality | Asserted before each season and after each rollover. |

## Checks

Unless stated otherwise, the checks ran on the working tree that became the branch head.

| Check | Command | Result |
| --- | --- | --- |
| Build | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | PASS |
| Typecheck | `npm run typecheck` | PASS |
| Lint and boundaries | `npm run lint` | PASS |
| Full unit suite | `npx vitest run --maxWorkers=2` | PASS, exit 0: 219 files, 2,047 tests, 1,559 s |
| New tests alone | `npx vitest run tests/unit/tiered-economy.test.ts` | PASS, 12 tests, about 23 s |
| Vectors | `npm run vectors:check` | PASS |
| Schemas | `npm run schemas:check` | PASS, 534 schemas |
| World | `npm run world:check` | PASS |
| Tiered world | `npm run world:check:tiers` | PASS |
| Season fixtures | `npm run season:fixtures` | PASS, tree clean afterwards |
| Career fixtures | `npm run career:fixtures` | PASS, tree clean afterwards |
| Bundle budgets | `npm run build && node scripts/bundle-budgets.mjs` | PASS, 71 metrics within budget, without `--update` |
| T20 inventory | `npm run t20:inventory` | FAIL, as on `main`: the same 10 drifted files (compared file by file with `main`), none added |
| Five-season run | `node --import tsx scripts/step5/tiered-career-run.ts --seasons 5` | BLOCKED: stops in season 2 (`INTERNATIONAL_SQUAD_BELOW_MINIMUM`), owner question 1 |
| One-season run | `node --import tsx scripts/step5/tiered-career-run.ts --seasons 1` | PASS, every driver invariant held |
| Hosted verify | `gh workflow run verify.yml --ref step5/simulation-b` | See the pull request |

## Deviations

These are the smallest consistent choices where the design is silent. None changes a figure or a rule.

1. **The eight-team function is not routed through the new budget rule.** The season-close steps are a tiered copy that reads each club's budget. Section 13 suggested routing the eight-team function through a per-club budget function. A copy keeps the eight-team world byte-identical by construction.
2. **No negotiation rounds.** The pre-season round (`resolveNegotiationRound`) has no V2 port in part B, because no person manages a club in a headless run. The window is closed when play starts, with no offers.
3. **Every club is run by the computer** in the season close and in training. The managed club differs only in its cash setting and in the archive keep rule.
4. **When wages owed are measured.** They are measured at the rollover, before renewals and retirements: contracts running into the next season. The cash ledger's entries record the next season's tier. Renewal decisions keep the eight-team measure (all working contracts) against the new budget.
5. **Order of the cash ledger.** Payments are made in team id order (bonus, then fee), then budget entries in team id order.
6. **The initial free-agent pool is 54** (3 x 18) and starting contracts are capped at 86% of the tier figure, as in the eight-team career.
7. **Statistics for development and the market** combine club and international matches for each player (at most 20 a season).
8. **Nationality.**
   - Emergency youth take the club's home nation.
   - Minimum-floor rookies take a seeded nation and record their club.
   - Prospects who are not promoted and free agents who are not signed are recorded when they are created.
   - Each seeded nation is one draw: `WORLD_GENERATION`, stage `nationality`, modulo 8.
9. **World state V8 is not rewired** to lifecycle V3 (part C).

## Owner questions

1. **Nation depth under club protection (blocking).** Every seed tried breaks in season 2. Options for the owner, none of them taken here:
   - lower the protection floor or the bowler floor;
   - let a nation name a side from fewer clubs, by searching beyond rule 4's "pass over and take the next";
   - raise the computer signing target from 19 to 20;
   - add a rule that keeps each nation's pool near 60 (for example, how youth and generated players take a nationality);
   - accept a short international side, or cancel the series.
2. **Tier strength.** Should tier figures or skill offsets change after the round robin above? Measured only; no change proposed.
3. **First pick for free agents.** The eight-team free-agent signing loop runs in team id order, so team-01 always picks first. Should the tiered world order it by tier or by table?
4. **Pool at its floor.** The free-agent pool sat at its lower bound (48) after the first rollover, with no free agents generated. Is that the intended steady state?
