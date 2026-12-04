# ADR 047: The remaining new one-day matches on `calibrated-odi-01`: rain and player reviews, imported rosters and scenario challenges

## Status

Proposed in the pull request from branch `feat/one-day-rollout-remaining`, 4 December 2026, on main at `88cc418`. This is the third and last one-day rollout step, after [ADR 045](ADR-045-GAMEPLAY-MODEL-ONE-DAY.md) (exhibitions) and [ADR 046](ADR-046-GAMEPLAY-MODEL-ONE-DAY-TOURNAMENTS.md) (tournaments, tours and auctions). It follows the T20 slices for the same paths: [ADR 039](ADR-039-GAMEPLAY-MODEL-RAIN.md) (rain and reviews), [ADR 040](ADR-040-GAMEPLAY-MODEL-IMPORTED-ROSTERS.md) (imported rosters) and the scenario part of rollout step 2 (PR #198). Owner decisions of 1 December 2026 ([record](OWNER_DECISIONS_2026-12-01.md), sections 1 and 2: one format at a time, new matches only) and 3 December 2026 ([record](OWNER_DECISIONS_2026-12-03.md), section 4: the one-day autopilot V2 goes together with calibrated-odi-01) apply. No model term, engine rule, draw, `DELIVERY_DRAW_REGISTRY` entry, probability pack, LUT or random stream changes; only which model a new match names.

## Decision

**Rain and player reviews.** A new one-day rain-affected or player-review exhibition (the Rain screen, format One-day) names calibrated-odi-01 and is stored as `LC_EXTRA_RULES_RECORD_V3`. The rain engine (`rain-match.ts`) accepts a one-day match only on a registered one-day gameplay model (`isOneDayGameplayModel`), and a T20 match only on a T20 gameplay model, as before. The set-up is `LC_ODI_SETUP_V2`, so the frozen one-day generator plays it on the model exactly as it plays a calibrated one-day exhibition (ADR 045). A record replays only on the model it names (`RECORD_MODEL_MISMATCH` otherwise). The Rain screen names the engine before the match starts and on each saved record.

**Imported rosters.** A new one-day exhibition with an imported roster now starts on calibrated-odi-01. The one-day controller's refusal "An imported-roster one-day match uses the synthetic match engine only." is gone; the roster match is frozen as `LC_ODI_ROSTER_SETUP_V3` (manifest engine `LC_ODI_MATCH_ROSTER_V3`), the set-up ADR 046 added for tour and auction fixtures, and exports as `LC_ARCHIVE_V10_ODI_ROSTER_GAMEPLAY_MODEL`. A one-day roster refuses a T20 model; a red-ball roster still refuses every gameplay model. The set-up screen names the engine.

**Scenario challenges.** The four one-day challenges (`odi-tail-rescue`, `odi-last-ten`, `odi-cup-final-defence`, `odi-cup-final-chase`) are offered as `LC_SCENARIO_CHALLENGE_V3`, which names calibrated-odi-01 and the one-day fixture autopilot `LC_ODI_FIXTURE_CAPTAIN_V2`. The worker starts the match on the model and fast-forwards to the checkpoint with autopilot V2 (`odiFixtureAutopilotStepV2`), because the owner switched the model and autopilot V2 on together (decision of 3 December, section 4), as ADR 046 did for computer-run fixtures. A V3 challenge without both is refused (`SCENARIO_MODEL_UNSUPPORTED`). After the checkpoint the player's side is the player's, and the side the computer runs is the tactical captain, unchanged, as in a one-day exhibition.

The engine is part of a challenge's recipe, so the synthetic-alpha-01 checkpoints do not exist on the model. New seeds were found with `scripts/rollout/odi-scenario-seed-search.ts`, which plays seeds `lc-scenario-odi-c01-<n>` exactly as the worker does and keeps moments with the same teams, ground and batting side, and close to the original runs needed and wickets in hand. Under calibrated-odi-01, low early totals of the originals (59 for 7 after 17 overs, 45 for 7 after 11) did not come up in the windows searched, so the new checkpoints are late in the chase. Each change is listed here:

| Challenge | Was (synthetic-alpha-01, V1) | Now (calibrated-odi-01, V3) | What changed |
| --- | --- | --- | --- |
| `odi-tail-rescue` "Lower-order rescue" | seed `lc-scenario-odi-8`; Copper Vale 59 for 7 after 17 overs chasing 91; 32 needed, 3 wickets, 198 balls left | seed `lc-scenario-odi-c01-149`; 146 for 7 after 45.4 overs chasing 177; 31 needed, 3 wickets, 26 balls left | one run fewer needed; the time pressure is new ("plenty of time" is gone from the briefing); objective "Score 31 from the last 26 balls with 3 wickets in hand." |
| `odi-last-ten` "Ten runs, two wickets" | seed `lc-scenario-odi-2`; player Ember Plains (team-05) defending; Copper Vale 134 for 8 after 40 overs chasing 144; 60 balls left | seed `lc-scenario-odi-c01-159`; player Copper Vale (team-02) defending; Ember Plains 155 for 8 after 47 overs chasing 165; 18 balls left | the two sides swap roles (same teams and ground); 18 balls left, not 60; still 10 needed with 2 wickets in hand |
| `odi-cup-final-defence` "Cup final: three wickets", now "Cup final: two wickets" | seed `lc-odi-tie-8`; Copper Vale 65 for 7 after 22 overs chasing 75; 10 needed, 3 wickets | seed `lc-scenario-odi-c01-200`; 202 for 8 after 48 overs chasing 211; 9 needed, 2 wickets | one wicket and one run fewer; new title; the autopilot still finishes it tied |
| `odi-cup-final-chase` "Cup final: the tail's turn" | seed `lc-odi-tie-95`; Moonstone Bay 45 for 7 after 11 overs chasing 66; 21 needed, 3 wickets | seed `lc-scenario-odi-c01-153`; 176 for 7 after 46 overs chasing 197; 21 needed, 3 wickets, 24 balls left | same runs and wickets; now 24 balls left; the autopilot still finishes it tied |

The difficulty labels (HARD, ELITE, HARD, HARD) are still set by hand. ADR 036 measured T20 challenges only; the one-day labels were not measured on either engine, and this change does not measure them.

**Old matches never move.** A saved or in-progress one-day rain match (`LC_EXTRA_RULES_RECORD_V1`), a saved roster one-day match (`LC_ODI_ROSTER_SETUP_V2`) and a scenario attempt started from a V1 definition keep synthetic-alpha-01. The retired V1 definitions stay resolvable (`RETIRED_SCENARIO_PACK`, `scenarioDefinitions`), so an old attempt reopens on the checkpoint it was started from.

**Red-ball** matches are unchanged and keep synthetic-alpha-01.

## Persisted formats

| Record | Old version (unchanged, still read) | New version | Written for | Read rule |
| --- | --- | --- | --- | --- |
| Rain and player-review record (IndexedDB, `RAIN_MATCHES_V1` scope) | `LC_RAIN_MATCH_RECORD_V1`, `LC_EXTRA_RULES_RECORD_V1` (synthetic-alpha-01), `LC_EXTRA_RULES_RECORD_V2` (T20 gameplay models) | `LC_EXTRA_RULES_RECORD_V3` (`ExtraRulesRecordV3Schema`: V2's fields with `rulesId: "LC_ODI_RAIN_01"`, `reviewRulesId: "LC_ODI_DRS_01"` or null, `modelId: "calibrated-odi-01"` and its `modelHash`) | a new one-day rain or player-review match | V3 must be one-day and name the one-day model; V2 stays T20 only |
| Scenario challenge (static data, in the build; the attempt's save records the match itself) | `LC_SCENARIO_CHALLENGE_V1` (synthetic-alpha-01), `LC_SCENARIO_CHALLENGE_V2` (T20, calibrated-t20-03) | `LC_SCENARIO_CHALLENGE_V3` (`ScenarioChallengeV3Schema`: V1's fields plus `format: "ODI"`, `modelId: "calibrated-odi-01"`, `odiAutopilotPolicyId: "LC_ODI_FIXTURE_CAPTAIN_V2"`) | the four one-day challenges | V3 must be one-day and name the model and autopilot V2; V2 stays T20 only |

Why new versions and not wider old ones: V2 of both records pins the T20 rule ids and the T20 gameplay models in its schema, so a V2 record or challenge read by today's build can only mean a T20 match on a T20 model. Letting V2 also carry a one-day model would change what a stored V2 means, so a new version names the one-day case.

Not changed, with the reason:

- **Imported-roster one-day matches** reuse `LC_ODI_ROSTER_SETUP_V3`, manifest `LC_ODI_MATCH_ROSTER_V3` and archive `LC_ARCHIVE_V10_ODI_ROSTER_GAMEPLAY_MODEL` from ADR 046, whose read rules already cover a roster one-day match on the model; the save schema already accepts V3.
- **Scenario attempts** are saved as an ordinary one-day match: `LC_ODI_SETUP_V2` on the model, exported as `LC_ARCHIVE_V9_ODI_GAMEPLAY_MODEL`; a tied attempt's super overs are `LC_ODI_SUPER_OVER_RECORD_V2`, all from ADR 045.
- **Page and worker messages** (the Rain screen's START now always sends a model): not persisted.
- **Generated JSON Schemas**: two new (`ExtraRulesRecordV3Schema.json`, `ScenarioChallengeV3Schema.json`); `AnyExhibitionRulesRecordSchema.json` and `AnyScenarioChallengeSchema.json` gain the V3 branch. 460 in all.

## Compatibility

- **Engines and models are byte-identical.** `npm run vectors:check` and `npm run corpus:node` pass on this branch; no engine or model file changed except the rain wrapper's model check and record writer.
- **Old one-day rain records.** `tests/unit/rollout-rain-compat.test.ts` and `tests/ui/rollout-rain.spec.ts` replay a one-day rain record written by main before the T20 rain rollout and finish it on synthetic-alpha-01 as before.
- **Old roster one-day matches.** `tests/unit/rollout-rosters-compat.test.ts` reads a roster one-day export (`LC_ARCHIVE_V3_ROSTER`) and finishes it on synthetic-alpha-01.
- **Old scenario attempts.** The retired V1 definitions still start exactly at their old checkpoints on synthetic-alpha-01 (`tests/unit/rollout-odi-remaining.test.ts`).
- **No rollback** for new matches: a build from before this change refuses an `LC_EXTRA_RULES_RECORD_V3` record and does not know the V3 challenges. A new roster one-day match is refused by builds before ADR 046, as its tour fixtures are. Old matches are unaffected.

## Consequences

- Every new one-day match is now on calibrated-odi-01. The model's measured misses stay as listed in ADR 045 and D1_ODI_CALIBRATION.md section 7; no criterion is marked passed.
- The one-day scenario challenges are new situations late in the chase. Their difficulty labels are not measured; measuring them as ADR 036 did for T20 is left for later.
- Older one-day matches, tournaments and scenario attempts stay on synthetic-alpha-01 to their end, and red-ball matches and careers keep synthetic-alpha-01.
