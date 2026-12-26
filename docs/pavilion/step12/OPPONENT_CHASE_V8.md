# The opponent's chase: tactical captain V8

Owner item 283, third part: a new version of the computer captain people play against that chases better. Branch `feature/captain-chase-everywhere`.

## 1. Registered before any measurement

**Today.** A new T20 exhibition is captained by `LC_T20_TACTICAL_CAPTAIN_V7` (V6 with standing orders) on `calibrated-t20-04`. A career match is captained by V6 on `calibrated-t20-03`. Both chase by the required rate alone, rule K0 of [T20_CAREER_TEMPO](T20_CAREER_TEMPO.md): all out from 10 an over, even in the powerplay, and level 1 under 6 an over.

**The new captain.** `LC_T20_TACTICAL_CAPTAIN_V8` is V7 with a new batting policy, `LC_T20_BATTING_POLICY_V4`. Setting a total it is V3, unchanged. Chasing it is rule K4, the rule the computer's own fixtures now use. Bowler choice, bowling plans and fields are V7's.

V7 also gives batting orders in a chase: batters 5 to 7 are Finishers, whatever the rate, and at 9 an over or more every batter goes one level harder at the fifth bowler. These can override K4, so there are two candidates:

| Candidate | In a chase |
| --- | --- |
| A | K4, then V7's batting orders on top |
| B | K4 alone. V7's batting orders apply only when setting a total |

**Two places, tested separately.**

| Place | Model | Set-up | The captain now |
| --- | --- | --- | --- |
| Exhibition | `calibrated-t20-04` | The 100 corpus fixtures with suggested elevens, repeats with fresh seeds | V7 |
| Career | `calibrated-t20-03` | Whole eight-team seasons, with the elevens the career picks; each match starts with fresh players | V6 |

**Method.** Each first innings is played once, with today's captain on both sides. The same chase is then played once under each captain, against the same bowling captain. The captains differ only in how they chase, so this is the whole difference between them. A tie counts as half a win.

**Choice between A and B.** Tuning seeds: 6 repeats of the corpus (`-tune8-r1` to `r6`, 600 chases) and seasons 1 to 10 of prefix `tune-v8` (560 chases). The candidate that wins more chases over both sets together goes forward. A level count takes A.

**Pass marks.** Report seeds, used for nothing else: 12 repeats (`-report8-r1` to `r12`, 1,200 chases) and seasons 1 to 20 of prefix `report-v8` (1,120 chases). In each place the chosen candidate replaces today's captain only if both hold:

1. Its gain in chases won over today's captain has a paired 95% interval wholly above zero.
2. Against a bowling side left at the match screen's defaults (standard bowling plan, bowlers from the career's V2 choice), a stand-in for a person who sets nothing, the paired 95% interval of its gain is not wholly below zero.

If it fails in a place, today's captain stays there. If it fails in both, V8 is not selected anywhere. There is no second round and no change to a rule after the tuning run.

**The harder opponent.** The optional match-aware opponent forces level 4 at 9 an over or more, which would undo K4. V8 leaves that one batting override out, and keeps the option's bowling changes. This is measured on the report seeds against today's captain with the option on. If V8's interval there is wholly below zero, the override stays in V8.

**Also reported, with no mark:** chases won by target, all-out share and mean runs.

**Not covered.** Imported squads, player-edited exhibitions, scenarios and older careers on other models are not measured, so V8 will not be used there whatever the result.

## 2. The choice (tuning seeds)

| Captain | Exhibition, 600 chases | Career, 560 chases | Chases won, both sets |
| --- | --- | --- | --- |
| Today's | 45.3% | 47.0% | 534.5 |
| A | 51.0%, gain 5.75 (3.33 to 8.17) | 56.1%, gain 9.11 (6.26 to 11.95) | **620** |
| B | 48.4%, gain 3.17 (0.58 to 5.75) | 56.1%, gain 9.11 (6.55 to 11.67) | 604.5 |

A goes forward. The gain is points in 100 chases, with its paired 95% interval. The better of two candidates tends to look better than it is, so section 3 is the result to quote.
