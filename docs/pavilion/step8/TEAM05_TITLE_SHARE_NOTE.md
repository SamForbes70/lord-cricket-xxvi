# team-05's tier 1 title share: why it is high, and why the soaks seemed to disagree

Analysis note only, read from `main` at `ef1f669` (18 December 2026). No simulation was run for it: every figure is recomputed from soak rows that already existed in the session's scratch area, and from the world pack in the repository. Nothing in the game is changed. Anything not checked directly is marked [Inference] or [Unverified].

## 1. Short answer

- **The soaks do not disagree.** The design trial's "team-05 won 21 of 30" is seasons 1 to 10 on seeds a, b and c. Item 153's "about a third" is seasons 1 to 20 on seeds a to f. Compared like with like, the trial's V15 runs are the same careers as item 153's: the champion of every season 1 to 10 is identical on all three seeds, and the 8B build soak's V15 seed a run matches item 153's seed a run in all 20 seasons.
- **team-05 dominates the early seasons, then fades.** Over the six V15 baseline seeds team-05 won 63% of titles in seasons 1 to 5, 47% in 6 to 10, 27% in 11 to 15 and 0% in 16 to 20. A 10-season window therefore shows about twice the share of a 20-season window.
- **The cause is the world pack.** In `fictional-tiers-24-01` team-05 has the strongest tier 1 squad and by far the youngest: its top 15 players average 25.1 years at the 2027 start against 29.2 for tier 1, with 9 of the 15 aged 25 or under. Young players still grow under the lifecycle model, so team-05 pulls further ahead for about five seasons; then the same group passes 30 together and declines.
- **No sign of a bug.** team-05 is relegated in most runs (76 relegations over 30 V15 runs), no club is immune from relegation, and team-05 gets no auction advantage: it pays about three times the fees of other tier 1 clubs for less skill.
- **Seed matters a lot; the managed club cannot be tested from these rows.** Per seed, team-05's 20-season titles range from 2 to 13 on V15 alone. Every run managed team-12, so the effect of the managed club is untested [Unverified].
- **Recommendation:** expected behaviour; no balancing change is needed for stage 8B. Report the share by season window (1 to 10 and 11 to 20) rather than as one figure. Whether a new career should start with one tier 1 club this far ahead is a content question for the owner at a later world pack version, not a defect.

## 2. Sources and how the runs differ

| Set | Rows | Script | Version | Seeds | Seasons | Managed club |
| --- | --- | --- | --- | --- | --- | --- |
| Item 153 baseline | `seeds/out/none-{a,b}.jsonl`, `v15-{c..f}.jsonl` | scratch `seeds/soak.ts` (the repository's stage 8A soak plus per-club fields) | V15 | a to f | 20 | team-12 |
| Item 153 V14 | `seeds/out/v14-{c..f}.jsonl` | same | V14 | c to f | 20 | team-12 |
| Item 153 morale variants | `seeds/out/O1..O4-{a..f}.jsonl` | same, patched rules | V15 variants | a to f | 20 | team-12 |
| 8B design trial | `s8b-traits/run-t0-*.jsonl` (8A as built), `run-t1-*.jsonl` (trial traits patch) | scratch `stage8b-trial-soak.ts` | V15, V15 plus traits | a, b, c | 10 | team-12 |
| 8B build soak (finished runs) | `s8b-build/out/v15-a.jsonl`, `v17-a.jsonl`, `v17-b.jsonl` | `scripts/step8/stage8b-traits-soak.ts` on the 8B branch | V15, V17 | a; a, b | 20 | team-12 |

Common to all: world pack `fictional-tiers-24-01` with `fictional-nations-08-01`, seeds `lcxxvi-stage8a-soak-<letter>`, start date 2027-03-01, every match auto-played, the managed club keeps whom the computer's renewal rule would keep, and the managed club drops out of every auction lot (scripts read in the scratch area and on the 8B branch). The only differences are the version, the number of seasons and which seeds were run. Paths above are relative to the session scratch area, which is not in the repository; raw rows are not committed.

## 3. Like with like

| Comparison | Result |
| --- | --- |
| Trial V15 seed a against item 153 seed a, seasons 1 to 10 | same champion every season |
| Trial V15 seed b against item 153 seed b, seasons 1 to 10 | same champion every season (team-05 all 10) |
| Trial V15 seed c against item 153 seed c, seasons 1 to 10 | same champion every season |
| 8B build V15 seed a against item 153 seed a, seasons 1 to 20 | same champion every season; season 1 opening hash identical |
| Trial traits against 8B build V17, seeds a and b | not the same careers: the opening hash differs in all 10 seasons. The trial was a design patch; the build is a different implementation, so these can only be compared statistically |

team-05's titles by season window (titles / tier 1 seasons):

| Set | Seeds | Season 1 | 1 to 5 | 6 to 10 | 11 to 15 | 16 to 20 | 1 to 10 | 1 to 20 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Item 153 V15 baseline | a to f | 4/6 | 19/30 (63%) | 14/30 (47%) | 8/30 (27%) | 0/30 (0%) | 33/60 (55%) | 41/120 (34%) |
| Item 153 V15, seeds a to c only | a to c | 2/3 | 12/15 | 9/15 | 7/15 | 0/15 | 21/30 (70%) | 28/60 (47%) |
| Item 153 V14 | c to f | 2/4 | 14/20 (70%) | 11/20 (55%) | 2/20 (10%) | 0/20 (0%) | 25/40 (62%) | 27/80 (34%) |
| Morale variant O1 | a to f | 4/6 | 19/30 | 10/30 | 1/30 | 1/30 | 29/60 (48%) | 31/120 (26%) |
| Morale variant O2 | a to f | 4/6 | 20/30 | 8/30 | 4/30 | 0/30 | 28/60 (47%) | 32/120 (27%) |
| Morale variant O3 | a to f | 4/6 | 23/30 | 14/30 | 3/30 | 1/30 | 37/60 (62%) | 41/120 (34%) |
| Morale variant O4 | a to f | 4/6 | 23/30 | 9/30 | 5/30 | 1/30 | 32/60 (53%) | 38/120 (32%) |
| 8B trial, 8A as built | a to c | 2/3 | 12/15 | 9/15 | n/a | n/a | 21/30 (70%) | n/a |
| 8B trial, traits patch | a to c | 2/3 | 10/15 | 12/15 | n/a | n/a | 22/30 (73%) | n/a |
| 8B build V15 | a | 1/1 | 3/5 | 1/5 | 1/5 | 0/5 | 4/10 | 5/20 (25%) |
| 8B build V17 | a, b | 2/2 | 9/10 | 1/10 | 1/10 | 1/10 | 10/20 (50%) | 12/40 (30%) |

The 70% and the 34% are both right. They measure different windows, and the trial's seeds include b and c, the two highest of the six over seasons 1 to 10 (10 and 7 titles; d, e and f gave 2, 5 and 5). The seeds a to c row reproduces the trial's 21 of 30 exactly; over seasons 1 to 10 on all six seeds the figure is 55%, and over 20 seasons 34%. The 8B build's "5, 6 and 6 of 20" sits inside item 153's own range (next section). The trial's traits patch and the build's V17 differ (22 of 30 against 10 of 20 over seasons 1 to 10 on fewer seeds), but they are different code and their careers diverge from season 1, so this is not a contradiction [Inference].

## 4. Why team-05: the world pack

Tier 1 of `fictional-tiers-24-01` is `fictional-eight-01` unchanged (the pack's own provenance line). Recomputed from `packages/data/worlds/fictional-tiers-24-01.json` (T20 skill sum of timing, power, defence, rotation, control, movement and variation per player, the same measure the soak scripts use; ages at 2027):

| Club | Top 11 sum | Top 15 sum | Mean age, top 15 | Top 15 aged 25 or under | Top 15 aged 31 or over |
| --- | --- | --- | --- | --- | --- |
| **team-05** | **4,145** | **5,509** | **25.1** | **9** | **2** |
| team-08 | 4,055 | 5,404 | 30.1 | 3 | 7 |
| team-03 | 4,033 | 5,396 | 30.7 | 2 | 8 |
| team-04 | 4,023 | 5,396 | 29.7 | 4 | 7 |
| team-06 | 4,014 | 5,324 | 28.4 | 7 | 7 |
| team-01 | 3,974 | 5,283 | 29.8 | 6 | 9 |
| team-02 | 3,956 | 5,250 | 29.3 | 4 | 6 |
| team-07 | 3,820 | 5,084 | 30.3 | 4 | 7 |
| Tier 1 mean | 4,003 | 5,331 | 29.2 | 4.9 | 6.6 |

team-05 leads tier 1 by 90 on the top 11 and 104 on the top 15; no club in any tier has a stronger top 15 (team-16 in tier 2 is next at 5,405). It is also the youngest top 15 of all 24 clubs by three years. Under the lifecycle model (`packages/simulation/src/player-lifecycle.ts`, about lines 866 to 915) players aged 21 and under grow up to 3 points a skill group a season, 22 to 25 up to 2, 26 to 30 hold, and 31 and over decline. So team-05 grows faster than its rivals at first and ages all at once later.

The soak rows show exactly that (item 153 V15 baseline, six seeds; XI strength is the soak's `xiOpen`, the regulars' skill sum at the season's opening):

| Seasons | team-05 titles | team-05 XI rank in tier 1 (mean) | team-05 XI lead over next tier 1 club | team-05 XI change over the close | Tier 1 mean XI change | team-05 league position (when in tier 1) |
| --- | --- | --- | --- | --- | --- | --- |
| 1 to 5 | 19/30 | 1.13 | +78 | +37.6 | +20.8 | 1.53 |
| 6 to 10 | 14/30 | 1.97 | +1 | -1.7 | +21.6 | 2.33 |
| 11 to 15 | 8/30 | 4.05 | -105 | -28.5 | -1.3 | 3.64 |
| 16 to 20 | 0/30 | 5.25 | -234 | +11.0 | -13.1 | 6.75 |

V14 (no morale, four seeds) shows the same curve: lead +131 in seasons 1 to 5, 70% of titles, then 10% and 0%. So the pattern predates morale and traits.

## 5. Seed and managed club

team-05's 20-season titles per seed, across the V15 baseline and the four morale variants (five runs per seed, all V15 rules or close variants):

| Seed | Baseline, O1, O2, O3, O4 | Mean of 20 | Mean of first 10 | Season 1 champion |
| --- | --- | --- | --- | --- |
| a | 5, 5, 4, 9, 6 | 5.8 | 4.2 | team-05 |
| b | 13, 9, 7, 8, 11 | 9.6 | 8.2 | team-05 |
| c | 10, 8, 11, 7, 7 | 8.6 | 7.0 | team-01 |
| d | 2, 3, 4, 4, 5 | 3.6 | 3.6 | team-05 |
| e | 5, 2, 2, 9, 6 | 4.8 | 4.8 | team-05 |
| f | 6, 4, 4, 4, 3 | 4.2 | 4.0 | team-01 |

On the V15 baseline alone the six seeds give 5, 13, 10, 2, 5 and 6 titles (mean 6.8, standard deviation about 4). Seeds b and c run high and d low under every rule set, so part of each seed's result is the seed itself; within a seed a small rule change still moves the count by several titles. The 8B build's V17 6 and 6 are inside that spread; two seeds cannot say whether V17 changes the share.

Every run in this note managed team-12, a tier 2 club at the start. The managed club drops out of every auction lot, which slightly reduces competition for all clubs. That cannot explain season 1 (4 of 6 seeds won by team-05 before any auction has been held) [Inference]. Whether a different managed club changes the later share is [Unverified]; a single 20-season run with `--managed` set to another club would test it when cores are free.

## 6. Checks for a bug

| Check | Finding |
| --- | --- |
| Is team-05 ever relegated? | Yes. Over 30 V15 runs team-05 spent 438 of 600 club-seasons in tier 1 and was relegated 76 times; over the six baseline seeds it spent 24 seasons in tier 2 and 6 in tier 3. The 8B build rows show it winning tier 2 (seed a season 17, seed b season 17) and coming back. |
| Is any club never relegated? | No. Every one of the 24 clubs is relegated at least 35 times across the 30 V15 runs. Only team-03 and team-05 (2 runs each) and team-01 (1 run) stayed in tier 1 for all 20 seasons of a run. |
| Auction or cash advantage? | No. Seasons 1 to 10, V15 baseline, tier 1 club-seasons: team-05 bought 2.5 players a season for 845 skill and 843k in fees; other tier 1 clubs 2.8 players for 941 skill and 293k. It holds more cash (title bonuses) but turns it into less skill, not more. |
| Renewals | team-05 refused 0.38 renewals a season against 0.78 for other tier 1 clubs (seasons 1 to 10), so it lost 135 skill a season to refusals against 260. This is item 153's measured morale loop (a winning club refuses less); its net effect is about 115 skill a season, small next to the pack's 90 to 130 head start, and V14, which has almost no refusals, shows the same title curve. |
| Replay | Of 834 rows that carry `replayIdentical`, 792 report true and none report false; the other 42 (item 153 V15 seeds d and e, and a 2-season test run) record null, meaning the replay was not run there. |

## 7. Recommendation

1. **No action needed for stage 8B.** team-05's share is a predictable result of the starting pack: strongest and youngest tier 1 squad, which peaks in seasons 1 to 5 and fades by season 15. The two sets of results agree once windows and seeds match.
2. **Report the 8B soak's team-05 share by window.** Give titles in seasons 1 to 10 and 11 to 20 per seed beside the 20-season total, and compare V17 with V15 seed by seed, so a 10-season trial and a 20-season soak are not read against each other again.
3. **Balancing question for the owner, later and optional.** Whether a new three-tier career should open with one tier 1 club about 90 skill and four years of youth ahead of the rest. Changing that means a new world pack version (tier 1 is `fictional-eight-01` unchanged, which other careers rely on), so it belongs with a future content step, not stage 8B. [Inference]
4. **Optional cheap check when the machine is free:** one 20-season V15 run on seed a with a different managed club, to close the one untested factor.

## 8. How the figures were made

Read-only Python scripts in the session scratch area (`team05/titles.py`, `clubs.py`, `pack.py`, `agg.py`, `tiers.py`, `auction.py`), run with `python3 -I`, reading the JSONL rows listed in section 2 and the world pack. No simulation, build or test suite was run for this note. The 8B build soak's other seeds were still running and were not read.
