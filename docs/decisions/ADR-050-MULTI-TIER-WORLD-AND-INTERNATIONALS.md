# ADR 050: A multi-tier world and a simulated international calendar for new careers

## Status

**Proposed**, 7 December 2026, in the draft design pull request from branch `design/step5-multi-tier-world` (plan step 5 of the production directive "Path to 85%+", stage 1). Documents only: nothing is built. Owner decisions of 7 December 2026 ([record](OWNER_DECISIONS_2026-12-07.md)): the 4 December statement "the world does not change" is lifted for step 5; three tiers of eight teams; internationals T20 only and simulated for now, with call-ups taking players from their clubs; existing careers unchanged and the new world offered only to new careers, beside the eight-team world; the design comes back to the owner before any code. Owner decisions of 8 December 2026 (same record, "Decisions of 8 December 2026"): the ten design questions answered, nine as recommended; club money differs by tier inside step 5 (question 8); a 150,000 ms budget for a 192-match season (question 10). Design: [MULTI_TIER_WORLD_AND_INTERNATIONALS.md](../design/MULTI_TIER_WORLD_AND_INTERNATIONALS.md). Later on 8 December the owner accepted the tier-money recommendations M1 to M5 and added a 3,000k title bonus for each tier winner and a 1,500k assisting fee for each promoted or relegated club, paid into a club cash balance. On 9 December the owner accepted the recommendations on cash, N1 to N6 ("N1 to N6 as recommended"), so no owner question remains open. The status stays Proposed, following this repository's convention: an ADR stays "Proposed" in its pull request even when the owner has decided what it records (ADR 045, ADR 048, which merged as #252 and still reads Proposed on `main`, and ADR 049), and "Adopted" or "Accepted" is used where the decision is in force with its implementation (ADR 034, ADR 042, ADR 044). Nothing here is built yet.

## Context

The career world is one T20 league of eight fictional clubs (`fictional-eight-01`, `LC_T20_LEAGUE_01`, 56 fixtures), with no nations and no international cricket. Its competition, schedule and finished-season schemas fix eight teams and 56 matches as literals (`packages/contracts/src/competition.ts:4` to `:33`, `packages/contracts/src/persistent-world.ts:52` and `:55`), and new careers start on world state V7 on `calibrated-t20-03` ([ADR 037](ADR-037-GAMEPLAY-MODEL-CAREERS.md)). Red-ball calibration stopped after E7 and the plan moved to step 5 (`docs/pavilion/stage-e/E7_RED_BALL_ROUND_7.md:208`).

## Decision (proposed)

1. **A second world for new careers.** A new pack, `fictional-tiers-24-01`: 24 fictional clubs, 24 grounds, 480 players, in the existing `WorldPackSchema` shape, made once by a new generator version (`LC_FICTIONAL_WORLD_GENERATOR_V2`) from a recorded seed and pinned by hash. The eight-team world, its pack, generator, competition and every schema stay byte for byte, and new careers can still choose it.
2. **Nations in their own pack.** Eight fictional nations and every player's nationality live in `LC_NATION_PACK_V1`, bound by hash to the world pack. `PlayerSchema` and `TeamSchema` are not widened, so no match set-up, engine or world hash rule changes. Players created during a career get a nationality in a nationality ledger in the world state.
3. **Three tiers on one calendar.** Each tier is a double round robin of 56 fixtures (168 a season) on the existing `CIRCLE_REVERSE_VENUES_V1` algorithm, with a seed per tier; all tiers play on the same 14 match days. Promotion and relegation at the rollover, by a movement rule in the competition manifest: two up, two down, no playoff (owner, 8 December).
4. **Simulated T20 internationals.** Two windows a season; in each, the eight nations play four three-match series (24 matches a season). National squads of 13 are named by career fixture policy V2's eleven plus cover, with a club-protection rule (a call-up never leaves a club fewer than 14 available players, a keeper and six bowling-capable players); all decided by the owner on 8 December, with no say for the user over call-ups; called-up players are unavailable to their clubs for the window through a new call-up record that the selection reads alongside the existing manual availability entries. `LC_T20_AVAILABILITY_PACK_V1` is not changed. Internationals run like computer-run club fixtures and are never played by the user in this version.
5. **New formats, nothing widened.** World state **V8** (`LC_PERSISTENT_WORLD_STATE_V8`) and export **V9** (`LC_PERSISTENT_WORLD_PORTABLE_V9_WORLD_V8`), following the existing sequence in which export N holds world state N minus 1. World state V8 holds only the multi-tier world and world state V7 only the eight-team world; no career moves between them. New competition, tier schedule, international calendar, call-up, completion, season state and finished-season record versions (design, section 7.2). Hashing follows world state V5: finished seasons stored and hashed by reference.
6. **Archive keep rule.** Full ball-by-ball archives are kept for the user's tier and for the internationals of nations that called up one of the user's players; every other match keeps its completion (scorecard) and a match digest written when it is simulated. Decided by the owner on 8 December; a career then fits about 26 to 31 seasons (estimate) under the 128,000,000-byte ceiling, where keeping every archive would fit about 11.
7. **Model.** Every club match and international in a multi-tier career is played on `calibrated-t20-03`, recorded in the season, as for eight-team careers.
8. **Tier-based money** (owner, 8 December). The economy the code models is a wage cap per club with no cash or income (`packages/contracts/src/squad-economy.ts:72` to `:86`, `:127` to `:135`), so tier money is a club wage budget per tier in a new economy model, `LC_SQUAD_ECONOMY_MODEL_TIERED_V1`, and economy state V2 with 24 club budgets. Two rules come with promotion and relegation: a club's budget for a season is never below the wages it already owes (so `computeClubBudgets` never meets an overspent club, `packages/simulation/src/squad-economy.ts:263` to `:266`), and a relegated club may get a one-season cushion. Contracts are honoured in full. Decided (M1 to M5): budgets of 2,500k, 2,100k and 1,750k; a relegation cushion of half the gap for one season; one player wage market (35k to 450k); no gate, broadcast or other income. The eight-team economy model and state V1 are unchanged.
9. **Club cash** (owner, 8 December). A per-club balance, `LC_CLUB_CASH_STATE_V1` inside economy state V2, never below 0, with a hash-chained ledger (`LC_CLUB_CASH_LEDGER_ENTRY_V1`). At each rollover every tier winner is credited 3,000k and every promoted or relegated club 1,500k (relegated clubs keep their cushion as well). Decided 9 December (N1 to N6): cash is spent only as a wage top-up at each rollover, at most 25% of the club's tier figure a season, never below 0, no borrowing; computer clubs top up the most allowed; the user has a standing setting, default "as much as allowed"; wages owed above the budget are charged to cash first, then held at wages owed; no cap on payments or balances for now, with title concentration and cash growth measured in stage 3. The eight-team world has no cash.
10. **Build in four more stages**, each its own branch and draft pull request, merging only on a green full suite: contracts and data; scheduler and simulation; interface; proof (full verify run and a fresh 20-season soak).

## Persisted formats

| Record | Existing versions (unchanged) | New version (stage 2) |
| --- | --- | --- |
| World pack | `fictional-eight-01` | `fictional-tiers-24-01` (same schema version, `1.0.0`) |
| Nation pack | none | `LC_NATION_PACK_V1` |
| Competition | `LC_T20_LEAGUE_COMPETITION_V1` | `LC_T20_TIERED_LEAGUE_COMPETITION_V1` |
| Schedule | `LC_T20_SEASON_SCHEDULE_V1` | `LC_T20_TIER_SEASON_SCHEDULE_V1`; `LC_INTERNATIONAL_T20_CALENDAR_V1` |
| Absences | `LC_T20_AVAILABILITY_PACK_V1` | `LC_INTERNATIONAL_CALL_UPS_V1` (read alongside, not replacing) |
| Match completion | `LC_T20_SEASON_MATCH_COMPLETION_V1` | `LC_T20_TIER_MATCH_COMPLETION_V1`; `LC_T20_INTERNATIONAL_MATCH_COMPLETION_V1` |
| Season state | lifecycle season states V1 to V3 | `LC_T20_TIERED_SEASON_STATE_V1` |
| Finished season | `LC_COMPLETED_SEASON_RECORD_V1` | `LC_COMPLETED_TIERED_SEASON_RECORD_V1` |
| Match archive | `..._V1`, `..._V2_LIFECYCLE`, `..._V3_LIFECYCLE_MODEL` | club fixtures reuse V3 if its fields fit; internationals `..._V4_INTERNATIONAL` |
| Economy model and state | `LC_SQUAD_ECONOMY_MODEL_FICTIONAL_V1`, `LC_SQUAD_ECONOMY_STATE_V1` | `LC_SQUAD_ECONOMY_MODEL_TIERED_V1`, `LC_SQUAD_ECONOMY_STATE_V2` (with `LC_CLUB_BUDGET_STATE_V2`, `PlayerContractV2`, `FreeAgentRecordV2`) |
| Club cash | none | `LC_CLUB_CASH_STATE_V1`, `LC_CLUB_CASH_LEDGER_ENTRY_V1` (inside economy state V2) |
| World state | V1 to V7 | V8 |
| Export | V1 to `V8_WORLD_V7` | `LC_PERSISTENT_WORLD_PORTABLE_V9_WORLD_V8` |

## Compatibility

- No migration. Every existing save, export, archive, digest and hash is unchanged; no existing career is offered the multi-tier world.
- A new eight-team career is byte-identical to one started on `main` today.
- No rollback: an older build cannot open a world state V8 save or read an export V9.
- The frozen kernel, engines, generator, random stream, probability tables and every model are unchanged.

## Alternatives considered

- **Widen `PlayerSchema` with a nationality field.** Rejected: player records travel into every match set-up and world hash, so every match path would change.
- **Widen the eight-team competition and season schemas to take a tier.** Rejected: AGENTS.md forbids widening a persisted format without a new version, and the eight-team career must stay byte for byte.
- **Number the new world state outside the sequence** (world state V9, or a separate `LC_TIERED_WORLD_STATE_V1` family). Rejected: a gap suggests a lost version, and a second family needs a second save-tier ordering and second readers.
- **Keep every match's archive.** Rejected: about 11 seasons before the ceiling (estimate).
- **Internationals the user plays.** Not now: decision 4 of 7 December.
- **Gate, broadcast or other income.** Not taken (M5). The owner chose a cash balance carrying only the title bonus and the assisting fee.
- **Paying the bonus and fee as one season of extra wage budget.** Not taken: the owner chose a cash balance that carries over between seasons.
- **Cash that cannot be spent.** Not proposed: the payments would mean nothing.
- **Cutting wages or releasing players automatically on relegation.** Not proposed: the budget is held at wages owed instead, so contracts are honoured (decided, M4).

## Consequences

- New careers can choose a three-tier world with promotion, relegation, nations and an international calendar; the eight-team career is still offered and unchanged.
- A multi-tier career fits fewer seasons in storage than an eight-team one (about 26 to 31 against about 38, estimates), and other tiers' matches cannot be replayed ball by ball under the recommended keep rule.
- Each season simulates about 3.4 times as many matches; memory and day-advance time must be measured in stage 3 before the formats are released, and a 192-match season is measured against the owner's 150,000 ms budget.
- Clubs in higher tiers have more to spend, and richer clubs win the bidding for free agents; a relegated club may spend several seasons with its budget held at wages owed.
- The payments add 21,000k a season to the game, about 41% of all wage budgets (estimate); with no limit on spending, a club that wins tier 3 and tier 2 could reach tier 1 with nearly three times any rival's budget (design, section 13.9.4).
- A repeat champion's cash grows without bound (about 2,375k a season for a repeat tier 1 champion under the 25% limit, estimate); the owner accepted measuring title concentration and cash growth in stage 3 before deciding on any cap.
- No owner question remains open for stage 2.
