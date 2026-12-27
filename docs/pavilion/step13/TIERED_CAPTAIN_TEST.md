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
