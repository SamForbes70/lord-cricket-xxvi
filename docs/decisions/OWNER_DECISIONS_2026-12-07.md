# Owner decisions, 7 to 9 December 2026

Recorded by the reviewing AI session. The owner's words were "1. yes 2.3 3. a 4. simulated for now 5. yes 6 yes", answering six questions the session put to them about plan step 5 ("multi-tier world and international calendar") of the production directive "Path to 85%+" ([1 December record](OWNER_DECISIONS_2026-12-01.md)). Asked what "2.3" meant, the owner chose "3 tiers of 8". The session's recommendations, which these answers accept, are written out below so that the record does not depend on the conversation.

The step follows the end of red-ball calibration: by the registered stopping rule, red-ball calibration stopped after round 7 and the project moves to plan step 5 (`docs/pavilion/stage-e/E7_RED_BALL_ROUND_7.md`, "A12: the registered stopping rule applies" and "For the owner", lines 208 and 213).

## 1. The world may change for plan step 5

**Decided: yes.** Decision 10 of 4 December 2026 ([record](OWNER_DECISIONS_2026-12-04.md)) ended with "the world does not change". That limit is lifted for plan step 5, so a new career world with more clubs, tiers and nations may be designed and, after the owner approves the design, built.

What this does not change: decision 10's A11 team-spread experiment remains a measurement and a proposal only; nothing in the existing eight-team world changes (see decision 5).

## 2. World shape: three tiers of eight

**Decided: three tiers of eight teams, 24 teams in all** (the owner's answer "2.3", clarified as "3 tiers of 8").

The recommendation accepted: each tier is a league of eight clubs playing the same double round robin as today's league (56 fixtures a tier, 168 a season), with promotion and relegation between tiers. All clubs, players, grounds and nations are fictional. How many clubs go up and down each season was not decided; the design puts it to the owner as an open question.

## 3. International format: T20 only

**Decided: option (a), T20 only.**

The recommendation accepted: careers are T20, and red-ball calibration has stopped (E7), so internationals use the same T20 rules and the same T20 gameplay model as the career they belong to. No one-day or red-ball internationals.

## 4. Internationals are simulated, for now

**Decided: "simulated for now".**

The recommendation accepted: international matches are run by the computer, like computer-run club fixtures, and the user does not play them. Players called up to a national side are unavailable to their clubs during the international window. "For now" leaves a later choice open: making internationals playable would be a new owner decision and a new design.

## 5. Existing careers stay exactly as they are

**Decided: yes.**

The recommendation accepted: no existing career is migrated, copied or changed. The multi-tier world is offered only to new careers, next to the current eight-team world, which stays available and unchanged, so a new eight-team career is the same as one started before step 5. The new world needs new versions of its persisted formats; no existing format is widened.

## 6. Stage 1 is the design only

**Decided: yes.**

The recommendation accepted: stage 1 is a documents-only pull request with the design, an ADR marked Proposed and this record. No code, schema, test or data change. The design comes back to the owner, with its open questions, before any code. Later stages (contracts, scheduler and simulation, interface, proof) each go through their own branch and draft pull request and, because they change the game or persisted data, merge only on a green full suite as decided on 2 December ([record](OWNER_DECISIONS_2026-12-01.md), section 6).

## Decisions of 8 December 2026

Recorded by the reviewing AI session. The owner's words were "1 yes, 2. 8 nations 3. Go with recommended 4. as recommended 5. yes 6. Yes 7. yes 8. 5 9. yes 10 150", answering the ten open questions in section 12 of the design ([MULTI_TIER_WORLD_AND_INTERNATIONALS.md](../design/MULTI_TIER_WORLD_AND_INTERNATIONALS.md), as it stood at `02f63a4` on pull request #266). Asked what "5" meant for question 8, the owner chose "Tier-based money now": money that differs by tier is built into step 5, rather than left for later. They are recorded in this file, not a new one, because they answer the questions this record's decisions led to, as the 1 December record also holds the 2 December answers ([OWNER_DECISIONS_2026-12-01.md](OWNER_DECISIONS_2026-12-01.md)).

Each accepted choice, written out:

1. **Promotion and relegation: two up, two down, no playoff.** At each season rollover the bottom two clubs of tier 1 and of tier 2 go down and the top two of tier 2 and of tier 3 go up, by the existing table order (points, wins, net run rate, head to head, team id).
2. **Eight fictional nations**, each with three clubs, one in each starting tier.
3. **International calendar:** two windows a season; in each window the eight nations play four three-match T20 series, so 12 international matches a window and 24 a season.
4. **National squads and club protection:** squads of 13 (the fixture policy V2 eleven plus a spare keeper and a spare bowling-capable player); a call-up is passed over if it would leave its club, for the window, with fewer than 14 available players, no available keeper, or fewer than six bowling-capable players.
5. **The user may manage any of the 24 clubs**, listed by tier.
6. **Starting world:** today's eight clubs and their 160 players, unchanged, start as tier 1; 16 new fictional clubs start in tiers 2 and 3, generated with a gentle strength gradient.
7. **Archives:** full ball-by-ball archives are kept only for the user's tier and for the internationals of nations that called up one of the user's players; every other match keeps its scorecard and match digest.
8. **Money differs by tier, inside step 5.** This is not what the session recommended ("not in step 5"). The design adds a section on tier-based money (section 13). Its figures and sub-choices (tier budgets, a relegation cushion, wage limits by tier, contracts on relegation, income) are open questions M1 to M5 in section 13.8 of the design and come back to the owner before the design pull request merges. They were answered later the same day ("Second answer, 8 December", below).
9. **No user say over call-ups, for now**, consistent with decision 4.
10. **A 150,000 ms simulation-time budget for a 192-match season**, measured as the existing 56-match league budget is. The session had recommended 180,000 ms; the reviewing session had suggested 120,000 ms.

## Second answer, 8 December

Recorded by the reviewing AI session. The owner's words, answering the five open questions on tier money (M1 to M5, design section 13.8 as it stood at `62f8ad5` on pull request #266), were: "Do as recommended. However there should be a bonus one off payment of $3000 dollars to any team that wins the comp. There also should be an 'assisting fee' of $1500 off fee to any team that is promoted or relegated."

The session then asked four clarifying questions. Each question and the owner's answer:

| Question | Owner's answer |
| --- | --- |
| Units: are the figures literal dollars, or in the economy's thousands? | "3,000k and 1,500k" |
| How is the money paid: one season of extra wage budget, or a club bank balance? | "Build a cash balance" (a club balance that carries over between seasons) |
| Who wins: the tier 1 champion only, or every tier winner? | "Every tier winner" (three title bonuses a season) |
| A relegated club already has a cushion: is the fee instead of it or in addition? | "Add to the cushion" (relegated clubs get the cushion and the assisting fee; promoted clubs get the assisting fee only) |

Each accepted choice, written out:

11. **M1, tier wage budgets:** tier 1 2,500k, tier 2 2,100k, tier 3 1,750k.
12. **M2, relegation cushion:** for one season a relegated club's budget is its new tier's figure plus half the gap between the two tiers' figures (2,300k from tier 1, 1,925k from tier 2).
13. **M3, player wages:** one player market for every tier, 35k to 450k, as today.
14. **M4, contracts on relegation:** honoured in full; a club's budget is held at the wages it owes until contracts end; no wage cuts or release clauses.
15. **M5, income:** no gate, broadcast or other income. This is partly superseded by the same answer: the owner wants a cash system, carrying only the two payments below.
16. **Title bonus:** each tier winner receives a one-off 3,000k at the season rollover, every season.
17. **Assisting fee:** each promoted and each relegated club receives a one-off 1,500k at the season rollover. A tier 2 or tier 3 winner, being promoted too, receives both (4,500k).
18. **Club cash balance:** both payments go into a new per-club cash balance that carries over between seasons. It exists only in the multi-tier world.

Not decided then: how cash can be spent and how far it is limited. The design (section 13.9.6) put six questions, N1 to N6, to the owner, each with a recommendation. They were answered on 9 December (below).

## Third answer, 9 December

Recorded by the reviewing AI session. The owner's words, answering the six open questions on cash (N1 to N6, design section 13.9.6 as it stood at `b81b313` on pull request #266), were: "N1 to N6 as recommended".

Each accepted choice, written out:

19. **N1, how cash is spent:** only as a top-up to the club's wage budget at each season rollover. A balance never goes below 0, and there is no borrowing.
20. **N2, the limit:** a club may move at most 25% of its tier's wage budget figure from cash into its wage budget each season: 625k in tier 1, 525k in tier 2, 437k in tier 3 (rounded down to a whole 1k).
21. **N3, computer clubs:** every computer club tops up by the most the limit and its balance allow, every season.
22. **N4, the user:** a standing setting on the contracts screen, default "as much as allowed" (also a fixed amount, or none), applied at each rollover and changeable at any time for the next one.
23. **N5, wages owed above the budget:** charged to the club's cash first, as far as the balance goes, and only then held at wages owed, so a one-season top-up cannot fund up to three seasons of wages.
24. **N6, caps:** for now there is no cap on the title bonus, the assisting fee or a club's balance, and no reduced payment for repeat winners. The owner accepted measuring first: a repeat champion's balance grows without bound (about 2,375k a season for a repeat tier 1 champion under the 25% limit, an estimate), and stage 3 measures title concentration and cash growth by tier, after which the owner revisits.

With this answer every owner question in the design is answered; none remains open for stage 2.

## Fourth answer, 9 December

Recorded by the reviewing AI session. Stage 3B's five-season run stopped in season 2 because a nation could not name a legal international side under club protection ([report](../pavilion/step5/STAGE3B_ECONOMY_AND_LIFECYCLE.md), owner questions 1 and 3). The reviewing AI session put two questions to the owner, each with options. The owner chose these options:

| Question | Owner's choice |
| --- | --- |
| Nation depth under club protection | "Layered fix (Recommended)" |
| Free-agent pick order in the 24-club world | "Weakest club first (Recommended)" |

Each accepted choice, written out:

25. **Nation depth: a layered fix.** The protection rule is unchanged: 14 available players, a keeper and 6 bowling-capable players. The fix has four layers:
    1. In the 24-club world only, computer clubs sign free agents up to 20, the size clubs start at. The eight-team world keeps 19.
    2. The call-up picker searches properly for a legal squad, instead of just passing over a violating player and taking the next.
    3. Nationality for new youth and generated players leans toward nations short of players, so pools stay near 60.
    4. As a last resort, a nation names a short squad, down to a minimum of 11.
26. **Free-agent pick order in the 24-club world: weakest club first.** The bottom club of tier 3 picks first and the tier 1 champion picks last, following the final tables just finished (tier, then table position). The eight-team world keeps its order.

The design leaves some details open, for example the weighting of the nationality lean, the search method, tie-breaks, and what happens if even 11 cannot be named. The building session chooses the smallest consistent option for each and lists it as a numbered deviation in its report. If even 11 cannot be named, the season stops with a clear error and the case goes back to the owner; no forfeit rule is invented. Everything stays deterministic from the seed.

## Fifth answer, 9 December

Recorded by the reviewing AI session after stage 3B part 2's five-season report ([report](../pavilion/step5/STAGE3B2_DEPTH_AND_FIVE_SEASONS.md), pull request #271). The reviewing AI session put two questions to the owner, each with options. The owner chose these options:

| Question | Owner's choice |
| --- | --- |
| N6 caps and tier 1 title concentration | "Measure in 20-season soak (Recommended)" |
| Free-agent pool | "Keep as is (Recommended)" |

Each accepted choice, written out:

27. **N6 caps and tier 1 title concentration: measure in the 20-season soak.** There is no cap and no change to the payments now. In the five-season run, team-01 and team-05 won 13 of the 15 tier 1 titles across three seeds, and a repeat tier 1 champion gains about 2,375k a season. The stage 5 20-season soak measures three things again: title concentration, cash growth, and whether the 625k top-up limit stops cash becoming strength. Then the owner decides.
28. **Free-agent pool: keep as is.** The pool floor stays at 48, and the pool is topped up each season with generated players.
29. **A short squad of fewer than 11.** This case (stage 3B part 2, owner question 4) never occurred in the five-season run. It stays an open question only if a longer run hits it.

## Sixth answer, 10 December

Recorded by the reviewing AI session after stage 3C's persistence report ([report](../pavilion/step5/STAGE3C_PERSISTENCE_AND_STORAGE.md), pull request #272). The report asked the owner three questions. The owner answered "1 yes 2 yes 3 yes".

Each answer, written out:

30. **Stream the tiered export and run the import checks in a worker.** Stage 3C measured 61.8 s to import a season 10 export, and an export of 35 MB. Stage 4 streams the export in the ADR 044 manner and moves the import checks off the main thread.
31. **Save at each match day in the multi-tier career**, not only at season start.
32. **History kept inside the save stays where it is for now.** This is the retired players and the old ledger entries, about 0.5 MB a season. The stage 5 20-season soak measures it. Then the owner decides whether it moves into finished-season rows.

Later on 10 December, after stage 4A's bundle budget report ([report](../pavilion/step5/STAGE4A_PLAY_AND_SAVING.md), pull request #273), the owner chose "Raise limits, keep offline (Recommended)".

33. **Raise the bundle budgets and keep offline play complete.** Every three-tier file stays in the offline precache, and the offline test is unchanged. The budgets rise for the new three-tier files and the totals they affect (worker, precache, other).

## Seventh answer, 10 December

Recorded by the reviewing AI session after stage 4A's report ([report](../pavilion/step5/STAGE4A_PLAY_AND_SAVING.md), pull request #273). The reviewing AI session put four questions to the owner, each with options. The owner chose these options:

| Question | Owner's choice |
| --- | --- |
| Own matches | "Merge, add play next (Recommended)" |
| Mid-season export | "Yes, with play (Recommended)" |
| Match-day save size | "Measure in 20-season run (Recommended)" |
| Import peak memory | "Measure in browser at 20 seasons (Recommended)" |

Each accepted choice, written out:

34. **Own matches: merge, add play next.** Stage 4A merged with the user's club played automatically and the XI picked by the computer. A stage 4C, before stage 5, adds playing the user's own tier matches and picking the XI. It needs new versions: a tier match completion that allows `USER_MATCH`, a new finished-season record version and export V10.
35. **Mid-season export: yes, with play.** It is built in stage 4C, in the same new export version.
36. **Match-day save size: measure in the 20-season run.** Stage 5 measures save size and time over 20 seasons. Then the owner decides on a per-day progress version.
37. **Import peak memory: measure in the browser at 20 seasons.** Stage 5 measures import memory in the browser at 20 seasons against the 768 MiB budget. If it is over, memory is reduced then.

## Eighth answer, 11 December

Recorded by the reviewing AI session after stage 4B's report ([report](../pavilion/step5/STAGE4B_SCREENS.md), pull request #274). Stage 4B's screens made `assets/TieredCareerApp.js` 29,127 bytes raw and 7,307 bytes gzip, against budgets of 6,900 and 2,500. The reviewing AI session put one question to the owner, with options. The owner chose this option:

| Question | Owner's choice |
| --- | --- |
| Three-tier screen chunk budget | "Raise to 32 KB / 8 KB (Recommended)" |

38. **Raise the three-tier screen chunk budget.** The budget for `assets/TieredCareerApp.js` rises from 6,900 to 32,000 bytes raw and from 2,500 to 8,000 bytes gzip. No other budget and no baseline entry changes. The chunk loads only when a three-tier career is opened, so the first load and the eight-team screens are unchanged. Stage 4C may need a further small rise, which comes back to the owner.

## Ninth answer, 12 December

Recorded by the reviewing AI session after stage 4C's report ([report](../pavilion/step5/STAGE4C_PLAY_OWN_MATCHES.md), pull request #275, merged). The reviewing AI session put four questions to the owner, with options. The owner chose these options:

| Question | Owner's choice |
| --- | --- |
| Old saves | "Yes, in a later stage (Recommended)" |
| Batting order and captain | "Yes, in a later stage (Recommended)" |
| Replay viewer | "Yes, in stage 5 (Recommended)" |
| Full-season resume check removed from the unit test | "Add it to the stage 5 long run (Recommended)" |

Each accepted choice, written out:

39. **Old saves can switch, later.** A career saved as world state V8 may move to V9, so its user can play their own matches from the next season. The move is one-way, made only by the user at a season opening, and never silent. It is built in a stage after stage 5. Until then V8 saves keep playing every match on auto.
40. **Batting order, keeper and captain, later.** The user will also set the batting order, keeper and captain for a tier match, reusing the eight-team XI screen. It is built in a stage after stage 5. Until then the policy sets them.
41. **Replay viewer in stage 5.** The three-tier Results screen opens the eight-team replay viewer for kept matches. It is built in stage 5 and needs no new persisted data.
42. **Full-season resume check in the stage 5 long run.** To stay inside the `pass07a` unit time limit, stage 4C's unit test no longer plays a season holding user matches to its end and compares the resumed season's `careerSeasonSha256` and record (stage 4C deviation 12). The stage 5 20-season run adds this check: seasons holding user matches, played to their end, reloaded, and compared for identical season hashes and records.

## Tenth answer, 13 December

Recorded by the reviewing AI session after stage 5D's report ([report](../pavilion/step5/STAGE5D_PROOF_RERUN.md), pull request #280, merged) and the Windows Firefox diagnosis. The reviewing AI session put six recommendations to the owner. The owner's answer: "approve all as recommended, start with the save-size stage".

43. **Save size: one stage, first.** A per-day progress version is built, so a match day saves only that day's progress (about 1.5 MB in the 20-season run) instead of the whole checkpoint (up to 16.75 MB). In the same stage, retired players and older economy ledger entries move out of the live state into finished-season records. Both need new persisted versions; no existing schema is widened. It is measured on the stage 5D run (items 32 and 36).
44. **Import memory: reduce, do not raise the budget.** Item 37 failed (955 and 967 MiB against 768 MiB at season 20). A memory-reduction stage brings the three-tier import under 768 MiB, measured on a season 20 export. It follows item 43, which may reduce the peak on its own. The budget stays at 768 MiB.
45. **Cash gets a use or a ceiling, decided in plan step 6.** Cash only accumulates (16,151k after season 1, 200,473k after season 20) and tier 1 budgets have been equal since season 5. No cap is added now; the auction room (plan step 6) decides how cash is used or limited. No title cap.
46. **Short squads from joint naming are accepted.** Stage 5C's joint naming may leave a nation with a legal squad of 11 or 12 instead of 13 (nations 07 and 08 in season 2 of the stage 5D run). This stays.
47. **No legal naming at all: the stop stays.** It did not occur in 20 seasons. If no legal naming of a window exists, the season still stops with `INTERNATIONAL_SQUAD_BELOW_MINIMUM`. Revisited only if it occurs.
48. **Windows Firefox CI: measure, then reduce disk work on the runner.** A CI-only change logs save durations and the antivirus status on the Windows Firefox leg and tries excluding the Playwright profile and temporary folders from scanning. No test, timeout or budget changes.

## Eleventh answer, 13 December: the live T20 auction room (plan step 6)

Recorded by the reviewing AI session. The session put six options with recommendations, and three follow-up questions, to the owner. The owner's answers, verbatim: "q1 A, q2 b Q3 a Q4a Q5 b Q6 b  1. yes 2. Rivh clubs can buy there way", then "clock adjustable or off, scouted estimates for all, renewals first".

49. **The auction room is part of the multi-tier career.** A pre-season T20 auction in which clubs buy players with club money. This reverses B1a (13 November, "tournaments only, careers are untouched") for multi-tier careers only: existing careers keep their rules (decision 5), and tournament auctions stay as they are.
50. **Who is auctioned: free agents and players not renewed.** The existing 3-round renewal negotiation runs first. Players whose contracts end and who are not renewed then go into the auction with the free-agent pool. The pool rules of item 28 stay. (Wording on the negotiation corrected by item 114.)
51. **A winning bid is a one-off signing fee paid from club cash.** The player's wage still follows the existing contract rules within the club's wage budget. This is the use of cash that item 45 asked for.
52. **No limit on signing fees, no cash ceiling yet.** Rich clubs may buy their way to strength. Whether cash still only accumulates is measured with a 20-season rerun after the auction is built; a ceiling is considered only then. Title payments stay uncapped (item 45).
53. **A countdown clock on each lot, adjustable or off.** The clock is on by default, and a setting lengthens it or turns it off (WCAG 2.2 success criterion 2.2.1, Timing Adjustable). The auction records the player's decisions on each lot (bid or drop out), not their timing; a lot whose clock runs out counts as dropping out. Computer-run clubs do not depend on the clock, so the same decisions always give the same squads.
54. **Scouted estimates for every club.** Part of plan step 7 moves into step 6: player ratings are shown as scouted estimates rather than true values. Computer-run clubs bid on estimates too, under the same rules as the player; better-scouted clubs see more accurately. No club bids on true ratings.
55. **Fixed by earlier decisions.** T20 only; squad balance enforced as in B4a (a keeper and five bowling-capable players); new persisted versions only, no existing schema widened; each auction is recorded so that replaying it gives the same squads.
56. **Order.** The auction stage starts after stage 5E (item 43) and the import-memory stage (item 44).

## Twelfth answer, 13 December: the three-tier screen chunk budget

Recorded by the reviewing AI session. Stage 5E left `assets/TieredCareerApp.js` at 31,682 bytes raw and 7,992 bytes gzip, against budgets of 32,000 and 8,000 (item 38). Stage 5A had asked the owner whether to move text to the worker, split the screens into a second lazy chunk, or raise the budget, and recommended a raise to 9,000 gzip and 35,000 raw. The owner's words, verbatim: "raise the TieredCareerApp budget to 9,000". Asked whether the raw budget should rise with it, the owner chose "Gzip 9,000, raw 35,000 (Recommended)".

57. **Raise the three-tier screen chunk budget again.** The budget for `assets/TieredCareerApp.js` rises from 32,000 to 35,000 bytes raw and from 8,000 to 9,000 bytes gzip. No other budget and no baseline entry changes. The chunk still loads only when a three-tier career is opened, so the first load and the eight-team screens are unchanged. This answers stage 5A's question 1.

## Thirteenth answer, 13 December: how scouted estimates work (item 54)

Recorded by the reviewing AI session. Item 54 set the principle (every club bids on scouted estimates; better-scouted clubs see more accurately) but not the rules. The session put four questions with options and recommendations to the owner, who chose the recommended option each time: "Paid from cash (Recommended)", "A range (Recommended)", "Yes, from matches seen (Recommended)", "Yes, true ratings (Recommended)". The owner also said: "start the scouted estimates stage after import memory merges".

58. **Scouting level is paid from club cash.** Each club buys a scouting level each pre-season (for example basic, good or elite) from club cash. A higher level gives more accurate estimates. Computer-run clubs choose their level under the same rules. This is a further use of cash under items 45 and 51.
59. **Estimates are shown as ranges.** A rating is shown as a range (for example "batting 62 to 74"), and better scouting narrows it. The true value is never shown for another club's player or a free agent.
60. **Knowledge improves from matches seen.** Players who play against a club, or in its league, get narrower estimates for that club over the seasons, on top of its scouting level.
61. **A club knows its own squad exactly.** The player sees their own players' true ratings; computer-run clubs likewise know their own players. Only other clubs' players and free agents are estimates.

## Fourteenth answer, 13 December: scouting stage 7A blockers

The scouting work made the three-tier career worker about 4.6 KB gzip over its 160,000 budget. The owner answered four questions.

62. **Make room by loading save code on demand.** Export and import move into a separate piece of code the worker loads only when the player exports or imports. The worker budget is not raised. Choice: "Load save code on demand (Recommended)".
63. **The proposed scouting numbers are accepted.** Basic is free, with a range 20 wide with no matches seen and 8 at its narrowest. Good costs 300k a season (14 and 6). Elite costs 750k a season (8 and 4). A range narrows by half a point for each match seen, counting up to 24 matches. A computer-run club buys the dearest level that costs at most 10% of its cash. Choice: "Accept as proposed".
64. **Each narrower range is drawn inside the previous one.** When a range narrows, its new position is drawn at random inside the old range, so old ranges give away nothing extra about the true value. Choice: "Inside the old range (Recommended)".
65. **Fix the match screens in this stage, and browser storage later.** The match screen, the rival captain display and the replay view stop showing true ratings for other clubs' players in this stage. The match engine still uses true ratings internally. Removing true ratings from browser storage waits for a later stage. Choice: "Screens now, storage later (Recommended)".

## Fifteenth answer, 13 December: budgets for the on-demand save chunk

Moving the three-tier career's export and import into their own chunk (item 62) left the worker 7,789 gzip bytes under its 160,000 budget, which stays as it is. The new chunk and two totals needed budgets.

66. **The proposed budgets are approved.** `assets/tiered-portable.js` 18,000 raw and 7,300 gzip (measured 15,864 and 6,588); `offline-manifest.json` raw 1,900 (measured 1,720, was 1,700); `total:script files` 11 (measured 10, was 9). Each is about 10 per cent above the measurement. Choice: "Approve as proposed (Recommended)".

## Sixteenth answer, 13 December: scouting stage 7A, second round

After the save chunk (items 62 and 66), the scouting stage still left the three-tier worker about 12 KB raw and 5.3 KB gzip over its budget. The owner answered four questions.

67. **The delivery explainer loads on demand.** The replay's "Why?" explainer, which now runs in the career worker so it can hide other clubs' true ratings, moves into its own chunk loaded only when a player opens it. The worker budget is not raised. A budget for the new chunk goes to the owner. Choice: "Explainer on demand (Recommended)".
68. **The higher import peak of the V12 export is accepted for now.** A V12 import peaks at 685 to 688 MiB, about 100 MiB above V11, within the 768 MiB budget. It is to be looked at in a later stage, before more data is added to saves. Choice: "Accept, look later (Recommended)".
69. **A fresh range when development moves a true value outside the old one.** Item 64 applies while the old range still holds the true value. When a season's development moves the true value outside it, the club gets a fresh range around the new value. Choice: "Yes, fresh range (Recommended)".
70. **Split the long unit gates.** The pass07a unit gate (2,400 s limit) and the Windows core unit gate (2,700 s limit) are run in parallel parts, as pr-gate's unit shards already are. Every test still runs and the time limits are not raised. Choice: "Split the checks (Recommended)".

## Seventeenth answer, 14 December: budget for the on-demand explainer chunk

Loading the replay's "Why?" explainer on demand (item 67) brought the three-tier worker back under its budget (measured 528,750 raw and 157,725 gzip against 540,000 and 160,000, which stay as they are). The new chunk needed a budget.

71. **The proposed budget is approved.** `assets/tiered-explainer.js` 19,000 raw and 6,700 gzip (measured 16,395 and 6,054), about 10 per cent above the measurement. `total:script files` stays at 11. Choice: "19,000 raw / 6,700 gzip (Recommended)".

## Eighteenth answer, 14 December: auction room clock and bid step

Item 53 set a countdown clock on each lot, adjustable or off, and left its length and the bid step open. The owner answered two questions.

72. **The clock runs 20 seconds a lot by default.** The settings offer 20 seconds, 60 seconds, 200 seconds and Off; the longest is at least 10 times the default (WCAG 2.2 success criterion 2.2.1, Timing Adjustable). Choice: "20 seconds (Recommended)".
73. **Each new bid beats the current one by 5% of it, at least 25k.** The step is rounded to the nearest 5k. Choice: "5%, minimum 25k (Recommended)".

## Nineteenth answer, 14 December: auction room, first round

The owner answered the eight questions of the auction room's pull request (#292).

74. **The auction room's bundle budgets are approved as proposed.** `assets/tiered-career.worker.js` gzip 162,000 (raw stays 540,000); `assets/TieredAuctionRoom.js` 5,900 raw and 2,300 gzip; `assets/tiered-auction.js` 5,400 raw and 2,550 gzip; `total:script files` 13; `offline-manifest.json` gzip 780. Choice: "Approve the proposal (Recommended)".
75. **The computer clubs' bidding numbers are accepted for now and tuned after the 20-season cash rerun (item 52).** Opening bid 0k; a target of 20 players; a cash reserve equal to the next tier's wage top-up limit; a believed rating of 40 to 80 maps onto 0 to 1 of an equal per-place share of spendable cash, capped at 1.5, plus 0.5 for a first keeper and 0.25 for a sixth bowler; a seeded lot order. Choice: "Accept, tune after cash rerun (Recommended)".
76. **Unsold players stay free agents.** Only the existing squad floor top-up signs anyone after the auction. Choice: "Stay free agents (Recommended)".
77. **The clock restarts at each decision point:** a new lot, or after a computer club outbids the player. Choice: "Restart each decision (Recommended)".
78. **Existing V11 three-tier careers are offered a one-way upgrade to V12 at a season opening, built now, so they get the auction.** The upgrade is the player's choice (offered, not forced) and one-way; the V11 data is read and never rewritten in place; no existing schema is widened; the same V11 save upgraded twice gives identical V12 state. Choice: "Yes, build it now".
79. **An auction under way is not exported, for now.** After an import the auction starts again from the first lot. Choice: "Acceptable for now (Recommended)".
80. **The V12 import memory peak is measured in the 20-season cash rerun (item 52),** not before this merge. Choice: "In the cash rerun (Recommended)".

## Twentieth answer, 14 December: after the 20-season cash rerun

The owner answered four questions from the 20-season cash rerun with the auction ([STAGE6_CASH_RERUN](../pavilion/step6/STAGE6_CASH_RERUN.md), pull request #293).

81. **No cash ceiling.** With the auction, the 23 computer-run clubs hold 17,000k to 23,000k in total from season 3 to season 20, and only a club that never bids keeps growing. This closes the ceiling revisit of item 52. Choice: "No ceiling (Recommended)".
82. **The computer clubs' bidding numbers of item 75 are kept unchanged.** About two thirds of signings cost 0k and fees show no link to strength gained; this is revisited after a career a person plays. Choice: "Keep the numbers (Recommended)".
83. **The season 21 import peak of 700 and 703 MiB against the 768 MiB budget is accepted.** The item 68 memory work is done before any stage adds data to saves. The budget is not raised (item 44). Choice: "Accept, work later (Recommended)".
84. **Repeat champions: no change now; more seeds are measured first.** On the second seed team-20 won 6 tier 1 titles in 20 seasons; the proof seed was no more concentrated than stage 5D. Choice: "Measure more seeds (Recommended)".

## Twenty-first answer, 14 December: the rest of plan step 7

Stage 7A built scouted estimates (items 54 to 66). The owner chose what the rest of step 7 holds and in what order.

85. **The rest of step 7 holds four parts:** (a) closing the places listed under item 65 where other clubs' true ratings still reach the page's storage, the match launch data and the exports; (b) targeted scouting, where a club pays from cash to watch named players for a narrower range on them; (c) a control in the auction room to drop out of the remaining lots or to set a rating threshold, recorded as decisions as today so replays are unchanged; (d) the player's own club contract renewal screen. Each part's rule numbers and budgets go to the owner before they are built. Choices: "Close the leaks (Recommended)", "Targeted scouting", "Auction drop-out control", "Own renewal screen".
86. **Order: close the leaks first (it adds no save data), then the item 68 memory work, then targeted scouting,** which adds data to saves (item 83). Choice: "Leaks first, then memory (Recommended)".

## Twenty-second answer, 14 December: stage 7B, closing the leaks

The owner answered the two questions of the stage 7B pull request (#295, [STAGE7B_CLOSE_LEAKS](../pavilion/step7/STAGE7B_CLOSE_LEAKS.md)).

87. **The delivery inspector keeps showing each ball's chances as now,** worked out from the ratings the engine used, in three-tier matches too. The ratings themselves stay hidden. [Inference] A patient player could estimate a rating from many balls' chances; this is accepted. Choice: "Keep chances as now (Recommended)".
88. **Exporting a single three-tier career match as its own file stays refused,** because the file would hold the other club's true ratings. The whole-career export is unchanged and holds true skills, as every save must (item 85 place 8). Choice: "Keep the refusal (Recommended)".

## Twenty-third answer, 14 December: stage 7C, import memory

The owner answered the four questions of the stage 7C pull request (#297, [STAGE7C_IMPORT_MEMORY](../pavilion/step7/STAGE7C_IMPORT_MEMORY.md)). The import's worst measured peak fell from 699 to 640 MiB, under the 768 MiB budget (item 44, not raised).

89. **Match archive rows stay stored as base64 text.** No binary row version is added. [Inference] Raw bytes would save about 19 MiB; the headroom does not need it. Choice: "Keep base64 (Recommended)".
90. **The browser import memory gate stays as it is,** run in a private browser context. A later change adds a second run in a persistent browser profile, recorded for information only and not a gate. Choice: "Add info run (Recommended)".
91. **The season opening's serialisation spike is left as it is.** No streaming serialiser is built. Choice: "Leave it (Recommended)".
92. **The career worker bundle budget** (tiered-career.worker.js, 540,000 bytes raw, 114 bytes left after stage 7C) is raised only when a stage needs room, through a measured proposal the owner approves in that stage's pull request. Choice: "Raise when needed (Recommended)".

## Twenty-fourth answer, 14 December: stage 7D, targeted scouting rules

The owner chose the rules for targeted scouting (item 85 part b) before any building, as item 86 asks. A target is a player a club assigns its scouts to for a season, on top of its scouting level (item 63).

93. **Cost and limits.** Each club has target slots by its scouting level: Basic 1, Good 2, Elite 4. Each target costs 50k for the season, paid from club cash. Computer clubs target under the same rules (items 54 and 58): their 10% scouting rule covers the level and their targets together, and they choose targets by believed rating, never true ratings. Choice: "Slots + 50k, all clubs (Recommended)".
94. **How fast and how far a target narrows.** A target's range narrows by 1 point for each round of the season it is assigned, up to the season's rounds, applied at the next rollover by a seeded draw inside the old range (item 64). The floor is half the level's floor, never below 2: Basic 4, Good 3, Elite 2. The true value is never shown (item 59). Choice: "1 pt/round, half floor (Recommended)".
95. **Who can be targeted.** Any player outside the club's own squad, in any tier, including free agents in the auction pool. A club's own players are known exactly already (item 61). Choice: "Anyone not yours (Recommended)".
96. **How long it lasts.** A narrowed range is kept like any other knowledge until development moves the true value outside it, when the club gets a fresh range at its level's width (item 69). Each assignment ends at the rollover and must be bought again. Choice: "Keep until it changes (Recommended)".

These numbers are new, so they go in a new scouting config version; the item 63 numbers are unchanged. The bundle budgets are raised only through a measured proposal the owner approves in the stage 7D pull request (item 92).

## Twenty-fifth answer, 14 December: stage 7D, targeted scouting

The owner answered the three questions of the stage 7D pull request (#299, [STAGE7D_TARGETED_SCOUTING](../pavilion/step7/STAGE7D_TARGETED_SCOUTING.md)).

97. **The stage 7D bundle budget raise is approved as measured** (item 92), in commit fbc93e2, which changes only docs/BUNDLE_BUDGETS.json: tiered-career.worker.js 550,500 raw and 164,400 gzip bytes (was 540,000 and 162,000; measured 550,398 and 164,378); TieredCareerApp.js 36,900 raw and 9,300 gzip (was 35,000 and 9,000; measured 36,814 and 9,257). A later stage that grows these chunks brings its own measured proposal. Choice: "Approve as measured (Recommended)".
98. **A club without cash cannot buy targets.** Clubs start with no cash and earn it from title bonuses and assisting fees, so nobody targets in season 1. No scouting allowance and no free slot (items 45, 51 and 81). Choice: "Keep (Recommended)".
99. **The user buys targets only at a season opening,** on the Scouting screen before the first match; not mid-season. Choice: "Season opening only (Recommended)".

## Twenty-sixth answer, 15 December: stage 7E, auction drop-out control

The owner chose the auction drop-out control (item 85 part c) before any building, as item 86 asks. Today the auction room asks the managed club Bid or Drop out on about 98 of some 102 lots. Every control below only sends the ordinary Bid or Drop out decisions, recorded as now, so the auction engine, its replay and its sealed record are unchanged (items 53, 55 and 79).

100. **Which controls.** The auction room gets a rating threshold, which drops out automatically on a lot whose player the managed club believes is rated below the chosen level, and a "drop out of the rest" button, which drops out of every lot still to come. No maximum price. Choice: "Threshold + skip rest (Recommended)".
101. **The threshold** uses the managed club's own believed role rating of the player, from its scouting ranges, never a true rating (items 54, 59). It is off by default; the choices are 40, 50, 55, 60 and 65. The room shows the believed rating it uses. Choice: "Off; 40/50/55/60/65 (Recommended)".
102. **Squad stop.** Once the managed club has 20 players, the room drops out automatically, except on a player the squad still needs to meet its keeper or bowler needs, who is still asked about (item 75). Choice: "At 20, keep needs (Recommended)".
103. **How long it lasts.** The settings last for the current auction only. Nothing is saved, in the career save or the browser; a reload part way through resets them, and the decisions already made stay recorded. No persisted format changes. Choice: "This auction only (Recommended)".

## Twenty-seventh answer, 15 December: stage 7E, the first build's questions

The owner answered the three questions of the stage 7E pull request (#303, [STAGE7E_AUCTION_DROPOUT](../pavilion/step7/STAGE7E_AUCTION_DROPOUT.md)).

104. **The auction room chunk budget raise is approved as measured** (item 92): TieredAuctionRoom.js 6,800 raw and 2,600 gzip bytes (was 5,900 and 2,300; measured 6,786 and 2,587), in commit 42edbaa, which changes only docs/BUNDLE_BUDGETS.json. Choice: "Approve 6,800/2,600 (Recommended)".
105. **A player the squad still needs is always asked about,** whatever the threshold and at any squad size: a first keeper, or a bowler while the squad has fewer than six. Only "Drop out of the rest" drops him. This extends item 102's exception to the threshold (item 101). Choice: "Always ask (Recommended)".
106. **The bowler need stays at six,** the computer clubs' rule (item 75), not the legal five. Choice: "Keep six (Recommended)".

## Twenty-eighth answer, 16 December: stage 7F, your own renewal screen

The owner answered the options for step 7 part (d), the managed club's own renewal screen ([STAGE7F_RENEWALS_OPTIONS](../pavilion/step7/STAGE7F_RENEWALS_OPTIONS.md)). Today the three-tier rollover renews the managed club's expiring contracts by the computer clubs' rule, with no choice for the player (packages/simulation/src/tiered-economy.ts, the renewals loop over every club, and `humanRenewedCount: 0`).

107. **What the player decides.** For each expiring player of the managed club: keep him or let him go. When keeping, the player also chooses the contract length. The wage is the player's asking wage. No wage negotiation. Choice: "Keep/let go, pick term".
108. **Contract lengths** are 1, 2 or 3 seasons, at the asking wage whatever the length. Choice: "1 to 3 seasons, same wage (Recommended)".
109. **What the screen shows** for each expiring player: exact ratings (item 61, a club knows its own squad), age, role, current and asking wage, preferred term, last season's figures, and the computer's suggested keep or let go. Choice: "Exact + suggestion (Recommended)".
110. **When, and skipping.** The screen appears at the season's end, before the auction room (item 50), with the figures after the season's development. A player the managed club does not decide on is handled by the computer clubs' usual rule. Choice: "Season end; skip = AI (Recommended)".
111. **Limits on the player's renewals:** only the 90% budget ceiling and the 22-player squad limit. The computer clubs' age-35 cut and renewal cap do not apply to the player. Choice: "90% + 22, seeded refusals".
112. **A player may refuse.** Each player the managed club chooses to keep has a flat 10% seeded chance to refuse. A player who refuses goes into the auction pool with the free agents and the players not renewed (item 50). Choice: "Flat 10%, to auction (Recommended)".
113. **Existing careers.** The new save formats are reached by a one-way upgrade offered at a season opening, as for the auction stage. A career that is not upgraded keeps the computer's renewals. Choice: "Offer upgrade at opening (Recommended)".
114. **Item 50's wording is corrected.** Item 50 says "the existing 3-round renewal negotiation runs first", but the three-tier game has no negotiation: its economy refuses any offer (packages/simulation/src/tiered-economy.ts, `NEGOTIATION_OFFERS_NOT_IN_PART_B`). The renewals that run before the auction are the renewal screen of items 107 to 112. Players not renewed, and players who refuse, go into the auction. Choice: "Yes, correct it (Recommended)".

## Twenty-ninth answer, 16 December: stage 7F, the first build's questions

The owner answered four questions of the stage 7F pull request (#305, [STAGE7F_RENEWALS](../pavilion/step7/STAGE7F_RENEWALS.md)).

115. **The stage 7F budget raise is approved as measured** (item 92), in commit 0f7dcea, which changes only docs/BUNDLE_BUDGETS.json: tiered-career.worker.js 560,800 raw and 167,400 gzip bytes (measured 560,779 and 167,371); TieredCareerApp.js 37,700 and 9,500 (measured 37,626 and 9,457); the new lazy chunk TieredRenewals.js 5,600 and 2,100 (measured 5,544 and 2,038); tiered-portable.js 7,400 gzip (measured 7,354); script files 14 and precache files 38 (each one more). Choice: "Approve as measured (Recommended)".
116. **The 90% ceiling for the player's renewals (item 111) is measured on next season's total:** contracts that run on, the youth reserve and every player kept at his asking wage, all together, so the order of choices does not matter. Choice: "Next season's total (Recommended)".
117. **Refusals (item 112) are drawn from the seed and shown when the player confirms,** not as each player is kept. A reload cannot change them. Choice: "When you confirm (Recommended)".
118. **Undecided players follow the full computer rule (item 110),** including its age-35 cut and renewal cap, so leaving the screen untouched gives the earlier behaviour. Choice: "Yes, the full computer rule (Recommended)".

## Thirtieth answer, 16 December: step 8 scope, morale, personalities and press

The owner answered eight scope questions for plan step 8 from a read-only options paper ([STEP8_OPTIONS](../pavilion/step8/STEP8_OPTIONS.md)). Nothing is built. The rule numbers (morale scale, weights, refusal curve, trait list) come back to the owner before each stage is built. Today there is no morale model (docs/pavilion/creative/CP07_CLUBHOUSE.md, "Not modelled"), and personality is two flavour traits per player, from a hash, never saved and with no effect.

119. **What drives morale:** team results, playing time, contract situation, promotion or relegation, captaincy, and relationships with team-mates. Choice: "Add captaincy and team-mates".
120. **What morale changes:** off the field, and computer clubs weigh morale when they pick their eleven. Morale does not change any rating passed to the match engine; the ball generator and its calibrated model are unchanged. Selection changes can move season results, so pinned season and tier checks may move with a new version. Choice: "Off-field + selection".
121. **Renewal refusals scale with morale,** about 10% at average morale (item 112), lower for a happy player and higher for an unhappy one. The curve comes back to the owner before building. Choice: "Scale by morale (Recommended)".
122. **Computer clubs' players have morale too,** under the same rules, including the refusal rule for their renewals. Choice: "Yes, same rules (Recommended)".
123. **Personality traits have an effect and can change** over a career, so they are saved. The trait list, what each affects and how they change come back to the owner. Choice: "Traits that can change".
124. **Who sees what:** the managed club sees its own players' traits and morale exactly (item 61). Other clubs' players' traits are revealed through scouting and matches seen; other clubs' morale stays hidden. Computer clubs follow the same rules (stage 7B). Choice: "Own exact, others revealed (Recommended)".
125. **Press: full press conferences,** before and after matches, with several answers to choose from, recorded so replays stay the same. Choice: "Full press conferences".
126. **Careers:** both the three-tier and the eight-team careers get step 8, each on new save versions. How existing careers move to them is still to be asked. Choice: "Three-tier and eight-team".
127. **Step 8 is built in stages, three-tier first:** 8A the morale model, 8B personality traits, 8C press conferences, then a separate stage that brings all three to the eight-team career. Each stage's rule numbers come to the owner before it is built. Owner's words: "yes, build in stages and launch the 8A design agent".

Stage 7F's import memory (item 83) was measured by the reviewing session before #305 merged: the 21-season export on `main` (c2d46a1) and the 7F head (0e8541a), as export V13, V14 and V15, three runs each, peaks 610 to 658 MiB, all within 768 MiB.

## Thirty-first answer, 16 December: stage 8A, the morale rules

The owner answered the stage 8A design ([STAGE8A_MORALE_DESIGN](../pavilion/step8/STAGE8A_MORALE_DESIGN.md)) and its addendum on named friends and rivals and the replayed upgrade ([STAGE8A_ADDENDUM_R3_U2](../pavilion/step8/STAGE8A_ADDENDUM_R3_U2.md)). Stage 8A is the three-tier career only (item 127). The numbers below are the design documents' tables, approved as written unless stated.

128. **Scale and drift.** Morale is a whole number from 0 to 100; every player starts at 50. After each of his club's tier matches it moves by the driver points, then drifts back toward 50 by `trunc((m - 50) / 16)`. The off-season removes three quarters of the distance from 50. Choice: "0-100, drift /16 (Recommended)".
129. **The driver table is approved as written:** result +1 or -1 a match; a regular dropped -3; a squad player picked +2, or -1 a match not picked from age 23; international call-up +1; contract year -2; renewed +4; underpaid (below 75% of asking wage) -3; joining a new club, half his old morale plus 3; promoted +8, relegated -8; tier 1 champion +6, tier 2 or 3 champion +2. Choice: "Approve as written (Recommended)".
130. **Captaincy (item 119).** Each club has one stored club captain (today each match's captain is the keeper, packages/data/src/eleven.ts). The player names the managed club's captain at a season opening. A computer club keeps its captain while he is a regular; otherwise it names the regular with the longest tenure, then the highest skill total, then the lowest player id. Made captain +5, stripped -6; no +5 when captains are first named in a new career or at the upgrade. Choices: "Club captain, you name yours (Recommended)", "Keep while regular (Recommended)".
131. **Named friends and rivals (item 119),** the addendum's variant B2, numbers approved as written: at most 2 friends and 1 rival per player; bonds form at season openings (friendship 4% a season, plus 4 for the same nation and 4 for ages within 3 years, once both have been at the club 2 seasons; rivalry 30% from age 23 against the weakest regular of his role); morale effects only at openings and rollovers, never match by match: +2 for playing together in 7 or more of 14 matches (at most +4), +2 or -2 for winning or losing the place by 4 or more matches, -3 when a friend leaves (at most -6), +1 when a rival leaves, +3 when reunited with a friend; a friendship ends after 2 seasons apart or at retirement; a rivalry ends when the two part or both are regulars. Bonds act only through morale: no eleven, captaincy or renewal is chosen for a bond. Computer clubs follow the same rules (item 122). Choice: "Approve as written (Recommended)".
132. **Bonds do not flip in stage 8A;** flips come with the traits of stage 8B. Choice: "No, flips come with 8B (Recommended)".
133. **The refusal curve** (items 112, 121): 35% at morale 15 or below, falling to 2% at 85 or above, 10% at 50 (the design's curve P2). A computer club's player who refuses goes to the auction and his club does not re-plan its renewals. Choice: "35% to 2%, no re-plan (Recommended)".
134. **Selection (item 120):** morale adds `trunc((m - 50) / 20)` to each selection skill, at most 2 points either way (readiness adds up to 3), for every club's eleven, including the managed club's suggested eleven. The player may still pick anyone. Morale never sets the batting order and never changes a rating passed to the match engine. Choice: "Up to 2 points, suggest too (Recommended)".
135. **Existing careers (item 126): a one-way upgrade offered at a season opening that seeds morale by replaying the last completed season** from the saved season record, the economy ledger and the stored roster pack. What is not saved falls back: a player of a nation in an international window who was not picked gets no playing-time points for that window; the underpaid rule is skipped for the replayed season; captains and bonds start at the upgrade opening. If the season record or roster pack is missing the upgrade is refused with the reason and the career plays on as it is; a career still in its first season is not replayed. Choices: "Upgrade, seed from last season", "Refuse with the reason (Recommended)".
136. **What the player sees for the managed club's own players:** the exact number, a band word and a reason line, on Squad, the player page and Renewals, and "Chance he refuses" on Renewals. Choice: "Number, band and reason (Recommended)".
137. **A friend at another club** is shown on the managed player's page with his name, club and morale band (band word only, never the number). This is a deliberate exception to item 124 for that one band; everything else about other clubs' morale stays hidden, and computer clubs still never read another club's morale. Choice: "Also his morale band".

In the design's simplified trial (10 seasons, three seeds, all the answers above) one club won 5 and 6 of 10 tier 1 titles on two seeds against 4 of 10 without morale. Too few seeds to blame morale; the stage 8A build reruns item 84's repeat-champion check.

## Thirty-second answer, 16 December: the rollover receipt fix

The owner hit `LC_PERSISTENT_WORLD_ROLLOVER_RECEIPT_MISMATCH` in a new eight-team career in the 0e8541a Windows build. A pre-season squad change from season 2 on (a signing, an accepted counter offer, a release or a youth promotion) rebuilds the current season with a new schedule hash, and the rebuilt world kept the old rollover receipt, so sealing refused the change. Nothing mismatched was ever written. The fix is [#309](https://github.com/SamForbes70/lord-cricket-xxvi/pull/309).

138. **The rollover receipt follows pre-season squad changes.** When the current season is rebuilt before its first match, the receipt's next-season schedule hash is re-bound to the rebuilt schedule; everything the receipt says about the closed season is unchanged, and the first-drawn schedule hash is not kept. No save format change. Choice: "Accept the fix (Recommended)".
139. **The legacy upgrade case is left for later.** `upgradeToStage4EconomyV3` would also carry a stale receipt for an old V2 career with a finished season and a V1 current season (the season id changes too). It comes back as a separate small design question after stage 8A. Choice: "Fix it later (Recommended)".

## Thirty-third answer, 17 December: the stage 8A build

The owner answered the questions from the stage 8A build ([#311](https://github.com/SamForbes70/lord-cricket-xxvi/pull/311), [STAGE8A_MORALE](../pavilion/step8/STAGE8A_MORALE.md)). Its 20-season soak (team-12 managed, seeds a and b) found tier 1 titles more concentrated with morale on: the most titles by one club were 10 and 13 of 20 (7 and 7 on V14), the longest run of titles 5 and 13 (4 and 6), and repeat champions 9 and 14 (6 and 9).

140. **Repeat champions (item 84): 8A merges once its checks pass, and more seeds are measured straight away.** Four more seeds are run with and without morale, and damping options come back to the owner before stage 8B starts. Choice: "Merge, measure now (Recommended)".
141. **The stage 8A budget raise is approved as measured (item 92):** worker 589,300 raw and 177,300 gzip; TieredCareerApp.js 38,400 and 9,700; TieredRenewals.js 6,100 and 2,200; the new TieredMorale.js 3,000 and 1,150; tiered-portable.js gzip 7,500; offline-manifest.json 2,000; 15 script files; 39 precache files. Choice: "Approve as measured (Recommended)".
142. **Refusals at every club are kept (items 122 and 133):** about 15 a season against 0.5 on V14, and about 123 auction lots a season against 106; squads stayed 18 to 21 and no club fell below the floor. Choice: "Keep it (Recommended)".
143. **Reason lines are kept as built:** a player who moves club can show a fall ("Settling in at a new club (-12)"), and at a season opening the line still names last season's main reason, because the reason explains the number he has now. Choice: "Keep both (Recommended)".

## Thirty-fourth answer, 17 December: an Australian domestic world

The owner supplied a list of 24 Australian domestic clubs and 480 players (20 a club) under altered names (the 6 Sheffield Shield sides, 8 Big Bash League and 8 Women's Big Bash League clubs, a women's expansion side and an Australia A side; 15 men's and 9 women's clubs) and asked for it to be put into the game. The three-tier career already has 24 clubs of 20 players, so the questions were where it goes, which names, the tiers and the nations. The names are respellings of real players; the list's head coach names are not altered.

144. **A new, selectable world for the three-tier career.** It is offered when a new three-tier career starts and is stored as a new world version. The fictional three-tier world stays the default and unchanged, and existing saves, the eight-team career and its frozen world and pins are untouched. Choices: "New three-tier world (Recommended)", "Replace three-tier default", "Replace both careers".
145. **Altered club, player and captain names; no coaches.** This changes item 1's "all clubs, players, grounds and nations are fictional" for this world only: it is not fictional, and the real-name check keeps applying to the fictional world unchanged. Coach names are left out (the game has no coach). The owner was told that respelt names of real people and clubs in a published game may draw publicity-rights or trademark complaints (unverified; not legal advice). Choices: "Players, no coaches (Recommended)", "Everything as given", "Stay fictional".
146. **Tiers by competition:** tier 1 the 8 Big Bash League clubs, tier 2 the 8 Women's Big Bash League clubs, tier 3 the 6 Sheffield Shield sides, the women's expansion side and the Australia A side. Men's and women's clubs share one pyramid with the normal promotion and relegation, and the engine has no gender. Each club takes over the ratings of a fictional club in the same tier, and each player the ratings of a player of that club with the closest role. Choices: "By competition (Recommended)", "By strength", "Separate pyramids".
147. **The eight fictional nations and the international windows stay as they are.** Each club takes the home nation of the club it replaces and each player the nationality of the record he or she is placed on. Choices: "Keep fictional nations (Recommended)", "No internationals".

Players who appear at two clubs in the list (105 repeated entries, mostly Shield and Big Bash) stay separate players, keyed by their own ids, as the owner asked; item 150 makes their names unique.

The first build attempt stopped before writing code: the three-tier career's save formats fix the world and nation pack ids, the engine reads the fictional world's pins directly (including for the season seed), and the tiered worker had 58 bytes of its size budget left. The owner then answered three more questions.

148. **A name layer, not a second world (changes the form of item 144).** The Australian club, player, captain, ground, competition, gender and contract names are shown over the fictional three-tier world, chosen when a new three-tier career starts. Internal ids, ratings, the fictional world pack and its pins, and the season seed are unchanged, and the engine is untouched; the CLB and PLR ids are display data. The choice is saved through new save versions only. The listed captain is information only; how the game chooses its captain is unchanged. Choices: "Name layer (Recommended)", "Full second world", "Drop it".
149. **The size budget raise for the name layer is approved as measured (item 92),** in its own commit touching only the budget file. Choices: "Bring numbers first (Recommended)", "Approve as measured".
150. **No repeated names in this world.** Where the list repeats a player name (105) or a home ground (3), the first by id keeps it and each later one is changed slightly in a natural English way; a change never moves a name back toward a real spelling. The role shown is the one from the player's rating record; the list's role only decides which record a name is placed on. The owner's answer: "Allow, game role wins", with the note "No repeated names and grounds allowed in this world ... Where a name could be repeated, slightly modify it in a Natural English Way."

## Thirty-fifth answer, 17 December: the name layer's last names, and repeat champions

The name layer was built in [#314](https://github.com/SamForbes70/lord-cricket-xxvi/pull/314). Its review found one listed name that differed from a real player's only by a capital letter, and that names the game generates for youth players and free agents can repeat each other. The repeat-champion measurement (item 140) ran four more seeds, 20 seasons each with and without morale (team-12 managed), and four damping options on all six seeds, in scratch only.

151. **"Blake MacDonald" becomes "Blayke MacDonald"** (PLR-092), and its later copy "Blayke R. MacDonald" (PLR-215). Choice: "Blayke MacDonald (Recommended)".
152. **Generated names are left as they are.** Youth players and new free agents keep the generator's names in every career, and those may repeat each other; they never repeat a name of the layer. Choice: "Leave as is (Recommended)".
153. **The morale rules stay as built (rules V1), and stage 8B's soak watches the effect.** Over six seeds the most tier 1 titles by one club summed 42 without morale and 50 with it, and repeat champions 46 and 55; seeds a and b gave the two high results, and on the four new seeds the sums were 28 and 27, and 31 and 32 (exact permutation test p 0.41 for both). team-05 won about a third of tier 1 titles with and without morale. The one measured loop is renewal refusals: about 0.3 a season at the tier 1 champion against 0.9 at the bottom four of tier 1; selection by morale moved about a quarter of a pick a season at the champion. Of four options (a flat 10 per cent refusal at 50 or more; a gentler curve with a +3 title bonus; faster drift above 60; no positive selection points), none was distinguishable from the seed noise, and each needs a new save version chain. The stage 8B soak reports the champion's and the tier 1 bottom's refusals a season and team-05's title share. Choice: "Keep rules, watch in 8B (Recommended)".

## Thirty-sixth answer, 17 December: stage 8B personality traits

The stage 8B design ([#316](https://github.com/SamForbes70/lord-cricket-xxvi/pull/316), `docs/pavilion/step8/STAGE8B_TRAITS_DESIGN.md`) put 14 questions to the owner. Its scratch trial ran 3 seeds of 10 seasons, 8A as built against 8A plus traits; the reviewer recomputed its figures from the raw rows. Refusals were 16.3 a season against 15.5; the tier 1 champion refused 7 renewals in 30 seasons against 14, and each bottom-four club 0.94 a season against 0.85; team-05 won 21 and 22 of 30 tier 1 titles; squads stayed 18 to 21 and 18 to 20 with no club below the floor; every season replayed identically. Three seeds of 10 seasons cannot separate these differences from seed noise. The owner chose the recommended option on every question except Q11.

154. **Five traits at three levels (Q1):** temperament (Fiery, Even-tempered, Calm), ambition (Content, Keen, Ambitious), loyalty (Itchy feet, Steady, Loyal), leadership with mentoring (Quiet presence, Team player, Natural leader) and sociability (Private, Easy-going, Sociable). Traits act only through 8A's morale; they never touch ratings, selection terms, development or wages. Choice: "Five traits (Recommended)".
155. **The effect numbers of the design's section 2 are approved as written (Q2), as morale rules V2:** match drift divisor 22, 16 and 11; tier moves and titles scaled 5, 10 and 15 tenths, and "Wants to play at a higher level" -3 for an Ambitious regular of a tier 2 or 3 club not promoted; refusal chance +4, 0 and -4 points, clamped 1 to 40, and the underpaid driver scaled 15, 10 and 5 tenths; captaincy points scaled 5, 10 and 15 tenths; friend chance +3 or -3 a player of the pair, a Private player at most 1 friend, friend effects scaled 5, 10 and 15 tenths. Choice: "Approve as written (Recommended)".
156. **Captains and mentoring (Q3):** a computer club names the regular with the highest leadership when it needs a new captain, then 8A's order; captaincy points scale by leadership; every player aged 22 or under gets +2 at an opening when the club captain is a Natural leader. In the trial Natural leaders (15% of players) captained 17 to 22 of the 24 clubs. Choice: "Leaders first + mentoring (Recommended)".
157. **Traits are a seeded draw from the base seed and the player id (Q4):** 25%, 50% and 25% a level, leadership 30%, 55% and 15%, drawn when a player first appears; a name layer career has the same traits as a fictional career on the same seed. The 12 flavour words stay on the eight-team career's player page only, unchanged. Choice: "Seeded draw (Recommended)".
158. **Traits change as in the design's section 3.3 (Q5):** 11 seeded rules (age, captaincy, a long stay, a move, friendships), at most one trait a player a season, one level at a time. The trial measured about 49 changes a season; the loyalty and sociability middle levels fell from about 50% to about 40% and 36% over 10 seasons, which the build soak watches. Choice: "Age + events (Recommended)".
159. **Both bond flips (Q6; item 132):** a friendship sours into a rivalry when one friend, a regular, plays 4 or more matches more than the other (15%, 0% to 35% by traits, -2 each); a rivalry mends into a friendship when both become regulars (30%, 0% to 50% by traits, +2 each). Choice: "Both (Recommended)".
160. **Other clubs' traits are revealed from what is already saved, and computer clubs never read them (Q7 and Q8):** insight is matches seen (at most 24), plus 4 at Good or 8 at Elite scouting, plus 12 while the player is a target, against thresholds of 4, 8, 12, 12 and 16; nothing new is saved, so a known trait shows its current level and a level drop can hide one again. Computer clubs use only their own players' traits, for the captain rule. Choice: "Derived, AI blind (Recommended)".
161. **One world state V17, reached from both V15 and V16, with an optional name layer reference; existing careers are offered a one-way upgrade at a season opening (Q9 and Q10; item 135 pattern).** Traits are drawn as at a career's start; morale, captains and bonds are kept; a V14 career takes the 8A upgrade first. Nothing existing is widened. Choice: "One V17, offered upgrade (Recommended)".
162. **Traits show on Squad, the player page, Renewals, the Scouting lists and each auction lot (Q11).** On a lot only traits the managed club knows are shown (item 160). The auction room chunk had about 14 bytes of its size budget left, so this needs a raise for that chunk too, measured and brought in the budget-only commit of item 163. Choice: "Plus auction lots" (the recommended option left the auction room unchanged).
163. **Traits do not change wages or asking wages in 8B, and the build brings a measured size budget raise in its own commit touching only the budget file, as for 8A (Q12; item 92).** Choice: "No wage effect (Recommended)".
164. **8B's new lines and trait descriptions avoid pronouns; 8A's lines stay as built (Q13).** Choice: "New lines neutral (Recommended)".
165. **The build's soak runs six seeds of 20 seasons, V17 against V15 (Q14),** reporting item 153's figures (the tier 1 champion's and bottom four's refusals a season, team-05's title share), bond flips and the trait spread, with the upgrade and name layer checks. The reviewer noted for the soak that team-05 won about 70% of tier 1 titles in the trial's three seeds against about a third over item 153's six seeds, and that the champion's refusals rose from 7 to 14; both are to be reported, not tuned, in 8B. Choice: "Six seeds x 20 (Recommended)".

## Thirty-seventh answer, 17 December: a Player Editor on the build list

The owner asked for a Player Editor to be added to the game, in their words "only add it into your build list, doesn't need to be the next thing you do, but must be part of the game", with a full brief (identity, batting, bowling, fielding, mental, physical and development attributes; player classifications; an editor screen with search, radar charts, undo and redo; CSV and JSON import and export; Realism, Unrestricted and Name Correction modes; attributes that change the simulation; tests).

166. **The Player Editor is on the build list and must ship as part of the game. It is not scheduled yet.** The brief and the reviewing session's assessment are in [PLAYER_EDITOR_BRIEF.md](../pavilion/editor/PLAYER_EDITOR_BRIEF.md). Before any building, the owner answers the open questions there: whether it folds into plan step 10 (world pack editor); whether the earlier "no CSV loader" rule for the Australian data allows CSV import here; whether attributes beyond the existing per-format skills stay descriptive until a calibrated engine release uses them; editing during a career; and the suggested staging E1 to E4.

## Thirty-eighth answer, 18 December: stage 8B size limits and merge timing

The reviewing session put two questions to the owner on the stage 8B build ([pull request #318](https://github.com/SamForbes70/lord-cricket-xxvi/pull/318)), after checking its soak rows and code against items 154 to 165.

167. **The measured bundle budget raise for stage 8B is approved (item 163).** Choice: "Approve". The limits are those of commit `dcd5fd6`, which touches only `docs/BUNDLE_BUDGETS.json` (budget, measured, new; raw and gzip in bytes): `tiered-career.worker.js` 599,700 / 615,939 / 616,000 and 180,600 / 186,121 / 186,200; `TieredMorale.js` 3,000 / 4,169 / 4,200 and 1,150 / 1,396 / 1,400; `TieredCareerApp.js` 41,600 / 42,024 / 42,100 and 10,400 / 10,486 / 10,500; `TieredAuctionRoom.js` 6,800 / 6,898 / 6,900 and 2,600 / 2,615 / 2,700; `TieredRenewals.js` 6,100 / 6,198 / 6,200 raw, gzip unchanged; `tiered-portable.js` 18,100 / 18,241 / 18,300 and 7,500 / 7,513 / 7,600. The 768 MiB import memory budget is unchanged (measured peak 629 MiB).
168. **Stage 8B merges only after the full soak of item 165 has finished and been checked,** as well as all 21 checks passing on its final head. Choice: "Wait for soak". At the time of asking, 3 of the 12 twenty-season runs had finished.

## Thirty-ninth answer, 18 December: step 9, step 11, item 139, stage 8C and the Player Editor

The reviewing session asked the owner about six design pages merged on 18 December: [STEP11_DESKTOP_WRAPPER_OPTIONS.md](../pavilion/step11/STEP11_DESKTOP_WRAPPER_OPTIONS.md), [ITEM139_LEGACY_RECEIPT.md](../pavilion/step8/ITEM139_LEGACY_RECEIPT.md), [STEP9_WEATHER_PITCH_OPTIONS.md](../pavilion/step9/STEP9_WEATHER_PITCH_OPTIONS.md), [STAGE8C_PRESS_DESIGN.md](../pavilion/step8/STAGE8C_PRESS_DESIGN.md), [PLAYER_EDITOR_E1_DESIGN.md](../pavilion/editor/PLAYER_EDITOR_E1_DESIGN.md), and the analysis note [TEAM05_TITLE_SHARE_NOTE.md](../pavilion/step8/TEAM05_TITLE_SHARE_NOTE.md), which needed no decision. Each question offered the page's recommendations as a group. Where a choice differs from a page's recommendation, the item says so.

169. **Step 11: all nine recommendations accepted.** Choice: "Accept all". Q1 a WebView2 window grown from the existing C# launcher; Q2 careers move by "Back up all saves" then "Restore", one save at a time, with one-click transfer possible later as 11E; Q3 the wrapper's saves live in their own folder under `%LOCALAPPDATA%\LordCricketXXVI` on their own port, kept on uninstall; Q4 stay unsigned; Q5 no automatic updates, a new zip and the installer update in place; Q6 keep the old launch paths with Edge as the fallback; Q7 stage 11A (save safety) ships on its own first; Q8 the wrapper's CI steps go in the core leg with their own limits, no timeout raised; Q9 the owner runs 11D on their own PC.
170. **Item 139: all four recommendations accepted.** Choice: "Accept all". Q1 re-bind the carried-over rollover receipt to the rebuilt season; Q2 the same rule also heals copies already made; Q3 its own pull request after stage 8B merges; Q4 the raw error code question stays a separate item for later.
171. **Step 9: all eleven recommendations accepted.** Choice: "Accept all". Staging 9A (pitch report, live wear on the match screen, advice text, the two stale rain texts fixed; no save or result change), then 9B (whole-fixture wash-outs at a flat fictional 5%, no result and 1 point each, with an uncertain forecast band the same for user and computer clubs), 9C optional after 9B's soak, 9D research in parallel (T20 pitch term refit in the next model round, red-ball weather inside stage E, kept off until then). Wear keeps the frozen rule and is explained on screen; three-tier careers only, with the one-way upgrade; limited-overs rain exhibitions unchanged. Not now: rain-shortened career matches, synthetic overcast or dew, a groundsman, season-long wear.
172. **Stage 8C conferences come after each of the managed club's 14 tier matches only, plus the season target question in round 1 and the run-in (Q2).** Choice: "After matches + target". This differs from the page's recommendation (before and after each match, 28 a season); the reviewer suggested it to keep the load near 14 conferences a season. The pre-match OUTLOOK question and the pre-match talk settlement are dropped; the design is to be revised to match before building.
173. **Stage 8C: the other eleven recommendations accepted.** Choice: "Accept all". Q1 two questions a conference, three answers each; Q3 the effect numbers as written; Q4 season caps 6 per player and 3 per squad, broken promises and missed targets uncapped; Q5 the computer's eleven is unchanged when it plays a promised match, and the page warns; Q6 computer clubs hold the same conferences by a public-information rule, answers replayed rather than saved; Q7 the opponent manager's answers shown for the club's own fixtures; Q8 no media or board reputation in 8C; Q9 the press record in the match-day save only; Q10 a one-way upgrade from V17 at an opening, chained after 8B; Q11 a Home panel and season list in a lazy `TieredPress.js`, with the measured raise in its own budget-only commit for the owner's approval; Q12 the build soak as described.
174. **Player Editor Realism mode allows ratings up to 95 (Q7, Q8).** Choice: "Realism up to 95". This differs from the page's recommendation (86, the highest shipped rating). The other Realism limits stay as proposed. A rating edited above the shipped ceiling must not be pulled back by the lifecycle rules at the first season close, so careers that use edited players need a new, versioned development rule; existing careers and unedited worlds keep today's rule. The exact rule comes back to the owner with numbers before it is built.
175. **Player Editor: the other recommendations accepted, and CSV is allowed in E3.** Choice: "Allow CSV too". Q1 its own E2 and E3 track now, step 10 building on the same edit set later; Q2 E3 imports and exports both JSON and CSV, with templates; the owner's earlier "no CSV loader" rule covered only the Australian data. Q3 attributes beyond the existing ratings stay descriptive until a calibrated engine release (or a new selection policy version) uses them; Q4 ratings and roles edited for new games only, Name Correction at any time; Q5 staging E2a (Name Correction plus edit sets for exhibitions), E2b (new three-tier careers), E3 (import and export), E4 onwards engine inputs; Q6 exhibitions and new three-tier careers, the eight-team career keeps its names-only copy, scenarios never edited; Q9 Unrestricted allowed in careers, marked for good; Q10 identity text stored (first name, surname, nickname, height, weight, shirt number), descriptive ratings not stored; Q11 the five 8B traits settable for new three-tier careers once 8B merges; Q12 both overall numbers shown, labelled, read-only except through Unrestricted's proportional sliders; Q13 the name layer and an edit set combine, the edit set's names winning; Q14 a created player replaces a chosen squad player, free agent start optional in three-tier careers.
176. **team-05's title share needs no action for stage 8B.** The note finds the share comes from the world pack (the strongest and youngest tier 1 squad) and fades over a career; no bug. Soak reports give it per seed and by season window. Whether a new career should open with one tier 1 club this far ahead is a later question for the owner, needing a new world pack version.

## Fortieth answer, 18 December: the revised stage 8C press design

The reviewing session asked the owner about the five new questions (Q13 to Q17) in the revision of [STAGE8C_PRESS_DESIGN.md](../pavilion/step8/STAGE8C_PRESS_DESIGN.md) made for items 172 and 173 (draft pull request 328). All five recommendations were chosen.

177. **Stage 8C: the round 1 season target is the second question of round 1's after-match conference (Q13).** Choice: "Accept all", option (a). The run-in target is a drawn second question after rounds 9 to 13. No new command or record shape.
178. **Stage 8C: a no-result match has no result question (Q14).** Choice: "Accept all", option (a). The conference asks only a drawn second question when one is eligible, otherwise none is held; round 1 still asks the target as its only question. This rule is in the first build, ahead of step 9B's wash-outs.
179. **Stage 8C: one pool of second questions with equal weights (Q15).** Choice: "One pool, equal". Target (run-in), captain, slump, form, star and misfire, each condition read after the match. The soak reports topic counts.
180. **Stage 8C: the slump promise covers the club's next tier match only (Q16).** Choice: "Accept all", option (a). Slump is not asked after round 14, so no promise crosses a season's close.
181. **Stage 8C: the latest season target counts (Q17).** Choice: "Latest target". Round 1 names the tier's usual aim (tier 1 the title, tiers 2 and 3 promotion); the run-in names the nearest target line within 4 points, the higher aim on a tie; TARGET_MISSED judges the last target answered with A, once a season.

## Forty-first answer, 18 December: Player Editor E2a, the match path and its bundle sizes

The E2a build (draft pull request 331) found that the design's assumption does not hold: in exhibitions, `LC_NEW_GAME_WORLD_COPY_V1` changes only the world shown on screen (`setWorldCopy` sets `displayWorld`); matches simulate from the shipped world. The reviewing session confirmed this in `apps/web/src/match/controller-odi.ts` and asked the owner.

182. **Edited abilities reach exhibition matches through the existing roster import path.** Choice: "Use roster import". An edit set with ability edits is turned into the existing roster import format, which already plays custom players in T20, ODI and red-ball exhibitions. No new save or match format. Edited players are marked as user supplied, and T20 uses the roster calibration, as imported rosters do today. Built as a follow-up after pull request 331 merges; until then an ability-edited set offers "Use its names only".
183. **E2a bundle sizes approved at the measured sizes.** Choice: "Approve". Each raised budget is the size measured on 046aad8 rounded up to the next 100, as for stage 8B (commit 6fb17fb on pull request 331): PlayerEditorApp.js 24,400 raw and 8,000 gzip; EditSetPicker.js 2,700 and 1,400; player-editor.js 3,900 and 1,500; player-editor.css 7,100 and 1,600; tiered-career.worker.js 601,300 and 181,100; total script gzip 593,700 and 18 script files; 44 precache files; sw.js 4,200 and 1,800; the offline manifest 2,200 and 900; other gzip 85,100. If merging stage 8B changes these sizes, the new numbers come back to the owner before the merge.

## Forty-second answer, 18 December: stage 9A bundle sizes

184. **Stage 9A bundle sizes approved.** Choice: "Approve". The raise in its own budget-only commit (304efef on draft pull request 329), measured on 80cb125 against main 7758177: new `PitchPanels.js` 7,100 raw and 2,750 gzip (measured 7,088 and 2,721); `TieredCareerApp.js` 41,600 to 42,100 raw and 10,400 to 10,600 gzip; `tiered-career.worker.js` 599,700 to 600,800 raw and 180,600 to 181,000 gzip; the offline manifest 2,000 to 2,100 raw; script files 15 to 16 and precache files 40 to 41. The main chunk and first load are unchanged. Stage 8B and Player Editor E2a raise the same entries, so after 8B merges the branch takes main by a merge and is re-measured; changed numbers come back to the owner before 9A merges.

## Forty-third answer, 18 December: stage 11A save safety

The 11A build (draft pull request 330) brought one format question (the design page asks that 11A bring its persisted format to the owner first), its bundle sizes, and a reviewer's question about replacing a save.

185. **"Back up all saves" copies the stored rows, as built (`LC_SAVE_BUNDLE_V1`).** Choice: "Stored rows, as built". One new versioned file holds every stored row of each save, the records that have no export of their own (tournaments, user competitions, tours, auctions, super-over records, rain matches, the scenario ledger), the packs, and settings with the `lcxxvi-` localStorage keys; writer leases and owner ids are never copied. Restore checks each unit's SHA-256 and writes one unit at a time. This follows the existing reset backup (`LC_BROWSER_DATA_BACKUP_V1`) instead of the design's sketch of wrapping each save's export (section 3(b)), which could not cover the records without exports. No existing format changes; the database stays at version 1.
186. **Stage 11A bundle sizes approved.** Choice: "Approve". The budget-only commit 2082177: new `SaveSafety.js` 31,500 raw and 11,100 gzip (measured 31,488 and 11,016), loaded only when Settings opens; the offline manifest 2,000 to 2,100 raw; total script gzip 580,000 to 586,200; script files 15 to 16; precache files 40 to 41. The main chunk and first load are unchanged. After stage 8B merges, the branch takes main by a merge and is re-measured; changed numbers come back to the owner.
187. **Replacing a save must never lose the copy already in the game.** Choice: "Safer replace". The build deleted the old save before writing the restored one. Before 11A merges, Replace writes and checks the restored rows first and removes the old save only after, so a failed write leaves the old save as it was.

## Forty-fourth answer, 18 December: the development rule for edited players (item 174)

The proposal is `docs/pavilion/editor/EDITOR_DEVELOPMENT_RULE_PROPOSAL.md` (pull request 336). Today's rule cuts every rating above 86 back to 86 at each season close, so an edited 95 loses 9 points at the first close.

188. **Edited ratings may grow up to the mode's maximum (rule B).** Choice: "Up to the mode's max". This differs from the page's recommendation (rule C, decline only above 86). In careers started from an edit set with ability edits, edited players' ratings may rise to the edit mode's maximum (95 in Realism, 100 in Unrestricted) instead of being cut back to 86. Measured on the page: young players with one high rating grow past their edit (87 to 92 or 93, 90 to 95); no unedited player in an unedited world changes (0 of 3,308 player season closes). The page's question 4 (no growth past the edited value) falls away with this choice.
189. **The rest of the proposal's recommendations accepted.** Choice: "Accept all". The rule applies to every new three-tier career started from an edit set with ability edits, and only those; Unrestricted values up to 100 follow the same rule; it is built inside Player Editor stage E2b as a new lifecycle model version inside a new tiered lifecycle state version, so no existing persisted format is widened; the editor's warning becomes one line stating the rule; the Realism total stays at 810.

## Forty-fifth answer, 18 December: step 10 world pack editor, and edited abilities in exhibitions

The step 10 options page is `docs/pavilion/step10/STEP10_WORLD_PACK_EDITOR_OPTIONS.md` (pull request 335); the item 182 build is draft pull request 337.

190. **team-05's head start is answered by a shipped preset world edit set (step 10 Q3, item 176).** Choice: "Shipped preset". A preset world edit set over `fictional-tiers-24-01` (for example spreading team-05's young players across tier 1 by same-nation swaps) is offered beside the unedited world for new careers. This replaces item 176's "needing a new world pack version": the base pack and its pinned schema fields stay. The preset must raise no balance flag and passes the offline checks before it ships.
191. **The world edit format comes before Player Editor E2b builds its career version (step 10 Q7).** Choice: "Format first". Stage 10A writes `LC_WORLD_EDIT_SET_V1` first; E2b and stage 10D then share one identity and one world state version that takes a world edit set (a player-only set being a world edit set with no club or ground entries).
192. **Step 10: the other nine recommendations accepted.** Choice: "Accept all". Q1 the editor may change club names and colours, ground names and pitch priors, same-nation tier swaps, squads and ratings through the player edit set, not counts, fixtures, rules, sector radii or outfield speed; Q2 the new `LC_WORLD_EDIT_SET_V1` layered over the pinned base world, carrying `LC_PLAYER_EDIT_SET_V1` unchanged; Q4 balance flags warn only, with the page's thresholds, and a shipped preset or pack must raise none; Q5 measured balance checks offline only (round robin, and the six-seed 20-season soak for 10F); Q6 three-tier nation rules hard in every mode; Q8 the eight-team career stays names and colours only; Q9 three fixed-column CSV files (clubs, grounds, players) beside the full JSON, with the formula guard on export; Q10 no real-name check on the owner's private worlds, shipped presets and packs keep the fictional-name audit and the Australian data rules; Q11 ground pitch values inside the shipped range in Realism, 0 to 10,000 with a warning in Unrestricted.
193. **Edited abilities in exhibitions, as built in pull request 337 (item 182).** Choice: "Accept as built". "Use player edits" plays an ability-edited set as an imported roster, with "Use its names only" beside it; every player of the converted roster is marked user supplied, because the roster format marks every player; the edit pencils stay hidden while it is staged, as for any imported roster. Its bundle raise comes back with the combined measurement after stage 8B merges.

## Forty-sixth answer, 18 December: stage 10A, the world edit format

The format page is `docs/pavilion/step10/STAGE10A_WORLD_EDIT_FORMAT.md` (draft pull request 340).

194. **In a career started from an edit set, every player may develop up to the edit mode's maximum (stage 10A Q1).** Choice: "Everyone to 95". This differs from the page's recommendation (unedited players keep 86). In such a career the ceiling at each season close is 95 for every player (100 when the embedded player set is Unrestricted), edited or not. Careers not started from an edit set keep 86. The development rule proposal (pull request 336) measured edited players under its candidate rules, and found that raising the ceiling to 95 for a whole career changed 51 unedited player closes (75 ratings, up to 89) in its sample. The build measures this for an edited career before it merges.
195. **"Edited" means a player whose ratings were changed, or a created player (Q2).** Choice: "Ratings or created". The list is fixed when the career is created. With item 194 it no longer decides the ceiling; it still decides the marking of edited players.
196. **Every new three-tier career starts on the new world state version, edited or not (Q3).** Choice: "Yes, one chain". An unedited new career's contents and development rule are exactly as today; only the version label changes.
197. **Stage 10A: the other seven recommendations accepted.** Choice: "Accept all". The rating floor stays 18 and the editor's one-line warning says so; the name layer's club entries swap with the clubs; tier swaps in pairs only; the shipped preset has no rating edits and carries its own name; duplicate names refused on the three-tier base; a created player with no nationality given takes the replaced player's; player edits are applied first and swaps last.

## Forty-seventh answer, 18 December: saved match commands

The red-ball Firefox fix (pull request 341, `docs/pavilion/RED_BALL_FINISH_OVER_FIREFOX.md`) found that every saved match command keeps the whole reply in `responseJson` (about 1.6 million characters a command late in a five-day match, 175.5 MB of commands by revision 262), which nothing reads back.

198. **New match commands store a slim reply.** Choice: "Slim new saves". New commands store the reply without the match view and catalogue, under a new version identifier; existing saves are untouched and still load. Its own pull request with the full suite; the format comes to the owner with the build.

## Forty-eighth answer, 18 December: the slim reply format and the WebView2 window

199. **The slim saved reply format is approved as built (pull request 343, item 198).** Choice: "Approve as built". New match command records store `LC_MATCH_SAVED_REPLY_SLIM_V1` (`MatchSavedReplySlimV1Schema`, on its own package entry `@lcxxvi/contracts/match-saved-reply`): the reply without the match view, the catalogue, `careerResult` and `rosterCareerSession`, which are rebuilt from the saved match and never read from the record. The record's shape is unchanged; old records are never rewritten and still load. Measured on a full five-day match: stored command data about 415 MB before, 0.38 MB after. No bundle raise.
200. **Stages 11B and 11C: all six recommendations accepted (pull request 338).** Choice: "Accept all". Q1 the draft first-run wording; Q2 the notice shows until "Hide this message" is pressed; Q3 stay unsigned, and HOW_TO_PLAY says that with Smart App Control on, `Play-Lord-Cricket.bat` (Node or Python) still works; Q4 CI installs Microsoft's signed Evergreen WebView2 runtime when the runner lacks it; Q5 the CI-only test hook stays in the EXE, answering only with `LCXXVI_TEST_HOOKS=1`, from this machine and with its own header; Q6 the owner's 11D check includes that Tab reaches the bar's three buttons (and a screen reader reads them, if used).

## Forty-ninth answer, 18 December: bundle budgets for the stacked pull requests

201. **Bundle budgets: raise per merge (pull requests 329, 330, 331 and 337).** Choice: "Raise per merge". The budget-only commits already on those pull requests are approved: `11ed088` (329), `eeaecce` and `a147da1` (330), `6f1ecd5` (331), `6429de8` and `f636f11` (337). After each of those pull requests merges, the next one gets its own budget-only commit, touching only `docs/BUNDLE_BUDGETS.json`, that sets its limits to the size measured on that branch merged with `main`. The numbers are reported to the owner with each merge. No single all-five target is set in advance. Budgets must still pass without `--update`. Context: `main` measured about 575.7 KB total script gzip, and all five branches stacked measured about 609.6 KB.

## Fiftieth answer, 19 December: stage 8C press conferences

202. **Stage 8C saved formats are approved as built (pull request 346).** Choice: "Approve as built". Morale state V3 and morale rules V3 (the 26 V2 reason codes plus 12 press codes), press record V1 (about 1 KB a season, in the match-day save only), world state V18 and its match-day save, stored opening V9 and export V19. New careers start at V18; a V17 career is offered a one-way upgrade at a season opening.
203. **Morale drift: merge, then the full soak.** Choice: "Merge, then full soak". On one seed over 10 seasons, press raised season-end mean morale by about 5 points over V17 (mostly the +1 to players left out) and refusals fell from 161 to 133, where the design expected press to be close to neutral. 8C merges as built. The full soak follows as its own item: all six seeds, 20 seasons, each answer style, the second seeds, the upgrade at season 3, a V15 career taken through 8B and 8C, and the name layer career. Retuning is considered only if the drift holds across seeds.
204. **The six open readings in the 8C build are accepted, each reviewed on its own.** Choice for each: the recommended reading, as built. (1) A tie counts as no result, so there is no result question. (2) The captain answering B gives the other Natural leaders +1, whatever the captain's leadership. (3) The run-in distance is the points to the first club on the other side of the target line. (4) The slump question considers only call-ups named before the day. (5) The topic check runs when the season is replayed, not at load; the press record's hash catches an edited record at load. (6) Answering by hand adds one revision of the match-day save.
205. **The 8C bundle raise is approved.** Choice: "Approve". The proposed raise (`8648b3e`) takes the career worker to about 638,220 raw and 193,135 gzip, about 22 KB raw above `main`, more than the design's 9 to 15 KB estimate, and adds the `TieredPress.js` chunk (about 6,223 raw, 2,536 gzip). Under item 201 the final limits are set at the size measured after `main` is merged into the branch, in a budget-only commit.

206. **Stage 9B: all thirteen recommendations in the wash-out build plan accepted (pull request 349).** Choice: "Accept all". Q1 tier fixtures only, internationals do not wash out; Q3 the forecast shows for the managed club's next fixture on Home and the next match day of its tier in the fixtures list; Q4 a wash-out gives players no match, innings or figures, and clubs count it as played with no result, 1 point each; Q5 no morale step on a wash-out day; Q6 press follows item 178 unchanged, wash-outs are left out of the form span and losing streaks, and a slump promise whose next match is washed out counts as excused; Q7 no new morale or press rule versions, the new world state and tier match completion V3 are the version boundary; Q8 no gate money in 9B; Q9 every earlier three-tier career upgrades through the chain at a season opening; Q10 the user learns of a wash-out at their own fixture only on "Play match" or playing the day; Q11 9B merges after E2b and renumbers its versions by the plan's section 2.1 rule; Q12 the full soak finishes and is checked before merge, as in item 168; Q13 the weather config is recorded in the world state.

207. **Stage 9B forecast strength (Q2).** Choice: "Wet about 39%". The bands are those in section 7.1 of the plan: Fair about 0.7%, Unsettled about 7%, Wet about 39% chance of a wash-out, with the overall rate staying at 5%. Every band can come with either outcome, so no band reveals the draw.

## Fifty-first answer, 22 December: the completion review and the open pull requests

The reviewing AI session put thirteen numbered questions to the owner in chat, each with a recommendation. The owner's words, verbatim: "1. Yes 2.yes 3. Yes 4. Yes 5. yes 6. yes 7. yes 8. yes 9. no, drop 10. 10. yes 11. yes 11. yes 12. yes 13 I don't remember, what do you recommend?" The session reads "drop 10." in answer 9 as "drop it" followed by the start of answer 10, because answer 10 is then given as "yes"; and it reads "yes" to question 8 as the recommendation, because the question offered both.

208. **The run-out crash fix changes the match engine and is approved (pull request 350).** It merges once all 21 checks pass.
209. **Player Editor E2b, the 95 rating limit** applies only when an edit set changes ratings or adds players (pull request 353).
210. **Player Editor E2b's new save formats are approved as built** (pull request 353).
211. **Three smaller E2b choices are approved:** youth and academy players are capped at 86 until promoted; there is no upgrade button from world state V18 to V19 yet; balance warnings wait for stage 10D.
212. **The bundle raise for the three-tier saved list, Continue and plain error messages is approved (pull request 355),** in a commit touching only `docs/BUNDLE_BUDGETS.json` (old, measured, new; bytes): `TieredCareerApp.js` 43,300 / 49,612 / 49,700 raw and 10,800 / 13,079 / 13,100 gzip; `tiered-career.worker.js` 640,900 / 641,458 / 641,500 raw and 194,100 / 194,190 / 194,200 gzip; total script 2,299,300 / 2,307,663 / 2,307,700 raw and 612,500 / 615,603 / 615,700 gzip. The pull request merges once all 21 checks pass. Item 201 names pull requests 329, 330, 331 and 337 only, so the raise for pull request 353 still comes to the owner.
213. **A three-tier career whose newest checkpoint is damaged** gets a way to continue from the earlier checkpoint in a new copy, leaving the original as it is. It is built as its own pull request.
214. **What "finished" means:** the remaining-work list given to the owner on 22 December, from the [completion review](../COMPLETION_REVIEW_2026-12-22.md): the fixes under way; press and morale; the Player Editor in careers; wash-outs; the world editor (balance report, exhibitions, then careers); import and export of edits; the preset world; then the owner's check on their own PC, a playtest and a new release. Stages 9C, 9D and E4 and one-click transfer wait until after release.
215. **Morale, traits and press in the eight-team career (items 126 and 127):** decided after the owner has played them in the three-tier career.
216. **The upgrade for world state V8 and V9 careers (item 39) is dropped.** The owner has no such career to keep playing.
217. **Practice, manual youth promotion, season awards and story cards in the three-tier career** wait until after release.
218. **One-day standing orders (2 December, C6)** are still wanted, after the Player Editor and wash-out stages.
219. **The red-ball captain change of 4 December is closed** as overtaken, because red-ball calibration stopped.

Question 13 asked whether the production directive "Path to 85%+" has steps after 11. The owner does not remember. The reviewing session's own working notes list eleven steps and none after: 1 T20 -04; 2 one-day rollout; 3 red-ball calibration (stopped after E7); 4 second-seed soak; 5 multi-tier world and international calendar; 6 live T20 auction room; 7 scouting with hidden information; 8 morale, personalities and press; 9 weather and pitch wear; 10 world pack editor; 11 desktop wrapper. The original text is not in the repository, so this list is [Unverified] against it.

## Fifty-second answer, 22 December: the size limits for pull requests 353 and 357

The question asked whether to raise the bundle limits for pull requests 353 (the Player Editor in careers) and 357 (damaged-save recovery) to the measured size rounded up to the next 100, in budget-only commits with the numbers reported, up to 642,000 bytes compressed in total, and to merge each one once its review was finished and all 21 checks passed. The owner answered: "raise the limits to accomidate".

220. **The limits for pull requests 353 and 357 may be raised** as asked, to a total of at most 642,000 bytes compressed. A larger total, or a raise for any other pull request, needs a new answer. The answer names the limits only; both pull requests merge under the standing approval once reviewed and checked.

221. **Damaged-save recovery's memory result is accepted as measured** (pull request 357). Question: accept the small overshoot, up to 14 MiB above the 768 MiB limit, seen in 1 of 5 strict test runs, for damaged-save recovery only. Answer: "yes accept the overshoot". The strict runs keep the saves in memory (740, 747, 782, 736 and 753 MiB); with the saves on disk, as in a normal window, all four runs were under (644, 720, 657 and 649 MiB). The limit stays at 768 MiB, and any other import must still meet it.
222. **Press conference morale stays as built until the owner has played it.** Answer: "yes leave morale as is". The trial it rests on is in `docs/pavilion/step8/STAGE8C_PRESS.md`, "Trial of smaller caps". Any later change is a new rules version for new careers only.

223. **The five limits for wash-outs (pull request 360) are raised, and it merges once everything passes.** Answer: "yes, raise the limits and merge once everything passes". The total goes to 643,500 bytes compressed; the other four are `TieredCareerApp.js`, `TieredPress.js`, `tiered-base.js` and `tiered-career.worker.js`, at the figures in the budget commit. "Everything" is the 21 checks on the final head, the full soak and the 21-season import within 768 MiB. It covers this pull request only.

## Fifty-fifth answer, 24 December: the balance report, one-day standing orders, a fresh alpha and the batting order

The reviewing session asked twelve numbered questions with a recommendation each (items 224 to 227), then, after the owner shared an outside playability review, two more: "Do you want me to publish a new public alpha release from the current main version once its last checks pass, and move batting order, keeper and captain selection ahead of one-day standing orders?" (items 228 and 229). The owner answered both messages at once: "yes to both, and all recommended".

224. **The limits for the balance report (pull request 364) are raised, and it merges once all its checks pass.** `BalanceReport.js` (new) 9,000 raw and 3,600 gzip; `PlayerEditorApp.js` 28,400 and 9,400; total script 2,402,600 and 647,300, 25 files; precache 52 files. This pull request only.
225. **team-14 also raises a balance warning (B2, expected lead 104 against a threshold of 100).** The threshold stays, and the shipped preset (stage 10F) evens out every club that raises a warning, not team-05 alone.
226. **The balance report counts keepers and bowlers over the whole squad,** not the best 15.
227. **One-day standing orders: all nine recommendations accepted** ([design](../design/ONE_DAY_STANDING_ORDERS.md), section 8). First in single exhibitions between the world's clubs; batting orders only; a set tempo stands until the last over, with a note on screen; three parts (overs 1 to 10, 11 to 40, 41 to 50); the computer captain does not use them at first; an order for who bowls when is a later stage with its own design; two new saved formats, for the orders and for exporting a match that has them; 1,000 simulated matches an order and 4,000 for close calls; deeper one-day bowling waits until after release.
228. **A new public alpha is published from the current `main` once its last checks pass,** labelled as not playtested. This comes before the owner's PC check and the playtest, which item 214 had put first; the finished release still waits for both.
229. **Setting the batting order, keeper and captain for a tier match (item 40) comes before one-day standing orders.**

## Fifty-sixth answer, 24 December: the batting order, keeper and captain for a tier match

Five numbered questions from the [design](../pavilion/step5/TIER_BATTING_ORDER_DESIGN.md), with question 3 changed by the reviewing session. The owner answered: "1 a, 2 c, 3 a, 4 a, 5 a,".

230. **The player's order, keeper and captain apply only to matches the player plays.** A skipped match keeps the computer's eleven.
231. **The game remembers the order inside the career save** (2c), not in the browser as the design recommended. This needs a new save version, designed and built as a second stage.
232. **Once an order is set, and while routine picks are on, the openers go in automatically.** The game still asks after the fifth wicket, in the last five overs and in a tight chase. With routine picks off it asks every time.
233. **If a remembered player is missing,** the rest of the order stays and the replacement goes where the computer would bat them.
234. **The player may name someone other than the club captain for one match,** with a note that it is for the record only.

## Fifty-seventh answer, 24 December: the saved batting order, and the batting order screen

Seven numbered questions: five from the [saved order design](../pavilion/step5/TIER_SAVED_ORDER_DESIGN.md), two on the batting order screen (pull request 370). The owner answered: "yes, raise the limits and merge, all recommended".

235. **The new save formats for remembering the order are approved:** the order itself, world state V21 with its match-day save, stored opening V12 and export V22. Older versions of the game cannot open these careers.
236. **The order is remembered when the match finishes or is rained off.** There is no separate save button.
237. **The computer's pick for the day is ticked for the next match, as now.** The remembered order applies to whoever plays.
238. **The club captain leads whenever they play.** A stand-in captain is remembered only for matches the club captain misses.
239. **Careers with wash-outs are offered the remembered order at a season opening,** as a one-way step. Older careers add wash-outs first.
240. **The size limits for the batting order screen (pull request 370) are raised, and it merges once all 21 checks pass.** Total script 2,408,100 raw and 649,600 gzip, 26 files; precache 53 files; `TieredBattingOrder.js` (new) 3,300 and 1,500; `TieredCareerApp.js` 58,000 and 15,900; `tiered-career.worker.js` 688,900 and 208,100; `offline-manifest.json` 2,600 raw; other files 1,084,400 raw. This pull request only.
241. **A chase that is tight from the first ball (180 or more to win) still asks who opens,** even when the player has set an order.

## Fifty-eighth answer, 24 December: real-style names by default, and an IPL second tier

While playing the latest build the owner asked why it was "still full of elven names", and asked: "the second tier, woman's tier replace it with IPL Teams and Players". Seven numbered questions followed. The owner answered: "yes, all recommended, build the IPL second tier".

242. **The real-style names become the default for new three-tier careers,** with the fictional names as the option. This changes the default set in item 144. Careers already started keep the names they were started with.
243. **IPL team and player names are slightly altered,** as the Australian names are (item 145). The owner was told that real names in a public game carry more trademark and publicity risk (not legal advice).
244. **Tier 2 becomes eight IPL teams** in place of the eight Women's Big Bash League clubs (changes item 146). The IPL has ten; Gujarat and Lucknow, the two newest, are left out.
245. **The session drafts 20 players for each of the eight teams, and the owner checks the list before it goes in.**
246. **The ACT women's side in tier 3 is replaced with a men's side.**
247. **Youth players and new free agents get ordinary-sounding names** in place of the invented ones (changes item 152). The invented names in other modes and the eight nations are looked at later.
248. **One new save version for the new name list is approved.** Built after the saved batting order, because both change the save format. Nothing existing is widened, and existing careers keep the earlier list.

## Fifty-ninth answer, 24 December: the playability brief and the plan to finish

The owner sent "Lord Cricket XXVI: playability brief for Claude", twelve tasks in three parts, then asked for a plan to finish the game. Five numbered questions closed that plan. The owner answered: "1. yes 2 ALL 3. Altered Real Ones 4 Yes 5 yes".

249. **The playability brief sets the order of work.** One pull request at a time, and nothing merges without the owner's word. Part A: contract warnings, the match on one screen, cricket information wherever a player is chosen, plain cricket words, the three-tier home. Then a playtest, then parts B and C. No new game modes until tasks 1 to 7 are done.
250. **The size limits for the contract warnings (pull request 376) are raised, and it merges once all 21 checks pass.** Total script 2,416,000 raw and 651,900 gzip. This pull request only.
251. **Graphics: all three directions, combined.** The question offered direction A, night broadcast, with B's daylight grounds and C's club shirts; the answer was "ALL". Read as that combination, not three separate looks. The work starts after part A of the brief.
252. **Players keep altered real names.** This replaces "Do not use real players' names" in task 11 of the brief, and agrees with items 242 to 245.
253. **The owner will find five cricket fans for a playtest in early January 2027.**
254. **Left until after release:** a realistic five-day model, morale and press in the eight-team career, sharing edited worlds, and new game modes.

## Sixtieth answer, 24 and 25 December: merges, and twenty-six numbered questions

On 24 December the owner approved raising the limits for pull requests 378, 377 and 379 and merging each once its checks passed. On 25 December twenty-six numbered questions followed, each with a recommendation. The answers: yes to 1 to 7, 10, 11, 13 to 15, 17, 19 to 21 and 23 to 25; "Yes now" to 8; "ok" to 9; and the words quoted below for 12, 16, 18, 22 and 26.

255. **The size limits for pull requests 378, 377 and 379 were raised, and all three merged on 24 December.**
256. **Tasks 3, 4 and 5 of the brief (pull requests 382, 384 and 381) merge together** with one raise of the size limits, once all checks pass.
257. **The faster build (383), the graphics plan (375) and the playtest document (385) merge** once their checks pass.
258. **The world editor with typed height and weight (372) is brought up to date, its limits are raised to the new sizes, and it merges** once all checks pass.
259. **The January playtest passes if 3 of 5 people start another match** after being told they can stop.
260. **The build step's time limit in verification is 180 seconds,** not 90. No test is skipped.
261. **Task 6 of the brief (batting tempo in T20 careers) starts now,** before the playtest, with one new save version for it.
262. **One-day standing orders offer the full set.** The full set is measured together first. This replaces item 227's rule that an order that wins matches for free is dropped or changed first; some orders add about 1 to 4 wins in 100.
263. **One-day files saved without orders stay without them** after import.
264. **The eight-team career uses the day report's stricter turning-point rule.**
265. **The player of the match is whoever has the most points for the game,** from either side ("the player of the match is the highest points for the game"). The rule stays as it is.
266. **The five-day captain stops treating left-arm spinners as new-ball bowlers.** This changes results.
267. **The computer's run chases get the measured fix, alongside task 6.**
268. **Player abilities: the names first, match ratings later.**
269. **Julian Penwright and Sam Forbes go in.** The owner says Julian "begged to be in it". Hobart and Brisbane in the three-tier career; Clarence and Valley in the eight-club game. Both are 24 and right-handed, rated up to 95, and only those two may go above the normal limits.
270. **The eight clubs are Clarence, Glenorchy, Devonport, North Hobart, Valley, South Brisbane, Wynnum Manly and Norths.** The answer, "Drop Toombul forNorths, and Kingsborough for Devonport", is read as Norths in place of Toombul and Devonport in place of Kingborough.
271. **First-grade players have altered real names, adults only.**
272. **The new names are a tick box, on by default, for new careers only,** with new save versions. Saved single matches and tournaments show the new names too.
273. **The IPL list is approved as drafted,** with altered real names for the ACT players. The young batter the session proposed to replace stays in ("no").
274. **Internationals: eight nations on the May 2026 ranking,** with their own points carried forward and invented players filling short squads. One new save version, new careers only.
275. **Selection for internationals: one junior place, recent form counts a little, and the ranking sets the second window's fixtures.** Junior growth is measured before it is changed.
276. **Graphics start with crests and kits, then the match view.** Images are made with code, not bought, and are to be "spectacular".

## Sixty-first answer, 26 December: seventeen numbered questions

The owner answered yes to 1, 2, 4 to 14, 16 and 17; "Close as they do in real life" to 3; and no to 15. Every merge below waits until all its checks pass.

277. **The new look of the graphics overhaul is approved.**
278. **The crests and kits are approved,** with the Queensland and men's Hobart crests redrawn.
279. **Clubs with altered real names wear colours close to the real clubs',** in the game's own patterns.
280. **Crests and kits (pull request 387):** the stand-in crest fix is pushed, the size limits are raised, including the title's first download, and it merges.
281. **The graphics overhaul is pushed as a draft pull request,** its size limits are raised, including the title's first download, and it merges after 387.
282. **Turning points and left-arm spinners (386):** two size limits are raised and it merges.
283. **The T20 computer captain that chases better (389) merges.** It then goes into the eight-team career for new seasons only, with new linked version numbers, and into three-tier internationals. A new version of the captain the player faces is built so it chases better too. Being bowled out in about one chase in four is accepted.
284. **One-day orders (380) keep the full set;** seven size limits are raised and it merges.
285. **Sam Forbes's bowling ratings come down to the high 80s and are measured again. Julian Penwright starts on a three-season contract.**
286. **The 17-year-old in the second-tier list stays** (the answer to replacing them was no).
287. **The new names (388):** the size limits are raised and it merges once item 285 is done.
288. **Faster browser checks (390):** the test fix is pushed and it merges.
289. **Four more star players are added:** an opening batter, a middle-order batter, an off-spinner and an express fast bowler.

## Twelve answers on the ten requests, and two on the speed trial, 26 December 2026

The questions follow the owner's ten requests, kept in full with these answers in [the requests record](../pavilion/step13/OWNER_REQUESTS_2026-12-26.md).

290. **Bowling speed and stamina count in play.** A new T20 match version with new save versions: single matches first, then careers. Old matches stay as they are.
291. **Medium pacers bowl 122 to 135 km/h.** Fast bowlers bowl 135 to 145.
292. **About 1 fast bowler in 8 is express and about 1 in 32 can pass 160.** Lachlan Stuart is one of those.
293. **Above 160, misses and edges are about 1.5 times as likely,** and the bowler is spent after two overs.
294. **The Hall of Fame starts with T20,** scored out of 1,000, with no new save version.
295. **It then gets a new save version,** to cover one-day and five-day cricket and to outlive deleted saves.
296. **The all-time greats use their real names.** The recommendation was altered names. The question also proposed players who have died only; the answer did not change that, so it stands unless the owner says otherwise.
297. **The greats may be rated up to 95.**
298. **Unusual moments have real consequences.** The recommendation was for show only at first. The question said T20 and one-day matches need a new match version for this.
299. **One unusual moment every 23 matches and, separately, one streaker every 27.**
300. **One-player careers and matches against the greats wait** until after the January playtest and the release.
301. **One-player careers may have their own new save version.**
302. **A bowler who can pass 160 should be worth picking.** The first trial found no benefit, because being spent after two overs cost as much as the speed gained. A version that leaves an average bowler about half their stamina after two overs is tried. It loosens item 293 for the trial only; the owner sees the results before anything is built.
303. **Three changes the speed trial needed are approved:** overs at 160 leave tiredness that lasts the match, bowling flat out tires every fast bowler more, and extra speed or effort no longer gives away more fours and sixes.

## Five answers, 26 December 2026

The answer in full:

> 1. yes 2 yes. 3 no. any great from the beginning of cricket up to 1990. 4. His name is now Don Bradsmen 5.Yes.

304. **The documents pull request (391) merges.**
305. **Player information (393):** its size limits are raised, the title screen's first download to 2,111,700 bytes included, and it merges once every check passes.
306. **The all-time greats are any great player from the beginning of cricket up to 1990,** living players included. The recommendation was players who have died only.
307. **Don Bradman appears as "Don Bradsmen".** The other greats keep their real names (item 296).
308. **The five cricket fans for the early January playtest are found.** The date is still to come.

**The owner's answers on namesakes, three more players and the playtest date (26 December 2026).** His words: "1 ok, 2 just modify them slightly 3. Yes 4. JAN 2".

309. **Players who are clearly namesakes play like them** (request 13): role, hands, bowling type, batting position and standing. One new world version, for new careers only, shared with item 311. Building starts once the owner has seen the plan.
310. **The 93 names that appear twice,** once for a Big Bash club and once for a state side, are changed slightly. Both are read as the same kind of player at the strength of their competition, with small differences between them.
311. **Andrew Yoland, Richard Atkins and Mark Bryn are built** (request 12): Yoland bats at six or seven and is very hard to get out, Atkins has the best catching rating in the game and little else, Bryn keeps wicket and bats in the middle order. They appear at different clubs in each new career, and in quick matches.
312. **The playtest is on 2 January 2027.**

**The owner's answers on the playtest version (26 December 2026).** His words: "1. no. 2. Yes".

313. **The lead engineer's proposal to stop additions on 30 December, and to leave namesake abilities, the three new players and bowling speeds out of the playtest version, is declined.** The three are to be built for the playtest. Every check still has to pass, and the owner still sees the namesake plan and the second pace trial's results before those are built (items 302 and 309).
314. **Size limits may be raised, the title screen's first download included, for the commentary, the filmed-style scenes and the computer captain,** and each merges once every check passes. The owner sees the scenes and the 40 cheekiest commentary lines before those two merge.

**The owner's answers on the namesake plan (26 December 2026).** His words: "1. 2 no 3. Yes 4. No".

315. **The build goes ahead under item 309.** The first question, whether to build the plan as described, was left blank. Item 309 had already approved the build once the owner had seen the plan, and he has now seen it.
316. **The two players under 18 keep their names** (item 286 stands). Replacing both was recommended. They keep today's invented abilities and get no likeness to a real child.
317. **Andrew Yoland, Richard Atkins and Mark Bryn are 24 and right-handed** when a career starts.
318. **The owner did not accept leaving this work out of the playtest version if it fails its balance checks close to 2 January.** The question also offered moving the date, so his answer does not settle which he wants. It is put to him again only if it comes to that. No check is lowered.

**The owner's answers on ball choice, commentary and abandoning a career (26 December 2026).** His words: "1. yes 2 yes a modest edge 3 do them together swam to catch up 4 they are fine 5 yes".

319. **The balls for each type of bowler are approved,** with the three answers "picked it", "played it as it came" and "fooled" (request 15).
320. **Calling every ball well gives a modest edge:** up to 5 more wins in 100 matches.
321. **Bowling speed and ball choice are released together,** in one new T20 match version, and work on them is sped up. The parts that do not depend on the trial values may be built now. The values, and the release, wait for both trials.
322. **All 40 of the cheekiest commentary lines are approved.**
323. **Size limits may be raised for the abandon career button,** the title screen's first download included, and it merges once every check passes.

**The owner's answers on the new bowling version (26 December 2026).** His words: "1. yes 2. yes 3. yes".

324. **Halen Orinmere may pass 160** in the new T20 match version, so that playtesters can see a ball at that speed in a quick match. Every earlier version is unchanged.
325. **Size limits may be raised for the new bowling version** (`calibrated-t20-05`), the title screen's first download included. It merges once both trials and every check pass and he has seen the results.
326. **Pull request 394 may merge** once its checks pass.

**The owner's answers on the speed trial, the scenes and the namesakes (26 December 2026).** His words: "1 yes 2 yes 3 as is 4 yes, 5 yes".

327. **Halen Orinmere goes into Moonstone Bay's suggested side** in the new T20 match version, in place of its weakest specialist bowler.
328. **The speed and stamina values of the second trial are accepted** (every mark passed; a 160 bowler wins their side 2.1 more matches in 100, 1.2 to 3.0).
329. **The 160 bowler's wickets stay as they are** until playtesters have tried them.
330. **The filmed scenes are accepted as they look,** after he saw the pictures and film. Pull request 395 merges once every check passes.
331. **Size limits may be raised for the namesakes and the three new players,** the title screen's first download included, and they merge once every check passes. He sees the balance results first.

**The owner's answers on the slow season test and pull request 398 (26 December 2026).** The words were: "Yes yes".

332. **The season lifecycle test may take 300 seconds instead of 210** (`tests/ui/player-lifecycle-stage3.spec.ts:15`). Everything it checks is unchanged.
333. **Pull request 398 merges once every check passes.** It holds the phone bowler list, the keyboard after a skipped scene and the missing filmed replays.

**The owner's answers on the namesakes without a birth date and this record (27 December 2026).** The words were: "yes to both, rerun the balance test and merge the docs".

334. **The 39 namesakes with no birth date in the research keep their names but get no likeness** until a birth date turns up, because it is not confirmed that they are adults. The balance test is run again on the changed list.
335. **The pull request that adds items 324 to 335 to this record merges** once its checks pass.

**The owner's answers on the captain, the playtest and the umpires (27 December 2026).** The words were: "1 Yes 2 all windows 3 give a short test script for them 4 4. Decide for own team, computer for the opposition."

336. **The smarter computer captain is tested for three-tier matches too,** both those the player plays and those the computer plays alone, after the playtest version is ready. The owner sees the results before anything changes.
337. **All five playtesters have Windows PCs.**
338. **The playtesters get a short test script:** [JANUARY_2027_PLAYER_SCRIPT.md](../pavilion/playtests/JANUARY_2027_PLAYER_SCRIPT.md).
339. **Umpire reviews (request 16, for later):** the player decides for their own side and the computer decides for the opposition.

**The owner's answer on the 39 namesakes without a birth date (27 December 2026).** The words were: "yes, let their ratings move with the club".

340. **The T20 ratings of the 39 namesakes in item 334 may move when their club is levelled,** like everyone else's. Their names, roles, batting and bowling hands and bowling types stay as they are. The two under-18 players do not change, and all 14 balance marks stay the same.

**The owner's answers on the captain test, the playtest and what comes next (27 December 2026).** The numbered questions were answered: "1. Yes, 2 yes 3.yes, 4 yes 5 yes 6 no 7 in your order 8 ticked off by my lawyers".

341. **The captain test merges** ([TIERED_CAPTAIN_TEST](../pavilion/step13/TIERED_CAPTAIN_TEST.md), pull request 406).
342. **The newer captain V8 goes into the three-tier matches the player plays,** new matches only. The owner is asked again before it merges.
343. **The matches the computer plays alone are tested over several full seasons** before anything is decided about them. They keep fixture captain V2 until then.
344. **Why tier 2 is barely stronger than tier 3 is looked into after the playtest.** Options come to the owner before any change.
345. **The owner tries the playtest build on their own Windows PC by 31 December.**
346. **New work does not wait for the playtest's fixes.** Building goes on while the problems playtesters find are fixed.
347. **The next features, in order:** all-time greats, the Hall of Fame, unusual moments, then umpires with reviews and personalities.
348. **Altered player names:** the owner reports that their lawyers have cleared them. The advice itself has not been seen by whoever builds the game, and its scope is not recorded here.

**The owner's answers on the captain, the greats and the playtest build (28 December 2026).** The words were: "yes, merge 407 once its checks pass", "give me the windows zip when 407 merges", "yes to all three, merge 408 and 409", then, to three numbered questions, "1. yes 2. yes 3. yes".

349. **Captain V8 plays the three-tier matches the player plays** (pull request 407, merged). The Windows zip was made from that commit, af9eb66.
350. **The offline copy fix and the captain's full-season results merge** (pull requests 408 and 409, merged).
351. **The newer captain V3 goes into the three-tier matches the computer plays alone,** new careers only, although it missed one of its seven marks ([TIERED_CAPTAIN_SEASONS](../pavilion/step13/TIERED_CAPTAIN_SEASONS.md)). The owner is asked again before it merges.
352. **One new save version is added for it** (world state V26), used only by new careers. No career is upgraded to it.
353. **The all-time greats' real names:** the owner reports that their lawyers have cleared them, including players still living and "Don Bradsmen". The advice itself has not been seen by whoever builds the game.
354. **The zip from af9eb66 is the 2 January playtest build,** once the owner has tried it on their own PC (item 345).

**The owner's second answer that day.** The words were: "yes to all three, merge 410, 411 and 412", to three numbered questions. Each merges only once every check passes.

355. **The newer captain merges** (pull request 411), with five compressed limits raised to the measured size rounded up to the next 100 bytes: `tiered-base.js`, `tiered-career.worker.js`, and the totals for scripts, workers and offline storage.
356. **The phone fix merges** (pull request 410), with its correction to the keyboard match test.
357. **"Play the greats" merges** (pull request 412), with its limits raised the same way: the title screen's first load, `main.js`, the offline file list, first limits for its three new files, and the totals for scripts, styles, other files and offline storage. The shared totals are measured again on top of pull request 411.

## Answer, 28 December, later: two test limits, and pull request 413

Two numbered questions: may two slow tests have more time in pull request 413 (the keyboard match test from three minutes to five, the eight-team season test from four minutes to six), and may six size limits rise for pull request 413, the career button fix, which then merges once every check passes. The owner answered: "yes to both, raise the limits and merge 413".

358. **Two test limits rise** (pull request 413): the keyboard match test from 180 to 300 seconds, the eight-team season test (`squad-economy-stage4`) from 240 to 360. What they check is unchanged.
359. **The career button fix merges** (pull request 413), with six limits raised: the title screen's first load to 2,144,700 bytes; compressed scripts to 895,400; styles to 200,000 and 43,100 compressed; offline storage to 8,745,000 and 2,492,500 compressed.
360. **The blank page fix merges** (pull request 414), with four limits raised: the title screen's first load to 2,145,200 bytes; `main.js` compressed to 358,800; scripts to 3,053,800; offline storage to 8,745,400.
361. **The Hall of Fame merges after 414** (pull request 415), eight-team career first. Limits raised: scripts to 3,070,000 bytes and 901,400 compressed; styles to 204,800 and 44,600; offline storage to 8,766,400 and 2,500,000; the offline file list to 1,600 compressed; 56 script, 12 style and 94 offline files; and first limits for the new page's own two files.

## Answer, 28 December, evening: the commentators' voices

Four numbered questions: which of three pairs of voices, whether the voices may add about 11 MB, whether to build them next ahead of the unusual moments and the umpires, and which build the playtesters get. The answer in full: "1 c, 2yes, 3 both 4, b".

362. **Dot and Barney speak with voices C:** `bf_alice` for Dot and `bm_lewis` for Barney, from the Kokoro voice model.
363. **The voices may add about 11 MB,** more than doubling what the game stores for offline play. The exact limits still come to the owner before the merge.
364. **The voices and the unusual moments are built at the same time.** "Both" is read this way, with the umpires after them; the owner was told of the reading.
365. **The playtesters get the build made after 414 and 415 merge,** in place of `af9eb66` (item 354), once the owner has tried it on their own Windows PC by 31 December.

## Answer, 28 December, night: the fix, the voices, and what unusual moments do

Nine numbered questions. The answer in full: "1. Yes, 2. yes 3. yes, 4. yes but change to a Wombat and  Kangaroo, 5. yes, 6. yes, 7. yes, 8. no, 9. no charge on at max speed".

366. **The highlights fix merges** (pull request 418) once every check passes, and a new Windows zip is made from it for the 2 January playtest, in place of the one from 7be04fd.
367. **The voices and the unusual moments merge after it** (pull request 417, which brings in 416), with these limits raised, in bytes: `main.js` to 359,300 compressed; `CommentaryPanel.js` to 10,400 and 4,300 compressed; `lively-talk.js` to 147,700 and 52,600; the offline file list to 4,800 and 1,700; `sw.js` to 6,200 and 2,500; scripts to 3,171,600 and 938,900 in 61 files; other files to 10,767,200 and 9,575,900 in 16 files; offline storage to 18,330,500 and 11,984,100 in 108 files; and first limits for the new files. The title screen's first load does not change.
368. **Three kinds of consequence are enough:** rest, a damp ball and overs lost, with a scuffed pitch for the lost driver. A chase that loses overs has its target reworked by the game's rain table. A five-day match may lose up to 30 minutes, never on the last day.
369. **The two animals and the proposal stay harmless,** and the hedgehog becomes a wombat and the squirrel a kangaroo.
370. **A consequence still happens with filmed scenes turned off,** with a line of commentary. Matches between two computer clubs have no moments.
371. **The consequences are built now,** not after the January release. They come in new match versions; older matches do not change.

## Answer, 29 December: umpires and reviews

Eight numbered questions from [the umpires design](../pavilion/step13/UMPIRES_AND_REVIEWS_DESIGN.md), section 7. The answer in full: "yes to all umpire questions, overturn once every two matches". "Yes to all" is read as the recommended choice for question 6, which had three choices; the owner was told of the reading.

372. **The TV review goes first into the "Rain and player reviews" matches,** where it changes no result.
373. **A review overturns the umpire about once in two T20 matches.** This is for the new match version; the review matches of today keep their own rate, about one in five.
374. **Ordinary new T20 matches then get umpires who can be wrong,** in a separate match version after the unusual moments. Older matches do not change.
375. **Some umpires are better than others,** with a form card to read before the match.
376. **If nobody reviews a wrong decision, the TV shows it afterwards,** in the new version.
377. **When several overs are played at once, the game stops to ask about a review only when the player's own side feels sure.**
378. **The ten umpires are right,** names and quirks included.
379. **Careers get reviews from the start of a new season,** once single matches pass their checks. The new save version still comes to the owner before it merges.
380. **A one-day match loses one over to burnt toast or failed lights, not three** (29 December 2026). Three overs and two overs both missed the fairness mark, and one over passed ([the measurements](../pavilion/step13/MOMENT_CONSEQUENCES_ODI.md)).
381. **Pull request 419 (umpires and TV review): its named size limits are raised, and it merges** once every check passes.
382. **Pull request 420 (unusual moments that count): its named size limits are raised, and it merges after 419** once every check passes.
383. **Pull request 421 (the reset test names the request that goes unanswered) merges** once every check passes (29 December 2026).
384. **Umpires turn down about one in six clear leg befores before any review,** as measured in [the V6 result](../pavilion/step13/T20_V6_PASS_MARKS.md) (29 December 2026). The question was numbered 1 and the answer was "1", which is read as yes; the owner was told of the reading.
385. **Pull request 422 (umpires who can be wrong, and player reviews): its named size limits are raised, and it merges** once every check passes (answered 30 December 2026, UTC). The limits are the ones listed in the pull request.

**The owner's answers on the playtest build and the test groups (30 December 2026, UTC).** The words: "1 no keep newest 2 yes".

386. **The 2 January playtest uses the newest build, `6fc44ba`,** not the older `ea15d3e`. It adds spoken commentary, TV reviews, unusual moments that count, and umpires who can be wrong. It has passed GitHub's full checks, but it is NOT RUN on a real Windows PC.
387. **Pull request 423 (unit tests in five parts instead of four) merges.** Every check had passed.

**The owner's answers on pull request 425 and on what comes next (30 December 2026, UTC).** The words on 425: "yes, merge 425 once its checks pass". Three numbered questions followed, and the words were: "1 no, 2 yes 3 yes".

388. **Pull request 425 (the recovery test plays through a review) merges** once every check passes.
389. **New features do not wait for the playtest.** The question asked whether to hold them until after 2 January and only fix faults and prepare careers. This confirms item 346.
390. **Careers get the new bowling, unusual moments and umpire reviews together, in one new save version, for new careers only.** This narrows item 379, which said careers get reviews from the start of a new season: a career already under way does not change. The owner still approves the save version before it merges. The plan is [ADR 054](ADR-054-CAREERS-ON-T20-05.md).
391. **Pull request 426 (the random-match tests answer reviews) merges** once every check passes.

**The owner's answers on careers (30 December 2026, UTC).** The four questions of [ADR 054](ADR-054-CAREERS-ON-T20-05.md). The words: "1. As yoy recommends.  2 yes 3. Yes 4. As yoy recomend".

392. **The player's own matches use the new engine first, if marks C1 and C2 of ADR 054 pass.** If either fails, the computer captain is built first and every match moves together.
393. **A new model version, whose only change is that named speeds belong to one world.** It makes Lachlan Stuart express in careers.
394. **Tiredness between matches stays by balls bowled,** as in careers today.
395. **When a moment shortens a chase, the side that batted first is credited with the new target less one, over the shorter overs,** for net run rate.

**The owner's answers on one-day umpires and careers (30 December 2026, UTC).** Six numbered questions. The words: "1 yes 2 yes 3 yes 4 yes to all 5 yes 6 yes".

396. **A review changes a decision about once in every one-day match,** as built and measured (0.97).
397. **One-day leg before replays may show the ball going nearly straight on for now.**
398. **New careers may score about 7% fewer runs, with more sides bowled out.** The question gave the measured figures: 6 to 7% fewer runs, and sides batting second bowled out in 26 to 30% of matches, against 21 to 22% today.
399. **Pull request 427 (one-day umpires): four size limits are raised, for this pull request only.** `assets/review-runtime.js` raw 24,900 to 39,500 and gzip 10,300 to 12,000; `total:script` raw 3,259,300 to 3,272,800 and gzip 982,300 to 983,700.
400. **Pull request 427 merges** once every check passes, so new one-day matches use these umpires.
401. **New careers keep the computer captain they have (V3) and add answers to umpire reviews.** The newer captain, V4, was measured and won no more often.

**The owner's answers on save size, tired players and pull request 428 (31 December 2026, UTC).** Three numbered questions; the words: "1 yes, 2 yes, 3, yes 4, keep building until told to stop. keep going".

402. **New careers may have larger save files.** Mark W6 of ADR 054 measured 1.48 times today's size against a limit of 1.25. It stays recorded as failed; the owner accepts the size.
403. **Computer clubs rest tired players in new careers.** The question asked whether they should, and recommended leaving it until after the January playtest. "Yes" is read as yes, they should; the owner was told of the reading. It is built as a separate step, measured against marks registered first, and does not merge without the owner's word.
404. **Pull request 428 (every reset test names the unanswered request) merges** once every check passes.
405. **Building goes on until the owner says stop.** This does not change what needs the owner's word: merges, size limits, and the new save version.
407. **Tiredness counts in new three-tier careers, and computer clubs rest tired players.** The owner's words: "yes, make tiredness count and have clubs rest players." A bowler with too much recent work starts a match short of stamina, at every club, the player's included. It goes into the career version not yet merged (V27), so older careers stay as they are. It changes results, so its marks are registered before the code and scoring is measured again. This settles item 403 and section 5 of [REST_TIRED_PLAYERS](../pavilion/step13/REST_TIRED_PLAYERS.md). Merging still needs the owner's word. Item 406 is recorded on the branch `feature/player-scores`.

**The owner's answer on the commentators' recordings (31 December 2026, UTC),** passed on by the coordinating session after a listening sample at 22, 16 and 12 kbit/s. Items 402 to 408 are not recorded on this branch.

409. **The commentators' recordings are packed at 16 kbit/s.** The lines recorded before owner request 19 stay stored for offline play, and the new ones are fetched when wanted ([how](../pavilion/step13/SPOKEN_COMMENTARY.md)).

**The owner's answers on the sound, the Hall of Fame, the playtest build and the badge (31 December 2026, UTC).** Five numbered questions. The words: "1. 16k, 2 yes, 3 yes, 4 yes, 5 yes". Items 402 to 405 are recorded on `feature/careers-new-cricket`, 406 on `feature/player-scores`, 407 on `feature/careers-rest-tired`, and 408 and 409 (the sound at 16 kbit/s) on `feature/commentary-variety`.

410. **The three-tier Hall of Fame ratings are accepted as measured.** Marks F1, F4 and S2 stay recorded as FAILED; neither the marks nor the ratings change.
411. **The Hall's tier adjustments are measured again for the new career version** (V27, model `calibrated-t20-06`, with tiredness) once it is ready.
412. **The 2 January playtest build is `6fc44ba` with only the Hobart badge changed.** This replaces the build named in item 386. Nothing else merged since then goes into it.
413. **Pull request 429 (the Hobart badge) merges** once every check passes.

**The owner's answers on scouted scores and the five-day mark (31 December 2026, UTC).** The words: "yes to both, show the best guess and accept the miss". Item 409 is recorded on `feature/commentary-variety`, and items 410 to 413 on `feature/hall-of-fame-three-tier`.

414. **A player known only through scouting shows a best guess with its range,** such as "about 62, could be 20 to 96". It uses only what the scouts know. The club's own players stay exact.
415. **The one-point miss on the spread of five-day scores is accepted** (25 against a mark of 26, [the measurements](../pavilion/step13/PLAYER_SCORES_AND_SELECTION.md), mark S10). The mark stays recorded as FAILED; neither the mark nor the formula changes.

**The owner's answer on the remaining tiredness tests and pull request 430 (31 December 2026, UTC).** The words: "run the remaining tiredness tests, and merge 430 once checks pass". Items 409 to 415 are logged on other branches: 409 on `feature/commentary-variety`, 410 to 413 on `feature/hall-of-fame-three-tier`, 414 and 415 on `feature/player-scores`.

416. **The remaining tiredness marks are run, with the rule and the marks unchanged. The owner then decides.** Mark T5 stays recorded as FAILED ([REST_TIRED_PLAYERS.md](../pavilion/step13/REST_TIRED_PLAYERS.md), A7).
417. **Pull request 430 (browser tests that did not expect umpire reviews) merges** once every check passes.

**The owner's answers on the commentary limits and the training plan (31 December 2026, UTC).** The words were "yes to all", to three numbered questions. Items 410 to 413 are on `feature/hall-of-fame-three-tier`, 414 and 415 on `feature/player-scores`, 416 and 417 on `feature/careers-rest-tired`.

418. **Pull request 431 (commentary that does not repeat itself): the size limits are raised as listed to the owner, for this pull request only, and it merges** once every check passes. `CommentaryPanel.js` 16,400 raw and 6,500 gzip; `lively-talk.js` 413,700 and 144,500; `index.json` (the recordings' index) 138,700 and 65,900; `voices-1.bin` 1,248,000; `voices-4.bin` 1,245,500; 20 new packs, `voices-more-0.bin` to `voices-more-19.bin`, up to 1,249,600 each; all scripts 3,538,500 and 1,075,400; all other files 33,417,000 and 32,168,400, 34 files. The limits for `voices-6.bin` and `voices-7.bin` go, as the files no longer exist.
419. **More lines about the play are written and recorded afterwards, as a separate job,** so that repeats start later than the twelfth T20 match ([the 30-match figures](../pavilion/step13/COMMENTARY_VARIETY.md)).
420. **The "Freshen up" training plan is removed from the eight-team career.** It is the same plan as "Balanced". No save changes.

**The owner's answer on resting tired players (31 December 2026, UTC).** The question: "Shall I keep tiredness but stop computer clubs resting players for it?" The words: "1 yes and no". They are read as: yes, keep tiredness; no resting by clubs. The owner was told of the reading. Numbers between 417 and 422 are not on this branch.

422. **Tiredness stays in new three-tier careers, and no computer-picked side rests anybody for it.** This replaces the half of item 407 about clubs resting players, and item 403. Computer clubs, national sides and the player's suggested or automatic eleven are picked as if nobody were tired. A tired player still starts the match short of stamina, and the player still sees who is tired when picking a side. The marks that still apply are run again on the changed rule ([REST_TIRED_PLAYERS.md](../pavilion/step13/REST_TIRED_PLAYERS.md), A8).

**The owner's answer on the thirteen named cricketers (31 December 2026, UTC),** as passed on by the lead. Items 421, 422 and 424 are logged on other branches.

423. **The thirteen cricketers of request 20 keep the lead's casting:** the roles, the five freak abilities and the quirks, as listed in [section 15 of the likeness design](../pavilion/step13/PLAYER_LIKENESS_DESIGN.md#15-the-thirteen-named-cricketers).

**The owner's answers and the new name (31 December 2026).** The words, in full: "1 yes and no 2 yes, 3 yep, 4 yes.  Now a big Change than is cosmetic but important, The is changing its name to Lord Penwright Cricket 2027. With this you will need to do some planning and do the necessary edits throughout the game." Items 422 and 423 are recorded on other branches.

421. **Pull request 433 (the Windows test fix) merges** once every check passes ("4 yes").
424. **The game is called Lord Penwright Cricket 2027.** It was Lord Cricket XXVI. The owner's words: "Now a big Change than is cosmetic but important, The is changing its name to Lord Penwright Cricket 2027. With this you will need to do some planning and do the necessary edits throughout the game." Everything a player reads changes; everything a save depends on keeps its old name ([the plan and the full list](../pavilion/step13/RENAME_LORD_PENWRIGHT.md)). The repository's own name is the owner's to change.

**The owner's answers (1 January 2027, UTC).** The words, in full, to a numbered list: "1 yes. 2 yes, 3 yes, 4 yes, 5 ? 6 yes, 7 Yes, 8 Yes, 9 yes ." Question 5 had already been answered through the owner's other session. A new request followed, request 22. Items 410 to 413, 416, 417, 422 and 423 are recorded on other branches until those merge.

425. **The playtest on 2 January 2027 uses the tested build `dffb4b5`,** under the old name.
426. **Tiredness between matches stays as measured,** and its two misses are accepted: league scoring 3.4% below older careers against a mark of 4 to 9%, and internationals 5.7% above against a limit of 5%. Both marks stay recorded as FAILED.
427. **The new save version for three-tier careers (world state V27) is approved,** for new careers only.
428. **The size limits are raised as listed to the owner** for pull requests 432, 434, 436 and 437, measured on all of them joined. Each pull request takes only the limits its own build needs, and none may go above the list.
429. **The new name's look and the four pronunciations** (Regenald, Baley, Parnham, Pahiry) **are approved.**
430. **Pull requests 435, 432, 436, 434, 437 and 438 merge,** one at a time, each once every check passes.
431. **The three Hall of Fame misses for new careers (F1, F3 and S2) are accepted.** They stay recorded as FAILED.

**More answers and two new requests (1 January 2027, UTC).** Requests 23 and 24 are in [the owner's requests](../pavilion/step13/OWNER_REQUESTS_2026-12-26.md).

432. **The game's audience is adults, 18 and over,** and the humour is tuned to that (request 23). Language goes as far as "shit", "arse", "piss" and "bollocks" ("1. b"), and no further. The owner also says the game is "a deep simulation, a fun game, with a few side laughs for those in the know", so the cricket leads. Nothing of the kind is ever said about a player under 18.
433. **The Brighton Dads and Lads replace "Austrailia A XI" in new three-tier careers** (request 22). The owner says the two Penwrights have agreed to the jokes about them, and that the permission covers the other men by name ("2 yes and yes"). Only adults are used. Two more size limits are approved for it: the new names file, 143,700 raw and 13,800 gzip, and `kit.js`, 18,500 and 7,900.
434. **There is one Julian Penwright, and he plays for Brighton** ("move Julian to Brighton"). The star keeper moves from Hobart, in new careers only, and the balance is measured again.
435. **The game is called Lord Penwright KC Cricket 2027** (request 24), which replaces item 424's name. Pull request 439 merges once every check passes.
436. **The playtest moves a week, to 9 January 2027,** and uses the newest version under the new name. This replaces item 425.
437. **Building new features goes on** before and during the playtest.

**The owner's answers on Brighton and the adult lines (1 January 2027, UTC).** The words: "Yes to all", to six numbered questions.

438. **The Brighton voices are right,** judged from a ten-line sample. This is not the full listening review, which stays open.
439. **The size limits are raised for the Brighton and adult lines:** about 26 KB of text and code over the approved list, about 1.1 MB of Brighton recordings and a similar amount for the adult lines.
440. **The 60 adult exchanges are recorded.**
441. **Seven tame older lines are replaced or cut,** one of them with "Bloody hell!". They change only while the setting "Adult humour" is on. One is worded differently from the list the owner saw: the line for three wickets in a row spoke to the bowler, who may be under 18, so it is now about the commentator.
442. **Brighton and the adult tuning merge,** each once every check passes.
443. **The Brighton balance is accepted as measured** ([the figures](../pavilion/step13/BRIGHTON_DADS_AND_LADS.md)). Tier 2's lead over tier 3 falls by 2.95 points against a limit of 3, and the range measured (2.39 to 3.51) crosses it. Item 344 still looks at that gap after the playtest.
444. **"Bugger" is recorded again in Barney's two shouted lines,** because the voice lost its middle after a shout ("try it again"). The owner heard five tries and left the choice to us ("you pick, and leave Dot and Horrie alone", 2 January 2027). Try One is used for "Nothing! Bugger all!" and "Three in a row! Bugger me!". Dot's and Horrie's recordings stay as they are.

## Real nations (1 January 2027)

445. **Real nations go in the 9 January playtest.** The owner said no to leaving them out.
446. **The 22 stars, guests and named cricketers are shared among the eight nations** ("yes, share the 22 cricketers among the countries"). Until now all 22 counted as Australian, and Australia won 99.8% of its matches. Who plays for whom is in [the real nations page](../pavilion/step13/REAL_NATIONS.md).
447. **The size limits rise for real nations, and it merges once every check passes** ("yes, raise the limits and merge once every check passes", 2 January 2027). The new data file and code add about 42 KB, about 14 KB compressed. Pull request 440, which this work is built on, merges first.
448. **The fix for long club names over the last six balls merges, and its zip goes out for the 9 January playtest** ("yes, merge 442 once its checks pass and send the zip", 2 January 2027). Merged as `b28f800`; the zip sent was built from `0f335b9`, which holds the same files.
449. **The Windows browser tests run in four parts each** ("Yes", 2 January 2027, to merging 443 once its checks passed). Merged as `0312b1e`; main's full checks then passed in 63 minutes (run 53290015781).

## Still with the owner

- Approval of the design as a whole, through its pull request ([ADR 050](ADR-050-MULTI-TIER-WORLD-AND-INTERNATIONALS.md), Proposed), and the later revisit of N6 with the stage 5 20-season soak's measurements (item 27). Cash use was decided in the eleventh answer (items 51 and 52); no cash ceiling (item 81).
- Unchanged from earlier records: the Stage 16 playtest, measurements on the owner's PC and the screen-reader walkthrough; repository settings.
