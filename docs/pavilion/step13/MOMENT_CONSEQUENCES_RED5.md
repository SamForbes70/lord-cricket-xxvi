# Unusual moments that count: five-day matches

**Status:** built on a branch: the engine first, and on 29 December 2026 the page and the export. The marks below were written and committed before the measured run and do not change afterwards. A mark that is missed is reported as missed. The owner's answers are in the [proposal](UNUSUAL_MOMENTS_CONSEQUENCES.md) and the shared draw, figures and words are in `packages/data/src/moments`.

## What was built

A `LC_RED5_SETUP_V2` set-up has one new entry, `moment`. The validator works it out again from the match's own name, clubs and ground, and refuses any other. The match is played by `LC_RED5_MATCH_V2`, which is V1 with one more event, `MOMENT_OCCURRED`. V1 matches are unchanged to the last byte. Neither version draws a new random number.

| Consequence | What the engine does |
| --- | --- |
| Time lost (bees, balloon, tent, toast) | The clock moves on by 5, 20 or 30 minutes |
| Damp ball (dog, sprinklers) | For three overs of the same innings each ball gets 1,500 basis points less help to seam and to spin. The pitch itself does not change. The sprinklers also take 11 minutes |
| Scuffed pitch (lost driver) | The pitch turns 500 basis points more for the rest of the match, up to the usual limit. It also takes 10 minutes |
| None (wombat, kangaroo, proposal) | The event is written and nothing changes |
| Rest | The engine can give it, but no five-day moment has one: there the consequence is the time |

**When it happens.** Straight after the planned over of the first or second innings, or the first safe over after it in the same innings. An over is not safe when:

- a wicket has just fallen and a batter must be chosen;
- the innings or the match has just ended;
- the clock stands at the restart after lunch, tea or stumps, because the players have only just come back;
- it is day five and the moment takes time;
- the time would run past the next break or the close.

The last rule is this build's own choice. It keeps the card true: 20 minutes lost are 20 minutes of play, and none is swallowed by lunch or carried into the next day. Time that ends exactly at a break leads into it. If no safe over comes, there is no moment and no consequence.

**The clock.** The ball's age, the overs still owed that day and the extra half hour are left as they were, so a day can win back lost overs in the extra half hour, as after rain. Rain comes from its own command between overs. The moment is written in the same step as the over's last ball, so the two can never be at the same time, and the event says "moment" and never rain.

**The captains.** `red5BallConditions` gives a captain the pitch's help as it is now, a damp ball included. The lost time and the scuffed pitch are already in the public clock and pitch. When a captain plans ahead by playing the match on, a moment still to come is taken out first, because nobody may know of it.

## On the page and in the export

- **Who has one:** new five-day matches between the world's clubs, started from the page. The guided first match has none, and its set-up says why. Imported rosters and scenarios stay on `LC_RED5_MATCH_V1`, as does every saved match. Careers and tournaments have no five-day matches.
- **Export:** `LC_ARCHIVE_V18_RED5_MOMENTS`, for `LC_RED5_MATCH_V2` only. The set-up, the engine named and the archive version must agree when a file is written and when it is read. Until this change the older archive took such a match without a word.
- **Nothing beforehand:** the page is sent the moment only after it has happened. As in T20, an export made earlier does hold the plan, inside its set-up.
- **Rain is only rain:** the time a moment took is shown beside "Time lost to rain today" and is not counted in it.
- **A damp ball** lowers the help shown in the pitch panel and used by the computer captain. The grass in the ground picture stays as it is.

## How it is measured

- `scripts/moments/red5-measure.ts` plays each seed once without a moment and once with each of the six different sets of figures, planned for the same innings and over. The random numbers are the same.
- Model `synthetic-alpha-01`, suggested elevens, and the five-day tactical captain (balanced) on both sides.
- **Dry:** seeds 1 to 700. **Rain:** seeds 10001 to 10300, with the game's own seeded rain applied at every chance. Without rain these matches hardly ever run out of time.
- Only pairs in which the moment happened count. Marks are judged on dry and rain seeds together, and each is also shown alone.
- **Before the marks were written** 100 other seeds (from 900100 and 900200) were played for speed and spread. They showed how often a result changed, never which way: not once for the time and damp arms, and in 4 of 73 pairs for the lost driver. None of them ended in a draw. None is used in the result.
- The size was chosen from that. The lost driver's interval should be a little under 2 points either way, so it can show a large effect but not prove a small one.

## The marks

| | Mark | Pass |
| --- | --- | --- |
| **R1** | Average change in the chance of winning, for each of the six sets of figures, for three sides: the one batting first, the one batting second, and the one batting when it happened | Each within 2.0 points of nothing. If the 95% interval reaches past 2.0, that is said |
| **R2** | All kinds together, as often as the game draws them | Each of the three sides within 1.0 point of nothing, and the 95% interval for "batting first less batting second" includes nothing |
| **R3** | Time lost on day five | Never |

The change in draws is reported beside these and has no mark.

## Results

Run on 29 December 2026 with the engine at `13d4071` and the script at `7303784`: 1,000 seeds, 700 dry and 300 with rain. The planned over was reached in 702. Figures are points out of 100, with the 95% interval in brackets.

| Moment | Pairs | Batting first wins | Batting second wins | Batting when it happened wins | Result changed | R1 |
| --- | --- | --- | --- | --- | --- | --- |
| Tent, 5 minutes | 676 | 0.00 | 0.00 | 0.00 | 0 of 676 | Pass |
| Bees or balloon, 20 minutes | 670 | 0.00 | 0.00 | 0.00 | 0 of 670 | Pass |
| Toast, 30 minutes | 665 | 0.00 | 0.00 | 0.00 | 0 of 665 | Pass |
| Dog, damp ball | 681 | +0.15 (-0.50 to 0.79) | -0.15 (-0.79 to 0.50) | +0.15 (-0.50 to 0.79) | 0.7% | Pass |
| Sprinklers, damp ball and 11 minutes | 675 | +0.15 (-0.50 to 0.80) | -0.15 (-0.80 to 0.50) | +0.15 (-0.50 to 0.80) | 0.7% | Pass |
| Lost driver, scuffed pitch and 10 minutes | 676 | 0.00 (-1.23 to 1.23) | 0.00 (-1.23 to 1.23) | -0.59 (-1.82 to 0.64) | 2.8% | Pass |

**R2, all kinds together: pass.** Batting first +0.04 (-0.22 to 0.31), batting second -0.04 (-0.31 to 0.22), batting when it happened -0.04 (-0.31 to 0.22). Batting first less batting second is +0.08 (-0.45 to 0.61). This is the mean over the seven kinds that have a consequence, the balloon counted with the bees. The wombat, the kangaroo and the proposal change nothing, so counting them would only make it smaller.

**R3, time lost on day five: never, so pass.** The run could not test this rule, because no moment fell on day five in any match. The unit tests do.

**Draws: no change, but this run cannot say what a moment does to them.** None of the 1,000 matches was drawn, with or without a moment. Matches end early in this model: 44 on day two, 629 on day three, 321 on day four and 6 on day five. Time lost on the first days is almost never missed.

### What to keep in mind

- **Dry and rain alone.** Every average is within 2.0 in both. With rain only there are just 197 pairs for the lost driver, and two of its intervals reach past 2.0: batting when it happened -1.52 (-3.24 to 0.19) and batting second -0.51 (-2.23 to 1.22). Every other interval stays inside 2.0.
- **Time alone changed no result.** An interval of nothing to nothing is not proof of nothing. With no change in about 670 pairs, up to about 0.45% of results could still change.
- **The damp ball is real but small.** In a separate check of 40 matches it changed the odds of 698 of 708 balls, and 7 of those balls came out differently.
- **Only one model and one pair of captains were measured:** `synthetic-alpha-01` with the balanced five-day tactical captain, and not a person or the page's own opponent. If a later five-day model makes longer matches and real draws, the time arms must be measured again.
