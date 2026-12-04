# Granular tactical directives: inventory, design and measurement (P1 item 3)

**Update, 2 December 2026: stage 1 is built** on branch `p1/directives-stage1` (draft pull request, not merged) under the owner's decisions C1, C5 and C6; see [section 9](#9-stage-1-as-built) and [ADR 043](../decisions/ADR-043-TACTICAL-DIRECTIVES-STAGE1.md). Sections 1 to 8 are the design and research as written; the status paragraph below describes that research pass.

**Status (research pass): design and research only.** Nothing here changes the game. The engines, the generator, `DELIVERY_DRAW_REGISTRY`, the probability packs and `EXP_LUT`, the model registry, every default, the computer captains and every persisted format are unchanged. The new code is research code under `scripts/tactical-directives/` and one unit test. No gate is marked passed; the owner decides what is built.

**Authority.** Owner production directive, P1 item 3: granular tactical directives (per batter: aggression by phase, rotate strike, target a bowler; per bowler: line and length plan, short-ball use, yorker focus at the death; field: specific placements and presets per batter).

**Revision.** Branch `p1/tactical-directives`, based on `main` at `c22b36e`, 2 December 2026. Measured with captain `LC_T20_TACTICAL_CAPTAIN_V6` on `calibrated-t20-03` (the model of new T20 games) and `synthetic-alpha-01` (older T20 games, every one-day and red-ball game).

## Headline

1. **Most of what the directive asks for can already be expressed in inputs the engine reads.** Aggression, intent, line, length and effort all move outcome probabilities today. What is missing is a way to give a *standing order* (the bowling plan and field reset every over, and nothing applies a plan per batter or per bowler), plus a computer captain that uses the line or the field at all. A directive layer that compiles standing orders into the existing commands, ball by ball, needs no new model, no new draw and no change to replays (stage 1 below).
2. **Three inputs are idle or misleading today.** No T20 or one-day captain ever changes the line (it is stumps on every ball); the T20 captain computes a field intent and never applies it; `variationId` accepts only `stock`. Worse, the field registry's sectors run in the opposite direction to the recorded shot sector (ADR 041), so a field placed "for" a batter's off-side shots protects the leg side in the engine. Per-batter field placements must wait for a model version that fixes this (stage 2).
3. **Measured (1,000 matches an arm, paired against the captain on the same seeds, `calibrated-t20-03`):** targeting the fifth bowler is a fair trade (+1.2 runs an over off him for +1.8 wickets per 100 balls; no change in results). The off-stump line is slightly worse than stumps and the leg-stump line is clearly worse (42.1% of decided matches, 7.5 more runs conceded an innings), because nothing in the model rewards either. A yorker on every death ball is slightly *better* than the captain's varied death plan (+0.016 match points, 95% interval +0.005 to +0.027; 0.7 fewer runs conceded): **the one dominant choice found**, because the model has no cost for predictability. Section 4.
4. **So the design needs two new mechanisms before the bowling directives are worth having:** a predictability cost (a batter gets used to a repeated length) and a line mechanism with an upside for the off-stump channel. Both are bounded design choices, not fits (Cricsheet records no line, length or field), and both need a new model version.

## 1. Inventory: from player choice to probability

### 1a. The pipeline

A choice becomes a probability in four steps, the same for the user and the computer captain:

1. **Command.** The user's controls, the tactical assistant's presets (`packages/projections/src/tactical-briefing.ts`, `LC_TACTICAL_BRIEFING_V1`) and the computer captains (`packages/ai/src/`) all produce the same commands: `SET_BATTER`, `SET_BOWLER`, `SET_BATTING_PLAN`, `SET_BOWLING_PLAN`, `SET_FIELD` (`packages/contracts/src/t20-match.ts`, `odi-match.ts`). Actors are `USER:<team>` or `AI:<team>`. Commands are recorded in the event chain, so a match replays from them, not from captain code.
2. **Engine state.** `packages/simulation/src/t20-match.ts` (and `odi-match.ts`) keeps `battingPlans` per batter (persist until changed), one `bowlingPlan` and the `fieldSlots`. **On every `BOWLER_SELECTED` the bowling plan resets to stumps, good length, normal effort, `stock`, and the field resets to the phase default** (`DEFAULT_BOWLING`, `defaultSlots`).
3. **Generator request.** `reduceEvent` builds one `GenerateDeliveryRequest` (`packages/contracts/src/generator.ts`) per ball: `batting.aggression`, `batting.intent`, `batting.attemptedStroke` (always true), `batting.shotSectorWeights` (a player attribute), `bowling.line`, `bowling.intendedLength`, `bowling.effort`, `bowling.variationId` (literal `stock`), `bowling.fatigueBp`, the 9 field slots (sector, depth, slip role, catching and throwing) and the keeper.
4. **Probability.** `packages/simulation/src/generator.ts`: eleven frozen draws (executed length, legality, contact, sector, dismissal, stumping, catch chance, catch conversion, runs, run out, run-out end), each a categorical over integer logits in basis points through the integer probability service and `EXP_LUT`. `synthetic-alpha-01` uses the base packs; `calibrated-t20-03` adds the skill V5, delivery V4 and tactics V1 components as extra terms on the same categories.

### 1b. Every tactical input, its effect and who uses it

Coefficients are basis points of logit (10,000 bp = 1 logit unit). "sa01" is `synthetic-alpha-01`; "c03" adds what `calibrated-t20-03` adds on top.

| Input (command) | Generator field | sa01 effect | c03 adds | One-day (sa01 only) | Used by the computer captain | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| Selection, batting order (`SET_BATTER`) | ratings of striker | every skill term | skill V5 terms | same as sa01 | `suggestedEleven`, fixed order | Moves outcomes (weakest eleven: captain wins 86.3% on c03, [C7](../pavilion/stage-c/C7_AGGRESSION_BALANCE.md) 5a) |
| Bowler choice (`SET_BOWLER`) | control, movement, fatigue, style; variation (c03) | movement, control on length, legality, bowled/lbw | skill V5, variation | same | V6 death reservation, pace preference; one-day V2 phase scores | Moves outcomes (weakest bowler first: 66.3%, C7 5a) |
| Aggression 0 to 4 (`SET_BATTING_PLAN`, per batter) | `batting.aggression` | contact: miss +2,500, ground -1,500, aerial +4,500, edge +2,500, hit wicket +1,000 per level above 2; stumping only above 2 | contact and run-value aggression terms, catch-chance per level, top-level powerplay slog +2,300 (delivery V4), run-out per level, attacking into a spread field (deep fielders), length by aggression | same as sa01 | V6 batting policy V3 (phase, wickets, rate, tail) | Moves outcomes strongly (all-out 4: 54.3%; blocking 0: 90.8%; C7 5b) |
| Intent NORMAL, ROTATE, PROTECT (`SET_BATTING_PLAN`) | `batting.intent` | single +3,500 (ROTATE) or -5,000 (PROTECT); run out +2,500 when ROTATE | same | same | T20: NORMAL and ROTATE, never PROTECT; one-day V2: all three | Moves probabilities; no isolated measurement yet |
| Line OFF, STUMPS, LEG (`SET_BOWLING_PLAN`) | `bowling.line` | sectors on the line's side x1.25; wide +2,000 on LEG; bowled +4,000 on STUMPS; no lbw on LEG | nothing | same | **never changed** by any captain; reset to STUMPS each over | Moves probabilities, but no upside for OFF or LEG (section 4) |
| Length YORKER, FULL, GOOD, SHORT | `bowling.intendedLength` | executed length 70% intended, 25% neighbours, 5% gross error to full toss or full; yorker miss +2,000, aerial -1,000; full toss aerial +5,000; short aerial and edge +1,500 | tactics V1 length terms on contact, runs, bowled/lbw, length by aggression | same | V6: good (powerplay), full (middle), V5 death mix by ball of the over; one-day V2: full, good, yorker | Moves probabilities; yorker vs good length -6.6 runs an innings forced ([C5](../pavilion/stage-c/C5_TACTICS_AND_REFIT.md) 7b); no plan changes results (C7 5a) |
| Effort CONSERVE, NORMAL, MAXIMUM | `bowling.effort` | wide and no-ball +1,500 (max) or -1,000 (conserve); fatigue x1.3 or x0.8 | tactics V1: miss and edge +1,000, four and six +1,000, accuracy -1,500 per step | same | V6: conserve when tired, maximum at the death when fresh | Moves probabilities; no measurable result effect (C7 5a); fatigue barely matters in T20 (C5 7e) |
| Variation (`variationId`) | literal `stock` | none | none (c03 reads the *rating*, not a choice) | same | no | **Cosmetic**: the engine refuses anything but `stock`; the assistant's `BOWLING_VARIATION` control has nothing to set |
| Field (`SET_FIELD`, 9 named slots) | sector, depth, slip role, ratings | covering fielder sets catch chance, stop, run value, run out | ring and deep cover on run value, spread field x aggression, slip cordon on edges | same registry plus long-off | T20: **never** (field intent computed, not sent); one-day V2: three presets | Moves outcomes (two-slip field all innings: 64.2%, C7 5a), but sector orientation is mirrored (ADR 041) |
| Shot sector weights | `batting.shotSectorWeights` | sector draw | same | same | player attribute | Not a tactic |
| Attempted stroke | `batting.attemptedStroke` | always true | | | | Not exposed (no "leave") |

Notes:

- **The registry runs the other way.** The field registry (`packages/data/src/defaults.ts`) numbers sectors with slips at 7 and fine leg at 1; the recorded shot sector (ADR 013) has third man at 0 and fine leg at 7. `coveringFielder` compares them directly, so a cover drive (sector 2) is fielded by deep square leg ([ADR 041](../decisions/ADR-041-SHOT-SECTOR-CONVENTION.md), "Known engine inconsistency"). The registry is also not reflected for a left-hander. The line weighting follows ADR 013, so the off-stump line sends shots to recorded sectors 0 to 2, which the engine fields with fine leg and deep square leg.
- **The T20 registry has 11 positions and only four deep ones** (deep square leg, fine leg, deep cover, long-on). A "five on the boundary" death field cannot be set in T20 today.
- **The live opponent adds two temperaments** (`apps/web/src/match/ai-opponent.ts`, `matchAware` and `clubStyle`): a yorker at maximum effort to a new batter, and chase aggression overrides. They are command-level rules on the same inputs.
- **The tactical assistant's presets** (`BAT_*`, `BOWL_*`, `FIELD_*`) are one-shot patches of the same three commands; `BOWL_DISCIPLINED_CHANNEL` and `BOWL_CONSERVE_SPELL` set the off-stump line, the only place the game offers a line other than stumps. A preset lasts until the over ends.
- **Red-ball** uses the same inputs and the red-ball captain; it is out of scope for this item.

### 1c. By model

| | `synthetic-alpha-01` (T20 and one-day) | `calibrated-t20-03` (new T20 games) |
| --- | --- | --- |
| Inputs read | all of 1b | all of 1b, plus the bowler's variation rating |
| Aggression price | flat across phases | rises at the top level in the powerplay (C7: 0.129 extra wickets per extra run, real 0.126 to 0.155) |
| Length, effort | only the base length terms and the legality and fatigue terms | tactics V1: length on contact, runs and bowled/lbw; effort on contact, runs and accuracy |
| Field | one coverage term | ring and deep cover, spread field, slip cordon |
| Line | as 1b | as 1b (no calibrated term) |

The one-day engine always generates with `synthetic-alpha-01` (`odi-match.ts`); the candidate `calibrated-odi-01` is research only ([D1](../pavilion/stage-d/D1_ODI_CALIBRATION.md)). Every directive below works in the one-day engine through the same commands; the one-day captain would need its own version.

## 2. Design principles

1. **A directive is a standing order compiled into existing commands.** "Attack their fifth bowler" becomes, before each ball, the `SET_BATTING_PLAN` the side would have sent by hand. The engine never sees a directive; it sees the commands, which are recorded. Replays, the scoring kernel and the generator are untouched.
2. **Same set for everyone, public inputs only.** The compiler reads only what the captain's public view holds (opposition XI public skills, bowler of the over, style, phase, score, ball of the over). A computer captain chooses from the same directive set through the same compiler. No seed, draw, hidden rating or future action.
3. **No free lunch.** Every directive must have a measurable cost as well as a benefit, and a counter for the other side. Section 4 shows which current inputs fail this; those directives wait for a mechanism.
4. **New mechanisms only as terms on existing categories.** No new draw, no reordered draw, no new category, no run or result multiplier, no forced outcome. Every term bounded to 7,000 bp (0.7 logit units, the C5 tactics rule) and integer, through the existing probability service and `EXP_LUT`. A request field that only a new model reads, as `variationRating` is for the calibrated models.
5. **Explainable.** Every directive must show up in the delivery inspector (PR #225) as a named reason for an input value or as a named term.

## 3. The directive set

### 3a. Stage 1: compiled to existing inputs (no model change)

| Directive | Options | Generator input changed | Effect size and basis | UI | Computer captain | Inspector shows |
| --- | --- | --- | --- | --- | --- | --- |
| **Tempo by phase** (per batter) | a level for overs 1 to 6, 7 to 15, 16 to 20 (0 to 4); roles Anchor (1, 2, 3), Floater (2, 2, 4), Finisher (2, 3, 4); captain's choice | `batting.aggression` | C7 phase table: each level buys about 1 to 2 runs an over for 1 to 2 more wickets per 100 balls; price 0.13 to 0.17 extra wickets per extra run on c03 (real middle-to-death 0.126 to 0.155, C4 4e and C7 2) | three steppers or a role chip on each batter card in the batting order | V7 assigns roles from public batting skill (power and timing high: Finisher) and keeps V6 as the default | "Aggression 3: set by tempo directive (Finisher, overs 16 to 20); captain would play 4" |
| **Rotate strike / farm the strike** (per batter or per pair) | Rotate, Normal, Protect; "farm": the weaker partner rotates, the set batter plays normally | `batting.intent` | single +3,500 bp (ROTATE), -5,000 (PROTECT); run-out +2,500 when rotating (design values, not fitted). Not yet measured in isolation | toggle on the batter card | V6 already rotates a tail-ender (BATTING_POLICY_V3); V7 adds "farm" for a tail-ender with a set specialist | "Intent ROTATE: farm the strike for (specialist)"; the run-out row names the +2,500 |
| **Target a bowler / see a bowler off** (per batter or side) | target: the fifth bowler or a named bowler, +1 or +2; see off: the strongest or a named bowler, -1 or -2; not in the last over | `batting.aggression` against that bowler only | **measured** (section 4): +1 against the fifth bowler: +1.20 runs an over, +1.77 wickets per 100 balls off him; no change in results | pick a bowler from the opposition list in the pre-match briefing or between overs | V7 targets the fifth bowler only when the chase rate or the phase calls for more runs; the bowling captain's counter is to bowl that bowler less (already possible) | "Aggression 3: targeting (bowler), the side's fifth bowler" |
| **Spell plan** (per bowler) | effort Conserve, Normal, Maximum by phase | `bowling.effort` | C5 7b: maximum minus conserve +3.4 runs an innings (interval spans 0); fatigue small in T20 | per-bowler row in the bowling plan | V6 rule unchanged | effort row names the directive |
| **Short-ball quota** (per bowler) | 0, 1 or 2 short balls an over, on chosen balls; capped at one an over in T20 by the compiler (playing condition), two in a one-day match | `bowling.intendedLength` = SHORT on those balls | sa01: aerial and edge +1,500; c03 tactics: pad -2,000, aerial +1,000 per aggression level, six +1,500, bowled -5,000, lbw -6,000. Not measured in isolation; design values | count picker per bowler | V5 already bowls one bouncer an over at the death | "Length SHORT: short-ball quota, ball 4 of the over" |

Stage 1 deliberately leaves out the line, the death-overs yorker focus and per-batter fields, which are already expressible but fail principle 3 or are mis-wired (section 4, stage 2).

### 3b. Stage 2: needs a new model version (`calibrated-t20-04`, and later a one-day model)

| Directive or mechanism | New generator input (read only by the new model) | Term (bounded, on existing categories) | Basis | Inspector |
| --- | --- | --- | --- | --- |
| **Field geometry fix (prerequisite)** | none; field registry `LC_FIELD_CONTRACT_02` renumbered to ADR 013 and reflected for a left-hander | none | correctness: ADR 041 | fielders named in the inspector match where the ball went |
| **Per-batter field presets** | none beyond the fix (presets are `SET_FIELD` before the ball, when the striker changes) | existing coverage terms | C7 5a: a poor field costs about 10 runs an innings | "Field: (preset) for left-handers, set by directive" |
| **Predictability** (makes "yorker every ball" and "always short" pay a price) | `bowling.repeatedLengthBalls`: how many of the bowler's previous legal balls *in this over* had the same intended length (0 to 5), public | contact: miss and edge -N x k, ground and aerial +N x k for the same executed length; k about 600 bp, so a sixth straight yorker loses about 0.3 logit of its edge | design choice: real batters premeditate; Cricsheet has no length. Size set so that the measured +0.016 match points of all-yorkers (section 4) turns negative, then checked | a term row "batter has seen 3 yorkers this over" |
| **Line channel** (gives OFF a reason to exist) | none (line is already in the request) | OFF: edge +1,000, pad -1,000, ground runs to the off +0; LEG: pad +1,000, aerial to leg +500, wide +2,000 already | design choice: corridor of uncertainty; bounded; no real yardstick | term rows on edge and pad named "off-stump channel" |
| **Slower ball** (the `stock` lock) | `variationId` values `stock`, `slower`; contract widening | executed length error +, aerial -1,000 x variation, miss +1,000 x variation, effort cost; only for c04 | design choice; uses the existing variation rating | "Variation: slower ball" and its terms |
| **Death field of five** | T20 registry adds long-off and deep midwicket (`LC_FIELD_CONTRACT_02`) | existing coverage | playing conditions allow five outside the ring after the powerplay | field rows |

Each of these changes a stored event hash for a given seed, so each needs the new model version and a new set-up version; none can touch existing models.

## 4. Measurement (research, `calibrated-t20-03`)

**Design.** `scripts/tactical-directives/` (new). The 100-seed frozen corpus, five repeats (seeds suffixed `-c1r<r>`, as C1 and C7), suggested elevens, captain V6 on both sides, asked before every ball (as the live opponent is). Each directive arm plays every seed twice, the directive on each side, so 1,000 matches an arm; the baseline plays each seed once with no directive (500 matches). Every directive match is paired with the baseline match of the same seed: both draw from the same random addresses, so differences are tight. The directive only changes which ordinary command the side sends; every ball is the engine's own `generateDelivery` through `executeT20Command`. A unit test proves that with no directive the harness plays exactly `tacticalT20Step` (same commands and payloads, same recorded deliveries, same final match state; event hashes differ only because command ids carry a different prefix).

Reported: the directive side's share of decided matches (95% Wilson; 50% is no effect), the paired change in match points (win 1, tie or no result 0.5, loss 0), in runs and wickets (95% normal intervals), and mechanism rates (ratio of sums, 95% match bootstrap). File: [`tactical-directives/calibrated-t20-03-summary.json`](tactical-directives/calibrated-t20-03-summary.json).

### 4a. Results

| Arm | Directive side, % of decided (95%) | Match points, paired change (95%) | Runs scored | Runs conceded | Wickets lost | Wickets taken |
| --- | --- | --- | --- | --- | --- | --- |
| Target the fifth bowler (+1) | 49.9 (46.8 to 53.1) | -0.001 (-0.016 to +0.015) | +0.71 (+0.15 to +1.28) | +0.14 | +0.18 (+0.13 to +0.23) | +0.04 |
| Target the fifth (+1), see off the best (-1) | 48.0 (44.8 to 51.1) | -0.019 (-0.039 to 0.000) | -0.60 (-1.52 to +0.32) | -0.67 | -0.07 (-0.15 to +0.01) | -0.04 |
| Off-stump line, every ball | 48.7 (45.6 to 51.9) | -0.012 (-0.028 to +0.004) | +0.23 | **+1.27 (+0.42 to +2.11)** | +0.06 | **-0.21 (-0.28 to -0.14)** |
| Leg-stump line, every ball | **42.1 (39.0 to 45.3)** | **-0.075 (-0.094 to -0.056)** | +1.88 | **+7.45 (+6.51 to +8.38)** | +0.24 | **-0.66 (-0.74 to -0.57)** |
| Death, pace: yorker every ball | 51.7 (48.5 to 54.8) | **+0.016 (+0.005 to +0.027)** | -0.26 | **-0.73 (-0.92 to -0.55)** | -0.03 | -0.01 |
| Death, pace: no yorkers (good length instead) | 49.9 (46.7 to 53.1) | -0.001 (-0.009 to +0.007) | -0.11 | +0.07 | +0.01 | +0.02 |

Runs scored and conceded are per match by the directive side. A chase stops at the target, so a bowling directive can move the directive side's own batting runs too.

### 4b. Mechanisms

- **Target the fifth bowler.** Against him: 9.84 runs an over (9.66 to 10.02) against 8.64, and 6.39 wickets per 100 balls (6.04 to 6.76) against 4.62, over about 17 balls a match. That is 0.089 extra wickets a ball for each extra run a ball, a little cheaper than the real middle-to-death price (0.126 to 0.155) and C7's whole-innings steps, because the fifth bowler bowls mostly in the middle overs. The trade is fair: about 0.7 more runs for 0.18 more wickets, and no change in results.
- **See off the best.** Against him: 5.96 runs an over against 7.57, 4.67 wickets per 100 balls against 6.72. Combined with targeting, slightly negative (interval reaches 0). Giving the best bowler respect costs about as many runs as it saves wickets.
- **Off-stump line.** Bowled falls from 0.91 to 0.62 a match (the stumps term is lost); lbw, catches and wides do not move, because no term rewards the channel. Overs 1 to 15: 4.90 wickets per 100 balls against 5.10. Stumps weakly dominates the off-stump line in this model.
- **Leg-stump line.** No lbw (0.42 a match to 0), fewer bowled (0.61), more wides (1.64 against 1.33 a match), 8.09 runs an over in overs 1 to 15 against 7.80. Clearly dominated, as it should be without a packed leg-side field.
- **Yorker every death ball.** Executed yorkers 72.4% of pace death balls against 30.1% under the captain; full tosses 4.6% against 2.5%; 8.25 runs an over against 8.55, wickets unchanged (7.80 against 7.87 per 100 balls). The captain's V5 mix (two or three yorkers, a bouncer, slower balls) is not rewarded for its variety: nothing in either model makes repetition cost anything.
- **No yorkers.** No measurable change. Only about 30% of the captain's death balls are executed yorkers, and a good-length ball at the death costs about the same.

### 4c. Does any directive dominate?

- **Batting (target, see off): no.** Both are trades with no net effect at 1,000 matches. They are worth offering: they change who scores and who takes wickets, they are cricket-realistic, and neither is a free win.
- **Line: stumps dominates.** On both off and leg the side gives up wickets and gains nothing. Offering the line as a directive now would teach players to leave it alone. Stage 2's line-channel mechanism is needed first.
- **Death length: yorker every ball dominates the captain's mix, weakly** (+0.016 match points a match, about one more win in 60 matches; 0.7 runs an innings). That is the dominant strategy the directive must not ship. Either stage 2's predictability term, or the captain adopting all-yorkers (which would make the AI play unrealistically). The recommendation is the predictability term.

### 4d. `synthetic-alpha-01`

Five arms on the older model (the see-off arm was not run on it; NOT RUN), same design, 500 baseline and 1,000 matches an arm. File: [`tactical-directives/synthetic-alpha-01-summary.json`](tactical-directives/synthetic-alpha-01-summary.json).

| Arm | % of decided (95%) | Match points (95%) | Runs conceded | Wickets lost | Wickets taken |
| --- | --- | --- | --- | --- | --- |
| Target the fifth bowler (+1) | 49.7 (46.6 to 52.8) | -0.003 (-0.017 to +0.011) | -0.21 | +0.23 (+0.18 to +0.28) | 0.00 |
| Off-stump line | 49.7 (46.5 to 52.8) | -0.003 (-0.018 to +0.012) | +1.14 (+0.63 to +1.65) | +0.04 | -0.09 (-0.15 to -0.02) |
| Leg-stump line | 47.6 (44.4 to 50.7) | **-0.024 (-0.039 to -0.008)** | +2.84 (+2.30 to +3.37) | +0.09 | -0.29 (-0.35 to -0.23) |
| Death, yorker every ball | 50.5 (47.3 to 53.6) | +0.004 (-0.003 to +0.012) | -0.25 (-0.39 to -0.11) | -0.02 | -0.01 |
| Death, no yorkers | 50.4 (47.3 to 53.5) | +0.004 (-0.003 to +0.011) | +0.06 | +0.01 | +0.02 |

- Every effect is smaller than on `calibrated-t20-03`, as C5 found for tactics in general: the older model has no tactics component.
- Targeting is a worse trade here: against the fifth bowler +0.38 runs an over (5.68 against 5.30) for +1.68 wickets per 100 balls, and the side scores 0.37 fewer runs (interval -0.76 to +0.02), but results do not move.
- The same ordering holds: stumps beats both other lines (off: bowled 0.36 against 0.55 a match; leg: no lbw and more wides), and yorker-every-ball concedes fewer runs than the captain's mix (6.18 runs an over against 6.36), too little to move results at 1,000 matches.

## 5. Versioning plan

**Principle.** New matches only. Existing saves, archives, exports and replays keep their versions and replay from their recorded commands, as captain V4 to V6 and `calibrated-t20-01` to `-03` did.

| Thing | Stage 1 (compiled directives) | Stage 2 (new mechanisms) |
| --- | --- | --- |
| Model | unchanged (`calibrated-t20-03`, `synthetic-alpha-01`) | new `calibrated-t20-04` (skill V5 and delivery V4 shared; tactics V2 with predictability, line channel and slower ball). Its own hash in `MODEL_REGISTRY`; `-03` unchanged and still replayable |
| Generator | unchanged | new optional request fields read only by `-04` (as `variationRating` is today). `GenerateDeliveryRequestSchema` is strict with literal `generatorVersion`, so this is `LC_CONDITIONAL_DELIVERY_V2` with V1 kept; no new or reordered draw in `DELIVERY_DRAW_REGISTRY`; BigInt basis-point terms through `EXP_LUT` |
| Field registry | unchanged | `LC_FIELD_CONTRACT_02` (ADR 013 orientation, left-hander reflection, two more deep T20 positions); `LC_FIELD_CONTRACT_01` frozen for old matches |
| Commands and event chain | unchanged: directives emit `SET_BATTING_PLAN`, `SET_BOWLING_PLAN`, `SET_FIELD` | `BowlingPlanSchema.variationId` widened for slower balls, which is shared by the T20, one-day and red-ball command schemas: new `LC_T20_MATCH_V2` and `LC_T20_EVENT_CHAIN_V2` (V1 kept), one-day later |
| Set-up | unchanged | `LC_T20_SETUP_V3` naming `-04`, the field contract and the generator version; V1 and V2 kept |
| Directive sheet (persisted) | new record `LC_DIRECTIVE_JOURNAL_V1`, append-only like `LC_DELEGATION_JOURNAL_V1` (each change with `matchRevision`), saved with the match binding and in the career archive and `.lcxxvi` export as a new optional section under a new export version; absent for older matches. It is not needed to replay (the commands are), only to explain | same |
| Captain | `LC_T20_TACTICAL_CAPTAIN_V7` (V6 plus directives: tempo roles, targeting, short-ball quota), `LC_ODI_TACTICAL_CAPTAIN_V3` later; V4 to V6 kept for measurement | V8 on `-04` once the predictability term exists |
| Delivery inspector | `LC_DELIVERY_INSPECTOR_V1` reads the journal (optional) to name the directive behind an input; no hash change | its MIRROR copy of the generator gains `-04`'s terms; a ball it cannot reproduce stays "unavailable" |
| Contracts tests | new schema for the journal: pinned schema counts in `tests/unit/contracts.test.ts` and `scoring-fixtures.test.ts` change | same, plus generator and set-up schemas |

## 6. Staged build plan

1. **Stage 1a, compiler and journal (no result change).** `packages/ai/src/directives.ts` (pure compiler, from `scripts/tactical-directives/directives.ts`), the journal contract `LC_DIRECTIVE_JOURNAL_V1`, worker plumbing that applies the user's sheet before each ball as the opponent proposals already are, persistence with a new export version. Proof: with an empty sheet every corpus match is byte identical; vectors and corpus unchanged.
2. **Stage 1b, UI.** Directive cards: tempo role and steppers and the rotate toggle on the batting order; target and see-off pickers in the pre-match briefing and between overs; spell plan and short-ball quota per bowler. Each card shows the trade-off text of the tactical assistant and, in play, which directive set the current plan. Browser tests at 390 px and 150%.
3. **Stage 1c, captain V7.** Tempo roles, targeting and the short-ball quota through the same compiler; tactical validation at 1,000 matches against V6 (V7 must not lose; no directive arm against V7 may beat it at 95%). Inspector reads the journal.
4. **Stage 2a, model `calibrated-t20-04` research.** Field contract 02, the predictability and line-channel terms, slower ball, in a research generator first (as Stage D did), then the C5 and C7 gates re-run (calibration split only; the holdout stays unread) and this file's arms re-run: yorker-every-ball must no longer beat the mix, the off-stump channel must be a trade, per-batter fields must protect what they say.
5. **Stage 2b, rollout of `-04`** for new T20 games behind `LC_T20_SETUP_V3`, with captain V8, line and field directives switched on, and the inspector's mirror updated. Owner approval needed (new model).
   **Line and death yorkers (4 December 2026, owner decision 4; [ADR 049](../decisions/ADR-049-DIRECTIVES-BOWLING-LINE-DEATH-YORKERS.md)).** `-04` is out for new standalone T20 exhibitions (ADR 048), so the line (off stump only; the leg line stays off) and the death-yorker orders (every ball a yorker, or none) are switched on there, through `LC_DIRECTIVE_JOURNAL_V2` and the export `LC_ARCHIVE_V12_T20_EXHIBITION_DIRECTIVES`. Round 4's A4 to A7 were re-measured through the game's compiler on the released path (ADR 049, Measurement). Captain V8 and field directives are not part of this step.
6. **Stage 3, one-day.** The same directives in the one-day engine on `synthetic-alpha-01` (stage 1 only) and, after the D1 candidate is promoted, its own model version.

## 7. Decisions for the owner

1. **Ship stage 1 (compiled directives: tempo by phase, rotate and farm, target and see off, spell plan, short-ball quota) without a model change?** Recommended: yes; it needs only a new captain version and a new persisted journal and export version.
2. **Hold the line and the death-yorker directives until `calibrated-t20-04`?** Recommended: yes, because today stumps dominates the line and yorker-every-ball beats the captain's mix (section 4c).
3. **Fix the field sector orientation (ADR 041) in `calibrated-t20-04` with `LC_FIELD_CONTRACT_02`?** Recommended: yes; per-batter field directives are meaningless until it is done.
4. **Accept design-choice sizes for the predictability and line terms** (no real yardstick: Cricsheet has no line, length or field), bounded at 0.7 logit and labelled, as the C5 tactics were? Recommended: yes, with the arms of section 4 as the acceptance checks.
5. **Enforce the one-short-ball-an-over playing condition in the directive compiler only** (stage 1), or in a new T20 rules version later? Recommended: compiler only for now; a rules change alters stored hashes.
6. **One-day:** directives on `synthetic-alpha-01` now (stage 1 works unchanged in the one-day engine), or wait for the one-day model? Recommended: wait; the one-day model is far from real one-day cricket (D1), so tactical effects there would mislead.

## 8. Commands, files and validation

Research code (no game file imports it):

- `scripts/tactical-directives/directives.ts`: the pure compiler.
- `scripts/tactical-directives/td-game.ts`: the harness (real engine, captain V6, directive sheets).
- `scripts/tactical-directives/td-measure.ts`: one arm, per-match records.
- `scripts/tactical-directives/td-summary.ts`: pairing and statistics.
- `scripts/tactical-directives/td-run.sh`: all arms in two lanes.
- `tests/unit/tactical-directives-research.test.ts`.

Reproduce (about 15 minutes an arm of 1,000 matches on one core; raw records are not committed, about 1.2 MB an arm):

```bash
NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b
bash scripts/tactical-directives/td-run.sh <raw-dir> calibrated-t20-03 5
node --import tsx scripts/tactical-directives/td-summary.ts <raw-dir> calibrated-t20-03 docs/design/tactical-directives/calibrated-t20-03-summary.json
```

### Validation (Linux container, Node 22, 2 December 2026)

Code tested: `ee24d1a` (research code and test as committed; base `main` `c22b36e`). The measurements were run from the same research code before it was committed. No file under `packages/` or `apps/` changed (`git diff --stat c22b36e` lists only `scripts/tactical-directives/`, `tests/unit/tactical-directives-research.test.ts` and `docs/design/`), so the corpus run was not required.

| Check | Command | Result |
| --- | --- | --- |
| Build | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | PASS (exit 0) |
| Typecheck | `npm run typecheck` | PASS (exit 0) |
| Lint | `npm run lint` | PASS (exit 0) |
| New tests | `npx vitest run tests/unit/tactical-directives-research.test.ts --maxWorkers=1` | PASS, 6 tests |
| Vectors | `npm run vectors:check` | PASS: 24 random-address and 8 state-hash vectors |
| Corpus | `npm run corpus:node` | NOT RUN: nothing under `packages/` changed |
| Full unit suite, browser suites | | NOT RUN locally, left to CI |
| Measurement, `calibrated-t20-03` | `bash scripts/tactical-directives/td-run.sh <dir> calibrated-t20-03 5`, then `td-summary.ts` | 500 baseline and 6 x 1,000 directive matches; summary committed |
| Measurement, `synthetic-alpha-01` | `bash scripts/tactical-directives/td-run.sh <dir> synthetic-alpha-01 5 "baseline line-off death-yorkers-all" "target-fifth line-leg death-yorkers-none"`, then `td-summary.ts` | 500 baseline and 5 x 1,000; see-off arm NOT RUN |

## 9. Stage 1 as built

Built on branch `p1/directives-stage1` (draft pull request, not merged), 2 December 2026, under the owner's decisions C1 (ship stage 1 with no model change), C5 (one short ball an over, enforced in the compiler only) and C6 (one-day directives wait). C2 is unanswered, so there is no line or death-yorker directive. Versions and contracts: [ADR 043](../decisions/ADR-043-TACTICAL-DIRECTIVES-STAGE1.md).

### 9a. What was built, and where it differs from sections 3 and 6

| Stage 1 item (section 3a) | As built | Difference from the design |
| --- | --- | --- |
| Tempo by phase, roles Anchor, Floater, Finisher | `tempo` per batter: a role (its preset levels) or custom levels per phase, each 0 to 4 or "own plan" | none |
| Rotate / farm the strike | `strike` per batter: ROTATE, PROTECT or FARM. FARM on a batter: when the weaker partner (public batting skill) is on strike he rotates; the farming batter plays normally | per batter only, not per pair |
| Target a bowler / see one off | side orders: their fifth bowler (public skill) or a named one, +1 or +2; their strongest or a named one, -1 or -2 | set from the tactics area at any time, not in a separate pre-match briefing |
| Spell plan | effort per phase per bowler (presets: save for the death, flat out, conserve, or custom) | none |
| Short-ball quota | per bowler: none, or one an over on a chosen ball (1 to 6); the schema accepts 2, which the compiler caps at 1 | the cap of one an over applies to every bowling plan the compiler compiles, including V7's (decision C5) |
| Batting orders in the last over | every batting order steps aside when six legal balls or fewer are left | the design said so for targeting only; applied to all batting orders for one simple rule |
| Line, death yorkers, field | not built | C2 open; stage 2 |

How it works:

- **Compiler** (`packages/ai/src/directives.ts`): pure, from the public context only (phase, score, who is at the crease and their public batting skills and team-sheet place, the bowler and their style, the opposition's public bowling skills, and the short balls already bowled this over, read from the recorded plan and deliveries). It changes a value only when an order applies, and records which order set which value.
- **Live match** (`apps/web/src/match/directive-runtime.ts`, `advance-with-captains.ts`, `match.worker.ts`): before every ball the worker asks a "directive seat" for each side the player controls that has orders, as it asks the computer captain. The seat proposes the player's own `SET_BATTING_PLAN` or `SET_BOWLING_PLAN` (actor `USER:<team>`) when the compiled plan differs from the plan in force. The base for the player's side is the plan set by hand (the last plan command the compiler did not produce; the engine's reset plan for a new over). A plan delegated to the computer captain is left to it.
- **Captain V7**: V6's choices, then V7's own orders through the same compiler (ADR 043). New standalone T20 exhibitions use it; every older match keeps V6.
- **Journal and export**: `LC_DIRECTIVE_JOURNAL_V1` beside the save, written in the same transaction as each command it explains. An export is `LC_ARCHIVE_V8_DIRECTIVES` only once the player has set standing orders (the journal holds a `SHEET` entry); any other match exports exactly as before, byte for byte as `main` `790cded` (unit test against a fixture made by that revision), so older builds still read it. Importing an archive without a journal starts an empty journal naming captain V6: the computer side keeps V6 and the player may give orders ([ADR 043](../decisions/ADR-043-TACTICAL-DIRECTIVES-STAGE1.md)).
- **UI** (`apps/web/src/match/StandingOrdersPanel.tsx`): "Standing orders" in the tactics area: the orders in force, the last three applications, the opposition captain's latest, and an editor (native selects and buttons, opened from a summary; no animation). The **Why?** dialog adds a "Standing orders" section naming the order behind the ball's batting or bowling plan, or saying none changed it.
- **Not covered**: career fixtures, tournaments, tours, auctions, scenarios, rain and review exhibitions (no journal, captain V6, no panel), one-day and red-ball matches.

### 9b. Determinism and compatibility evidence

- The 100-match corpus (`LCXXVI_CORPUS_DIR=<dir> npm run corpus:node`) on `main` `1689245` and on the branch: all 300 event, scorecard and chain files byte-identical; the summary and oracle files differ only in `elapsedMs` and so `recordsSha256` ([hash evidence](../verification-p1/tactical-directives/hash-evidence.json)). `npm run vectors:check`: 24 random-address and 8 state-hash vectors pass.
- A match with orders replays from its recorded commands alone on a fresh session, with no journal (unit test). A match without a journal gets exactly V6's proposal, command for command (unit test).
- Old match archives V1, V2, V5 and the frozen `alpha-2026-11-19` export still read, with no journal (unit test).

### 9c. Measurement: V7 against V6, and every stage 1 directive against V7

**Design.** As section 4, through the live opponent's own proposal path (`proposeOpponentT20Command`, the function the match worker's advance loop asks for every computer seat before every ball; `scripts/tactical-directives/td7-*.ts`). `calibrated-t20-03`, the 100 corpus seeds times five repeats, suggested elevens, no temperament flags. Each arm plays every seed twice (the arm's side on each team), 1,000 matches, paired with the baseline match of the same seed (500 matches): V7 against V6 is paired with V6 on both sides; every directive arm gives one side V7 with the arm's orders in place of V7's own, paired with V7 on both sides. Match points: win 1, tie or no result 0.5, loss 0. Runs and wickets per match for the arm's side.

**Round 1** ([summary](tactical-directives/stage1-round1-calibrated-t20-03-summary.json)), captain V7 as first written: V7 was indistinguishable from V6, and **Finisher for batters 5 to 7 beat V7 at 95%**:

| Arm | Arm side, % of decided (95%) | Match points, paired change (95%) | Runs scored (95%) | Runs conceded (95%) | Wickets lost | Wickets taken |
| --- | --- | --- | --- | --- | --- | --- |
| Captain V7 against V6 | 49.9 (46.8 to 53.1) | -0.001 (-0.007 to +0.006) | -0.04 (-0.33 to +0.25) | +0.00 (-0.01 to +0.01) | +0.00 | +0.00 |
| Target their fifth bowler, +1 | 49.9 (46.7 to 53.1) | -0.001 (-0.016 to +0.014) | +0.75 (+0.25 to +1.25) | +0.01 (-0.55 to +0.57) | +0.17 | +0.05 |
| See off their strongest bowler, -1 | 48.1 (45 to 51.3) | -0.018 (-0.035 to +0.000) | -1.56 (-2.44 to -0.68) | -1.45 (-2.12 to -0.78) | -0.24 | -0.05 |
| Batters 1 to 3 Anchor (1, 2, 3) | 43.2 (40.1 to 46.3) | -0.065 (-0.086 to -0.044) | -5.41 (-6.79 to -4.02) | -1.21 (-2.19 to -0.22) | -0.81 | -0.24 |
| Batters 5 to 7 Finisher (2, 3, 4) | 52.8 (49.6 to 55.9) | +0.026 (+0.011 to +0.042) | +0.96 (+0.20 to +1.72) | +0.36 (-0.18 to +0.90) | +0.17 | +0.04 |
| Every batter rotates | 45.2 (42.1 to 48.4) | -0.045 (-0.062 to -0.028) | -6.44 (-7.38 to -5.50) | -1.25 (-1.97 to -0.52) | +0.21 | -0.14 |
| Batters 1 to 4 farm the strike | 49.4 (46.3 to 52.6) | -0.005 (-0.018 to +0.007) | -0.05 (-0.56 to +0.46) | +0.10 (-0.35 to +0.55) | -0.02 | +0.01 |
| Every bowler: conserve, normal, maximum | 48.8 (45.6 to 52) | -0.011 (-0.028 to +0.005) | -0.44 (-1.03 to +0.15) | +0.42 (-0.29 to +1.14) | +0.05 | -0.01 |
| Every bowler: maximum throughout | 48.3 (45.1 to 51.4) | -0.017 (-0.035 to +0.002) | -0.54 (-1.25 to +0.17) | +0.77 (-0.01 to +1.55) | +0.11 | +0.04 |
| Every bowler: one short ball an over, ball 4, all phases | 48.2 (45 to 51.3) | -0.018 (-0.028 to -0.007) | +0.34 (-0.10 to +0.79) | +0.84 (+0.33 to +1.36) | +0.04 | -0.05 |
| No short balls | 49.8 (46.7 to 53) | -0.002 (-0.008 to +0.005) | -0.02 (-0.19 to +0.14) | -0.16 (-0.25 to -0.07) | +0.00 | -0.01 |

That fails the design's own gate (no directive arm may beat V7 at 95%). V7 had not been released, so it was revised: batters 5 to 7 of the named eleven are now its Finishers (commit `ace1f5b`). Every arm was played again against the revised V7.

**Round 2** ([summary](tactical-directives/stage1-calibrated-t20-03-summary.json)), the captain V7 this branch ships:

| Arm | Arm side, % of decided (95%) | Match points, paired change (95%) | Runs scored (95%) | Runs conceded (95%) | Wickets lost | Wickets taken |
| --- | --- | --- | --- | --- | --- | --- |
| Captain V7 against V6 | 52.3 (49.2 to 55.5) | +0.022 (+0.006 to +0.039) | +0.92 (+0.15 to +1.69) | +0.29 (-0.26 to +0.84) | +0.17 | +0.03 |
| Target their fifth bowler, +1 | 50.7 (47.5 to 53.8) | +0.006 (-0.009 to +0.022) | +0.52 (+0.00 to +1.04) | -0.09 (-0.66 to +0.47) | +0.18 | +0.03 |
| See off their strongest bowler, -1 | 48.1 (45 to 51.3) | -0.018 (-0.037 to +0.001) | -1.45 (-2.30 to -0.61) | -0.79 (-1.44 to -0.14) | -0.25 | -0.05 |
| Batters 1 to 3 Anchor (1, 2, 3) | 41.7 (38.7 to 44.9) | -0.081 (-0.102 to -0.059) | -6.41 (-7.71 to -5.11) | -1.58 (-2.52 to -0.65) | -0.90 | -0.27 |
| Batters 5 to 7 Finisher (2, 3, 4) | 50 (46.8 to 53.2) | +0.000 (+0.000 to +0.000) | +0.00 (+0.00 to +0.00) | +0.00 (+0.00 to +0.00) | +0.00 | +0.00 |
| Every batter rotates | 42.2 (39.1 to 45.4) | -0.074 (-0.095 to -0.054) | -7.56 (-8.62 to -6.50) | -1.32 (-2.10 to -0.53) | +0.07 | -0.19 |
| Batters 1 to 4 farm the strike | 50.3 (47.1 to 53.4) | +0.003 (-0.010 to +0.015) | +0.50 (+0.07 to +0.93) | +0.13 (-0.37 to +0.62) | -0.02 | +0.06 |
| Every bowler: conserve, normal, maximum | 48.8 (45.6 to 51.9) | -0.012 (-0.028 to +0.004) | +0.01 (-0.49 to +0.51) | +1.03 (+0.34 to +1.72) | +0.03 | -0.07 |
| Every bowler: maximum throughout | 47.9 (44.8 to 51) | -0.021 (-0.039 to -0.002) | +0.17 (-0.55 to +0.89) | +0.72 (-0.05 to +1.49) | +0.07 | +0.08 |
| Every bowler: one short ball an over, ball 4, all phases | 48.8 (45.7 to 52) | -0.011 (-0.025 to +0.002) | +0.11 (-0.44 to +0.66) | +0.64 (+0.08 to +1.20) | +0.04 | -0.03 |
| No short balls | 50.1 (47 to 53.3) | +0.001 (-0.003 to +0.005) | -0.02 (-0.14 to +0.11) | -0.11 (-0.19 to -0.03) | -0.01 | -0.01 |

**Reading it.**

- **Captain V7 does not lose to V6; it wins slightly**: 52.3% of decided matches (49.2 to 55.5), +0.022 match points a match (+0.006 to +0.039), about one more win in 45 matches, for 0.9 more runs and 0.17 more wickets lost. Almost all of it is the Finisher role for batters 5 to 7; the first V7, without it, was indistinguishable from V6 (round 1: -0.001, -0.007 to +0.006).
- **No stage 1 directive dominates V7.** No arm's match-point interval lies above zero. The best are targeting the fifth bowler (+0.006, -0.009 to +0.022: a fair trade, +0.52 runs for +0.18 wickets) and farming the strike (+0.003, -0.010 to +0.015). Finisher for batters 5 to 7 is now V7's own choice, so that arm changes nothing (exactly zero).
- **Several are clearly worse than V7**, which is what a standing order should be able to be: Anchor for the top three (-0.081; 6.4 fewer runs for 0.9 fewer wickets), every batter rotating (-0.074; 7.6 fewer runs), bowling flat out (-0.021), and the rest are trades whose intervals reach zero (see off the strongest, save effort for the death, one short ball every over in every phase, no short balls).
- **The short-ball quota** costs runs when used in every phase (+0.64 runs conceded) and saves a few when no short ball is bowled at all (-0.11), with no change in results either way: the model gives a short ball no reward in the powerplay and middle overs. This is one more reason for stage 2's predictability term.
- **Effect sizes are small next to results**: the largest favourable change is +0.022 match points (V7 itself). As in section 4, these are synthetic measurements on `calibrated-t20-03`, not real-cricket claims; `synthetic-alpha-01` was not measured for stage 1 (NOT RUN), because new standalone exhibitions, the matches that get V7, are set up on `calibrated-t20-03` (rollout step 2).

### 9d. Commands

```bash
NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b
bash scripts/tactical-directives/td7-run.sh <raw-dir> calibrated-t20-03 5 "baseline-v6 baseline-v7 v7-vs-v6 target-fifth see-off-strongest tempo-anchor-top3"
bash scripts/tactical-directives/td7-run.sh <raw-dir> calibrated-t20-03 5 "tempo-finisher-5to7 rotate-all farm-top4 spell-save-death spell-flat-out short-one-every-over short-none"
node --import tsx scripts/tactical-directives/td7-summary.ts <raw-dir> calibrated-t20-03 docs/design/tactical-directives/stage1-calibrated-t20-03-summary.json
```

About 17 minutes an arm of 1,000 matches on one core of a shared Linux container; two lanes at most. Raw records are not committed (about 1.2 MB an arm).

### 9e. Validation (Linux container, Node 22, headless Chromium, 2 December 2026)

Code tested: commit `ace1f5b` plus the narrow-screen style, spec and document changes committed on top of it in the final commit of the pull request (no change to any file under `packages/` or to the worker after `ace1f5b`). Corpus run on the code of `8c73496`; `ace1f5b` changes only captain V7 and its context, which the corpus does not use.

| Check | Command | Result |
| --- | --- | --- |
| Build | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b`; `npm run build` | PASS (exit 0) |
| Typecheck | `npm run typecheck` | PASS (exit 0) |
| Lint | `npm run lint` | PASS (exit 0) |
| Schemas | `npm run schemas:check` | PASS: 453 JSON schemas (20 new) |
| Fixtures | `npm run fixtures:audit`; `npm run fixtures:engine` | PASS (exit 0) |
| Vectors | `npm run vectors:check` | PASS: 24 random-address and 8 state-hash vectors |
| Corpus | `LCXXVI_CORPUS_DIR=<dir> npm run corpus:node` on `main` `1689245` and on the branch | PASS: 300 of 302 files byte-identical; the other two differ only in `elapsedMs` and `recordsSha256` |
| Unit tests, relevant files | `npx vitest run` on 31 files (the new `tactical-directives-stage1.test.ts`, the V4 to V6 captain and batting-policy tests, unified advance, delegation, delivery inspector, persistence and rollout archives, contracts, scoring fixtures and others) `--maxWorkers=2` | PASS: 314 tests. An earlier run under heavy machine load timed out one rollout step 2 test at its 5 s limit; it passed on its own (4.2 s) and in this run |
| New browser spec | `npx playwright test --config playwright.ui.config.ts --project=chromium tests/ui/tactical-directives.spec.ts tests/ui/delivery-inspector.spec.ts` | PASS: 4 tests (both motion settings each); the new spec also passed 6 of 6 with `--repeat-each=3` earlier |
| Real Chromium look | spec screenshots and a 390 px check | panel, inspector and phone width viewed ([screenshots](../verification-p1/tactical-directives/screenshots/)); at 390 px the page does not scroll sideways |
| Full unit suite, Firefox, Windows | | NOT RUN locally; left to CI |
