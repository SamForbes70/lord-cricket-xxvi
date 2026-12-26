# T20 career tempo: the fixture captain V3 (playability brief, task 6)

Owner items 261 (batting tempo, one new save version) and 267 (the computer's chases get the measured fix). Branch `step12/t20-career-tempo`.

**Status:** the captain is built, tested and measured, and the owner approved it on 26 December (item 283). New eight-team seasons use it (section 4). Round 2 (section 3) holds the figures to quote.

## 1. Registered before any measurement

**Captain.** `LC_FIXTURE_CAPTAIN_V3` (`packages/simulation/src/fixture-policy-v3.ts`). V2 is untouched. As registered, V3 keeps V2's bowler choice (changed in section 2) and adds a batting plan for both batters before each over, and one bowling plan an over in overs 16 to 20.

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

## 2. Round 1, and why there is a round 2

Round 1 ran as registered (`t20-career-tempo-round-1.json`). First innings rose from 138.9 to 160.5, level with the live captain's 161.4, but the shape was wrong: with the same batting plans, V3 matches went at 6.62 an over in the middle and 11.30 at the death, the live captain's at 7.85 and 9.26. The cause is V2's bowler choice, which spends the best bowlers first and leaves the weakest for overs 16 to 20 (the fault the tactical captain fixed in its V4). The best chase rule was K4, 2.54 points in 100 above K0 (0.77 to 4.32) on the tuning seeds; on the report seeds the gain was 1.65 (-0.27 to 3.57), so not confirmed.

**Changed after seeing round 1:** V3 now uses the tactical captain's bowler choice, which keeps the best death bowlers' overs back. Batting rules, chase candidates and the death plan are untouched.

**Registered for round 2, before any run.** Bowling changes the price of every chase rule, so the choice is made again: same five candidates and same rule, seasons 1 to 20 of fresh prefix `tune-chase-2`. Then all four arms, and the chosen rule against K0, on seasons 1 to 20 of fresh prefix `report-2`. Round 2's figures are the ones reported. There is no round 3: whatever is missed is reported as missed.

## 3. Round 2: the result

**Chase rule.** K4 again, on fresh tuning seeds: 6.12 more chases won in 100 than K0 (4.10 to 8.14). On the report seeds the gain was 6.88 (4.78 to 8.97). K1 +0.71, K2 -0.94, K3 +1.92.

1,120 matches an arm (20 whole eight-team seasons), `calibrated-t20-03`, the same season seeds in every arm. 95% intervals in brackets. "Live v live" is the captain people face, on both sides. "Live v defaults" is that captain against a side left on the match screen's balanced batting and standard bowling, a stand-in for a person who sets nothing, not a measurement of people.

| | Before (V2) | After (V3) | Live v live | Live v defaults |
| --- | --- | --- | --- | --- |
| First innings | 138.1 (136.3 to 140.0) | **161.0 (158.8 to 163.2)** | 161.6 (159.4 to 163.9) | 150.6 (148.5 to 152.7) |
| All out, first innings | 2.9% (2.0 to 3.9) | 12.7% (10.7 to 14.6) | 14.4% (12.3 to 16.4) | 7.8% (6.2 to 9.3) |
| All out, second innings | 2.7% (1.7 to 3.6) | 24.3% (21.8 to 26.8) | 26.0% (23.4 to 28.6) | 10.1% (8.3 to 11.9) |
| Runs an over, first innings: overs 1 to 6 | 6.44 (6.31 to 6.57) | 7.95 (7.80 to 8.09) | 7.95 (7.80 to 8.09) | 7.17 (7.02 to 7.31) |
| Overs 7 to 15 | 6.49 (6.38 to 6.59) | 7.67 (7.55 to 7.78) | 7.84 (7.72 to 7.95) | 7.29 (7.17 to 7.40) |
| Overs 16 to 20 | 8.35 (8.20 to 8.49) | 9.25 (9.08 to 9.42) | 9.15 (8.98 to 9.32) | 8.65 (8.44 to 8.86) |
| Runs an over, second innings: overs 1 to 6 | 6.46 (6.32 to 6.59) | 7.83 (7.69 to 7.96) | 7.46 (7.32 to 7.60) | 6.51 (6.38 to 6.64) |
| Overs 7 to 15 | 6.47 (6.36 to 6.57) | 8.23 (8.11 to 8.35) | 8.29 (8.19 to 8.39) | 7.38 (7.28 to 7.48) |
| Overs 16 to 20 | 7.93 (7.77 to 8.08) | 7.21 (7.06 to 7.35) | 7.24 (7.11 to 7.37) | 7.49 (7.33 to 7.65) |
| Chases won, all | 52.1% (49.2 to 55.0) | 53.9% (51.1 to 56.8) | 50.0% (47.2 to 52.9) | 52.8% (49.9 to 55.7) |
| Target under 130 | 80.2% (76.4 to 83.9) | 84.5% (79.8 to 89.1) | 85.5% (80.9 to 90.2) | 87.6% (84.0 to 91.1) |
| 130 to 149 | 56.2% (50.5 to 61.9) | 69.8% (63.5 to 76.0) | 64.4% (58.4 to 70.5) | 69.7% (64.1 to 75.3) |
| 150 to 169 | 30.6% (24.4 to 36.8) | 59.0% (52.8 to 65.3) | 52.9% (46.5 to 59.3) | 45.8% (39.6 to 52.0) |
| 170 to 189 | 4.5% (0.6 to 8.5) | 41.7% (35.1 to 48.4) | 42.1% (35.7 to 48.6) | 20.4% (14.2 to 26.6) |
| 190 or more | 2.8% (0 to 6.6) | 21.5% (16.6 to 26.4) | 15.3% (11.0 to 19.6) | 4.8% (1.5 to 8.0) |
| Best season economy (20 overs or more), mean of 20 seasons | 3.69 (3.57 to 3.82) | 5.20 (5.02 to 5.37) | 5.18 (5.01 to 5.36) | 4.29 (4.15 to 4.43) |
| Worst season economy | 11.20 (10.95 to 11.45) | 11.64 (11.37 to 11.91) | 11.38 (11.05 to 11.71) | 11.86 (11.64 to 12.09) |

On the same fixtures and seeds V3's first innings are 22.9 runs higher than V2's (21.7 to 24.0).

**Met.** Sides setting a total speed up at the death, chases of 150 and more are now real contests, and computer-run matches score as two live captains do in every phase, apart from a faster start to the chase under K4.

**Missed or worth knowing.**

- 161 is below the 169 the brief quotes for real internationals (the repository's source is [C6](../stage-c/C6_CALIBRATED_T20_04_RELEASE.md)). The live captain scores the same 161 on this model, so the gap is the model's. It was not tuned at.
- Second innings score more slowly in overs 16 to 20 than in overs 7 to 15, for V3 and the live captain alike. [Inference] Easy chases coast, hard ones have lost wickets by then.
- About one chase in four is all out, up from one in 37.
- The worst season economy did not improve.
- Against a side left on the defaults scoring is about 10 runs lower than in V3 matches, and the live captain won 65.9% (63.2 to 68.7). A person who never touches the tempo will sit below the computer clubs.
- Matches in one season share fatigue, so the intervals are a little narrow.

A V3 match takes 145 commands on average (181 at most; the limit is 1,400), against 100. Its event log is about 10% bigger when compressed (46.6 KB against 42.3 KB).

## 4. Eight-team career: built (item 283)

**Who gets it.** A new career starts on V3. A career on the present T20 model (save V7) moves to V3 by itself when its next season starts. A season under way finishes on the captain it started with, because the season state names the captain and is never rewritten.

**Who does not.** Careers on the older T20 models (save V6 and earlier) keep their captain for good, as they keep their model. V3 was measured on `calibrated-t20-03` only, and nothing here shows what it does on another model.

One new version in the owner's sense is these linked ids:

| New id | Holds |
| --- | --- |
| `LC_T20_LIFECYCLE_SEASON_STATE_V4` | The pin: every fixture the computer plays in this season is played by V3 |
| `LC_PERSISTENT_WORLD_STATE_V23_FIXTURE_CAPTAIN` | The career that holds that season (V8 to V22 are three-tier worlds) |
| `LC_PERSISTENT_WORLD_SAVE_V9`, and with presentation | That career, saved |
| `LC_PERSISTENT_WORLD_PORTABLE_V24_WORLD_V23` | That career, exported |
| `LC_T20_ROSTER_OFFSCREEN_FIXTURE_V5` | The outcome of a computer-run fixture, naming its captain. It is hashed into the completion and not stored |

- Every older id, schema file and reader is unchanged. An export of an older career is still written in its own version.
- An older build cannot open a career on the new version, and there is no way back to the earlier captain.
- Match archives need nothing new: they hold events, and a replay never asks a captain.
- `tests/fixtures/captain-careers` holds a career saved by the build before this change. The tests load it, finish its season on V2 with the same results, and check that the next season runs on V3.

## 5. Three-tier career: internationals only (item 283)

The computer plays every international. In a **new** three-tier career V3 captains them. Everything else is as it was.

| New id | Holds |
| --- | --- |
| `LC_PERSISTENT_WORLD_STATE_V24_INTERNATIONAL_CAPTAIN`, and `_MATCH_DAY` | The pin. The fields are V22's; the version names the captain |
| `LC_TIERED_STORED_OPENING_V14` | A V24 opening as stored |
| `LC_PERSISTENT_WORLD_PORTABLE_V25_WORLD_V24` | That career, exported |

**Choices made while building it.**

- **New careers only.** A three-tier career changes version only when its owner chooses an upgrade, and V22 has none. An earlier career keeps V2 for good unless an upgrade is added later.
- **Club fixtures stay on V2.** Item 283 names the internationals. The 168 club fixtures the computer plays each season still bat at one tempo.
- **The competition definition is unchanged.** Its `internationals.captainPolicyId` still reads V2. No save stores the definition's hash, only its id, and the hashed outcome of each international names the captain used.
- Everything that plays a season day again (loading a match-day save, importing, closing a season) takes the captain from the opening's version, so there is no default to get wrong.

`tests/unit/tiered-captain-v3.test.ts` plays the same career on V22 and V24. The two are identical, club results included, until the first international.

The match the user plays is not affected: it is recorded as played, and the live captain is separate code.

## 6. The chase fix (item 267)

No report on computer chasing was found under that name in any branch. The nearest record is C7 section 8, so this work took the item to mean: measure a better chase rule against the tactical captain's own. K4 is that rule. The owner then approved it for the captain people play against (item 283). It passed its own registered test, and new exhibitions and eight-team career matches now use it as `LC_T20_TACTICAL_CAPTAIN_V8`: see [OPPONENT_CHASE_V8](OPPONENT_CHASE_V8.md). V6 and V7 still chase by K0 in the matches that keep them.

## 7. Checks

Run in a shared Linux container on `d5239ed` plus this note and the round 2 summary.

| Check | Result |
| --- | --- |
| `npm run typecheck`, `npm run lint`, `npm run schemas:check`, `npm run build` | PASS |
| `npm run budgets:check` | PASS, no limit changed: scripts 2,446,557 bytes (662,884 compressed), workers 3,409,052 (806,984). The captain is not in the build, as nothing uses it yet |
| `npx vitest run` on `fixture-policy-v3`, `fixture-policy-v2`, `roster-offscreen-fixture` and `rollout-careers-compat` | PASS, 28 tests |
| A new career season under V3, saved, loaded and exported | PASS once section 4 was built: `tests/unit/career-captain-v3.test.ts` |
| Full unit and browser suites | NOT RUN here; see `verify.yml` on the pull request |

Measured with `scripts/step12/t20-tempo-measure.ts` and `scripts/step12/t20-tempo-summary.ts`; the working files are not committed.

The checks of sections 4 and 5 were run together with the live captain's and are in [OPPONENT_CHASE_V8](OPPONENT_CHASE_V8.md), section 5.

**Two effects of V3 on an eight-team career.**

- A fixture has about 12% more commands, because the captain changes plans, and costs about 9% more processor time (627 against 573 ms, 24 fixtures each). A whole season averaged 100 s against 93 s over three runs each, and the runs of one build differed by more than that.
- The post-match analysis of a simulated fixture now lists plan changes for both sides. Under V2 it said there were none.
