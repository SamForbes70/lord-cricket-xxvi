# Commentary that does not repeat itself

Owner request 19 (item 408). This page covers the choosing of lines, the lines about the match, and their accuracy. The stories, jokes and running gags are a separate piece of work on `feature/commentary-yarns`. Whether any line is funny is for people to decide; nothing here claims it.

## Pass marks

Written down and pushed before the choosing was changed, and not to be moved. `npx tsc -b && npx tsx scripts/commentary-variety.ts` prints every figure. One player, voices on, plays the matches in a row and hears all of each one. A line counts as heard before when the same line as written was used in an earlier match, whatever names and figures were in it: the joke is the same.

| | Mark | At `cfd45e2` |
| --- | --- | --- |
| V1 | T20, twelfth match: at most 25% of the match talk heard before | 90% |
| V2 | T20, matches 2 to 10 together: at most 12% of the match talk heard before | 69% (first written here as 71%, a slip in the sum; the mark is unchanged) |
| V3 | T20, twelfth match, chat included: at most 25% heard before. Chat needs the other branch's lines, so this is judged after the merge | 85% |
| V4 | No line heard in more than 2 of the 12 T20 matches | one in all 12 |
| V5 | One-day, fourth match: at most 25% heard before | 64% |
| V6 | No line twice inside any T20 or one-day match | 22 in four one-day matches |
| V7 | Five-day: at most 10 repeats inside a match | 41 and 35 |
| V8 | No two lines with the same joke inside any T20 or one-day match | not measured |
| V9 | Still talking: at least 90% as many exchanges as before over the 12 T20 matches (1,232) and the four one-day matches (634) | 100% |
| V10 | Big moments: every one still has a line that can be recorded | all |
| V11 | At least 80% of T20 exchanges can be recorded | 89% |

"Same joke" is decided by a rule in the code, written before the result is known and printed by the script, so V8 is only as good as that rule.
