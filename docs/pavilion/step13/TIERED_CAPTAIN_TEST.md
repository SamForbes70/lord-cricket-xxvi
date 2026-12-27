# The newer computer captains in three-tier careers

Owner item 336: test the smarter computer captain for three-tier matches, both those the player plays and those the computer plays alone. **Nothing in the game changes here.** The owner sees the results first.

## 1. Registered before any measurement

| Match in a three-tier career | Captain today | Captain tested |
| --- | --- | --- |
| Club match the player plays | `LC_T20_TACTICAL_CAPTAIN_V6` | `LC_T20_TACTICAL_CAPTAIN_V8`, as in new eight-team careers |
| Club match the computer plays alone | `LC_FIXTURE_CAPTAIN_V2` | `LC_FIXTURE_CAPTAIN_V3`, as in new eight-team careers |
| International | `LC_FIXTURE_CAPTAIN_V3` already | Not tested |

**Set-up.** The 168 club fixtures of the first season of a new career, with the player abilities list, the star players and the elevens the career picks. Each match starts with everyone fit. Model `calibrated-t20-03`. The same seeds are used for both captains, so every comparison is paired.

**Seeds.** Blocks 01 to 12 of `lcxxvi-tiered-captain-result`: 2,016 fixtures in each part, and 3,072 matches between tiers. Block `lcxxvi-tiered-captain-timing-01` was run once to time the script and is used for nothing. Neither captain has a setting to choose, so there are no tuning seeds. There is no second round.

**A. Matches the player plays.** V8 passes if all four hold:

1. Chases, against today's captain bowling: the 95% interval of V8's gain in chases won is wholly above zero over all tiers.
2. No tier's interval in mark 1 is wholly below zero.
3. Chases against a side left at the match screen's defaults, a stand-in for a person who sets nothing: the interval over all tiers is not wholly below zero.
4. Whole matches, V8 against V6, each fixture played both ways round: V8's share of wins has an interval not wholly below 50%. The eight-team test measured the chase only, and V8 also differs from V6 when setting a total and in the field.

**B. Matches the computer plays alone.** V3 passes if all four hold:

1. Whole matches, V3 against V2, both ways round: V3's share of wins has an interval wholly above 50% over all tiers, and in no tier wholly below it.
2. With one captain on both sides, the mean first innings in each tier is nearer to the first innings of part A (today's live captain on both sides) under V3 than under V2.
3. Sides are bowled out in no more than 30% of second innings under V3 in any tier. The owner accepted about one in four (item 283).
4. The share of decided matches the upper tier wins against the next tier moves by no more than 3 points, the mark used for the namesakes.

Intervals are normal 95% intervals over fixtures. A match with no winner counts as half a win. The two parts are judged separately.

**Not covered.** Later seasons, tiredness and form carried between matches, squads changed by editing, the match-aware option, the highlights option, and how either captain plays against a person making real decisions.

## 2. Result: A passes, B fails one mark of four

The script and marks were committed as `d9dc90b` before the run, on main `3ad2f88`. All 12 blocks of each part finished. The timing block was cut off part-way in part A; it was used for nothing.

### A. Matches the player plays: V8 passes

| | All tiers | Tier 1 | Tier 2 | Tier 3 |
| --- | --- | --- | --- | --- |
| Chases won, V6 | 48.4% | 46.0% | 50.2% | 49.1% |
| Chases won, V8 | 59.7% | 57.2% | 59.2% | 62.7% |
| **Marks 1 and 2:** gain in 100 chases | 11.3 (9.5 to 13.0): **met** | 11.2 (8.1 to 14.4) | 8.9 (6.0 to 11.9) | 13.6 (10.7 to 16.5): **met** |
| **Mark 3:** gain against match-screen defaults | 4.7 (3.1 to 6.3): **met** | 5.4 | 4.8 | 3.9 |
| **Mark 4:** whole matches V8 wins against V6 | 56.5% (55.6 to 57.4): **met** | 56.6% | 55.9% | 57.0% |
| All out in a chase, V6 then V8 | 22.4%, 21.6% | 24.3%, 22.9% | 23.4%, 22.6% | 19.6%, 19.2% |

### B. Matches the computer plays alone: V3 fails mark 4

| | All tiers | Tier 1 | Tier 2 | Tier 3 |
| --- | --- | --- | --- | --- |
| **Mark 1:** whole matches V3 wins against V2 | 78.8% (77.7 to 79.9): **met** | 78.5% | 78.5% | 79.3% |
| First innings, V2 | 135.9 | 133.8 | 135.9 | 137.8 |
| First innings, V3 | 158.4 | 155.8 | 159.7 | 159.7 |
| First innings in part A | 160.2 | 157.8 | 161.4 | 161.3 |
| **Mark 2:** V3 nearer than V2 in every tier | | **met** | **met** | **met** |
| All out in the second innings, V2 | 3.0% | 3.4% | 3.4% | 2.1% |
| **Mark 3:** the same, V3, 30% or less | 20.9% | 23.1%: **met** | 20.4%: **met** | 19.2%: **met** |

| **Mark 4:** decided matches the upper tier wins | V2 | V3 | Change | |
| --- | --- | --- | --- | --- |
| Tier 1 against tier 2 | 77.5% | 69.4% | -8.1 points | **not met** |
| Tier 2 against tier 3 | 53.4% | 54.9% | +1.5 points | met |

The paired change with undecided matches as half a win is -8.3 (-10.6 to -5.9) and +1.4 (-1.4 to 4.1).

**What this does and does not show**

- Tier 1 stays clearly stronger, but by less. [Inference] Both sides attack more under V3, so a single match is more open and the better side wins less often.
- Part A did not play matches between tiers, so whether played matches already have the smaller gap is not known.
- The effect on promotion, relegation and titles over several seasons was not measured.
- Tier 2 is barely stronger than tier 3 under either captain. That is so today and is not caused by this test.
- Today a club match the computer plays has about 24 fewer runs in the first innings than the same fixture under the live captain. The averages table mixes the two kinds of match.

The figures are in [tiered-captain-summary.json](tiered-captain-summary.json). The working files are not committed. Nothing in the game has changed: both parts wait for the owner's decision.

## 3. Part A built (owner item 342)

A three-tier career match started by a build with this change is captained by V8, as eight-team ones are. It is the same rule as before: the match's saved journal, `LC_DIRECTIVE_JOURNAL_V4` with no player orders, names the captain. **No new saved version is needed.**

- A match already started or saved keeps the captain it had. An unfinished match has its journal or none.
- Existing three-tier careers get V8 in their next match, if the season is on `calibrated-t20-03`.
- A career started from edited players gets V8 too. The launch of a three-tier match does not say that a career was edited, and adding that would widen a saved format. Edited squads were not measured.
- Matches the computer plays alone are unchanged. They wait for the test over full seasons (item 343).
