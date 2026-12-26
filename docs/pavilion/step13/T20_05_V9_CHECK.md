# calibrated-t20-05: the last check before release

**Status:** run once, at `9b74f37`, and every mark passes. The marks were committed there before the run and have not changed.

The two trials put speed, stamina and ball choice on captain V6. People will play against captain V9, which adds the same steps to V8. V8 chases harder. This checks the game as it will ship: its own engine, the final values, and V9.

## What is played

1,200 seeds: the 100 frozen set-ups on repeats 340 to 351, used for nothing else. Halen Orinmere is in Moonstone Bay's eleven in every arm. `scripts/step13/v9/v9-check.ts`, tried first on eight seeds of repeat 2.

| Arm | Model | Captains |
| --- | --- | --- |
| Old | `calibrated-t20-04` | V8 on both sides: the game as it is today |
| New | `calibrated-t20-05` | V9 on both sides |
| Chase by V8 | New's first innings, then the same chase again | V8 bats, V9 bowls |

## The marks

| | Comparison | Pass | Why |
| --- | --- | --- | --- |
| **C1** | New less old | First innings within 4 runs, first-innings wickets within 0.3, chases won within 5 in 100 | The limits of both trials |
| **C2** | Chases won, V9 less V8 | The paired 95% interval is not wholly below zero | V9 bats a level lower against a bowler seen at 160, which could undo V8's better chasing |
| **C3** | Overs with a ball at 160, one bowler, one match | Never more than 3 | The trials' limit |

- A mark is judged on the measured value. If its interval crosses the limit, it is also called not separated.
- **If C2 fails,** V9's batting step is used only when setting a total, as the build order says, and C1 and C2 are run once more on repeats 352 to 363.
- **If C1 or C3 fails,** the model is not released, and the owner is told.

**Not covered.** The gain from one 160 bowler (the build order's M2b) is not measured again. The game plays the ball choice trial's matches ball for ball, and that trial measured it with ball choice on (B12 and B14). V9 was not the captain there.

## The result

1,200 seeds. Intervals are 95%, paired by seed.

| | Measured | Limit | Result |
| --- | --- | --- | --- |
| **C1** first innings | -2.5 runs (-3.8 to -1.3): 152.9 against 155.5 | within 4 | **PASS**, separated |
| **C1** wickets | +0.12 (0.05 to 0.20) | within 0.3 | **PASS**, separated |
| **C1** chases won in 100 | +0.1 (-2.2 to 2.4): 53.5 against 53.4 | within 5 | **PASS**, separated |
| **C2** chases won in 100, V9 less V8 | +0.2 (-0.3 to 0.6) | interval not wholly below zero | **PASS** |
| **C3** most overs at 160 | 3 | 3 | **PASS** |

V9's batting step makes no difference anyone could notice in a chase, either way. It stays as built.
