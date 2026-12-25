# T20 career tempo: the fixture captain V3 (playability brief, task 6)

Owner items 261 (batting tempo, one new save version) and 267 (the computer's chases get the measured fix). Branch `step12/t20-career-tempo`.

## 1. Registered before any measurement

**Captain.** `LC_FIXTURE_CAPTAIN_V3` (`packages/simulation/src/fixture-policy-v3.ts`). V2 is untouched. V3 keeps V2's bowler choice and adds a batting plan for both batters before each over, and one bowling plan an over in overs 16 to 20.

- **Setting a total:** the rule of the tactical captain people play against (`LC_T20_BATTING_POLICY_V3`), copied because the simulation package may not import the AI package.
- **Chasing:** one of the five rules below.
- **Death bowling:** yorkers for pace, a good length for spin, maximum effort while fresh.

**Why the chase needs its own measurement.** [C7](../stage-c/C7_AGGRESSION_BALANCE.md) section 8 found that the tactical captain's chase sometimes goes all out in the powerplay, which costs more wickets than it is worth on `calibrated-t20-03`, and left the fix untried. Its rule also bats at level 1 when the required rate is under 6, though level 1 brings only 5.09 runs an over in the powerplay (C7, section 3).

| Rule | Level when chasing |
| --- | --- |
| K0 | The tactical captain's: under 6 an over 1, under 8 2, under 10 3, else 4 |
| K1 | K0, never above 3 in the powerplay |
| K2 | The lowest level whose measured scoring rate in that phase (C7 table) meets the required rate |
| K3 | K2, never above 3 in the powerplay |
| K4 | K3, and at 6 an over or more never slower than a side setting a total would bat |

All five keep the tail-end rules, the wickets-in-hand rule and the last-over rule.

**Choice rule.** Seasons 1 to 20 of seed prefix `tune-chase`: 1,120 first innings, each chased once under every rule. The rule with the most chases won is chosen if its paired 95% interval against K0 is wholly above zero; otherwise K0 stays. No real-cricket figure enters the choice.

**Report seeds.** Seasons 1 to 20 of prefix `report`, 1,120 matches an arm, not used for the choice: V2, V3, the live captain on both sides, and the live captain against a side left at the match screen's defaults.

**Added after the choice and before the report runs.** The tuning seeds chose K4. Because the best of five candidates tends to look better than it is, K0 and K4 are also compared on the report seeds (the same 1,120 first innings chased under each). That comparison is reported whatever it shows; it does not reopen the choice.
