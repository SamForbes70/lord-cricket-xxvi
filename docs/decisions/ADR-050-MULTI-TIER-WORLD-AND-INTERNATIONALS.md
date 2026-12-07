# ADR 050: A multi-tier world and a simulated international calendar for new careers

## Status

**Proposed**, 7 December 2026, in the draft design pull request from branch `design/step5-multi-tier-world` (plan step 5 of the production directive "Path to 85%+", stage 1). Documents only: nothing is built. Owner decisions of 7 December 2026 ([record](OWNER_DECISIONS_2026-12-07.md)): the 4 December statement "the world does not change" is lifted for step 5; three tiers of eight teams; internationals T20 only and simulated for now, with call-ups taking players from their clubs; existing careers unchanged and the new world offered only to new careers, beside the eight-team world; the design comes back to the owner before any code. Design: [MULTI_TIER_WORLD_AND_INTERNATIONALS.md](../design/MULTI_TIER_WORLD_AND_INTERNATIONALS.md). This ADR becomes Accepted only on the owner's word, and its open questions (design, section 12) must be answered first.

## Context

The career world is one T20 league of eight fictional clubs (`fictional-eight-01`, `LC_T20_LEAGUE_01`, 56 fixtures), with no nations and no international cricket. Its competition, schedule and finished-season schemas fix eight teams and 56 matches as literals (`packages/contracts/src/competition.ts:4` to `:33`, `packages/contracts/src/persistent-world.ts:52` and `:55`), and new careers start on world state V7 on `calibrated-t20-03` ([ADR 037](ADR-037-GAMEPLAY-MODEL-CAREERS.md)). Red-ball calibration stopped after E7 and the plan moved to step 5 (`docs/pavilion/stage-e/E7_RED_BALL_ROUND_7.md:208`).

## Decision (proposed)

1. **A second world for new careers.** A new pack, `fictional-tiers-24-01`: 24 fictional clubs, 24 grounds, 480 players, in the existing `WorldPackSchema` shape, made once by a new generator version (`LC_FICTIONAL_WORLD_GENERATOR_V2`) from a recorded seed and pinned by hash. The eight-team world, its pack, generator, competition and every schema stay byte for byte, and new careers can still choose it.
2. **Nations in their own pack.** Eight fictional nations and every player's nationality live in `LC_NATION_PACK_V1`, bound by hash to the world pack. `PlayerSchema` and `TeamSchema` are not widened, so no match set-up, engine or world hash rule changes. Players created during a career get a nationality in a nationality ledger in the world state.
3. **Three tiers on one calendar.** Each tier is a double round robin of 56 fixtures (168 a season) on the existing `CIRCLE_REVERSE_VENUES_V1` algorithm, with a seed per tier; all tiers play on the same 14 match days. Promotion and relegation at the rollover, by a movement rule in the competition manifest (recommended two up, two down; owner to choose).
4. **Simulated T20 internationals.** Two windows a season; in each, the eight nations play four three-match series (24 matches a season, recommended). National squads of 13 are named by career fixture policy V2's eleven plus cover, with a club-protection rule; called-up players are unavailable to their clubs for the window through a new call-up record that the selection reads alongside the existing manual availability entries. `LC_T20_AVAILABILITY_PACK_V1` is not changed. Internationals run like computer-run club fixtures and are never played by the user in this version.
5. **New formats, nothing widened.** World state **V8** (`LC_PERSISTENT_WORLD_STATE_V8`) and export **V9** (`LC_PERSISTENT_WORLD_PORTABLE_V9_WORLD_V8`), following the existing sequence in which export N holds world state N minus 1. World state V8 holds only the multi-tier world and world state V7 only the eight-team world; no career moves between them. New competition, tier schedule, international calendar, call-up, completion, season state and finished-season record versions (design, section 7.2). Hashing follows world state V5: finished seasons stored and hashed by reference.
6. **Archive keep rule.** Full ball-by-ball archives are kept for the user's tier and for the internationals of nations that called up one of the user's players; every other match keeps its completion (scorecard) and a match digest written when it is simulated. Recommended so that a career fits about 26 to 31 seasons (estimate) under the 128,000,000-byte ceiling; keeping every archive would fit about 11.
7. **Model.** Every club match and international in a multi-tier career is played on `calibrated-t20-03`, recorded in the season, as for eight-team careers.
8. **Build in four more stages**, each its own branch and draft pull request, merging only on a green full suite: contracts and data; scheduler and simulation; interface; proof (full verify run and a fresh 20-season soak).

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

## Consequences

- New careers can choose a three-tier world with promotion, relegation, nations and an international calendar; the eight-team career is still offered and unchanged.
- A multi-tier career fits fewer seasons in storage than an eight-team one (about 26 to 31 against about 38, estimates), and other tiers' matches cannot be replayed ball by ball under the recommended keep rule.
- Each season simulates about 3.4 times as many matches; memory and day-advance time must be measured in stage 3 before the formats are released.
- Several questions remain with the owner (design, section 12): promotion and relegation numbers, nations, matches per window, squad size and protection, starting clubs, the archive keep rule, money by tier, call-up control and a season time budget.
