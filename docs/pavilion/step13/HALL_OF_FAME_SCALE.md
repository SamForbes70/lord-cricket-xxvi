# Hall of Fame: the scale, measured

28 December 2026. Phase 1 of [the design](HALL_OF_FAME_DESIGN.md) (owner item 294). It answers the design's open question: do the ratings spread well on real game seasons?

## What was measured

Two new eight-team careers of eight seasons each (448 matches each, computer-played), exported and read back:

    node --expose-gc node_modules/vite-node/vite-node.mjs scripts/soak-long-career.ts --seed=hof-a --seasons=8 --store=memory --keep-exports=<dir>
    npx tsx scripts/measure-hall-of-fame.ts <dir>/season-08.lcxxvi

Seeds `hof-a` and `hof-b`. Code: main at `d83f0bf` plus this branch. Both careers finished: PASS. Two careers are a small sample.

## Two changes to the design's numbers

1. **Bowling uses a gentler curve: 3, not 4.** With 4, a regular bowler was rated 7 out of 1,000 and the best peaks (933 and 912) sat about 80 to 100 above the best batters. With 3 the best peaks in batting, bowling and fielding are close together.
2. **A career's first season is judged against a measured average,** the mean of the two first seasons: 16,836 runs, 922 innings and 12,761 balls for batting; 17,049 conceded, 12,698 balls and 666 wickets for bowling; 4.039 points a match in the field and 14.080 with the gloves. The design's table was made up for its examples.

## The spread, after both changes

| | Ranked now | Middle player now | Best now | Best peak ever | Middle peak |
| --- | --- | --- | --- | --- | --- |
| Batting | 72, 76 | 468, 470 | 766, 772 | 810, 854 | 559, 587 |
| Bowling | 45, 46 | 502, 500 | 813, 821 | 853, 882 | 608, 587 |
| Fielding | 65, 69 | 471, 511 | 848, 847 | 878, 866 | 550, 584 |
| Wicketkeeping | 8, 8 | 487, 507 | 651, 692 | 659, 718 | 489, 518 |

Each cell gives `hof-a`, then `hof-b`. Working out a whole eight-season career took under 0.1 s on the build machine.

## What to know

- **Nobody passed 900.** [Inference] A rating like the owner's example of 936 should be very rare, which suits a Hall of Fame. Longer careers were not measured.
- **Keepers sit lower.** Each club has one, so a keeper is measured against seven others who do the same job.
- **Fielding depends on where a player stands,** because the engine gives chances by position. The page says to treat it as a guide.
- **Whether the ratings feel right to a player is NOT RUN.** Only a person can judge that.
