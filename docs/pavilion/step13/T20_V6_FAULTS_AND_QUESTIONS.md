# The old review layer: faults V6 must get right, and open questions

Written 29 December 2026 for piece 4 of [the design](UMPIRES_AND_REVIEWS_DESIGN.md). The old layer is `packages/simulation/src/umpire-reviews.ts`, used by the "Rain and player reviews" exhibitions. It stays exactly as it is, because saved matches replay through it. V6 gets a module of its own ([ADR 053](../../decisions/ADR-053-UMPIRES-WHO-CAN-BE-WRONG.md)).

## The three known faults

"Built" means the test exists and passes now. The rest belong to piece 5, in a new file `t20-review-engine.test.ts`.

| | Fault | Why it happens | What V6 does | The test that proves it |
| --- | --- | --- | --- | --- |
| 1 | **It adds wickets.** Leg-before wickets rose 43% in the design's T20 check | 15% of pad balls that were not out become an umpire's call, and half of those are given out. There are many more such balls than true wickets | Wrong "out" balances wrong "not out", and umpire's calls balance too, **for each kind of appeal separately** | "wrong decisions cancel, kind by kind": the committed rates, applied to the trial's recorded counts, add no wicket of either kind beyond 1%. Then marks U1, U2 and U4 in [the pass marks](T20_V6_PASS_MARKS.md) |
| 2 | **A full toss can read "pitched outside leg"** | The readings are drawn without looking at the length | The places come first and must fit the length. The readings are worked out from them. A full toss has no pitching place, and its reading is `FULL_TOSS` | **Built:** "a full toss never pitched, so it cannot have pitched outside leg" and "a reading that does not fit its place is refused, whichever it is", in `tests/unit/t20-review-contracts.test.ts`. Piece 5 adds "every full toss in 200 matches has no pitching place" |
| 3 | **Runs are kept that should not count** | When a wrong "out" is overturned, the generator's ball is recorded whole (`notOutResolution`) | The ball was dead when the finger went up. It counts as a legal ball with no run of any sort, and the batters are where they began | "an overturned out counts the ball and nothing else": a leg bye, a leg-bye four and a bye, each given out and overturned |

**Fault 3 was described two ways.** The brief for this piece says leg byes are kept after an overturned "not out". The code and the design say an overturned **"out"**. The old layer already wipes the runs when a "not out" becomes "out" (`outResolution`), which is right. V6 tests both directions.

## Found while reading, beyond the three

- **Byes as well as leg byes.** The same path keeps byes when a wrong caught-behind is overturned. The third test covers it.
- **A run out on a ball already given out.** If the umpire wrongly gives leg before and the generator also ran a batter out, the old layer overturns the leg before and keeps the run out. The ICC conditions say the ball died at the first decision (appendix D, 3.7.1), so V6 records no wicket. The test is "a run out cannot follow the finger". If the umpire says not out and nobody overturns it, the run out stands.
- **"Umpire's call" for pitching.** The old schema allows it, though the old layer never draws it. The ICC conditions have no such thing (3.4.4.3). V6's reading cannot say it.

## Where the design needs a word

1. **The mistakes needed may look harsh.** Once in two matches, in balance, means that about 28% of clear leg-before wickets are given not out, by the design's own numbers. The arithmetic is in the pass marks. Piece 5 will measure it.
2. **"Saved without the answer" has a limit.** The save holds the seed, as every save does. A person with the program and the save could work the answer out, as they could the next ball. What is promised is that the answer is not written anywhere, not sent to the page and not needed.
3. **The third umpire's number does nothing,** because they are never wrong. It is stored, as asked, and the contract says so.

## Open questions

**For the owner**

1. Is it all right that an average umpire may miss about one clear leg before in four, if piece 5 confirms it? The other ways are fewer overturned decisions, or more appeals that were never close. Recommended: wait for the measurement.
2. The form card has three grades: Sharp (Perpetua, Bettina, Hyacinth), Steady (Nalini, Tavita, Dulcie, Cornelius) and Bold (Horace, Magnus, Osric). The design gave two examples and no grades. Is that right? Recommended: yes, with the number itself never shown.
3. Super overs after a V6 match have no reviews at first, as the design says. The ICC allows one. Should they come later? Recommended: yes, as a version of their own.

**For the reviewer of this piece**

4. When several overs are played at once and the player's side is unsure, ADR 053 records an automatic Accept as a command from `SYSTEM`. Is that the record you want? The other way is a `USER:` command, which could not be told from the player's own choice.
5. When a right decision is not reviewed, the evidence is recorded too. ADR 053 says the page is told only of wrong ones. Is that right?
