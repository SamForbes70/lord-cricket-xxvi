# Graphics performance report

**Result: at full speed the new match view runs at about the same frame rate as the old diagram. On a simulated slow computer it is slower than the old diagram.**

## How it was measured

Chromium without a graphics card, on a four-core Linux container, so the processor painted every pixel. "Quarter speed" is Chromium's own processor throttle set to 4. Before is commit 2eeb58d. Runs were made one at a time with nothing else running. Matches are random, so the balls differ. Frame rate and response are the page's own record of each ball.

No physical computer, phone, tablet or graphics card was measured.

## Match

@@TABLE@@

The target was 60 frames a second. It is met or nearly met at full speed and **not met at quarter speed**. The first ball is the slowest, because the high camera's ground is painted during it.

## Loading and memory

@@LOAD@@

The first visit to the title downloads more than before: 11 files where 9 were allowed. `first-load-budget.spec.ts` fails for that reason and needs the owner's approval of a new limit.

## Download size

| Total | Measured | Limit |
|---|---|---|
| Scripts, compressed | 716,542 bytes | 662,900 |
| Styles, compressed | 37,177 bytes | 32,400 |
| Everything kept for offline play, compressed | 2,182,610 bytes | 2,124,100 |

These totals include the crests and kits this work started from, which are not yet in the main game and also wait for approval.

## What keeps it fast

- The ground is painted once for each camera and reused; only players, ball and crowd reactions are drawn each frame.
- The match view loads only when a match needs it.
- Automatic quality draws a smaller picture after two balls under 40 frames a second.
- The drawing stops between balls, so an idle match uses no animation frames.
- A new ball replaces the one being drawn at once.

## Limits

- Ultra, and windows above 2560 pixels wide, were viewed but not timed.
- Firefox and Safari were not timed.
