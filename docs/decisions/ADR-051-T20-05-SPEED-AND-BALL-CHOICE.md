# ADR 051: calibrated-t20-05, with bowling speed, stamina and the bowler's choice of ball

## Status

Built and switched on for new T20 exhibitions with the world's clubs on branch `feature/t20-05-release`, 27 December 2026. In force once that branch merges. The values are final, and the model's hash is pinned.

The owner approved the ball sets, the three answers (picked it, played it as it came, fooled), an edge of up to 5 wins in 100, releasing speed and ball choice in one version, and Halen Orinmere being able to pass 160 in this version. On 26 December 2026 the owner accepted the speed and stamina values of the [second speed trial](../pavilion/step13/PACE_TRIAL_2.md), and put Halen Orinmere in Moonstone Bay's suggested eleven for this version only. The [ball choice trial](../pavilion/step13/BALL_CHOICE_TRIAL.md) then passed every mark it measured, and so did the [last check with captain V9](../pavilion/step13/T20_05_V9_CHECK.md).

## Decision

**One new match version carries both halves.** Nothing older is widened. Each new part has its own number:

| Part | Version |
| --- | --- |
| Model | `calibrated-t20-05`, with the pack `LC_CALIBRATED_T20_05_BOWLING_V1` |
| Conditions | `LC_T20_CONDITIONS_V2` (stamina in place of fatigue) |
| Match engine and manifest | `LC_T20_MATCH_V4` |
| Set-up request | `LC_T20_SETUP_V4` |
| Ball record | `LC_T20_BALL_RECORD_V1`, in one `BALL_RECORDED` event after each delivery |
| Super-over record | `LC_T20_SUPER_OVER_RECORD_V4` |
| Watched captain | `LC_T20_TACTICAL_CAPTAIN_V9` |
| Directive journal | `LC_DIRECTIVE_JOURNAL_V5` |
| Match export | `LC_ARCHIVE_V15_T20_SPEED_AND_BALLS` |
| Rules the replay depends on | `LC_BALL_SET_V1`, `LC_BALL_READ_V1`, `LC_BOWLER_CHOICE_V1` |

**The game and the trials share one implementation.** The ball functions are in `packages/data/src/balls`, and speed and stamina in `packages/data/src/t20-05/pace.ts`. A test plays the trial's matches through the game's engine and compares every ball.

**The ball is chosen in the step that bowls it.** The state before a ball never holds the next one, so there is nothing for a screen, a save or an export to give away. The bowler chooses unless told otherwise. The existing plan command carries a plan for the spell, or one called ball, in `variationId`. After a called ball the order before it is back.

**Match state keeps its shape.** Stamina is 10,000 less the existing `fatigueBp`. The lasting cost of overs at 160 is counted from the recorded balls.

**What the page is not told.** Until the match is over, the worker leaves out of the page's view the computer side's bowling plans and effort, the batting plans it has set since the last ball, and its bowlers' exact stamina. It also withholds the explanation of a ball bowled by the computer side.

**A V5 journal always exists and always travels,** because a match without one would be captained by V6 after import. It holds every bowling order. One that asks for a length calls one ball at a time. One that forbids a length (no yorkers at the death, no short balls, or one short ball an over kept for one ball) is a limit on the bowler's own choice.

**The limit travels in the plan command.** The bowler chooses inside the step that bowls the ball, from the recorded state alone, so the limit has to be recorded. It is a suffix on the standing order in `variationId`: `bowlers-choice.no-yorkers`, `plan-swing.no-short`. There is one spelling only, and the engine refuses any other. The command's shape is unchanged. The chooser takes the lengths as an optional input, `leftOut` in `packages/data/src/balls/choice.ts`, which the trials never set, so their matches stay ball for ball the same. A ball called by hand is bowled whatever the limit says. A new over starts without a limit and the standing orders set it again, so it ends with the order; a limit still standing when the order is taken back, or the bowling is left to a computer captain, is lifted before the next ball.

**One rule decides which export holds which match:** a table in `packages/persistence/src/archive.ts`, by model and then by journal version. The writer picks from it and the reader checks against it.

| Match | Journal | Export |
| --- | --- | --- |
| `calibrated-t20-04` | none or V1 | V11 |
| `calibrated-t20-04` | V2 | V12 |
| `calibrated-t20-04` | V4 | V14 |
| `calibrated-t20-05` | V5 | V15 |
| Either, any other pairing | | Refused |

**No unreleased marker.** While the values could change, a marker in the model registry made every normal start refuse the model. It was removed when the hash was pinned. A change of value now needs a new model.

**Who starts one.** The page names `calibrated-t20-05` for quick, guided and custom T20 matches with the world's clubs, edited players included. Imported rosters, scenarios, careers, tournaments, tours, auctions, rain and review matches keep the model they had. `calibrated-t20-04` still reopens, imports and plays on, and the page no longer starts one.

**Likely total and win chance.** Both read a table measured on this model with captain V9 on both sides. Earlier models take the win chance from the autopilot's table; here the captain's scored better on chases V9 played, in both halves of the data (Brier 0.130 against 0.149, and 0.094 against 0.111), and V9 is in every match on this model.

### The suggested eleven

`suggestedElevenT2005` (`packages/data/src/t20-05/eleven.ts`) is the usual suggestion with Halen Orinmere in place of Moonstone Bay's specialist bowler with the lowest bowling score, batting last: the ball trial's swap. The world file, its hash and `suggestedEleven` are unchanged, and no set-up version was needed, because a set-up records the eleven that was picked and not how it was suggested. The catalogue sends it beside the usual one, as `suggestedT2005`.

## Consequences

- Every older model, match, save and export is as it was.
- A `-05` match cannot be opened by an older build. No `-05` match played before release opens, because the hash changed with the values.
- V9 was measured on 1,200 matches before release. The trials put its steps on captain V6.
