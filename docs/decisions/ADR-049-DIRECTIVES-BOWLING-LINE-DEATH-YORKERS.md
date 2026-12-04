# ADR 049: the bowling-line and death-yorker standing orders

## Status

Proposed in the draft pull request from branch `feat/directives-bowling-line-yorker`, 4 December 2026. Owner decision 4 of 4 December 2026 ([record](OWNER_DECISIONS_2026-12-04.md), section 4: the bowling-line and death-yorker standing orders are switched on, in a separate pull request after #252). They were held back until `calibrated-t20-04` ([design](../design/TACTICAL_DIRECTIVES.md), section 7, decision 2), which [ADR 048](ADR-048-GAMEPLAY-MODEL-T20-04.md) released for new standalone T20 exhibitions with the world's clubs.

## Decision

**The orders.** Two side-level bowling orders join the standing-order sheet:

- **Bowling line** (`line`): `OFF`, every bowler bowls the off-stump line on every ball. Only the off line is offered. The leg line is refused by the contract while it measures clearly worse (round 4, A7; the measurement below).
- **Death yorkers** (`deathYorkers`): `ALL`, a pace bowler in overs 16 to 20 bowls every ball a yorker; `NONE`, a pace bowler in overs 16 to 20 bowls the plan's yorkers at a good length. A spinner is never affected. A bowler with no public bowling style counts as pace, as in round 4. `ALL` also stands over a short-ball quota at the death.

Both are offered only in a `calibrated-t20-04` match, the only model with the line channel and the spell predictability term that make them a trade rather than a dominant choice (design, section 4c). Every other match is unchanged and shows no new control.

**The compiler** (`compileT20BowlingDirectives`, `packages/ai/src/directives.ts`). After the spell plan, the short-ball quota and the one-short-ball-an-over limit, the death-yorker order sets the length (source `DEATH_YORKERS`), then the line order sets the line (source `LINE`, from the plan's own line, stumps by default). The compiled plan gains `line` (null when no line order is set). With neither order the compiler's output is unchanged apart from `line: null`. Captain V7's own sheet never sets either order, so V7 plays exactly as before.

**The live runtime** (`apps/web/src/match/directive-runtime.ts`). The plan sent is `SET_BOWLING_PLAN` with the plan's five fields only (`bowlerId`, `line`, `length`, `variationId`, `effort`). Without a line order the plan's current line stands. The hand plan the compiler starts from now includes the hand-set line. The delivery inspector and the standing-orders panel name the new sources: "Line off stump (would have been stumps): Bowl the off-stump line" and "Length yorker (would have been good length): Yorkers at the death: every ball a yorker".

**The journal: `LC_DIRECTIVE_JOURNAL_V2`** (`packages/contracts/src/directive-journal.ts`). `LC_DIRECTIVE_JOURNAL_V1` is unchanged and still refuses both orders, the `LINE` and `DEATH_YORKERS` sources and the `line` field. V2 is V1 plus the two optional sheet orders, the two source kinds and the `line` field. A journal becomes V2 only when a sheet with one of the new orders is set, and only in a `calibrated-t20-04` match (`journalWithDirectiveSheet`; the worker refuses the orders on any other model with "Bowling-line and death-yorker orders are available in T20 exhibitions on calibrated-t20-04 only."). Upgrading keeps every entry as it was. A journal never goes back from V2 to V1: the save refuses it (`DIRECTIVE_JOURNAL_VERSION_DOWNGRADE`). So every journal that never uses the new orders stays V1, byte for byte.

**The archive: `LC_ARCHIVE_V12_T20_EXHIBITION_DIRECTIVES`** (`packages/persistence/src/archive.ts`). V11's layout, with `directive-journal.json` required and V2. It holds only a `calibrated-t20-04` match with a V2 journal. V8 and V11 refuse a V2 journal, V12 refuses a V1 journal, and a V2 journal on any other model is refused at export (`ARCHIVE_DIRECTIVES_VERSION_MISMATCH`). A `calibrated-t20-04` match without the new orders still exports as V11, and every older archive reads as before. A build from before this change refuses a V12 file.

**JSON schemas.** Ten new schema files (the V2 journal, entries, sheet, source and kinds, the two order enums and `AnyDirectiveJournalSchema`); no existing schema file changes.

## Measurement: A4 to A7 through the game's compiler

Round 4 ([C6_CALIBRATED_T20_04_ROUND4.md](../pavilion/stage-c/C6_CALIBRATED_T20_04_ROUND4.md)) measured these orders with a research compiler. They are re-measured here through the game's compiler on the released path (`scripts/stage-c/t2004/t2004-directives-measure.ts`): every match an `LC_T20_SETUP_V3` set-up on `calibrated-t20-04`, captain V6 on both sides asked before every ball, the side with the orders compiling V6's advice through `compileT20BowlingDirectives`, as captain V7 does. Round 4's design: corpus seeds by repeats 0 to 4, each arm playing every seed twice (the orders on each side), 1,000 matches an arm, paired with round 4's baseline match of the same seed (`cand-baseline.json`, which the release reproduced ball for ball). The tests are round 4's (`dominanceTests`). Summary: [`directives-dominance.json`](../pavilion/stage-c/c6-t2004-release/directives-dominance.json), by `scripts/stage-c/t2004/t2004-directives-summary.ts`.

Paired change for the side with the orders, mean and 95% interval (1,000 matches an arm). Round 4's research figures are in brackets where they differ.

| Arm | Share of decided matches, % (95%) | Match points | Wickets taken | Runs conceded | Test | Result |
| --- | --- | --- | --- | --- | --- | --- |
| Off-stump line, every ball | 49.6 (46.4 to 52.8) | -0.004 (-0.023 to +0.015) | +0.01 (-0.07 to +0.09) | +0.95 (-0.07 to +1.98) | A6: interval contains 0; wickets and runs both up | PASS |
| Leg-stump line, every ball (not offered) | 47.0 (43.8 to 50.2) | **-0.029 (-0.048 to -0.009)** [round 4: -0.029 (-0.049 to -0.010)] | -0.41 (-0.50 to -0.33) | +2.78 (+1.81 to +3.76) | A7: interval not wholly above 0 | PASS |
| Death, pace: every ball a yorker | 49.9 (46.7 to 53.1) | -0.001 (-0.011 to +0.009) | -0.04 (-0.07 to -0.01) | -0.14 (-0.33 to +0.05) | A4: mean at or below 0 | PASS |
| Death, pace: no yorkers | 49.9 (46.7 to 53.1) | -0.001 (-0.010 to +0.008) | +0.01 (-0.01 to +0.03) | -0.01 (-0.22 to +0.20) | A5: interval not wholly above 0 | PASS |

All four tests pass, as in round 4, with the same paired means. Against round 4's research arms, match by match (seed and side): every-ball-a-yorker is identical in all 1,000 matches; the off line in 978, the leg line in 972 and no yorkers in 977. Every other match differs only in the death overs (the executed lengths of pace balls, and in 2 or 3 matches a few runs), and the winner is the same in every match but one (leg line). That is consistent with the game's one-short-ball-an-over limit, which the research compiler did not apply and which every-ball-a-yorker overrides at the death; it was not traced ball by ball.

**Every miss and weak point, listed.**

- A6 passes on its means only: the off line's extra wickets (+0.01 a match) and extra runs conceded (+0.95) both have intervals that include 0. The off line is a trade by the test's wording, not a measured gain in wickets.
- The leg line is clearly worse (A7's interval is wholly below 0: about 3 match points in 100 lost, 0.4 fewer wickets and 2.8 more runs conceded a match). It passes A7, which only asks that it not dominate, but it is left off (owner instruction, scope item 4): the contract refuses `LEG`.
- Every ball a yorker at the death costs a few wickets (-0.04 a match, interval wholly below 0) for no significant saving in runs; it no longer beats the captain's mix (round 4's purpose), and nothing here makes it a gain.
- No yorkers at the death changes nothing measurable.
- This measures the orders against captain V6 with V6 on the other side, as round 4 did. It does not measure the orders against captain V7, nor on any model but `calibrated-t20-04`; the orders are not offered elsewhere.
- These are simulated matches on the frozen 100-seed T20 corpus (`tests/fixtures/t20/seed_corpus.json`); no Cricsheet data and no holdout are read.

## Consequences

- Players of a new T20 exhibition with the world's clubs get two new orders; nothing changes for any other match, save or archive.
- A save or export made with the new orders cannot be opened by an earlier build (the V2 journal and V12 archive are new versions).
- The leg line stays off. It can be offered later only with a new measurement that no longer shows it clearly worse.
- Captain V7 does not use the new orders.
