# One-day matches with umpires who can be wrong: pass marks

**Status:** written and committed on 30 December 2026, before the `LC_ODI_MATCH_V3` engine existed and before any trial, count or tuning run on it. These marks do not change afterwards. A mark that is missed is reported as missed.

This is the one-day part of [ADR 053](../../decisions/ADR-053-UMPIRES-WHO-CAN-BE-WRONG.md). It follows [the T20 marks](T20_V6_PASS_MARKS.md), and its words (close appeal, clear mistake, overturned, review taken) mean what they mean there.

## The owner's settings, carried over

| Setting | Where the owner said it | One-day |
| --- | --- | --- |
| The ten umpires and their numbers | Items 375 and 378 | The same people and the same numbers |
| Two reviews a side in each innings | The design, approved | The same |
| An umpire's call keeps the review, and the decision stands | The design, approved | The same |
| About one clear leg before in six is turned down before any review | Item 384 | The same, mark O7 |
| About one decision overturned in two T20 matches | Item 373 | **Said for T20 only. See below** |

## How often a one-day decision should be overturned

The owner has not been asked this. There are three fair readings of "once in two T20 matches":

| Reading | Overturned in a one-day match |
| --- | --- |
| The same for each match | About 0.5 |
| The same for each ball bowled (300 balls a side, not 120) | About 1.3 |
| Near real one-day cricket | [Inference] About 0.8 to 1.1 |

**The third is arithmetic on thin evidence.** [Unverified] Search extracts, not the full articles, gave these figures: sides used from 11 to 23 reviews each at the 2023 one-day World Cup, over 9 or 10 matches ([The Daily Star](https://images.thedailystar.net/node/3475276)), and about 26 in 100 player reviews from 2009 to 2017, in Tests and one-day matches together, changed the decision ([The Cricket Monthly](https://www.thecricketmonthly.com/story/1098325/the-art-of-the-review)). That is about 1.2 to 2.4 reviews a side, say 3 to 4 a match, and about 0.8 to 1.1 of them right.

**Proposed: about one overturned decision in each one-day match.** It lies between the first two readings and agrees with the third. It is built and measured here so that the owner can judge a real figure. **It is an owner question and not a decision.** No page starts such a match until it is answered.

## What is played

- **Two arms on the same 1,000 seeds,** so 2,000 matches: `LC_ODI_MATCH_V2` and `LC_ODI_MATCH_V3`, both on `calibrated-odi-01`.
- **Set-ups:** the 100 frozen ones in `tests/fixtures/t20/seed_corpus.json` on the one-day template, on 10 repeats. The elevens are the suggested one-day ones. The seed is the frozen one with `-o1r<repeat>` added. Each match has a name of its own, `m-odi-<caseId>-r<repeat>`, the same in both arms.
- **Captains:** the one-day tactical captain on both sides in both arms, and the one-day review captain on both sides in V3.
- **The unusual moment** is the game's own draw, the same in both arms.
- **"The player's side"** is a label, as in the T20 trial: the first team on even repeats and the second on odd ones.

| Repeats | Use |
| --- | --- |
| 500 to 529 | Tuning, as often as needed |
| **600 to 609** | **The result, once** |
| 700 to 709 | Kept unused, for a second result if the owner asks |

A one-day match takes about 0.7 seconds, so the result is made in parts of about a minute on two processes. One minute would hold about 80 pairs, which is too few for a reliable answer.

## A sharper measure than the T20 one

Two arms with the same seed play different matches after the first changed ball, so comparing them is mostly noise with 1,000 seeds. V3 knows, for each ball, both what the generator bowled and what was finally written. **The wicket marks compare those two on the same balls,** which leaves the noise out. The two arms are still compared, for runs and all wickets, with wider limits.

## The marks

| | Measure | Pass | Judged on |
| --- | --- | --- | --- |
| **O1** | V3's leg-before wickets as written, over the same balls as bowled | 0.95 to 1.05 | Ratio of totals |
| **O2** | V3's wickets of every kind as written, over the same balls as bowled | 0.98 to 1.02 | Ratio of totals |
| **O3a** | Runs, V3 over V2 | 0.98 to 1.02 | Ratio of totals |
| **O3b** | All wickets, V3 over V2 | 0.97 to 1.03 | Ratio of totals |
| **O4** | Wrong "out" and wrong "not out", before reviews | The larger total is at most 1.15 times the smaller | Ratio of totals |
| **O5** | Decisions overturned a match (the proposal above) | 0.8 to 1.2 | Mean |
| **O6** | Reviews taken a match | 2.0 to 4.5 | Mean |
| **O7** | Clear leg befores given not out, before any review | 13 to 21 in 100 | Ratio of totals |
| **O8a** | Clear mistakes in 100 close appeals, all umpires together, less the mean number of the umpires who decided them | Within 1 | Difference of totals |
| **O8b** | Each of the ten umpires' clear mistakes in 100 of their close appeals | Within 3 of their number | Ten rates; every one must pass |
| **O9a** | Clear mistakes against the home side, less those against the away side | The 95% interval includes zero | Mean difference |
| **O9b** | Clear mistakes against the player's side, less those against the computer's | The 95% interval includes zero | Mean difference |
| **O10** | The computer's choice when the hidden answer is swapped | Identical | Every choice in repeat 600 |
| **O11** | Every older match version, one-day, T20 and five-day, against fingerprints made at `478a70b` | Identical | `tests/unit/odi-review-goldens.test.ts` |

- Limits are inclusive, and figures are compared before rounding. Intervals are worked out as in the T20 paper. An interval that crosses a limit is called "not separated".
- O4 and O8b are wider than in the T20 trial, because the sample is a tenth of the size.
- **O9 can miss by luck,** as in the T20 paper: about once in 10 runs for the two together.

**Also reported, with no mark:** close appeals, clear mistakes and umpire's calls by kind, unreviewed mistakes, sides that run out of reviews, and chases won in each arm.

## What tuning may and may not change

**May:** the figures under `tunable` in the one-day review policy, and the one-day review captain's public rule.

**May not:** the ten umpires' numbers, two reviews a side, the review geometry, the share of umpire's calls given out, the generator, its draws, the model, the T20 policy, or these marks.

The tuned figures are committed before repeat 600 is played. The result is played once, from a committed tree. A miss is reported with its number, and nothing is tuned on repeats 600 to 609.

---

## The result

*Added after the marks were committed. Nothing above this line has changed.*

Played once on 30 December 2026 from the committed tree `c342360`: repeats 600 to 609, 1,000 seeds, 2,000 matches and 8,281 close appeals. It took 17.5 minutes on two processes. The working files are not committed. Their SHA-256 is `87002f2fff3c021af6d696d10c81ccdad3fe1578c4b30ea17f6805f000758185`. The figures had been tried once before, on tuning repeats 505 to 509, and were not changed.

| | Measured | 95% interval | |
| --- | --- | --- | --- |
| **O1** leg befores, written over bowled | 0.9856 | 0.9504 to 1.0209 | PASS |
| **O2** all wickets, written over bowled | 0.9960 | 0.9931 to 0.9988 | PASS |
| **O3a** runs, V3 over V2 | 1.0001 | 0.9952 to 1.0050 | PASS |
| **O3b** all wickets, V3 over V2 | 1.0033 | 0.9983 to 1.0083 | PASS |
| **O4** wrong out 600, wrong not out 559 | 1.0733 | 0.9563 to 1.1903 | PASS, not separated |
| **O5** overturned a match | **0.968** | 0.907 to 1.029 | PASS, against a provisional mark |
| **O6** reviews taken a match | 3.157 | 3.049 to 3.265 | PASS |
| **O7** clear leg befores given not out, in 100 | 15.3 | 12.7 to 18.0 | PASS, not separated |
| **O8a** clear mistakes in 100, less the umpires' numbers | -0.01 | | PASS |
| **O8b** each umpire within 3 in 100 | Furthest: Bettina, 8.8 for 11 | | PASS, six of ten not separated |
| **O9a** against home less away, 360 matches | 0.086 | -0.038 to 0.210 | PASS |
| **O9b** against the player less the computer | 0.039 | -0.029 to 0.107 | PASS |
| **O10** choices with the answer swapped | 0 of 804 changed | | PASS |
| **O11** older versions | Identical | | PASS, `tests/unit/odi-review-goldens.test.ts` |

**Not separated** means the sample is too small to rule out a true value just outside the limit.

**O2 is inside its limits and is not quite 1.** About 4 wickets in 1,000 are lost. Reviews saved 533 batters and won 435 wickets, while the umpires' own mistakes ran the other way, 600 to 559. [Inference] The bowling side runs out of reviews more often (127 appeals against 41).

**Also seen:** clear mistakes 1.16 a match, of which 0.19 were not put right. A side ran out of reviews in 13.6 matches in 100. Chases won: 50.75 in 100 in V2 and 49.70 in V3, a difference of -1.05 (-2.51 to 0.41). About 31 in 100 reviews changed the decision.
