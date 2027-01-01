# Commentary that does not repeat itself

Owner request 19 (item 408). This page covers the choosing of lines, the lines about the match, and their accuracy. The stories, jokes and running gags came from `feature/commentary-yarns` ([where the true ones come from](COMMENTARY_STORIES.md)) and are merged here. Whether any line is funny is for people to decide; nothing here claims it.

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

## Result

The same script, all marks unmoved. Every mark is met. "Can be heard" means that the line has no name or figure in it; every such line now has a recording.

| | Before | Now | |
| --- | --- | --- | --- |
| V1 | 90% | 5% (4 lines) | met |
| V2 | 69% | 0% | met |
| V3 | 85% | 5% (6 lines), chat alone 8% (2 lines) | met |
| V4 | one in all 12 | most often heard: 2 of 12 | met |
| V5 | 64% | 0% | met |
| V6 | 22 | 0 | met |
| V7 | 41 and 35 | 0 and 0 | met |
| V8 | not measured | 0 | met |
| V9 | 1,232 and 634 | 1,239 and 634 | met |
| V10 | all | all, and now review calls too, which had none | met |
| V11 | 89% | 88%, falling to 72% and 64% in matches 11 and 12 as the recordable lines run out and written ones step in | met |

No big moment went silent and the commentators talk as often as before, so the rule against repeats has cost no silence yet. It can: when every line that is true of a quiet ball has been used, nobody speaks.

**Beyond twelve matches.** The marks stop at the twelfth T20 match, so 30 in a row were played as well (31 December 2026, the same script with the count changed, `6d4f1c3`). The new lines last about twelve matches, and then they come round again:

| T20 match | Heard before | Can be heard |
| --- | --- | --- |
| 1 to 11 | 0% or 1% | 72% to 93% |
| 12 | 5% | 64% |
| 13 to 16 | 20% rising to 53% | 58% to 74% |
| 17 to 21 | 63% to 72% | 80% to 87% |
| 22 to 30 | 69% to 85% | 71% to 85% |

A line that comes round was last heard a middle figure of 12 to 13 matches before, one in ten of them within 10 matches, and 7 of 1,308 within five. Stories and jokes stay fresher than the talk about the play: from match 13 on, no more than a third of a match's had been heard before. Someone who plays a long career will hear lines again. More lines about the play would move that point further out; no big moment went silent in any of the 30.

## More lines about the play (item 419)

The owner asked for more, so that repeats start later than the twelfth match. These marks were written down before any line was, and are not to be moved. `npx tsx scripts/commentary-variety.ts long` prints them.

| | Mark | At `c8e10fb` |
| --- | --- | --- |
| W1 | T20, match 20: at most 25% of all exchanges heard before | 66% |
| W2 | T20: at least 85% of exchanges can be heard in every one of the first 20 matches | 58% at match 13 |
| W3 | V1 to V11 still met | met |

**How many lines that takes.** Each short section was filled with stand-in lines and the 20 matches played again. With 420 more, match 20 was at 39% heard before and 57% spoken. With 717 it was at 6% and 85%. So the job is about 650 lines to record and 70 score summaries to read. They go where the lines run out, in proportion: the remark after a quiet, middling or wicket over, sixes, the talk between balls, collapses and edged catches need the most. Sections with enough get none.

**Result.** 649 lines to record are written (`pool-play.ts`) and 68 score summaries to read (in `pool-story.ts`). The 649 are recorded, so "can be heard" below means heard.

| | Mark | Now | |
| --- | --- | --- | --- |
| W1 | T20, match 20: at most 25% heard before | 6% (6 of 109) | met |
| W2 | T20: at least 85% can be heard in each of the first 20 matches | lowest 87%, in match 20 | met |
| W3 | V1 to V11 still met | V1 0%, V2 0%, V3 2%, V4 2 of 12, V5 0%, V6 0, V7 0 and 1, V8 0, V9 1,239 and 634, V10 all, V11 91% or more | met |

| T20 match | Heard before | Can be heard |
| --- | --- | --- |
| 1 to 10 | 0% | 91% to 93% |
| 11 to 19 | 0% to 4% | 91% to 93% |
| 20 | 6% | 87% |
| 21 to 25 | 19% rising to 54% | 51% to 67% |
| 26 to 30 | 68% to 80% | 80% to 89% |

The lines still run out, eight matches later than before. From match 21 the same dip follows: for about five matches, a third to half of the talk is written only, and after that most of the talk about the play has been heard once.

**Read again before recording.** All 649 lines were read once more against the code that lets them be said, and against the scorecard text of the balls they follow. Eighty-six were reworded, and four score summaries: praise for clean hitting after fours and sixes that may be miscues, thin or quiet edges that may be leading or inside edges, "the board's not moved" with a wicket among the dots, "wickets in hand" with eight down, a bowler kept on who may have no overs left, batters still to come with nine down, and claims about where the ball pitched or what the pitch was doing. What the crowd, the captain or a fielder does with their hands is still made up.

**One test looks at more matches than before.** "Uses the full name of players who share a surname" plays one six in many short stories, and wants more than five of them to name the batter. More lines without a name now follow a six, so fewer of its stories name anybody. With 120 stories seven named the batter before these lines and four do now; with 240 it was 17 and is 14. So it plays 240. The threshold is still "more than five", and the check on the name itself is made on every story.

**Size.** 1,014 new clips, 7.2 MB at 16 kbit/s. All of them are fetched when wanted; the offline store is the same, byte for byte, and no earlier clip has moved. The words add 25 KB compressed to the commentators' code (169 KB). How the clips were checked is in [Spoken commentary](SPOKEN_COMMENTARY.md#measured).

**Quirks of the thirteen new cricketers (owner request 20).** `pool-quirks.ts` holds three exchanges for each, 39 in all. No match uses them yet, because the players are being built on another branch. Each says when it is true (on strike, bowling, keeping and so on) and speaks of the habit, never of the last ball. They are 64 more clips, about 0.6 MB. They have been recorded but are not in the game: `pack.ts` leaves them out until a match uses them. `npx tsx scripts/voices/lines.ts quirks` adds them to the list to record. The owner approved how four names are said: Pahiry "pa-HEE-ree", Regenald "REJ-en-ald", Parnham "PARN-um", Baley "BAY-lee". The voice is given those sounds (`RESPELLED` and `RESOUNDED` in `record.py`); the screen keeps the owner's spelling. **No person has heard them yet.**

## Choosing

1. A line never heard comes before any line heard. If all have been heard, the one unheard longest is next.
2. With the voices on, lines that can be recorded come first. Big moments and the start and end of things are heard even if that means a line from an earlier match.
3. In a T20 or a one-day match nothing is said twice. When a section is used up a neighbouring one that is just as true is asked, and failing that nobody speaks. A five-day match may repeat a line about the match (never a joke) after 240 balls; it did not need to.
4. Two lines with the same joke count as one line (`variety.ts`): they share five words in a row that are not all everyday words, or two rare words, or are named together in a short list.
5. With the voices off, the opening, the breaks and the end prefer the lines with names and figures.

## Memory

`apps/web/src/match/heard-lines.ts` keeps one browser entry, `lcxxvi-commentary-heard`: a counter, the last 60 matches opened with the counter's value at the time, and for each line the values at which it was heard. A line is known by a short hash of its words. It holds at most 6,000 lines. No engine, result, save, career format or random draw reads or writes it.

- Only what was on the screen or started to play counts as heard. Overs played several at a time do not.
- **Words stay the same inside a match.** A match sees only what was heard up to its own number, so nothing heard later, in it or in another match or tab, changes it. Reload, replay, scrubbing and tabs all choose the same words, and the screen and the voices share one choice.
- **After 60 newer matches** a match's number is dropped. Opened again, it is treated as a new match: its words may differ from the first time, once, and are then steady again.
- Practice matches and tournaments use the same match ids again, so a match is known by its id and the fingerprint of its first entry.
- Turning the voices on or off in the middle of a match chooses the talk again, as it did before this work.
- Missing, damaged, full or blocked storage means that nothing has been heard. The match on the screen still keeps its words. "Reset game data" clears the entry. The backup that it offers first copies the entry, as it copies every browser setting.
- **With no memory** the choice depends on the match alone, as before.

## Yarns

- **Running gags go on from match to match.** Each is one story in six chapters. A match has at most one chapter of a gag: two gags in a T20, three in a one-day match, five in a five-day one. The next chapter is told in a later match, only after the one before was heard. About five gags are part way through at a time. With no memory it is always a first chapter. After the last chapter a gag rests until the others have been told.
- Three of the older gags are now told the same way, because their stories take weeks: the choir, Dot's book and cousin Trevor. The other seven (cake, car, tie, knee, gull, urn, crossword) happen in one afternoon and stay inside one match, fewer to a match than before: one in a T20, two in a one-day match and three in a five-day one.
- **What leans on something waits for it** (`yarn-links.ts`). 46 topics are told only after the ones they follow were heard in an earlier match. Five are the second half of something that has just happened in the box, such as the wasp, and come later in the same match.
- One subject is told a match, apart from those second halves. Two chats in a row are never of one kind, so no two true stories and no two laws riddles come back to back.
- Horrie talks only after he has been introduced. Chat stays out of tense play, as before.

| Yarns true only some of the time | Said |
| --- | --- |
| Early | First innings, first 12 legal balls. "Nobody's done anything wrong yet" needs no wicket, dropped catch, misfield, wide or no ball so far |
| Quiet | At the sixth scoreless ball in a row (the twelfth in a five-day match), with no wicket among them |
| Wicket | As the next batter comes in, straight after a wicket. "Looking for a glove" needs somebody left to come |
| Break | The end of the last over of a first innings, T20 and one-day only |
| Limited, five-day | In that format |
| Over | **Not used.** An entry has one exchange, and on the last entry of every match it is the result. These seven lines need a place of their own after it |

## How many lines

The target was ten T20 matches before a section comes round, judged on lines that can be recorded: how often a match uses the section, times ten. `npx tsx scripts/commentary-variety.ts sections` prints it for each. 2,996 exchanges can now be recorded (670 before this work, 2,347 before item 419) and 767 have a name or a figure (621 and 699). Of those that can be recorded, 803 are yarns.

The score summaries (`sum.*`, about eight a T20) are not practical: they are nothing without their figures, so they are read and not heard. They have more written lines instead.

## Accuracy

Every line about the match, old and new, was read against the code that lets it be said. The test in `tests/unit/lively-commentary.test.ts` now also holds about thirty claims made in words, such as "plenty of wickets left" or "the powerplay is over", and the condition of the riskier sections, against its own scorebook. It cannot check colour: a captain with a hand on their chin is made up.

Wrong, and reworded or moved:

- Dots: "They can't get it off the square" (nobody knows where the ball went). Four `dot.miss` lines called near misses that were not known to be near.
- Wickets: credit to the bowler in overs or hauls that a run out made up; "comfortable" in a collapse; "next over" for a bowler who may not have one; "flighted" for any stumping; clean-catch lines used for edges and the other way round; "plumb" and "finger goes up" when a review or a wrong decision had put the wicket in doubt (now `wk.lbw.close`).
- Hits and drops: a six on "a clear day"; a dropped catch that went for six told as a let-off (now `six.drop`); "a run" for a no ball where more were scored; he or she for a fielder.
- Overs: praise for the bowler after a dear over with a wicket in it (now `over.dear`), and after an over whose only wickets were run outs; "the ropes" where nothing had reached them.
- Milestones: "only ten more" at ninety-something.
- Chases: "comfortable" with seven down (now `chase.thin`); "a big ask" when it could not be done (now `chase.gone`); talk of a live chase at the end of one that was lost or won; batters named in a summary who might be out; a drought "since the last boundary" with none yet (now `drought.none`); swinging at the end of a chase that was nearly won; "plenty of time" with none; "forty more" overs whatever the match had left.
- Five-day matches: limited-overs words in a fourth innings (now `open.fourth`); "old ball", "best part of a week", "wickets in hand" and "two more openers" where they need not be so; the T20 break lines.
- Results: a thumping win was fifty runs in every format (now 50, 90 and 200); a big win by wickets off the last balls; "as close as you'll see" for any win by two wickets.

## Recording: size and choices

All 6,278 clips are recorded, at 16 kbit/s, which the owner chose after hearing 22, 16 and 12 (item 409 of the [decision log](../../decisions/OWNER_DECISIONS_2026-12-07.md)). The 1,238 recorded before this work stay stored for offline play, 7.3 MB where they were 9.9 MB. The other 5,040, 31.9 MB, are fetched one clip at a time when wanted and then kept. A T20 fetches about 0.9 MB the first time. How that works, and what happens without a connection, is in [Spoken commentary](SPOKEN_COMMENTARY.md#stored-or-fetched-when-wanted).

The words are a cost too. The commentators' code and lines load with the first match and are now 169 KB compressed (limit 144.5 KB). `npm run budgets:check` fails on 17 figures, six of them new sound files that have no limit yet. The limits have not been changed; that is the owner's decision.
