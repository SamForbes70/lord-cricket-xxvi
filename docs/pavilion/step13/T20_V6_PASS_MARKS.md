# T20 matches with umpires who can be wrong: pass marks

**Status:** written and committed on 29 December 2026, before the V6 engine existed and before any trial. These marks do not change afterwards. A mark that is missed is reported as missed.

The marks are those of [the design](UMPIRES_AND_REVIEWS_DESIGN.md), section 6, made exact. The versions are in [ADR 053](../../decisions/ADR-053-UMPIRES-WHO-CAN-BE-WRONG.md). The trial belongs to piece 5.

## What is played

- **Two arms on the same 10,000 seeds,** so 20,000 matches: `LC_T20_MATCH_V5` and `LC_T20_MATCH_V6`, both on `calibrated-t20-05`.
- **Set-ups:** the 100 frozen ones in `tests/fixtures/t20/seed_corpus.json`, each on 100 repeats. The elevens are `suggestedElevenT2005`, so Halen Orinmere plays for Moonstone Bay. The seed is the frozen one with `-c1r<repeat>` added.
- **Each match has a name of its own,** `m-<caseId>-r<repeat>`, the same in both arms. The umpires and the unusual moment come from the name. The frozen set-ups have only 100 names, which would give 100 sets of umpires, repeated 100 times.
- **Captains:** V9 on both sides in both arms. In V6 the computer's review captain decides for both sides.
- **The unusual moment** is the game's own draw, the same in both arms.
- **Which side is "the player's":** no person plays, so this is a label. It is the first team of the set-up on even repeats and the second on odd ones. That side's commands are sent as `USER:` and the other's as `AI:`.
- **The home side** is the one whose home ground it is (`homeGroundIds`). Only 36 of the 100 set-ups have one, so that comparison has 3,600 matches.

## The seeds

| Repeats | Use |
| --- | --- |
| 500 to 549 | Tuning, as often as needed |
| **600 to 699** | **The result, once** |
| 700 to 799 | Kept unused, for a second result if the owner asks for one |

Before this paper the highest repeats set aside were 400 to 459, for the T20 moments. A search of the tracked files on every branch in this repository found no seed ending in `-c1r400` or higher, and no paper that sets aside a repeat above 459.

## Words used below

- **A close appeal** is one that writes an `APPEAL_DECIDED` event, reviewed or not.
- **A clear mistake** is a decision, before any review, that the recorded evidence contradicts: OUT when `verdictOf` says NOT_OUT, or NOT_OUT when it says OUT. An umpire's call is a close appeal and never a clear mistake.
- **Against a side:** a wrong "out" is against the batting side, and a wrong "not out" is against the bowling side.
- **An overturned decision** has the outcome OVERTURNED. **A review taken** has the outcome OVERTURNED, STRUCK_DOWN or UMPIRES_CALL.
- **Runs** are both innings with extras. **All wickets** are both innings, run outs included.

## The marks

| | Measure | Pass | Judged on |
| --- | --- | --- | --- |
| **U1** | Leg-before wickets, V6 over V5 | 0.95 to 1.05 | Ratio of totals |
| **U2** | All wickets, V6 over V5 | 0.98 to 1.02 | Ratio of totals |
| **U3** | Runs, V6 over V5 | 0.99 to 1.01 | Ratio of totals |
| **U4** | Wrong "out" and wrong "not out", before reviews | The larger total is at most 1.10 times the smaller | Ratio of totals |
| **U5** | Decisions overturned a match | 0.35 to 0.65 | Mean |
| **U6** | Reviews taken a match | 1.0 to 2.5 | Mean |
| **U7a** | Clear mistakes against the home side, less those against the away side | The 95% interval includes zero | Mean difference, 3,600 matches |
| **U7b** | Clear mistakes against the player's side, less those against the computer's | The 95% interval includes zero | Mean difference |
| **U8** | Each of the ten umpires' clear mistakes in 100 of the close appeals they decided | Within 2 of their number in `LC_UMPIRE_NUMBERS_V1` | Ten rates; every one must pass |
| **U9** | The computer's choice when the hidden answer is swapped | Identical | Every review choice in the first 1,000 result matches (repeats 600 to 609). The waiting ball's answer is replaced by each other verdict, and the note and the choice must be the same byte for byte |
| **U10** | The review scene at phone size in the browser test, with the machine named | 30 frames a second or better | Piece 6, when a V6 match first has a screen. Until then NOT RUN |

Limits are inclusive, and figures are compared before rounding.

## How they are read

- **U1 to U6 and U8 are judged on the measured value.** The 95% interval is given beside it. If the interval crosses the limit, the mark is also called "not separated". U7 is judged on its interval, as the design says.
- **A mean, or a mean difference:** one value `x` for each match; mean plus or minus 1.96 × s / √n, where `s` is the sample standard deviation (n less 1).
- **A ratio of totals,** R = Σa / Σb, with one `a` and one `b` for each match: let e = a − R × b. The interval is R plus or minus 1.96 × √(Σe² / (n − 1) / n) / mean(b). For U1 to U3, `a` is the V6 match and `b` the V5 match with the same seed. For U4 they are the match's two counts. For U8, `a` is the umpire's mistakes and `b` their appeals, over the matches in which they stood at an end.
- The intervals describe these 100 set-ups with new random numbers. They do not cover other teams or a person playing.

**U7 can miss by luck.** A 95% interval leaves out zero about once in 20 times when nothing is wrong. With two of them, a fair engine misses at least one about once in 10 runs. The mark stays as the owner approved it. A test stands beside it: the same match played with the `USER:` and `AI:` labels swapped must give the same appeals and decisions.

## Also reported, with no mark

- Close appeals, clear mistakes and umpire's calls a match, by kind, and U1, U2 and U4 by kind.
- **How often a batter who was clearly out is given not out, and one who was clearly not out is given out.** See below.
- Overturned decisions by umpire and by side; unreviewed clear mistakes; matches in which a side ran out of reviews; chases won in 100 in each arm.

## What the design's own numbers suggest

Arithmetic from the design's section 1, which measured `calibrated-t20-03` in the review exhibitions. It is not a measurement of V5 or V6.

- With fewer clipping balls (3.7%, not 15%) close appeals fall from 4.3 to about 3.7 a match. At 14 in 100 that is about 0.52 clear mistakes. If the wronged side feels sure 85% of the time and always has a review, about 0.44 are overturned. That is inside U5 but in its lower half, and a captain who saves the last review lowers it.
- Clear leg-before wickets are fewer than clear not-outs that are appealed: about 0.55 and 1.2 a match. For the two kinds of mistake to balance at 14 in 100, about 28% of the clear ones would be given not out, against 13% the other way. Today's exhibitions miss 15%. This follows from the owner's rate and the need for balance, and it is the thing most likely to look odd to a player.

## What tuning may and may not change

**May:** the figures under `tunable` in `packages/data/src/umpires/index.ts`; which balls bring a close appeal; how an umpire's number is shared between the kinds of mistake; and the review captain's public rule.

**May not:** the ten umpires' numbers, two reviews a side, the review geometry, the share of umpire's calls given out, the generator, its draws, the model, or these marks.

The tuned figures are committed before repeat 600 is played.

## On the day, and on a miss

- The result run is made once and read only when all 10,000 seeds are done. If the machine stops, it goes on from the next repeat, with nothing played twice.
- The report gives the revision, the command, the machine, every mark, and the SHA-256 of the working file, which is not committed.
- **A missed mark goes to the owner, with its number.** No mark moves, and nothing is tuned on repeats 600 to 699. No screen starts a V6 match until the owner has decided. A second result on repeats 700 to 799 is made only if the owner asks for it, and the first stays in the paper.

## The result

Added after the run. Nothing above this line was changed. Played once on 29 December 2026 and read when all 10,000 seeds were done.

- **Revision:** `43d5ec2`, with the tuned figures committed in it.
- **Command:** `node --import tsx scripts/step13/umpires/t20-review-trial.ts run 600 100 <folder> --worker=<k>/3 --result`, for k of 0, 1 and 2, then `read 600 100 <folder>`.
- **Machine:** Linux, 4 cores of an Intel Xeon at 2.10 GHz, 15 GB, Node.js 22.23.5.
- **Working file:** SHA-256 `a49a35bdeb3030e644ee51d32c2e5bae213f63cdf6902e76aabb0d0ed45ba20f`, not committed.

**Every mark is passed.** U10 was measured later than the others, when the screens were built (piece 6).

| | Result | Measured (95% interval) |
| --- | --- | --- |
| **U1** | PASS | 0.9866 (0.9728 to 1.0004) |
| **U2** | PASS | 0.9995 (0.9981 to 1.0009) |
| **U3** | PASS | 1.0002 (0.9992 to 1.0011) |
| **U4** | PASS | 1.0017 (0.9513 to 1.0520): 3,009 wrong "out" and 3,014 wrong "not out" |
| **U5** | PASS | 0.5227 (0.5085 to 0.5369) |
| **U6** | PASS | 1.7552 (1.7285 to 1.7819) |
| **U7a** | PASS | -0.0056 (-0.0320 to 0.0209), 3,600 matches |
| **U7b** | PASS | 0.0047 (-0.0106 to 0.0200) |
| **U8** | PASS, all ten | The furthest is Perpetua: number 10, measured 9.47 (8.63 to 10.32) |
| **U9** | PASS | 0 of 4,414 choices changed, 1,000 matches |
| **U10** | PASS | 59.9 frames a second in Chromium and 59.5 in Firefox; slowest shot 57.6 and 57.4 ([how](#u10)) |

No interval crosses a limit, so none is "not separated".

### U10

Measured on 29 December 2026 on the build of revision `5a1c2e9`, with nothing else running, by `tests/ui/review-frame-rate.spec.ts`: one won review, from the choice to the last signal, at 390 by 844. The machine is a cloud computer with four cores of an Intel Xeon at 2.10 GHz and no graphics card, so the browser draws on the processor. A real phone was not measured.

| Browser | Screen | Whole review | Slowest shot |
| --- | --- | --- | --- |
| Chromium | 1 pixel to a point | 59.9 | 57.6, the call for the review |
| Firefox | 1 pixel to a point | 59.5 | 57.4, after the signal |
| Chromium | 3 pixels to a point, as on many phones | 57.5 | 38, the call for the review |

The scene draws a smaller picture by itself when frames come late, so a slow phone loses sharpness first. The spec writes its numbers down and does not judge them, because a shared machine has no fixed speed.

| Umpire | Number | Measured in 100 (95% interval) | Overturned, of close appeals |
| --- | --- | --- | --- |
| Perpetua | 10 | 9.47 (8.63 to 10.32) | 343 of 4,433 |
| Bettina | 11 | 10.74 (9.83 to 11.65) | 380 of 4,385 |
| Hyacinth | 12 | 11.95 (10.97 to 12.92) | 426 of 4,260 |
| Nalini | 13 | 12.81 (11.83 to 13.80) | 453 of 4,277 |
| Tavita | 14 | 14.20 (13.09 to 15.31) | 487 of 4,148 |
| Dulcie | 14 | 14.04 (12.99 to 15.08) | 507 of 4,374 |
| Cornelius | 15 | 15.26 (14.21 to 16.31) | 583 of 4,528 |
| Horace | 16 | 15.83 (14.74 to 16.93) | 639 of 4,339 |
| Magnus | 17 | 16.76 (15.63 to 17.88) | 679 of 4,320 |
| Osric | 18 | 17.88 (16.75 to 19.01) | 730 of 4,307 |

**Also reported, with no mark:**

| | Leg before | Caught behind | Both |
| --- | --- | --- | --- |
| Close appeals a match | 2.03 | 2.30 | 4.34 |
| Clear mistakes a match | 0.19 | 0.41 | 0.60 |
| Umpire's calls a match | 0.48 | 0 | 0.48 |
| Clearly out, given not out, in 100 | **16.9 (15.9 to 17.9)** | 17.6 (16.9 to 18.3) | 17.3 (16.8 to 17.9) |
| Clearly not out, given out, in 100 | 9.6 (9.1 to 10.2) | 18.2 (17.5 to 18.9) | 14.2 (13.8 to 14.7) |
| Wrong "out" and wrong "not out" | 950 and 955 | 2,059 and 2,059 | 3,009 and 3,014 |
| Wickets, V6 over V5 | 0.987 | 1.001 | |

- **Before any review, umpires gave about one clear leg before in six not out,** not the one in four feared above.
- Clear mistakes that no review put right: 0.080 a match, or one in about 13 matches.
- A side used up its reviews in 3.6 matches in 100.
- Overturned against the home side 1,000 times and the away side 1,029, in the 3,600 matches that had a home side. Overturned for the batting side 2,620 times and the bowling side 2,607.
- Chases won in 100: V5 52.20, V6 52.26. The difference is 0.06 (-0.30 to 0.42).
