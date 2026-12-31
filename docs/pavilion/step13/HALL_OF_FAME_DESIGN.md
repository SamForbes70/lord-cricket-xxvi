# Hall of Fame: design

> **Owner decision, 26 December:** approved (items 294 and 295): T20 first with no new save version, then a new version for the other formats and a lasting board.
>
> **Built, 28 December:** phase 1, the rating and the eight-team page. Two numbers below changed once measured: [the scale](HALL_OF_FAME_SCALE.md).
>
> **Built, 31 December:** phase 2, the three-tier career, with an International Twenty20 board and a look back through the years. The tier factors guessed below were [measured and replaced](HALL_OF_FAME_TIER_FACTORS.md).

26 December 2026. Request 2 in [the owner's requests](OWNER_REQUESTS_2026-12-26.md). **Design only. Nothing is built.** Code was read at `0b6f422`. No test, build or season run was done for this page: NOT RUN.

## 1. The short answer

- **Build it from what is already saved.** Batting, bowling, fielding and keeping ratings for club Twenty20 and Twenty20 internationals can be worked out again at any time from finished matches. No new saved format is needed.
- **Our own rating, called the Pavilion Rating**, runs from 0 to 999. It uses results on the field only, never a player's hidden skill numbers.
- **One-day and five-day boards would be empty.** Careers play Twenty20 only, and one-day tournaments do not keep player figures. Those boards need a new saved format later.
- **"Kept forever" has one gap.** Peaks last as long as the career save. If the save is deleted, its peaks go too. A board that outlives a save needs a new, separate saved format and the owner's approval.

## 2. What is already stored

| Needed | Eight-team career | Three-tier career |
| --- | --- | --- |
| Batting and bowling, every match | Full scorecard in each match record: `packages/contracts/src/season-projections.ts:8-24` | The same, for club matches and internationals: `packages/contracts/src/tiered-world-state.ts:110-128` |
| Who kept wicket | `keeperId` in each side's selection: `packages/contracts/src/world.ts:29-34` | The same |
| Catches, stumpings, run-outs | A small digest for each match: `packages/contracts/src/match-digest.ts:13-29` | A digest **only where the full match was not kept**: `packages/simulation/src/tiered-season.ts:277-280`, `:291-294` |
| Byes | Scorecard extras, `packages/contracts/src/t20-match.ts:36-38` | The same |
| Retired players' names | Kept: `packages/contracts/src/player-lifecycle.ts:124-134` | Kept: `packages/contracts/src/tiered-lifecycle.ts:19-29` |
| Existing leaderboards | Yes, 12 of them: `packages/contracts/src/historical-stats.ts:161-174` | None found |

The season and career totals hold no fielding (`packages/contracts/src/season-projections.ts:64-82`). Fielding must come from the digests or the full match.

**Is a rebuildable projection enough?** Yes, for one career and Twenty20. Four gaps:

1. **Dropped catches and misfields are not in the digests.** Fielding can count what was taken, not what was missed.
2. **In the three-tier career the user's own tier has full matches and no digests** (`packages/simulation/src/tiered-match.ts:376-384`). The Hall must open those matches one by one to count catches. That is slow, so it should run in the career worker, with progress shown.
3. **Some old free agents may lose their names.** The pool is cut to a maximum size and the players cut are not added to the retired list in that step (`packages/simulation/src/squad-economy.ts:2918-2926`, `packages/simulation/src/tiered-economy.ts:1262`). [Inference from reading; not reproduced.] Their figures survive. Phase 1 must test this, and find the name elsewhere or show "Former player".
4. **Washed-out matches have no scorecard** and are skipped.

## 3. How published systems describe themselves

- The ICC says its ratings run from 0 to 1,000 and are ["a sophisticated moving average"](https://www.icc-cricket.com/rankings/about), with each performance judged on its circumstances.
- Its [questions page](https://icc-cricket.com/rankings/faqs) says over 900 is a supreme achievement, 750 is usually top ten and 500 is good. Recent matches count more, and retired players leave the current list.
- It publishes **no wicketkeeper rating**. It says catches and stumpings depend on the bowlers, and missed chances are not reliably recorded. The same limits apply to us.
- [Plus Maths](https://plus.maths.org/howzat) explains the general idea: an average in which older matches fade.

We borrow the general idea of a fading average. The formula below is our own, not a copy of any published one. "Wisdom style" probably means Wisden. That is a registered trade mark ([one US record](https://markinton.com/trademark/wisden-88533555), seen in search results), so the game should not use the name, or call these ICC ratings. One web search found no other cricket "Pavilion Rating". That is not a trade mark search.

## 4. The Pavilion Rating, version 1

Proposed name for the method: `LC_PAVILION_RATING_V1`. Everything is a whole number. Use `BigInt` for the curve, as the present statistics do for ratios. `div(a, b)` means a divided by b, rounded to the nearest whole number with halves up: `floor((2a + b) / 2b)`.

### 4.1 Par

Par is what an average player did. It comes from the **last finished season of the same competition**, so a new result never changes an old rating. A career's first season uses a fixed table, measured once in phase 1 and then frozen with the version.

- Batting par, for batters 1 to 11 together: `R` runs, `I` innings, `B` balls.
- Bowling par: `C` runs conceded, `L` legal balls, `W` wickets.
- Fielding par: points for each outfielder in a match. Keeping par: points for each keeper in a match.

If a season has no matches in a competition, the previous par stays.

### 4.2 One match

Each performance gives points `p` and weight `w`. Average is 1,000 points for a weight of 1,000.

**Batting.** Value is runs, plus half of the runs scored above or below the usual pace for the balls faced.

```
p = div(1000 * I * (4*B*runs + 2*(runs*B - balls*R)), 4*B*R)
w = 1000 if out, otherwise min(1000, div(1000 * balls * I, B))
```

A short not out therefore counts as part of an innings.

**Bowling.** Value is wickets at the usual cost, plus runs saved against the usual pace. A full spell is 24 balls.

```
p = div(1000 * (wickets*C*L + balls*C*W - conceded*L*W), 24*C*W)
w = div(1000 * balls, 24)
```

**Fielding**, matches as an outfielder: 10 points a catch, 14 a run-out. **Keeping**, only matches as the named keeper: 10 a catch, 12 a stumping, 14 a run-out, less 1 for each bye. For both, `p = div(1000 * points, par)` and `w = 1000`. A par below 1 point must be stored in thousandths.

The game now has two different weightings for the same feats: 7, 9 and 11 for a match award (`packages/projections/src/awards.ts:171-173`) and 10, 12 and 14 for the season's best fielder (`:742`). This design uses the season one.

### 4.3 The running rating

After each match, in match order:

```
S = div(S * 19, 20) + p        W = div(W * 19, 20) + w
X = max(0, div(1000 * (S + 1000*k), W + 1000*k))
rating = min(999, floor(1000 * X^e / (X^e + 1000^e)))
```

| | Fading | k | e |
| --- | --- | --- | --- |
| Batting | 19/20 | 5 | 2 |
| Bowling | 19/20 | 5 | 4 |
| Fielding and keeping | 59/60 | 20 | 2 |

`X` is form as a multiple of average, where 1,000 is average. `k` starts everyone at average, so one great day cannot top the board. Fielding fades more slowly because it has so few events.

| Form against average | 0.6 | 0.8 | 1.0 | 1.3 | 1.5 | 1.7 | 2.0 | 2.5 | 3.0 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Batting | 264 | 390 | 500 | 628 | 692 | 742 | 800 | 862 | 900 |
| Bowling | 114 | 290 | 500 | 740 | 835 | 893 | 941 | 975 | 987 |

Bowling uses a steeper curve because bowlers sit closer together than batters.

### 4.4 Worked examples

Computed today with a throwaway script. The pars are **made up for the example**: batting `R` 17,000, `I` 950, `B` 13,200; bowling `C` 17,800, `L` 13,300, `W` 720; fielding 5 points a match.

| Performance | p | w |
| --- | --- | --- |
| 72 out from 41 balls | 4,560 | 1,000 |
| 0 out from 3 | -108 | 1,000 |
| 12 not out from 5 | 826 | 360 |
| 30 out from 30 | 1,435 | 1,000 |
| 4 for 18 from 24 balls | 3,518 | 1,000 |
| 1 for 32 from 24 | 773 | 1,000 |
| 0 for 41 from 24 | -276 | 1,000 |

A batter's first three innings, in the order of the first three rows:

| After | S | W | X | Rating |
| --- | --- | --- | --- | --- |
| 72 | 4,560 | 1,000 | 1,593 | 717 |
| 0 | 4,224 | 1,950 | 1,327 | 637 |
| 12 not out | 4,839 | 2,213 | 1,364 | 650 |

An outfielder with a catch, nothing, a catch and a run-out, nothing, then a catch goes 523, 499, 575, 553, 568.

**A rough trial of the scale.** The script also played 400 made-up careers of 140 innings for each type of player. These are invented careers, not game seasons.

| Made-up player | Usual rating | Average peak |
| --- | --- | --- |
| Average batter | 485 | 608 |
| Batter at 1.7 times average | 682 | 786 |
| Batter at 2.5 times average | 794 | 869 |
| Average bowler | 495 | 696 |
| Excellent bowler: average 17, 6.8 an over | 740 | 853 |

So the very best should peak near 850 to 930, as the owner's 936 suggests. The constants must be checked on real game seasons before version 1 is frozen. Peaks run well above usual form, more so for bowlers, so the page must label them "peak".

### 4.5 Who can be listed

| Board | To be listed | Before that |
| --- | --- | --- |
| Batting | 20 innings | "Provisional", not ranked |
| Bowling | 400 legal balls | The same |
| Fielding | 40 matches as an outfielder | The same |
| Keeping | 25 matches as keeper | The same |

A club plays 14 league matches a season, so most regulars qualify in their second season. Internationals are fewer: use half these numbers, to be checked in phase 1.

### 4.6 Peaks, current players and retirement

- **Peak** is the highest rating after any match once a player qualifies. It is stored in the projection with the date, season and club. The first time it was reached wins a tie.
- **All-time list** ranks every player, active or retired, by peak. Ties go to more matches, then the lower player id.
- **Current list** ranks players still active who played in this season or the last one, by today's rating.
- **Retirement** removes a player from the current list. The peak stays, because it is rebuilt from the same finished matches.
- **Leaders through time** lists each moment the all-time record was broken: who, what rating and when. A second view gives the top player at the end of each season.
- **Tiers.** Three-tier ratings compare a player with their own tier. A tier 3 star would look equal to a tier 1 star. Proposed fix: multiply positive `p` by 1,000, 920 or 850 thousandths for tiers 1, 2 and 3, and 1,080 for internationals. **These four numbers are guesses** and must be measured.

If the formula changes, it gets a new version and all peaks are recalculated together. The page shows the version.

## 5. The screen

**Where.** A "Hall of Fame" entry in each career: beside Statistics under Season in the eight-team game (`apps/web/src/career/CareerApp.tsx:164`), and a new entry in the three-tier game (`apps/web/src/tiered/TieredCareerApp.tsx:24-27`). Later, a card on the title screen for the permanent board.

**What it shows.**

1. Four tabs: Batting, Bowling, Fielding, Wicketkeeping.
2. A switch: Club Twenty20, International Twenty20 (three-tier only). One-day and Five-day say "Not kept yet".
3. Two lists side by side, stacked on a phone: **Greatest ever** and **Greatest now**. Ten names, with "Show 50".
4. Each row: rank, name, club, years, rating out of 1,000, and the plain figures behind it.
5. Down the side: **Leaders through time**.
6. Choosing a player shows a small rating graph, with the same numbers in a table.
7. "How this is worked out", in five plain sentences.

Fielding and keeping carry this line: "Counts catches, stumpings and run-outs. Dropped chances are not recorded, so treat this as a guide." The engine picks the fielder by position, so a slip gets more chances than a better fielder in the deep (`packages/simulation/src/generator.ts:331-343`). The `groundFielding` skill is not read in a match at all (`apps/web/src/editor/editor-fields.ts:60`).

**Privacy of ratings.** The three-tier game hides other clubs' true skills. The Pavilion Rating uses public scorecards only, so it does not reveal them.

**Retired players in the three-tier game** cannot use the present profile, which stops with an error for anyone not at a club (`apps/web/src/tiered/tiered-views.ts:404-407`). The Hall needs its own small card.

## 6. Phases

| Phase | What | Size | New saved format |
| --- | --- | --- | --- |
| 1 | Rating as a pure function, tests, real-season calibration, eight-team screen | Medium, 2 pull requests | None |
| 2 | Three-tier Hall in the worker, one season at a time | Medium, 1 or 2 pull requests | None |
| 3 | Permanent board across careers, on the title screen | Medium, 1 pull request | **Yes:** `LC_HALL_OF_FAME_BOARD_V1` |
| 4 | Player figures for one-day tournaments and other matches | Medium to large | **Yes**, separate approval |

**Phase 3 format.** Rows in the existing `settings` store with their own key prefix, like saved player edits (`packages/persistence/src/player-edit-sets.ts:9-21`). There is no database version change, and older builds ignore the rows. It is not a world state, so it does not need a world state number (V22 to V24 are already reserved). It copies a career's best peaks at each season's end. It must go into "Back up all saves". "Reset game data" would still clear it unless the owner says otherwise.

Phase 4 is needed because a tournament result keeps team totals only (`packages/contracts/src/custom-competition.ts:82-100`). Player figures from tournaments already finished cannot be recovered from those results.

## 7. Risks

- **Scale.** If the constants are wrong, everyone looks great or nobody does. Phase 1 must report the spread from recorded seasons before anything freezes.
- **Speed and memory.** A long three-tier career has many matches. Read one season, keep the sums, drop the season (as `apps/web/src/tiered/tiered-runtime.ts:764-769` does), and remember the answer for the session.
- **Match engine changes.** Season-by-season par absorbs most of a change, one season late.
- **Page size.** The screen should load only when opened. Any bundle budget rise needs the owner's approval.
- **Thin fielding data.** Two catches can move a rating. The slow fading and high minimum help, but do not cure it.

## 8. Decisions for the owner

1. **Use the name "Pavilion Rating"?** Recommended: yes.
2. **Rate on results only, never hidden skills?** Recommended: yes.
3. **Rank the all-time list by highest peak?** Recommended: yes, with career figures beside it.
4. **Start with Twenty20 only, and mark one-day and five-day "Not kept yet"?** Recommended: yes.
5. **Show fielding and keeping although the data is thin?** Recommended: yes, with the note.
6. **Approve a new saved format for a board that outlives a career?** Recommended: yes, as phase 3, after the ratings settle.
7. **Should "Reset game data" clear that permanent board?** Recommended: yes, after a clear warning, because reset promises to clear everything.
8. **Put the all-time greats in the Hall?** Recommended: on a separate shelf marked "Legends", with no earned rating. They have not played in this world.
