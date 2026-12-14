# Plan step 6: the 20-season cash rerun with the auction (owner items 52, 75, 80 and 68)

Branch `step6/cash-rerun`, from `main` at `5123516` (the auction room, pull request #292, merged on top of stage 7A). Measurement only: no game code, rule, constant, budget or test changed. The script is [`scripts/step6/stage6-cash-rerun.ts`](../../../scripts/step6/stage6-cash-rerun.ts); the aggregates are in [`stage6-cash-rerun-summary.json`](stage6-cash-rerun-summary.json). Inputs: items 45, 49 to 55, 63, 68 and 72 to 80 of [OWNER_DECISIONS_2026-12-07.md](../../decisions/OWNER_DECISIONS_2026-12-07.md); the rules in [STAGE6_AUCTION_ROOM.md](STAGE6_AUCTION_ROOM.md); the baseline in [STAGE5D_PROOF_RERUN.md](../step5/STAGE5D_PROOF_RERUN.md) (the 20-season run behind item 45) and the V12 import figures in [STAGE7A_SCOUTED_ESTIMATES.md](../step7/STAGE7A_SCOUTED_ESTIMATES.md).

## Headline

1. **Item 52, cash.** With the auction, the computer-run clubs' cash no longer accumulates. Their total rises to about 18,000k to 22,000k by season 3 and then stays in that band to season 20 (18,682k and 21,267k after season 20 on the two seeds), against 200,473k for all clubs after season 20 in the stage 5D run without the auction. About 40% to 43% of the 21,000k paid in each season goes back out as signing fees, about 44% to 45% as wage top-ups and about 5% as scouting fees. The one balance that still only grows is the managed club's, which on this player-free path never buys: 18,525k and 18,291k after season 20, rising about 800k to 960k a season. On this evidence a cash ceiling is not needed for computer-run clubs. It would only bind a club that does not use the auction. The decision is the owner's.
2. **Item 75, bidding.** Nothing looks broken. Every auction sold lots: 45 to 92 of 80 to 127 lots. 22 or 23 of the 23 computer clubs bought each time, and no club ever took more than 14 lots or 39% of the fees. Every squad ended at 18 to 20 players with a keeper and at least six bowling-capable players. Three things stand out:
   - About two thirds of the signings cost 0k.
   - About 10 of the 23 computer clubs start each auction at or below their reserve, so they can only take players at 0k.
   - Clubs stop buying at the target of 20.

   Rich clubs end up only slightly stronger. The top quarter by cash averages a top-eleven rating 0.5 to 0.9 points above the other clubs. Fees show no link to strength gained (Spearman +0.05 and +0.09). Titles show at most a mild link (section 4).
3. **Items 80 and 68, import memory.** The season 21 export (export V13 of world state V12, 64,273,705 bytes) imports in Chromium at a **peak of 700 and 703 MiB** process-tree PSS against the 768 MiB budget: **PASS**, 65 to 68 MiB to spare. That is 5 to 18 MiB above the earlier V12 figures of 685, 688 and 695 MiB, which came from a different file (69,598,030 bytes).
4. **Determinism.** The whole 20-season run was played twice on the proof seed, once committed to an on-disk store and once in memory. Every season's record matched, every hash and every club and lot figure (20 of 20 seasons). In all 40 auctions on both seeds, replaying the decisions read back from the sealed auction record gave the record's lots exactly and a byte-identical next opening. The season 21 export imported in Node into a fresh store loads with the exported state's hash.

## 1. What was run

- **Career.** A new world state V12 career (`createNewTieredWorldState` with `PERSISTENT_WORLD_STATE_V12_VERSION`) on the 24-club world, managed club `team-12`. It was played for 20 seasons match day by match day (`playTieredWorldToNextMatchDayAsync`) with every match on auto: no user matches, unlike the stage 5D run's user seasons 3, 8, 14 and 20.
- **The player-free auction path.** After each season the set-up is taken once from the rollover (`previewTieredAuction`), as the game does. The auction is then run from that set-up with `runTieredAuction`. The managed club **drops out of every lot it is asked about** (decision `D`, as a clock running out would record), so it never wins a lot. Every other club is computer-run on the accepted numbers (item 75): opening bid 0k, target 20, reserve equal to the next tier's top-up limit, the 40 to 80 rating mapping capped at 1.5, keeper +0.5, sixth bowler +0.25, and the seeded lot order. The season is closed with the recorded decisions. It is then closed a second time from the decisions read back out of the sealed record, and the two openings are compared.
- **Seeds.** `lcxxvi-step5-proof-v1`, the seed of the stage 5B, 5D and 5F 20-season runs and of the item 45 figures. The second seed is `lcxxvi-step6-auction-soak-v1`, the stage 6 soak's seed.
- **Runs.**

  | Run | Seed | Mode | Command | Result |
  | --- | --- | --- | --- | --- |
  | A | proof | persisted: every match day and opening committed to an on-disk store (`scripts/step5/disk-tiered-store.ts`) as the app commits them; season 21 exported (V13, streamed), imported into a fresh store and loaded | `NODE_OPTIONS=--max-old-space-size=6144 node --import tsx scripts/step6/stage6-cash-rerun.ts --work-dir <A> --seasons 20 --seed lcxxvi-step5-proof-v1 --managed team-12 --persist` | exit 0, 0 failures, 3,232 s of play, 07:15 to 08:16 UTC |
  | B | proof | in memory | the same without `--persist`, `--work-dir <B>` | exit 0, 0 failures |
  | C | second | in memory | `... --work-dir <C> --seasons 20 --seed lcxxvi-step6-auction-soak-v1 --managed team-12` | exit 0, 0 failures |
  | Summary | | | `node --import tsx scripts/step6/stage6-cash-rerun.ts --summarise --runs <A>,<B>,<C> --out docs/pavilion/step6/stage6-cash-rerun-summary.json --browser <i1>,<i2>` | exit 0 |
  | Browser import, twice | | Chromium 141, after `npm run build` | `node --import tsx scripts/step5/tiered-proof-browser-import.ts --export <A>/season-21-opening.lcxxvi --season 21 --output <i1>` (and `<i2>`) | exit 0, PASS twice |

- **Checks in every season** (a breach fails the run): no balance below 0; the cash ledger's signing fees equal to the auction record's; every squad 18 to 22 with a keeper and five bowling-capable players; the replay identities above. None failed.
- **Where.** Linux container, 4 CPUs (Intel Xeon 2.10 GHz), 17 GB, Node 22. The three runs went side by side, so the season times include contention.
- **Raw output.** The raw rows (one per season with every club and lot), the stores and the export stay in the scratch directory and are not committed. The summary holds aggregates only.
- **Script versions.** The runs used the script as first written (SHA-256 `583e7f73...`). After the runs, only summary mode changed: compact output, the strength correlations, computer-only rich-club groups and the `--browser` fields. The run mode is unchanged.

## 2. Item 52: does cash still only accumulate?

**No, not for the computer-run clubs.** Summed over the 23 computer-run clubs, cash after each rollover was:

| Seed | After season 1 | After season 3 | Range, seasons 3 to 20 | After season 20 | After season 20, stage 5D (no auction, all 24 clubs) |
| --- | ---: | ---: | --- | ---: | ---: |
| proof | 11,326k | 18,493k | 17,828k to 22,451k | 18,682k | 200,473k |
| second | 10,926k | 19,104k | 17,039k to 23,443k | 21,267k | |

The money, per season, on both seeds:

- **In.** 21,000k: three title bonuses and eight assisting fees, unchanged.
- **Wage top-ups from cash.** About 9,200k to 9,500k on average (183,828k and 189,522k over 20 rollovers), of which tier 1 clubs together took 3,830k and 4,127k a season on average. Wages owed charged to cash were 0 in every season.
- **Signing fees.** About 8,500k to 9,000k on average (179,615k and 170,220k over 20 auctions).
- **Scouting fees.** About 1,000k (19,350k and 20,700k).

The fees each auction were 14% to 33% of the cash the clubs held at it.

The clubs, as they stood after season 20 and over the last ten seasons (linear slope of each balance):

- **Rising (by the slope):** 11 of 24 clubs on the proof seed and 10 on the second, but apart from the managed club the slopes are small, 357k a season at most. The managed club rose 962k and 775k a season over the last ten seasons. It held 18,525k and 18,291k after season 20, half of all cash. The next highest balance was 2,450k and 3,613k.
- **At 0 after the last rollover:** 8 and 6 clubs. Between 4 and 15 clubs were at 0 after each rollover.
- **A typical computer-run club** goes round a cycle. A title or promotion payment raises its balance. The next auction spends a share of it, and the following top-ups spend the rest. For example, `team-20` on the second seed won tier 1 in seasons 14, 15 and 16. At the auctions after those three titles it held 2,875k to 4,175k and spent 1,280k to 1,990k. It ended each of those rollovers on 1,595k to 2,185k.
- **The highest balance.** No computer-run club held more than 5,163k after a rollover (team-24, season 9, proof seed; 3,776k on the second seed) or more than 7,263k at an auction. Every tier maximum above 5,163k in the tables below is the managed club.

**Does a cash ceiling look needed?** Evidence only; the decision is the owner's. For computer-run clubs, no. No computer-run club's balance grows without bound, and none was above 5,163k after any rollover. The only unbounded balance is a club that never buys, here the managed club on a player-free path. [Inference] A human player who bids would also spend, so a ceiling would bind only a player who ignores the auction, or a future computer policy that stops spending. Owner question 1.

The per-season tables (cash, money, auctions) for both seeds are in section 6.

## 3. Item 75: how the bidding numbers behave

Both seeds, 20 auctions each (before seasons 2 to 21). Squads are counted after the auction (before the floor top-up) and in the final squads.

| Measure | Proof seed | Second seed |
| --- | --- | --- |
| Lots per auction (least, mean, most) | 82, 102.0, 127 | 80, 101.7, 121 |
| Sold for a fee | 18, 22.8, 29 | 17, 22.8, 32 |
| Sold at 0k (the opening bid) | 26, 42.2, 65 | 19, 43.4, 66 |
| Unsold (they stay free agents, item 76) | 23, 37.0, 43 | 23, 35.5, 42 |
| Fee of a paid lot, all auctions: 25th percentile, median, 75th, 90th, top | 150k, 300k, 550k, 900k, 1,775k | 100k, 250k, 550k, 900k, 1,460k |
| Computer clubs buying at least one lot | 22 to 23 of 23 | 22 to 23 of 23 |
| Most lots to one club in an auction | 3 to 13 (mean 8.7) | 3 to 14 (mean 9.2) |
| Top spender's share of an auction's fees | 14% to 39% (mean 20%) | 17% to 31% (mean 20%) |
| Computer clubs at or below their reserve at the start (can only take 0k players) | 8 to 14 of 23 (mean 10.4) | 8 to 15 of 23 (mean 10.4) |
| Clubs above the reserve that spent down to it (within 25k) | 3 times in 20 auctions | once |
| Clubs above the reserve that ended below it | never | never |
| Squads after the auction | 16 to 20 players; below 18 three times, no keeper twice, under five bowlers never | 17 to 20; below 18 twice, no keeper never, under five bowlers never |
| Final squads | 18 to 20, at least 1 keeper and 6 bowling-capable players | the same |
| Floor top-ups (generated minimum-wage players), all seasons | 6 (two of them the managed club's) | 2 (both the managed club's) |
| A winner's believed rating less the true rating, mean per auction | +0.1 to +2.5 (mean +1.0) | +0.3 to +2.2 (mean +1.2) |
| Lots the managed club was asked about (it dropped out of all) | 23 to 127 an auction (mean 97.4) | 33 to 121 (mean 98.7) |

How the numbers show up:

- **Target 20.** It binds: no club ever went above 20, so the 22 maximum was never used. A computer-run club typically holds 18 under contract and buys two.
- **Opening bid 0k.** It lets the 8 to 15 clubs at or below their reserve still fill their squads, at 0k. That is why about two thirds of all signings are free.
- **The reserve.** It was never breached by a club that started above it. [Inference] With a weight of up to 2.25 (1.5 + 0.5 + 0.25) the maximum bid could exceed the spendable share, but the cap at the club's cash and the per-place division kept every club above its reserve here.
- **Winner's curse.** The winner's believed rating exceeds the true rating by about one point on average (stage 7A estimates): a club wins the players it overrates.

**Do rich clubs concentrate strength?** Computer-run clubs only; the managed club is left out because it never buys. Means over the 20 auctions:

| Group | Seed | Cash at the auction (mean per club) | Fees per auction (group) | Lots per auction (group) | Squad true rating (mean) | Top eleven true rating (mean) | Signings: true, believed |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| Top quarter by cash (6 clubs) | proof | 3,303k | 7,190k | 12.8 | 63.34 | 66.43 | 61.06, 62.06 |
| The other 17 | proof | 498k | 1,791k | 52.1 | 62.74 | 65.91 | 60.74, 61.77 |
| Top quarter by cash (6 clubs) | second | 3,177k | 7,008k | 13.0 | 63.36 | 66.55 | 60.76, 62.13 |
| The other 17 | second | 493k | 1,503k | 53.1 | 62.48 | 65.69 | 59.99, 61.10 |

The rich clubs pay about 80% of the fees, and their squads are 0.5 to 0.9 rating points better. [Inference] Part of that is cause rather than effect: the cash comes from title bonuses and promotion fees, so the rich clubs were already the good ones.

The direct links are weak:

| Link (Spearman, computer clubs, mean over seasons) | Proof seed | Second seed |
| --- | --- | --- |
| Fees paid against the change in top-eleven rating over the rollover | +0.05 | +0.09 |
| Cash at the auction against next season's finish, tier 1 | +0.05 | -0.23 |
| The same, tier 2 | +0.01 | -0.00 |
| The same, tier 3 | -0.34 | -0.33 |

A negative value means richer clubs finished higher. The tier 3 link (about -0.33 on both seeds) is the clearest.

## 4. Titles

| Tier | Seed | Distinct winners in 20 | Most titles | Champions that were their tier's two richest at the auction before (19 seasons; 4.75 by chance) |
| --- | --- | ---: | --- | ---: |
| 1 | proof | 11 | team-12 (managed, bought nothing) 4, team-22 3 | 6 |
| 2 | proof | 13 | team-12 3 | 7 |
| 3 | proof | 12 | team-17 4, team-21 4 | 9 |
| 1 | second | 9 | team-20 6 (seasons 10, 12, 14, 15, 16, 18), team-05 4 (seasons 3 to 6 in a row), team-10 3 | 7 |
| 2 | second | 16 | team-09, team-10, team-15, team-23 2 each | 2 |
| 3 | second | 15 | team-14 3 | 4 |

Compared with stage 5D (proof seed, no auction):

- **Proof seed.** Tier 1 is no more concentrated: 11 distinct champions against 10, most titles 4 in both. The managed club won 4 tier 1 titles while buying nothing at auction. Its squad stayed at 18, and its top eleven was 0.9 to 1.4 points above the tier mean in seasons 9 to 15.
- **Second seed.** Tier 1 shows the longest runs seen in the 20-season runs: team-05 won four in a row and team-20 won three in a row. [Inference] For team-20 the loop is visible, though not proof of cause. Title, then 3,000k, then the club ranks fourth by cash at the next auction, spends 1,280k to 1,990k, and wins again. Its top eleven was 1.0 to 2.6 points above the tier mean in seasons 10 to 18.
- **Coverage.** Two seeds cannot say how often a dynasty forms (owner question 4).
- **Cash and titles.** Being among a tier's two richest clubs at an auction matched the next champion 6, 7 and 9 times of 19 on the proof seed, and 7, 2 and 4 on the second, against 4.75 by chance: [Inference] a mild link at most.

## 5. Items 80 and 68: the import memory of a season 21 V12 export with auctions

**The export.**

- **Size.** Run A's season 21 opening exported as V13 (`exportPortableCurrentStreamed`, streamed): 64,273,705 bytes, SHA-256 `10f9eb9947c59a4f97393a32dfa383231c03455d2ee027b2ee0deed275b58b59`. Not committed.
- **Node check.** Imported in Node into a fresh on-disk store in 84.7 s; it loads with the exported state's hash (`2d52e9cd693a...`).
- **What is in it.** The opening holds the last auction record, and its cash ledger the fee entries of all 20 auctions. It holds no user matches.
- **The earlier V12 file** was the stage 5F career (world state V10, four user seasons) moved to V11 and exported as V12: 69,598,030 bytes.

**The browser import** (`scripts/step5/tiered-proof-browser-import.ts`, the item 37 method: process-tree PSS from `/proc`, sampled every 200 ms; Chromium 141; built with `npm run build` at `5123516`):

| File | Peak PSS | Peak RSS | Before | After | Peak at | Import time | Verdict |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Season 21, V13 of V12, with auctions (run 1) | 700 MiB | 917 MiB | 356 MiB | 637 MiB | 16.8 s | 60.8 s | PASS |
| The same file (run 2) | 703 MiB | 935 MiB | 359 MiB | 629 MiB | 17.0 s | 60.2 s | PASS |
| Earlier V12 (stage 7A, three runs, a different file) | 685, 688, 695 MiB | | | 588 to 647 MiB | | 62.5 to 78.3 s | PASS |

The peak is 5 to 18 MiB above the earlier V12 figures, with 65 to 68 MiB of the 768 MiB budget left. [Inference] The file is not the same career, so this does not isolate what the auction adds. The auction records and fee entries are small: a few tens of kilobytes a season (section 5.3 of the auction room report). The run-to-run spread of the earlier figures (10 MiB) is of the same order as the difference. Item 68 asked for the V12 peak to be looked at before more data is added to saves; that still stands (owner question 3).

## 6. Per-season tables

#### Seed `lcxxvi-step5-proof-v1`

Balances after each rollover (k). Tier columns group clubs by the tier they play in next.

| After season | All clubs | Computer clubs | Managed club | Tier 1 min, median, max | Tier 2 min, median, max | Tier 3 min, median, max | Clubs at 0 |
| --- | ---: | ---: | ---: | --- | --- | --- | ---: |
| 1 | 11,326 | 11,326 | 0 | 0, 0, 3,075 | 0, 700, 2,025 | 0, 0, 813 | 15 |
| 2 | 18,533 | 14,658 | 3,875 | 0, 1,450, 3,875 | 0, 725, 2,675 | 0, 326, 963 | 7 |
| 3 | 21,743 | 18,493 | 3,250 | 0, 775, 3,250 | 0, 875, 2,775 | 0, 76, 1,263 | 7 |
| 4 | 22,246 | 19,621 | 2,625 | 0, 1,535, 2,945 | 0, 1,301, 2,648 | 0, 0, 1,568 | 8 |
| 5 | 22,978 | 20,978 | 2,000 | 0, 1,325, 3,358 | 0, 825, 3,133 | 0, 64, 2,213 | 7 |
| 6 | 26,591 | 22,216 | 4,375 | 0, 1,101, 4,375 | 0, 825, 4,778 | 0, 344, 2,356 | 7 |
| 7 | 26,024 | 20,674 | 5,350 | 0, 875, 4,010 | 0, 1,226, 5,350 | 0, 876, 1,588 | 10 |
| 8 | 30,104 | 20,879 | 9,225 | 0, 333, 9,225 | 0, 825, 4,138 | 0, 632, 1,379 | 8 |
| 9 | 31,051 | 22,451 | 8,600 | 0, 1,425, 8,600 | 0, 1,354, 2,774 | 0, 514, 1,763 | 8 |
| 10 | 30,656 | 19,681 | 10,975 | 0, 775, 10,975 | 0, 1,323, 3,028 | 0, 189, 1,246 | 7 |
| 11 | 31,444 | 21,094 | 10,350 | 0, 725, 10,350 | 0, 1,224, 3,116 | 0, 0, 1,873 | 7 |
| 12 | 29,716 | 19,991 | 9,725 | 0, 1,938, 9,725 | 0, 1,188, 1,805 | 0, 152, 1,587 | 8 |
| 13 | 30,231 | 21,131 | 9,100 | 0, 1,385, 9,100 | 0, 750, 2,847 | 0, 354, 1,868 | 7 |
| 14 | 31,151 | 19,676 | 11,475 | 0, 775, 11,475 | 125, 1,472, 3,519 | 0, 0, 1,213 | 6 |
| 15 | 31,678 | 17,828 | 13,850 | 0, 275, 13,850 | 0, 725, 2,677 | 0, 376, 2,202 | 6 |
| 16 | 32,639 | 19,414 | 13,225 | 0, 1,810, 13,225 | 0, 1,125, 2,571 | 0, 239, 1,288 | 7 |
| 17 | 32,456 | 18,256 | 14,200 | 0, 885, 2,635 | 413, 1,446, 14,200 | 0, 14, 1,188 | 6 |
| 18 | 33,986 | 20,311 | 13,675 | 0, 1,227, 3,291 | 289, 1,275, 13,675 | 0, 501, 1,771 | 7 |
| 19 | 36,054 | 18,504 | 17,550 | 0, 1,177, 17,550 | 0, 1,235, 3,781 | 0, 64, 1,138 | 8 |
| 20 | 37,207 | 18,682 | 18,525 | 0, 1,227, 2,450 | 0, 1,213, 18,525 | 0, 0, 1,448 | 8 |

Money at each rollover (k). Wages owed charged to cash were 0 in every season of both seeds.

| Auction before season | Title and assisting payments | Wage top-ups from cash | Scouting fees | Signing fees (tier 1, 2, 3) | Share of cash at the auction spent | Wage bill of budgets, tier 1, 2, 3 |
| --- | ---: | ---: | ---: | --- | ---: | --- |
| 2 | 21,000 | 4,849 | 600 | 4,225 (1,450, 2,225, 550) | 27% | 58%, 58%, 73% |
| 3 | 21,000 | 9,173 | 300 | 4,320 (1,420, 2,250, 650) | 19% | 52%, 57%, 67% |
| 4 | 21,000 | 10,050 | 900 | 6,840 (2,890, 3,025, 925) | 24% | 56%, 61%, 71% |
| 5 | 21,000 | 8,987 | 1,500 | 10,010 (3,655, 4,605, 1,750) | 31% | 56%, 64%, 81% |
| 6 | 21,000 | 9,573 | 600 | 10,095 (5,165, 3,480, 1,450) | 30% | 56%, 65%, 82% |
| 7 | 21,000 | 9,337 | 900 | 7,150 (2,800, 2,260, 2,090) | 21% | 57%, 72%, 83% |
| 8 | 21,000 | 8,927 | 1,200 | 11,440 (3,865, 5,050, 2,525) | 30% | 63%, 74%, 80% |
| 9 | 21,000 | 8,830 | 900 | 7,190 (2,570, 3,510, 1,110) | 19% | 64%, 73%, 85% |
| 10 | 21,000 | 9,043 | 1,350 | 9,660 (3,950, 4,510, 1,200) | 24% | 67%, 76%, 82% |
| 11 | 21,000 | 9,285 | 900 | 11,210 (1,680, 6,240, 3,290) | 27% | 69%, 74%, 86% |
| 12 | 21,000 | 9,627 | 1,500 | 9,085 (3,450, 4,015, 1,620) | 22% | 68%, 78%, 88% |
| 13 | 21,000 | 9,138 | 1,200 | 12,390 (5,110, 5,010, 2,270) | 29% | 71%, 78%, 88% |
| 14 | 21,000 | 9,425 | 900 | 10,160 (3,715, 4,745, 1,700) | 25% | 70%, 77%, 90% |
| 15 | 21,000 | 10,240 | 900 | 8,940 (2,350, 5,740, 850) | 22% | 68%, 77%, 85% |
| 16 | 21,000 | 10,278 | 1,200 | 8,995 (3,305, 3,210, 2,480) | 22% | 67%, 74%, 90% |
| 17 | 21,000 | 9,299 | 900 | 9,840 (4,210, 4,280, 1,350) | 23% | 68%, 74%, 91% |
| 18 | 21,000 | 10,173 | 600 | 10,410 (4,210, 5,025, 1,175) | 24% | 68%, 73%, 88% |
| 19 | 21,000 | 9,450 | 1,200 | 8,820 (4,040, 2,790, 1,990) | 21% | 67%, 70%, 89% |
| 20 | 21,000 | 8,837 | 600 | 9,495 (3,030, 4,385, 2,080) | 21% | 67%, 73%, 89% |
| 21 | 21,000 | 9,307 | 1,200 | 9,340 (4,250, 3,990, 1,100) | 20% | 66%, 71%, 92% |

Each auction. Fees in k, over lots sold for a fee. Reserve columns count the 23 computer-run clubs.

| Auction before season | Lots | Sold for a fee | Sold at 0k | Unsold | Fee median, 90th percentile, top | Clubs buying | Most lots to one club | Top spender's share of fees | At or below reserve at the start | Spent down to reserve | Squads after the auction | Floor top-ups |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: |
| 2 | 114 | 28 | 63 | 23 | 100, 400, 450 | 23 | 7 | 39% | 14 | 0 | 17 to 20 | 1 |
| 3 | 88 | 18 | 27 | 43 | 200, 550, 670 | 23 | 4 | 23% | 12 | 0 | 18 to 20 | 0 |
| 4 | 86 | 21 | 26 | 39 | 225, 550, 900 | 23 | 3 | 21% | 11 | 0 | 18 to 20 | 0 |
| 5 | 82 | 21 | 27 | 34 | 350, 990, 1,200 | 23 | 4 | 23% | 11 | 0 | 18 to 20 | 0 |
| 6 | 93 | 25 | 31 | 37 | 300, 815, 1,775 | 23 | 7 | 28% | 8 | 0 | 18 to 20 | 0 |
| 7 | 100 | 19 | 47 | 34 | 300, 990, 1,200 | 23 | 7 | 22% | 12 | 0 | 18 to 20 | 0 |
| 8 | 100 | 24 | 34 | 42 | 450, 1090, 1,610 | 23 | 6 | 20% | 11 | 0 | 18 to 20 | 0 |
| 9 | 100 | 18 | 44 | 38 | 150, 1325, 1,460 | 22 | 10 | 34% | 10 | 1 | 18 to 20 | 0 |
| 10 | 102 | 19 | 48 | 35 | 500, 900, 1,200 | 23 | 12 | 22% | 10 | 0 | 18 to 20 | 0 |
| 11 | 97 | 22 | 36 | 39 | 450, 1200, 1,610 | 23 | 12 | 25% | 10 | 1 | 18 to 20 | 0 |
| 12 | 88 | 21 | 33 | 34 | 300, 990, 1,200 | 23 | 7 | 26% | 11 | 0 | 18 to 20 | 0 |
| 13 | 98 | 23 | 36 | 39 | 550, 670, 1,200 | 23 | 10 | 15% | 10 | 0 | 18 to 20 | 0 |
| 14 | 112 | 29 | 42 | 41 | 225, 740, 1,325 | 23 | 11 | 24% | 8 | 0 | 18 to 20 | 0 |
| 15 | 102 | 23 | 41 | 38 | 300, 900, 1,200 | 23 | 9 | 24% | 10 | 0 | 18 to 20 | 2 |
| 16 | 110 | 23 | 44 | 43 | 200, 990, 1,090 | 23 | 8 | 30% | 11 | 0 | 16 to 20 | 2 |
| 17 | 127 | 22 | 65 | 40 | 400, 855, 990 | 23 | 12 | 19% | 10 | 1 | 18 to 20 | 0 |
| 18 | 112 | 26 | 50 | 36 | 300, 1090, 1,775 | 23 | 11 | 28% | 9 | 0 | 17 to 20 | 1 |
| 19 | 107 | 28 | 45 | 34 | 250, 740, 1,090 | 23 | 11 | 20% | 10 | 0 | 18 to 20 | 0 |
| 20 | 112 | 22 | 54 | 36 | 550, 670, 670 | 23 | 13 | 14% | 11 | 0 | 18 to 20 | 0 |
| 21 | 109 | 23 | 51 | 35 | 300, 900, 1,200 | 23 | 9 | 19% | 10 | 0 | 18 to 20 | 0 |

#### Seed `lcxxvi-step6-auction-soak-v1`

Balances after each rollover (k). Tier columns group clubs by the tier they play in next.

| After season | All clubs | Computer clubs | Managed club | Tier 1 min, median, max | Tier 2 min, median, max | Tier 3 min, median, max | Clubs at 0 |
| --- | ---: | ---: | ---: | --- | --- | --- | ---: |
| 1 | 11,801 | 10,926 | 875 | 0, 0, 2,875 | 0, 775, 2,525 | 0, 0, 738 | 15 |
| 2 | 17,388 | 17,138 | 250 | 0, 1,725, 2,385 | 0, 700, 2,175 | 0, 226, 1,363 | 8 |
| 3 | 19,104 | 19,104 | 0 | 0, 1,075, 2,260 | 0, 1,225, 2,681 | 0, 526, 1,088 | 8 |
| 4 | 21,074 | 20,099 | 975 | 0, 775, 3,395 | 0, 1,201, 2,325 | 0, 326, 1,788 | 6 |
| 5 | 21,946 | 19,908 | 2,038 | 0, 1,320, 3,776 | 0, 1,025, 2,315 | 0, 164, 2,038 | 8 |
| 6 | 25,044 | 23,443 | 1,601 | 0, 825, 3,610 | 0, 825, 3,078 | 0, 514, 2,211 | 6 |
| 7 | 22,621 | 21,457 | 1,164 | 70, 1,345, 2,335 | 0, 775, 2,909 | 0, 813, 1,851 | 5 |
| 8 | 22,902 | 22,175 | 727 | 0, 1,710, 2,750 | 0, 1,274, 3,208 | 0, 727, 1,063 | 7 |
| 9 | 24,159 | 19,457 | 4,702 | 95, 985, 3,535 | 0, 1,576, 4,702 | 0, 300, 1,658 | 6 |
| 10 | 25,698 | 19,933 | 5,765 | 0, 1,505, 3,281 | 0, 808, 3,288 | 0, 0, 5,765 | 9 |
| 11 | 28,520 | 18,780 | 9,740 | 0, 1,035, 3,466 | 0, 970, 9,740 | 0, 500, 1,389 | 7 |
| 12 | 30,956 | 17,341 | 13,615 | 0, 875, 13,615 | 0, 890, 3,674 | 0, 247, 1,601 | 8 |
| 13 | 31,980 | 18,990 | 12,990 | 0, 1,490, 12,990 | 0, 750, 2,801 | 0, 613, 2,337 | 7 |
| 14 | 30,400 | 18,035 | 12,365 | 0, 1,360, 12,365 | 200, 788, 1,595 | 0, 189, 1,200 | 4 |
| 15 | 31,844 | 18,504 | 13,340 | 90, 1,160, 2,473 | 0, 875, 13,340 | 0, 476, 1,808 | 6 |
| 16 | 31,585 | 17,370 | 14,215 | 0, 1,448, 14,215 | 0, 1,364, 2,123 | 0, 39, 1,048 | 7 |
| 17 | 32,229 | 17,039 | 15,190 | 0, 1,360, 1,793 | 0, 1,473, 15,190 | 0, 0, 1,836 | 10 |
| 18 | 35,193 | 18,940 | 16,253 | 0, 1,018, 2,463 | 0, 910, 2,591 | 0, 0, 16,253 | 8 |
| 19 | 35,942 | 18,714 | 17,228 | 0, 1,094, 2,939 | 0, 1,143, 17,228 | 0, 0, 1,576 | 7 |
| 20 | 39,558 | 21,267 | 18,291 | 0, 900, 3,613 | 0, 975, 3,089 | 0, 351, 18,291 | 6 |

Money at each rollover (k). Wages owed charged to cash were 0 in every season of both seeds.

| Auction before season | Title and assisting payments | Wage top-ups from cash | Scouting fees | Signing fees (tier 1, 2, 3) | Share of cash at the auction spent | Wage bill of budgets, tier 1, 2, 3 |
| --- | ---: | ---: | ---: | --- | ---: | --- |
| 2 | 21,000 | 4,849 | 600 | 3,750 (1,450, 1,575, 725) | 24% | 56%, 60%, 76% |
| 3 | 21,000 | 8,648 | 900 | 5,865 (2,990, 2,125, 750) | 25% | 50%, 58%, 72% |
| 4 | 21,000 | 9,699 | 900 | 8,685 (3,765, 3,570, 1,350) | 31% | 54%, 60%, 78% |
| 5 | 21,000 | 9,960 | 1,200 | 7,870 (3,270, 3,000, 1,600) | 27% | 58%, 63%, 80% |
| 6 | 21,000 | 10,038 | 900 | 9,190 (5,255, 3,385, 550) | 30% | 59%, 64%, 77% |
| 7 | 21,000 | 9,962 | 1,800 | 6,140 (2,620, 2,060, 1,460) | 20% | 61%, 67%, 81% |
| 8 | 21,000 | 10,923 | 1,200 | 11,300 (5,415, 2,895, 2,990) | 33% | 61%, 70%, 83% |
| 9 | 21,000 | 9,999 | 1,200 | 9,520 (4,480, 4,440, 600) | 29% | 63%, 72%, 82% |
| 10 | 21,000 | 10,148 | 900 | 8,695 (3,975, 4,170, 550) | 26% | 63%, 74%, 86% |
| 11 | 21,000 | 8,851 | 1,200 | 9,410 (5,360, 3,125, 925) | 27% | 68%, 78%, 85% |
| 12 | 21,000 | 9,173 | 600 | 8,405 (4,160, 3,395, 850) | 23% | 70%, 77%, 85% |
| 13 | 21,000 | 8,809 | 1,200 | 8,555 (2,975, 3,605, 1,975) | 22% | 71%, 77%, 88% |
| 14 | 21,000 | 10,086 | 1,200 | 8,690 (3,515, 2,425, 2,750) | 21% | 68%, 75%, 92% |
| 15 | 21,000 | 11,010 | 900 | 10,670 (4,255, 4,495, 1,920) | 26% | 66%, 71%, 89% |
| 16 | 21,000 | 10,696 | 900 | 7,960 (4,310, 2,375, 1,275) | 20% | 63%, 75%, 83% |
| 17 | 21,000 | 9,819 | 900 | 10,540 (4,120, 5,330, 1,090) | 25% | 66%, 73%, 82% |
| 18 | 21,000 | 8,596 | 1,500 | 10,260 (4,480, 4,030, 1,750) | 24% | 70%, 69%, 85% |
| 19 | 21,000 | 8,736 | 900 | 8,400 (4,605, 2,635, 1,160) | 19% | 68%, 71%, 85% |
| 20 | 21,000 | 9,636 | 900 | 9,715 (3,800, 3,865, 2,050) | 21% | 68%, 70%, 88% |
| 21 | 21,000 | 9,884 | 900 | 6,600 (3,400, 2,400, 800) | 14% | 67%, 73%, 86% |

Each auction. Fees in k, over lots sold for a fee. Reserve columns count the 23 computer-run clubs.

| Auction before season | Lots | Sold for a fee | Sold at 0k | Unsold | Fee median, 90th percentile, top | Clubs buying | Most lots to one club | Top spender's share of fees | At or below reserve at the start | Spent down to reserve | Squads after the auction | Floor top-ups |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: |
| 2 | 115 | 26 | 66 | 23 | 100, 250, 450 | 23 | 6 | 31% | 15 | 0 | 17 to 20 | 1 |
| 3 | 88 | 18 | 31 | 39 | 350, 550, 740 | 23 | 4 | 26% | 12 | 0 | 18 to 20 | 0 |
| 4 | 80 | 28 | 19 | 33 | 250, 670, 1,200 | 23 | 3 | 23% | 8 | 0 | 18 to 20 | 0 |
| 5 | 100 | 20 | 38 | 42 | 350, 900, 1,090 | 23 | 11 | 20% | 12 | 0 | 18 to 20 | 0 |
| 6 | 96 | 26 | 36 | 34 | 350, 740, 900 | 23 | 11 | 17% | 10 | 0 | 18 to 20 | 0 |
| 7 | 103 | 19 | 51 | 33 | 150, 900, 900 | 23 | 10 | 25% | 10 | 0 | 18 to 20 | 0 |
| 8 | 103 | 23 | 42 | 38 | 500, 815, 1,090 | 23 | 11 | 18% | 10 | 0 | 18 to 20 | 0 |
| 9 | 84 | 22 | 29 | 33 | 500, 670, 1,200 | 22 | 6 | 19% | 8 | 0 | 18 to 20 | 0 |
| 10 | 100 | 22 | 38 | 40 | 400, 815, 900 | 23 | 14 | 20% | 11 | 0 | 18 to 20 | 0 |
| 11 | 97 | 17 | 46 | 34 | 550, 1200, 1,200 | 23 | 9 | 20% | 9 | 0 | 18 to 20 | 0 |
| 12 | 93 | 21 | 33 | 39 | 250, 900, 990 | 23 | 7 | 22% | 10 | 0 | 18 to 20 | 0 |
| 13 | 113 | 19 | 59 | 35 | 400, 990, 1,090 | 23 | 14 | 18% | 12 | 1 | 18 to 20 | 0 |
| 14 | 107 | 24 | 45 | 38 | 150, 1090, 1,325 | 23 | 7 | 28% | 10 | 0 | 18 to 20 | 0 |
| 15 | 118 | 32 | 53 | 33 | 200, 815, 1,090 | 23 | 13 | 20% | 9 | 0 | 18 to 20 | 0 |
| 16 | 114 | 22 | 52 | 40 | 300, 900, 990 | 23 | 11 | 24% | 9 | 0 | 18 to 20 | 0 |
| 17 | 94 | 20 | 40 | 34 | 500, 1090, 1,200 | 23 | 9 | 22% | 12 | 0 | 18 to 20 | 0 |
| 18 | 98 | 23 | 41 | 34 | 300, 990, 1,460 | 23 | 8 | 21% | 11 | 0 | 18 to 20 | 0 |
| 19 | 121 | 27 | 56 | 38 | 150, 740, 1,325 | 23 | 11 | 22% | 10 | 0 | 18 to 20 | 0 |
| 20 | 115 | 26 | 55 | 34 | 250, 990, 1,325 | 23 | 11 | 24% | 11 | 0 | 18 to 20 | 0 |
| 21 | 95 | 20 | 38 | 37 | 200, 1200, 1,200 | 23 | 8 | 24% | 10 | 0 | 17 to 20 | 1 |

## 7. Anything broken, and things worth a look

Nothing failed a check: no balance below 0, every fee in the ledger matched its record, every squad was legal, and every replay was identical. Not bugs, but worth the owner's attention:

1. **A club that never bids accumulates cash, as before item 45.** On this path that club is the managed one: 18,525k and 18,291k after season 20, about half of all cash, still rising 775k to 962k a season. [Inference] A player who leaves the auction alone (the clock running out is a drop-out) would see the same.
2. **The player is asked about almost every lot.** The managed club was asked for a decision on 97 to 99 lots of about 102 per auction on average, because a rich club with a squad below 22 may bid on nearly every lot. [Inference] With the default 20-second clock and a player who lets every clock run, that is up to about 33 minutes an auction. The auction room offers no "drop out of the rest" control. This is a design observation, not a fault.
3. **About two thirds of signings cost nothing.** 42 to 43 of about 65 signings an auction go for the 0k opening bid. About 10 of the 23 computer clubs start each auction at or below their reserve, and for them the reserve means "free players only". The fees are paid by the other 13 or so, and mostly by the richest six.
4. **Squads stop at 20.** No club ever held 21 or 22 players. The computer target of 20 decides squad size, not the 22 limit.
5. **Winner's curse.** A winning club believes its signing is about one rating point better than he is, on average. This is how estimates and auctions behave, not a fault.

## 8. Checks

Linux container, Node 22.

| Check | Command | Revision | Result |
| --- | --- | --- | --- |
| Install | `npm ci --no-audit --no-fund` | `5123516` (new worktree) | PASS (exit 0) |
| Build of all packages, after the worktree was made | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | `5123516` | PASS (exit 0) |
| Build of all packages, after the script | the same | `5123516` plus the script | PASS (exit 0) |
| Type check of scripts and tests | `NODE_OPTIONS=--max-old-space-size=6144 npx tsc -p tsconfig.tools.json --noEmit` | `5123516` plus the script | PASS (exit 0) |
| Lint and package boundaries | `npm run lint` | `5123516` plus the script | PASS (exit 0) |
| Web build for the browser import | `npm run build` | `5123516` | PASS (exit 0) |
| Smoke, one season persisted with export | `NODE_OPTIONS=--max-old-space-size=6144 node --import tsx scripts/step6/stage6-cash-rerun.ts --work-dir <smoke> --seasons 1 --persist` | `5123516` plus the script | PASS (exit 0) |
| Run A, 20 seasons persisted, export and Node import | section 1 | `5123516` plus the script | PASS (exit 0, 0 failures) |
| Run B, 20 seasons in memory | section 1 | the same | PASS (exit 0, 0 failures) |
| Run C, second seed, 20 seasons in memory | section 1 | the same | PASS (exit 0, 0 failures) |
| Determinism, A against B | summary mode | the same | PASS (20 of 20 seasons identical; every row identical apart from timings) |
| Replay from the sealed record, 40 auctions | in each run | the same | PASS |
| Browser import of the season 21 export, twice | section 1 | `5123516` build | PASS (700 and 703 MiB of 768) |
| Unit and browser test suites | | | NOT RUN: no game code or test changed |
| `verify.yml` | | | NOT RUN: a docs and tooling pull request; `pr-gate` is the gate |

## 9. Owner questions

1. **A cash ceiling (item 52).** Evidence: the computer-run clubs' cash stays at 17,000k to 23,000k in total from season 3 (section 2), and no computer-run club held above 5,163k after a rollover. Only a club that never bids grows without bound (section 7, item 1). Options:
   - A: no ceiling. **Recommended**, because the auction already spends the cash of every club that bids.
   - B: a ceiling on balances, for example a few seasons of payments. It would bind only a non-bidding club.
   - C: decide after a career in which a person plays the auction.
2. **Tuning the computer bidding numbers (item 75).** Evidence: the auctions work (every computer club buys, no club dominates, squads legal). But two thirds of signings are free, about 10 of 23 clubs can only take free players, and fees show no link to strength gained (Spearman +0.05 and +0.09). Options:
   - A: keep the numbers. **Recommended**: nothing is broken and cash no longer piles up.
   - B: lower the reserve (for example half the top-up limit) so more clubs bid real money.
   - C: a higher opening bid (for example 25k), so free signings need no rival.
   - D: a higher computer target (for example 21 or 22).
   B to D would change results and need a new auction config version.
3. **Import memory (items 68 and 80).** Evidence: 700 and 703 MiB against 768 MiB, 5 to 18 MiB above the earlier V12 figures (section 5). Options:
   - A: accept, and do the item 68 memory work before any stage adds data to saves. **Recommended.**
   - B: do the memory work now.
   - C: raise the budget (item 44 says reduce, not raise).
4. **Repeat champions.** Evidence: tier 1 had 11 and 9 distinct champions. On the second seed team-20 won 6 titles and team-05 four in a row, with a visible title-to-fees-to-title loop. On the proof seed concentration did not rise against stage 5D. Options:
   - A: no change, and measure more seeds before deciding. **Recommended**: items 24 and 45 keep the payments uncapped.
   - B: a smaller title bonus for a repeat champion.
   - C: a fee cap per auction.
5. **Many decisions per auction for the player (section 7, item 2).** Evidence: about 98 decision points an auction for a rich managed club. Options:
   - A: leave as is.
   - B: add a "drop out of the remaining lots" or "only ask me above a believed rating" control to the auction room. This would be a new feature, recorded as decisions as today, so replays are unchanged. **Recommended**: worth considering for the player's time, as a screen-only change.
   - C: a shorter default clock.
