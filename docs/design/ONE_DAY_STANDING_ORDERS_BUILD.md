# One-day standing orders, stage 1: build note

Built on 24 December 2026 from [ONE_DAY_STANDING_ORDERS.md](ONE_DAY_STANDING_ORDERS.md), whose nine recommendations the owner accepted (item 227, [record](../decisions/OWNER_DECISIONS_2026-12-07.md)).

On 25 December the owner decided to offer the full set (items 262 and 263): orders that add about 1 to 4 wins in 100 are accepted, the full set is measured together first, and a file saved without orders stays without them after import. The full set together measured above that range: see [The full set together](#the-full-set-together).

## What was built

- **Where.** A new single one-day exhibition between the world's clubs on `calibrated-odi-01` keeps an order journal and shows the standing orders panel. Tournaments, tours, scenarios, rosters, rain matches and matches already in progress do not.
- **How.** `packages/ai/src/odi-directives.ts` (`LC_ODI_DIRECTIVE_COMPILER_V1`) turns the orders into the ordinary batting plan command before each ball. The match engine, generator and probability code are unchanged, and a match replays from its commands with the journal removed.
- **Rules.** The three parts are overs 1 to 10, 11 to 40 and 41 to 50. A set tempo stands until the last over, and the panel says so. In the last over every order steps aside. The computer captain is unchanged and gives no orders.
- **"Why?"** names the order behind a ball's plan. The rule version is recorded on the page for support, not shown to the player.
- **Orders offered.** The whole approved set: Anchor, Floater, Finisher and custom tempo; rotate, protect and farm the strike; target their fifth or a named bowler (+1 or +2); see off their strongest or a named bowler (-1 or -2). The panel gives each one's measured trade-off in a line.

| New format | Contents |
|---|---|
| `LC_DIRECTIVE_JOURNAL_V3` | `format: "ODI"`, the one-day captain (V2, with V3 reserved), and the whole approved batting set. No bowling orders |
| `LC_ARCHIVE_V13_ODI_DIRECTIVES` | The V9 export plus the journal, always present. Refuses T20, roster and `synthetic-alpha-01` matches, and a match without a journal |

A one-day match without orders still exports as V9, byte for byte: a unit test pins a match and its export recorded on `main` at `cf3dae8`. Importing a V9 file gives no orders, because the file cannot show whether the match began with them (accepted by the owner, item 263). A unit test and a browser test cover import, replay and a second export.

## Balance check, each order alone

`scripts/tactical-directives/odo-measure.ts` and `odo-summary.ts`. Each seed is played twice, with the orders on each side, and paired with the same seed without them. Seeds are the frozen corpus from repeat 41 on, outside the calibration repeats and the pilot. Two baselines, as designed: the computer captain's batting plan, and a player who sets nothing (level 2, normal). No real match data was read.

A win is 1 match point and a tie one half. Intervals are 95%, over seeds. With 20 comparisons, about one interval misses zero by chance.

**Against the default plan of a player who sets nothing** (what the game does today)

| Order | Matches | Match points | Own runs | Own wickets lost | Free gain |
|---|---:|---|---|---|---|
| Target fifth bowler, +1 | 1,000 | +0.0330 (+0.0154 to +0.0506) | +6.59 (+5.52 to +7.67) | +0.37 (+0.30 to +0.43) | **Yes** |
| Target fifth bowler, +2 | 1,000 | +0.0280 (+0.0063 to +0.0497) | +6.03 (+4.56 to +7.50) | +0.92 (+0.82 to +1.01) | **Yes** |
| Places 5 to 7 Finisher | 1,000 | +0.0355 (+0.0124 to +0.0586) | +5.67 (+3.92 to +7.42) | +0.70 (+0.62 to +0.78) | **Yes** |
| Places 3 to 5 Floater | 4,000 | +0.0105 (+0.0058 to +0.0152) | +1.41 (+1.20 to +1.62) | +0.31 (+0.28 to +0.33) | **Yes** |
| Top three protect | 4,000 | +0.0236 (+0.0161 to +0.0312) | +4.34 (+3.76 to +4.93) | -0.09 (-0.12 to -0.06) | **Yes** |
| Top four farm the strike | 4,000 | +0.0000 (-0.0047 to +0.0047) | +0.02 (-0.26 to +0.31) | +0.02 (+0.00 to +0.03) | No |
| See off strongest, -1 | 1,000 | -0.0090 (-0.0257 to +0.0077) | -0.14 (-1.51 to +1.23) | -0.25 (-0.31 to -0.18) | No |
| See off strongest, -2 | 1,000 | -0.0240 (-0.0433 to -0.0047) | -0.44 (-2.11 to +1.24) | -0.48 (-0.56 to -0.40) | No |
| Top three Anchor | 1,000 | +0.0025 (-0.0136 to +0.0186) | +1.18 (-0.11 to +2.46) | -0.10 (-0.16 to -0.04) | No |
| Everyone rotates | 1,000 | -0.0305 (-0.0475 to -0.0135) | -5.02 (-6.47 to -3.57) | +0.20 (+0.13 to +0.26) | No |

**Against the computer captain's plan**

| Order | Matches | Match points | Own runs | Own wickets lost | Free gain |
|---|---:|---|---|---|---|
| Target fifth bowler, +1 | 1,000 | +0.0165 (+0.0005 to +0.0325) | +0.57 (-0.60 to +1.74) | +0.21 (+0.16 to +0.27) | **Yes** |
| Target fifth bowler, +2 | 1,000 | +0.0125 (-0.0066 to +0.0316) | -0.20 (-1.73 to +1.33) | +0.51 (+0.44 to +0.59) | No |
| Places 5 to 7 Finisher | 1,000 | +0.0290 (+0.0101 to +0.0479) | -0.10 (-1.83 to +1.63) | +0.35 (+0.29 to +0.41) | **Yes** |
| Places 3 to 5 Floater | 1,000 | -0.0045 (-0.0146 to +0.0056) | +1.23 (+0.14 to +2.33) | +0.13 (+0.08 to +0.18) | No |
| Top three protect | 1,000 | +0.0430 (+0.0262 to +0.0598) | +7.02 (+5.37 to +8.68) | -0.17 (-0.23 to -0.11) | **Yes** |
| Top four farm the strike | 4,000 | +0.0115 (+0.0045 to +0.0185) | +2.30 (+1.76 to +2.85) | -0.10 (-0.13 to -0.08) | **Yes** |
| See off strongest, -1 | 4,000 | +0.0091 (+0.0014 to +0.0168) | +2.51 (+1.71 to +3.30) | -0.23 (-0.26 to -0.20) | **Yes** |
| See off strongest, -2 | 4,000 | +0.0061 (-0.0025 to +0.0148) | +2.41 (+1.50 to +3.32) | -0.36 (-0.40 to -0.32) | No |
| Top three Anchor | 4,000 | +0.0026 (-0.0049 to +0.0101) | +1.83 (+0.96 to +2.70) | -0.12 (-0.15 to -0.08) | No |
| Everyone rotates | 1,000 | -0.0220 (-0.0341 to -0.0099) | -3.40 (-4.55 to -2.24) | +0.09 (+0.04 to +0.14) | No |

Every order got 1,000 matches. Orders near the line, and not already a clear free gain against the other baseline, went to 4,000. Protect was taken to 4,000 against the player's plan although it had already failed against the captain's. Full figures: [both rounds](tactical-directives/one-day-stage1-summary.json), [1,000 matches only](tactical-directives/one-day-stage1-1000-summary.json).

## The full set together

Measured on 25 December, after the merge of tasks 3 to 5, on seeds 0 to 499 (the same seeds as the 1,000-match runs above). Both arms were fixed in `odo-measure.ts` before they were run.

- **All orders:** every order in one sheet, each where a sensible captain would use it. Batters 1 and 2 Anchor and protect, 3 and 4 Floater and farm, 5 to 7 Finisher, 8 to 11 rotate, target the fifth bowler +1, see off the strongest -1.
- **Best orders only:** the three that did best alone, as a player chasing wins would choose. Batters 1 to 3 protect, 5 to 7 Finisher, target the fifth bowler +1.

| Orders | Compared with | Matches | Match points | Own runs | Own wickets lost |
|---|---|---:|---|---|---|
| All orders | the default plan, no orders | 1,000 | +0.0695 (+0.0444 to +0.0946) | +12.03 (+9.77 to +14.28) | +0.86 (+0.74 to +0.97) |
| All orders | the computer captain's plan | 1,000 | +0.0475 (+0.0269 to +0.0681) | +7.80 (+5.09 to +10.51) | +0.26 (+0.16 to +0.36) |
| Best orders only | the default plan, no orders | 1,000 | +0.0815 (+0.0547 to +0.1083) | +12.64 (+10.59 to +14.70) | +0.86 (+0.76 to +0.97) |
| Best orders only | the computer captain's plan | 1,000 | +0.0515 (+0.0306 to +0.0724) | +6.34 (+3.92 to +8.77) | +0.42 (+0.33 to +0.50) |

Full figures: [full set](tactical-directives/one-day-full-set-summary.json). The merge changed no one-day result: all 2,000 baseline records played again are identical to the earlier ones, so the single orders were not run again.

**What it means.**

- **Together the orders gain more than the 1 to 4 wins in 100 the owner accepted for one order:** about 7 with every order and about 8 with the best three, for a player who otherwise sets nothing. The interval for the best three is wholly above 5. The interval for every order is not (it starts at 4.4).
- **Part of that is catching up.** With no orders and no hand plans the player's side takes 46.0% of match points against the computer captain (44.0% to 47.9%). With every order it takes 52.9% (50.9% to 54.9%), and with the best three 54.1% (52.0% to 56.2%).
- **Against leaving the whole side to the computer captain** the gain is +0.029 (+0.009 to +0.049) with every order and +0.041 (+0.020 to +0.062) with the best three. This comparison was added after the results were seen, and it also carries the difference between the player's default bowling and field and the captain's.
- The best three were chosen from results on these same seeds, so their figure probably runs a little high [Inference].

## Reading the single orders

- **The first gate (item 227) failed most of the set.** Target, Finisher, Floater, protect, farm and see off (-1) each had an interval wholly above zero against at least one baseline: 1 to 4 wins in 100 matches. The owner replaced that rule (item 262).
- **Anchor** has no clear effect on results, and saves about a tenth of a wicket. **Rotating** costs 2 to 3 wins in 100.
- **Protect has no measured cost for the top three:** more runs, fewer wickets lost and more wins. In this engine it only makes singles less likely, so the other outcomes, boundaries included, take a larger share.
- **Farm and see off gain only against the captain's plan.** That plan rotates through the middle overs, which costs matches in itself, so replacing it helps [Inference]. In this stage a player's orders never sit on top of it: when batting plans are left to the computer captain, the orders stand aside.
- **The others beat the player's default plan.** They tell the side to attack or defend where level 2 all innings does not [Inference]. A player can already set the same plans by hand, ball by ball.
- Nothing was tuned to make an order pass. Changing levels, the gate or the default plan is for the owner.

## Limits

- `calibrated-odi-01` failed its holdout check, and its tactics terms are design values. These figures show balance inside this game, not real one-day cricket.
- Each order was measured for the batters named, and only the two combinations above. A custom tempo, a named bowler, and the same orders for other batters were not measured; a better combination may exist.
