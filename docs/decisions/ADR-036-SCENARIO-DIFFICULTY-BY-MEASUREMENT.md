# ADR 036: Scenario difficulty labels by measurement (calibrated T20 challenges)

## Status

Proposed in the pull request from branch `stage-c/calibrated-followup` (Stage C slice C8B), 29 November 2026. Owner direction of 29 November 2026: "complete following your advice", the advice being to adopt the rule C8 proposed (`docs/pavilion/stage-c/C8_CALIBRATED_PROJECTIONS.md`, section 6) and apply it to the six calibrated T20 challenges.

## Context

Stage 12 set every challenge's label (STANDARD, HARD, ELITE) by hand, with no measurement and no recorded rule. Rollout step 2 (ADR 035) moved the six T20 challenges to `calibrated-t20-03` on new seeds as `LC_SCENARIO_CHALLENGE_V2` definitions and kept the hand-set labels. C8 then measured, for each challenge, how often the player's side wins from similar situations on the challenge's own model (`scripts/rollout/scenario-difficulty.ts`, 4,000 seeds and both team pairings a model; record `docs/pavilion/stage-c/c8/scenario-difficulty.json`).

## Decision

A scenario challenge's label is set from that measured rate (the share of similar matches the player's side wins outright, ties not counted as wins):

| Measured player win rate | Label |
| --- | --- |
| 50% or more | STANDARD |
| 20% to under 50% | HARD |
| under 20% | ELITE |

The point estimate decides the label. Where the 95% interval crosses a boundary the label is still set by the estimate, and the record says so.

Applied to the six `calibrated-t20-03` definitions (the current V2 pack):

| Challenge | Old label | Measured (95% Wilson interval; similar matches) | New label | Near a boundary? |
| --- | --- | --- | --- | --- |
| Death-overs chase | HARD | 65.6% (57.0 to 73.3; 128) | **STANDARD** | No: the interval lies wholly above 50% |
| Tail-end chase | ELITE | 17.9% (10.0 to 29.8; 56) | ELITE | **Yes: the interval crosses 20%** |
| Hold the line | STANDARD | 99.1% (95.0 to 99.8; 110) | STANDARD | No |
| Nineteen to defend | ELITE | 6.2% (2.9 to 12.8; 97) | ELITE | No |
| Level at the death | HARD | 77.1% (63.5 to 86.7; 48) | **STANDARD** | No: the interval lies wholly above 50% |
| Ten to defend | ELITE | 9.4% (4.4 to 19.0; 64) | ELITE | No, though its upper bound (19.0%) is close to 20% |

Not changed:

- **The retired `synthetic-alpha-01` definitions** (`RETIRED_SCENARIO_PACK`, `LC_SCENARIO_CHALLENGE_V1`) keep their labels exactly, so an attempt started on one still resolves to its own definition and hash. (On `synthetic-alpha-01` the rule would reproduce five of the six hand-set labels; Nineteen to defend, 20.4%, sits on the HARD and ELITE line.)
- **The one-day and red-ball challenges** keep their hand-set labels: nothing measured them.

## Consequences

- **Personal bests for the two relabelled challenges start afresh.** The label is part of the definition; personal bests are keyed by the definition's hash (ADR 035, "Scenario challenge"), so the Death-overs chase and Level at the death show "Not attempted yet." again. This is accepted: the calibrated V2 definitions only went live on 29 November 2026. Records under the old hashes stay in the ledger unchanged; nothing is deleted or migrated.
- **An attempt started on a superseded definition** (same seed, briefing and objective, label HARD) is not found by its hash any more, so the worker falls back to the current definition, as it always has when no definition matches (`challengeForAttempt` in `apps/web/src/match/match.worker.ts`). It is scored against the same objective and recorded under the hash it started with; its banner shows the new label.
- **No persisted format changes.** `LC_SCENARIO_CHALLENGE_V2` is the current shipped version and its schema is unchanged; only the data of two V2 definitions changes. V1 is untouched. The scenario record ledger (`LC_SCENARIO_RECORD_LEDGER_V1`) stores ids and hashes as before.
- **No engine, generator, probability pack, random stream or outcome change.** The seeds, checkpoints and briefings are unchanged; the unit test that replays every challenge to its checkpoint still passes.
- [Inference] The measurement uses the fixture autopilot on both sides, not a player against computer captain V6, so it describes how such situations tend to go, not how hard each challenge is for a good captain. A rate measured with the player's side under the computer captain would be a better basis and could move labels again (C8, section 8).

The pack's labels are checked against the record by `tests/unit/c8-calibrated-projections.test.ts` ("every calibrated T20 label is the ADR 036 rule applied to its measured win rate").
