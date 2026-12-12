# Plan step 5, stage 5D: the proof run, again, after the squad-naming fix

Branch `step5/proof-rerun`, from `main` at `61a459e` (the merge of pull request #279, stage 5C's squad-naming fix). Inputs: [STAGE5B_PROOF.md](STAGE5B_PROOF.md) (the first attempt and its method), [STAGE5C_CALLUP_FIX.md](STAGE5C_CALLUP_FIX.md) (the fix), and owner items 27, 32, 36, 37 and 42 in [OWNER_DECISIONS_2026-12-07.md](../../decisions/OWNER_DECISIONS_2026-12-07.md).

**Headline: FAIL, on one item.** The 20-season proof run on seed `lcxxvi-step5-proof-v1` (managed club team-12) **completed all 20 seasons, exit 0, 0 failures**. Every invariant held in every season: persisted hashes equal to the unpersisted twin's at all 400 match days and 20 season ends, export V10 and import into a fresh store at every season opening, call-up protection, a legal squad for every nation in every window, tier sizes, and the economy and cash ledgers. Owner item 42 passed in all four user seasons (3, 8, 14 and 20): each season, resumed from a mid-season export imported into a fresh store, ended on the same `careerSeasonSha256`, record and next opening as the uninterrupted run. Items 27, 32 and 36 are measured below for the owner to decide on. **Item 37 failed:** importing the season 21 opening export (69,483,971 bytes, 20 finished seasons) in the browser peaked at **955 MiB** of process-tree PSS (a second run: 967 MiB), against the 768 MiB budget. The import itself finished, with no page error.

Season 2, where stage 5B stopped, now plays: both international windows were named by stage 5C's joint naming (16 squads with `fullerSearch` set), and the season ended on `b598740e0e5e…`, the same hash stage 5C's resumed stuck save reached. Season 1 again ended on `78565400e7dd…`, as in stage 5B. `INTERNATIONAL_SQUAD_BELOW_MINIMUM` (no legal naming at all) did not occur.

## 1. What was run

No code changed. The three stage 5B scripts were used exactly as committed on `main` (`scripts/step5/tiered-proof-soak.ts`, `scripts/step5/tiered-proof-browser-import.ts`, `scripts/step5/tiered-proof-report.ts`). The tables in section 5 are the report script's output, unedited. This report and `stage5d-proof-summary.json` are the only new files.

Machine: Linux container (kernel 6.18), Intel Xeon at 2.10 GHz, 4 logical CPUs, 17 GB, Node v22.23.5, `--expose-gc`. Nothing else heavy ran during the soak except `npm run build` in its first minute (season 1, match days 1 and 2). Times are indicative.

| Step | Command | Revision | Result |
| --- | --- | --- | --- |
| Install | `npm ci` | `61a459e` | PASS, exit 0 |
| Build | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | `61a459e` | PASS, exit 0 |
| Web build (for item 37) | `npm run build` | `61a459e` | PASS, exit 0 |
| 20-season proof soak | `NODE_OPTIONS=--max-old-space-size=6144 node --expose-gc --import tsx scripts/step5/tiered-proof-soak.ts --work-dir <dir> --seasons 20 --seed lcxxvi-step5-proof-v1 --managed team-12 --user-seasons 3,8,14,20 --mid-day 10 --keep-export-season 20` | `61a459e` | **PASS**, exit 0, 0 failures. Started 10:02:01 UTC, finished 13:44:44 UTC on 12 December 2026: 13,365 s (3 h 43 min) |
| Peak memory of the soak process | `VmHWM` read from `/proc/<pid>/status` every 15 s by a wrapper in the scratch area | `61a459e` | 2,341,100 kB peak RSS (2,286 MiB), first reached by 13:37:49 UTC (season 20, after its mid-season import). Node heap figures are in section 5 |
| Item 37, browser import at season 20 | `node --import tsx scripts/step5/tiered-proof-browser-import.ts --export <season-21-opening.lcxxvi> --season 21 --output <result.json>`, run twice | `61a459e` | **FAIL**, exit 1 both times: peak PSS 955 and 967 MiB against 768 MiB |
| Report tables and summary | `node --import tsx scripts/step5/tiered-proof-report.ts --work-dir <dir> --browser <result.json> --summary <out.json>` | `61a459e` | exit 0 |
| Hosted `pr-gate` | on the final head | | recorded in the pull request description, so this report does not change the head it reports on |

World `world-step5-proof`, career `career-step5-proof`, start 2027-03-01, new career opening `stateSha256` `5073c515cfc3…` (as in stage 5B).

## 2. Verdict per item

| Item | What the owner asked | Result | Numbers |
| --- | --- | --- | --- |
| Invariants, 20 seasons | the run plays 20 seasons with every check | **PASS** | 20 of 20 seasons, 400 match days, 0 failures |
| 27 | title concentration, cash growth, and whether the 625k limit stops cash becoming strength | **MEASURED** (the owner decides) | tier 1: 10 distinct winners in 20 seasons, most team-01 with 4, longest run 2; total cash 16,151k after season 1 to 200,473k after season 20; tier 1 budgets equal from season 5 |
| 32 | history inside the save over 20 seasons | **MEASURED** | whole state at the opening 5.71 MB (season 2) to 15.75 MB (season 21); history parts grew about 0.45 MB a season |
| 36 | match-day save size and time over 20 seasons | **MEASURED** | checkpoint 3.85 MB to 16.75 MB; mean save 804 ms to 3,380 ms; mean load 545 ms to 4,843 ms |
| 37 | browser import peak memory at 20 seasons against 768 MiB | **FAIL** | 955 MiB peak PSS (second run 967 MiB); 1,161 MiB peak RSS; import 89.8 s |
| 42 | seasons holding user matches, resumed after a mid-season export and import, equal the uninterrupted run | **PASS** (4 seasons, 3 asked) | seasons 3, 8, 14 and 20, 14 user matches each, 7 with a changed eleven |

Items 27, 32 and 36 set no threshold: the owner asked for the measurement and decides afterwards, so they cannot pass or fail. They are complete. The overall verdict is FAIL because item 37 is over its budget.

## 3. Findings

**Item 27, titles.** Tier 1 had 10 different champions in 20 seasons: team-01 4, team-03 3, team-05 3, team-02, team-06 and team-11 2 each, team-10, team-14, team-15 and team-24 1 each. No club won more than two in a row. Of the 20 tier 1 titles, 14 went to clubs of the original tier 1 (team-01 to team-08) and 6 to clubs that started in tiers 2 or 3. Tiers 2 and 3 had 13 distinct winners each. A tier 3 winner won tier 2 the next season three times (seasons 3, 4 and 16) and a tier 2 winner won tier 1 the next season twice (8 and 19). This is less concentrated than the five-season run behind item 27 (team-01 and team-05 13 of 15 tier 1 titles over three seeds). [Inference] One seed of 20 seasons cannot say how often a dynasty forms.

**Item 27, cash.** Cash held by all 24 clubs rose every season, from 16,151k after season 1 to 200,473k after season 20, about 9,700k a season. [Inference] That matches the inflow (three title bonuses of 3,000k and eight assisting fees of 1,500k, 21,000k a season) less the top-ups (about 11,800k a season from season 5). The highest balance levelled off at 18,000k to 20,000k from season 8 (team-20 19,400k after season 12; team-07 19,830k after season 18) because the 25% limit lets a club draw only 437k to 625k a season. Two clubs were at 0 after the last rollover.

**Item 27, cash into strength.** From season 5 every tier 1 club topped up the full 625k, so every tier 1 club had the same budget (3,125k) and budget cannot rank tier 1 clubs (Spearman n/a). In tiers 2 and 3, budget against the XI strength index gave 38 season-tier Spearman values from -0.795 to 0.719, mean -0.051, 15 positive: no consistent link. Tier 1 clubs committed only 50% to 65% of their budget in wages in every season, so the budget was not what limited them. [Inference] On this seed the 625k limit and the unspent budgets together stop cash becoming strength; cash simply accumulates. The XI index is stage 3B's descriptive index, not a game rule.

**Item 32, history in the save.** At each season opening the whole state grew from 5.71 MB (season 2) to 15.75 MB (season 21), about 0.53 MB a season. Historical roster packs stayed at 2.04 to 2.07 MB (capped). What grew: the economy ledger 0.61 to 4.55 MB (921 to 7,017 entries), lifecycle transitions 0.17 to 3.33 MB, retired players 0.15 to 1.03 MB (114 to 797), the cash ledger 0.01 to 0.31 MB and the nationality ledger 0.04 to 0.35 MB. Together these history parts grew 8.59 MB over 19 seasons, about 0.45 MB a season, close to the 0.5 MB the owner was told.

**Item 36, match-day saves.** Every match day the persisted path commits the whole checkpoint (season opening plus progress). The checkpoint grew from 3.85 MB (season 1, day 1) to 16.75 MB (season 20, last day); the progress part stayed at 1.28 to 1.53 MB and the rest is the opening. Mean save time rose from 804 ms to 3,380 ms (most 3,909 ms), mean load from 545 ms to 4,843 ms (most 5,244 ms), and saving over a whole season from 16 s to 68 s. These are Node times on the on-disk store of stage 5B (`scripts/step5/disk-tiered-store.ts`), not IndexedDB in a browser. [Inference] A per-day progress version that saves only the progress would write about 1.5 MB a match day instead of up to 16.75 MB.

**Item 37, browser import.** The season 21 opening export of 69,483,971 bytes imported through the three-tier screen in 89.8 s (second run 91.8 s) and showed "Season 21 (2047), tier 2. The season starts on 2047-03-01." Process-tree PSS was 355 MiB before the import, peaked at 955 MiB 82.3 s into it (second run 967 MiB at 85.8 s), and was 613 MiB 5 s after it ended. The page's main-thread JS heap stayed at 17 MiB, so the peak is in the import worker or in the browser's storage processes. [Inference] The peak comes near the end of the import, which suggests the final stage (writing rows or the last checks) rather than reading the file. Stage 5B's season 2 import peaked at 566 MiB. Over budget by 187 to 199 MiB; under owner item 37, memory is to be reduced.

**Item 42.** In each of seasons 3, 8, 14 and 20 the user played all 14 of team-12's tier fixtures (7 with a changed eleven), the season was exported after match day 10 (8,983,136 to 67,702,101 bytes), imported into a fresh store and played to its end there. All four resumed seasons equalled the uninterrupted twin: `careerSeasonSha256`, record (`recordSha256` and canonical JSON), digest set and next opening. The record version was `LC_COMPLETED_TIERED_SEASON_RECORD_V2` with 14 `USER_MATCH` completions.

**Season 2 national squads.** Both windows of season 2 were named jointly by stage 5C's code. 16 squads were legal, but four had fewer than the 13 of owner decision 4: two of 11 and two of 12 (nations 07 and 08 in each window), because a keeper or bowling cover is taken only if every later nation can still name its eleven. Every other season named 16 squads of 13 with no fuller search. Every club kept at least 14 available players for every fixture in all 20 seasons.

**Growth that matters later.** By season 21 the export is 69.5 MB (the portable limit is 160 MiB), the store holds 186.8 MB, an import into a fresh store in Node takes 106.7 s with a peak heap of 726 MB, and an export 25.7 s with a peak heap of 865 MB. Season wall time rose from 5.3 min to 14.5 min for auto seasons and 22.2 min for season 20 with user matches.

## 4. Per-season hashes

Full values, persisted path (the unpersisted twin's are the same; the summary JSON also holds the canonical record hash and digest set hash).

| Season | `careerSeasonSha256` | `recordSha256` | Next opening `stateSha256` |
| ---: | --- | --- | --- |
| 1 | `78565400e7ddbdfde866884f6f528c45ef4658639e1910a5db6df1582b1626f7` | `d0a3649e828ed44f4028bceb1a40bfa24cb6983825c6007905c836e67173f42e` | `4e04313275336602104e3e3e26e7ea67468286537d0cfb4e4b7bb15165101ac5` |
| 2 | `b598740e0e5eeab6e52edebc98f0ca628d76810dad2f75bbffbbf65f85d20b78` | `b3c9831afa191133b14275093eb0de096037a320f20d7579dada92951129ae7f` | `748c2bcb84595e1549dde103671daf2224241fba20e603122bf781351fd631eb` |
| 3 | `70ed1d31db5d6a0744db730950def4ac715f530a0d8bd338cac07a8388f03323` | `60bda51e4b7c9b1ed8d8d25d74a33f0ef956ada6ed18620956e9a9d5566c78cb` | `6f5719340db217cfbc5d87275f9014dd3ad9781343be97cf0cc0fb2bf23785fe` |
| 4 | `00e42c07678ec6dc6849ef4e315308bdcbaeb39a438c05a6857d070b9d24cbc6` | `77568e119fd688e0610d61a44e7d156a745047c16ab9b82e9fbfda79350e1f1e` | `ca0b9d07da76151df1c06ce2071c0e14d9d4217e6b6f80bd35dd59e1b1f693e0` |
| 5 | `0562bec5f543bcb3811633e21ef4b0c86fb16dfecb3285375dbdb92eebbb66f2` | `fc951e3f38f0453383d6643c6c31456433d89899636bb9f4bddffebe3e8f062e` | `15d1dfa92d36e1a1f83763c11ceaaddf5b9b18e0a5e07956e62e44cc1765b3cb` |
| 6 | `f2018f8a7df2ded58dcb13a863601e61d4ed4e0cee4d06e42bcb2b27bbb1ce39` | `9d8113c4ee51012133ac3f43a4c5f4f2da9bb9456c258084e9c5215dd236d5be` | `ccf7a4f46d93ec89eb4fb4d4dc5327dd27facf4cc4cbcd6543ece50f34dea1c1` |
| 7 | `51ec01dc9c0d2686445d22af9c927169a881095ce85bb023f0706209a6cfd4ea` | `61b89d2d0ccca8c618106148a4e9fa44b73762aabe45ebd93c9e41399d40a9bb` | `ae7aade0451a6f119ae9ce6c336e10ca013bac6230992fa53e35892fdbbc0090` |
| 8 | `0f27e8751feea16efac6a4b000ec136f9d7a189a4bc983f8b49b799dbb2f3d6a` | `94e199422339b211e32186466d825372dc801954a23e07b115c2c4de5187eb15` | `98ada1c8675683d643295020b5d66dcff5cd466ddb5354a20a98fc9e548edf97` |
| 9 | `b4451f8b6e59e4942dfc4b4bf8b62e1fb057025efccc3383d03be696c9e39728` | `1b2316eb295d01e9e4b768cae9d961d7d05c5022945b2c3dbf5fa49087805334` | `18a8be3ec48c643af2cbb96d68bd4a7291d23a9878b04ab127d91d3cdf89a231` |
| 10 | `f81e501fa9672770b94c5c17696e6cde06e39d7dcdbffff59d414f4bfca04e2c` | `77b0b660c9072f0934a51301006e932ff45089d1ea6f3976d109c84102f48c8a` | `6fc19483f5c4c4320e7437f35fd8ba83d816f455dd68f68af1aedfc741409a09` |
| 11 | `fa8add5a2b35315b977354713de98ae8b8c1c777e068e1c6334ad8f8ae315135` | `300d14b0ef92a592e3db6e222c9cd9b68366a005dede992fd2e5c5206c15954a` | `64cc51b0ce88c2685fc1f0ab52f21f046a7da0154f975efeb458a631f9c61980` |
| 12 | `f36937d3096ef1641e8216a67cf11f3350d7970bbc50ab776899f14e7aebf50b` | `1d63e73bf1f0c69ec15042fb3e61228f38b8ad66c55c78d71a3e1418c6ad279b` | `b255a81b64eb9b066d3938e759170742b9e3ed0ab774f0f0b5755c3bfd01cd21` |
| 13 | `c5c815af60f66a5b6e6129e6284b74f89aca07e2d118446e4c2058546d7cfbdc` | `fea1ba3daebe0e88360b89bad3d1751eec772024d8b5c5c5975d2c0c70cf694c` | `596edd1cdf07ba695f1f98f8fe17e8112d1140690c32e2edfb3a8c7ca20ba3be` |
| 14 | `25d87a50119e7336834a6a11d3db53589f4feea7c324a3b01eff79b09a90d5d9` | `39a46caab03b54e659b848080a7cf1dd9566a074daf97de2430ef0206619651d` | `b19cbc65180efee7d7e1b00c493f53c0a1266be18c4c3aaf645f785440973efa` |
| 15 | `5c53d543a4d4ce08820b3714ed697201e0e5dd58a226294c8572b14a26ea93eb` | `29bcd09dac275c58707c035a9e50911c5eea08df7904f3251ceb0728b8924637` | `37031559d98b7182c194275f13d0d998ffdc3c75a76a47fb589d10f66bac0254` |
| 16 | `520a275795ed2b17180a39f4c06da5b93df56785fd82f3ed133463176bcd85d9` | `1bc2f278d4264d642ca85e7d0d3a7ddb0651fc432b385146e082fdf95f6e7428` | `92f671a34aeaf9ea729b5e2f59b0b663b992f2653f1c0261c2a292f3ddd70a4a` |
| 17 | `2df359de69ce93b3de2a1a5e06df9d05a4f70c05ca86a7dd61c6d50af1d4030c` | `93f2e1e9a23997705f323cefad4a28281f8b6bf1482c976180fe9f1b6b41d575` | `32a921260772abee94a09ab1806067a317835e4fa044e9d7120948d70b84f65e` |
| 18 | `b502b12b841b0e75c22163685e7eb358d02180b374ec23571b45df0e99d21bce` | `105f4cd6d76be048d21a5f4433e77971572aabc3ed0e5ab47b2a563ffb9cd434` | `b2104c26f3bd15428865c42f9ca123151a6bd221c4be0dfd247f93999f4ecddc` |
| 19 | `a019e3c0c5d66bef2df9423f6f7442508f390b56c46e58906fab6d6372b78d47` | `ef11f48f80ea760644d003f05cb9efa04ae533fd57b8fe1fd862e65bfa5f8591` | `c4a6eb24bec270613a8472de44d3b59228d8dfccca4f8dfcb5f86f7b5381aa8e` |
| 20 | `4f0b43dee04d6af580a67be781e6f13ff1a98c8bf902b9f397bf1adcdd02ce4b` | `eaf13027b4abf91fed3449743a49705e6f86521c33dd23b3cf85cfead5ce7f61` | `242da583281ffdb5ea70a9c111ace137c935e38bc9337519362b9c7a3d52a355` |

## 5. Results (the report script's tables)

### Headline per season

| Season | User matches | Managed tier, finish | `careerSeasonSha256` | Persisted = unpersisted | Protection | Legal squads | Tier sizes | Economy and cash | Stage 3B checks | Champion | Match-day checkpoint, last (MB) | Export (MB) | Import (s) | Stored (MB) | Wall (min) |
| --- | ---: | --- | --- | --- | --- | --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 0 | tier-2, 6 | `78565400e7dd` | PASS | PASS | PASS | PASS | PASS | PASS | team-03 | 4.97 | 3.9 | 5.2 | 22.1 | 5.3 |
| 2 | 0 | tier-2, 5 | `b598740e0e5e` | PASS | PASS | PASS | PASS | PASS | PASS | team-01 | 7.04 | 7.3 | 9.9 | 33.6 | 6.1 |
| 3 | 14 | tier-2, 7 | `70ed1d31db5d` | PASS | PASS | PASS | PASS | PASS | PASS | team-01 | 7.63 | 10.5 | 14.5 | 41.7 | 9.0 |
| 4 | 0 | tier-3, 5 | `00e42c07678e` | PASS | PASS | PASS | PASS | PASS | PASS | team-05 | 8.18 | 14.0 | 19.2 | 50.2 | 6.9 |
| 5 | 0 | tier-3, 4 | `0562bec5f543` | PASS | PASS | PASS | PASS | PASS | PASS | team-01 | 8.69 | 17.6 | 26.5 | 58.8 | 7.5 |
| 6 | 0 | tier-3, 2 | `f2018f8a7df2` | PASS | PASS | PASS | PASS | PASS | PASS | team-05 | 9.17 | 21.5 | 31.1 | 67.7 | 7.9 |
| 7 | 0 | tier-2, 3 | `51ec01dc9c0d` | PASS | PASS | PASS | PASS | PASS | PASS | team-02 | 9.74 | 25.0 | 38.2 | 76.4 | 8.5 |
| 8 | 14 | tier-2, 8 | `0f27e8751fee` | PASS | PASS | PASS | PASS | PASS | PASS | team-03 | 10.25 | 28.2 | 37.5 | 84.5 | 12.6 |
| 9 | 0 | tier-3, 8 | `b4451f8b6e59` | PASS | PASS | PASS | PASS | PASS | PASS | team-02 | 10.75 | 31.4 | 46.1 | 92.4 | 9.2 |
| 10 | 0 | tier-3, 3 | `f81e501fa967` | PASS | PASS | PASS | PASS | PASS | PASS | team-14 | 11.25 | 34.9 | 51.8 | 101.0 | 9.8 |
| 11 | 0 | tier-3, 3 | `fa8add5a2b35` | PASS | PASS | PASS | PASS | PASS | PASS | team-05 | 11.78 | 38.5 | 54.8 | 109.7 | 10.4 |
| 12 | 0 | tier-3, 5 | `f36937d3096e` | PASS | PASS | PASS | PASS | PASS | PASS | team-24 | 12.31 | 41.9 | 66.3 | 118.2 | 10.9 |
| 13 | 0 | tier-3, 8 | `c5c815af60f6` | PASS | PASS | PASS | PASS | PASS | PASS | team-01 | 12.83 | 45.1 | 69.9 | 126.2 | 11.6 |
| 14 | 14 | tier-3, 8 | `25d87a50119e` | PASS | PASS | PASS | PASS | PASS | PASS | team-03 | 13.36 | 47.9 | 70.9 | 133.6 | 17.5 |
| 15 | 0 | tier-3, 6 | `5c53d543a4d4` | PASS | PASS | PASS | PASS | PASS | PASS | team-15 | 13.93 | 51.2 | 78.9 | 142.0 | 12.5 |
| 16 | 0 | tier-3, 2 | `520a275795ed` | PASS | PASS | PASS | PASS | PASS | PASS | team-10 | 14.43 | 54.6 | 84.4 | 150.5 | 12.8 |
| 17 | 0 | tier-2, 5 | `2df359de69ce` | PASS | PASS | PASS | PASS | PASS | PASS | team-06 | 15.02 | 58.0 | 87.2 | 159.2 | 13.4 |
| 18 | 0 | tier-2, 7 | `b502b12b841b` | PASS | PASS | PASS | PASS | PASS | PASS | team-06 | 15.59 | 61.8 | 94.9 | 168.4 | 13.8 |
| 19 | 0 | tier-3, 1 | `a019e3c0c5d6` | PASS | PASS | PASS | PASS | PASS | PASS | team-11 | 16.21 | 65.8 | 98.8 | 177.9 | 14.5 |
| 20 | 14 | tier-2, 6 | `4f0b43dee04d` | PASS | PASS | PASS | PASS | PASS | PASS | team-11 | 16.75 | 69.5 | 106.7 | 186.8 | 22.2 |

### Money and strength, tier-1 (clubs in that tier during the season)

| Season | Mean budget (k) | Mean committed (k) | Top-ups (k) | Cash during (k) | Cash after rollover (k) | Held at wages owed | Mean squad index | Mean XI index | Budget vs XI (Spearman) | XI vs finish (Spearman) | Winner |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 2,500 | 1,623.9 | 0 | 0 | 7,125 | 0 | 62.2 | 63.9 | n/a | 0.714 | team-03 |
| 2 | 2,734.4 | 1,498.5 | 1,875 | 7,125 | 17,325 | 0 | 60.7 | 63.6 | -0.282 | 0.548 | team-01 |
| 3 | 2,968.8 | 1,473.9 | 3,750 | 17,325 | 26,650 | 0 | 61.2 | 64.1 | -0.634 | 0.479 | team-01 |
| 4 | 3,046.9 | 1,614.8 | 4,375 | 26,650 | 31,325 | 0 | 61.5 | 64.8 | -0.415 | 0.79 | team-05 |
| 5 | 3,125 | 1,730.3 | 5,000 | 31,325 | 30,950 | 0 | 62.5 | 66.1 | n/a | 0.452 | team-01 |
| 6 | 3,125 | 1,725.1 | 5,000 | 30,950 | 39,763 | 0 | 63.4 | 67.1 | n/a | 0.97 | team-05 |
| 7 | 3,125 | 1,805.3 | 5,000 | 39,763 | 43,213 | 0 | 64.1 | 67.9 | n/a | 0.786 | team-02 |
| 8 | 3,125 | 1,828 | 5,000 | 43,213 | 47,128 | 0 | 64.5 | 68.3 | n/a | 0.571 | team-03 |
| 9 | 3,125 | 1,907.6 | 5,000 | 47,128 | 38,865 | 0 | 65.4 | 69.1 | n/a | -0.095 | team-02 |
| 10 | 3,125 | 1,961.9 | 5,000 | 38,865 | 52,317 | 0 | 65.6 | 69.2 | n/a | -0.084 | team-14 |
| 11 | 3,125 | 1,976.3 | 5,000 | 52,317 | 47,215 | 0 | 65.7 | 69.4 | n/a | 0.204 | team-05 |
| 12 | 3,125 | 1,945.3 | 5,000 | 47,215 | 63,190 | 0 | 65.6 | 69.6 | n/a | -0.012 | team-24 |
| 13 | 3,125 | 1,965.6 | 5,000 | 63,190 | 67,004 | 0 | 65.9 | 69.7 | n/a | 0.108 | team-01 |
| 14 | 3,125 | 2,015.5 | 5,000 | 67,004 | 71,504 | 0 | 66.5 | 70.4 | n/a | 0.707 | team-03 |
| 15 | 3,125 | 1,970 | 5,000 | 71,504 | 68,267 | 0 | 66.8 | 70.3 | n/a | 0.108 | team-15 |
| 16 | 3,125 | 1,996.8 | 5,000 | 68,267 | 69,819 | 0 | 66.8 | 70.5 | n/a | -0.144 | team-10 |
| 17 | 3,125 | 1,965.8 | 5,000 | 69,819 | 78,182 | 0 | 66.7 | 70.4 | n/a | 0.024 | team-06 |
| 18 | 3,125 | 1,945.3 | 5,000 | 78,182 | 72,932 | 0 | 66.7 | 70.6 | n/a | 0 | team-06 |
| 19 | 3,125 | 1,898.1 | 5,000 | 72,932 | 78,206 | 0 | 66.3 | 70 | n/a | 0.452 | team-11 |
| 20 | 3,125 | 1,917 | 5,000 | 78,206 | 78,330 | 0 | 66.1 | 70.1 | n/a | 0.743 | team-11 |

### Money and strength, tier-2 (clubs in that tier during the season)

| Season | Mean budget (k) | Mean committed (k) | Top-ups (k) | Cash during (k) | Cash after rollover (k) | Held at wages owed | Mean squad index | Mean XI index | Budget vs XI (Spearman) | XI vs finish (Spearman) | Winner |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 2,100 | 1,530.1 | 0 | 0 | 6,900 | 0 | 61.3 | 63.3 | n/a | 0.826 | team-15 |
| 2 | 2,412.5 | 1,456.3 | 2,100 | 6,900 | 7,350 | 0 | 60.5 | 62.5 | -0.312 | 0.265 | team-23 |
| 3 | 2,478.1 | 1,521.3 | 2,625 | 7,350 | 8,050 | 0 | 61.3 | 64.5 | -0.151 | 0.381 | team-19 |
| 4 | 2,600 | 1,626.1 | 3,600 | 8,050 | 12,352 | 0 | 61.7 | 64.7 | -0.795 | 0.627 | team-17 |
| 5 | 2,534.4 | 1,643.3 | 3,075 | 12,352 | 18,452 | 0 | 62.1 | 65.4 | -0.531 | 0.738 | team-02 |
| 6 | 2,609.4 | 1,701.1 | 3,675 | 18,452 | 19,254 | 0 | 63 | 66.5 | -0.151 | 0.31 | team-14 |
| 7 | 2,675 | 1,805.4 | 4,200 | 19,254 | 22,280 | 0 | 63.5 | 66.7 | -0.252 | -0.524 | team-03 |
| 8 | 2,623.6 | 1,857.4 | 3,789 | 22,280 | 24,428 | 0 | 63.9 | 67.3 | -0.11 | 0.286 | team-20 |
| 9 | 2,609.4 | 1,825.3 | 3,675 | 24,428 | 45,157 | 0 | 64.1 | 67.3 | -0.11 | 0.167 | team-24 |
| 10 | 2,609.4 | 1,948.8 | 3,675 | 45,157 | 34,290 | 0 | 65.1 | 68.3 | 0.574 | 0.419 | team-20 |
| 11 | 2,609.4 | 1,958.4 | 3,675 | 34,290 | 46,317 | 0 | 65.6 | 68.7 | 0.701 | 0.595 | team-03 |
| 12 | 2,675 | 1,960.3 | 4,200 | 46,317 | 43,571 | 0 | 66.4 | 69.6 | -0.126 | 0.238 | team-20 |
| 13 | 2,675 | 2,016.8 | 4,200 | 43,571 | 36,193 | 0 | 66.4 | 69.8 | -0.317 | 0.491 | team-15 |
| 14 | 2,675 | 2,035.3 | 4,200 | 36,193 | 45,512 | 0 | 66.5 | 70.1 | -0.756 | -0.095 | team-08 |
| 15 | 2,675 | 1,979.6 | 4,200 | 45,512 | 58,123 | 0 | 66.3 | 70 | -0.378 | 0.619 | team-23 |
| 16 | 2,675 | 2,007.3 | 4,200 | 58,123 | 63,220 | 0 | 66.5 | 70.4 | -0.252 | 0.619 | team-17 |
| 17 | 2,669.1 | 2,000.4 | 4,153 | 63,220 | 47,403 | 0 | 66.7 | 70 | 0.316 | 0.881 | team-14 |
| 18 | 2,609.4 | 1,900.3 | 3,675 | 47,403 | 80,960 | 0 | 66.3 | 69.6 | 0.532 | 0.647 | team-11 |
| 19 | 2,675 | 1,858.4 | 4,200 | 80,960 | 73,412 | 0 | 65.1 | 69.3 | 0.126 | 0.357 | team-13 |
| 20 | 2,675 | 1,920.5 | 4,200 | 73,412 | 88,143 | 0 | 66.2 | 69.2 | -0.126 | 0 | team-05 |

### Money and strength, tier-3 (clubs in that tier during the season)

| Season | Mean budget (k) | Mean committed (k) | Top-ups (k) | Cash during (k) | Cash after rollover (k) | Held at wages owed | Mean squad index | Mean XI index | Budget vs XI (Spearman) | XI vs finish (Spearman) | Winner |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 1,750 | 1,389.3 | 0 | 0 | 2,126 | 0 | 59.5 | 61.5 | n/a | 0.381 | team-21 |
| 2 | 1,903 | 1,491.3 | 874 | 2,126 | 4,353 | 0 | 61 | 63.2 | -0.634 | 0.874 | team-19 |
| 3 | 2,012.3 | 1,487.6 | 1,748 | 4,353 | 4,731 | 0 | 61.2 | 63.3 | -0.543 | 0.862 | team-17 |
| 4 | 2,121.5 | 1,671.9 | 2,622 | 4,731 | 6,305 | 0 | 62.4 | 64.3 | -0.194 | 0.587 | team-14 |
| 5 | 2,090.5 | 1,690.6 | 2,374 | 6,305 | 10,094 | 0 | 62.8 | 65.1 | 0.185 | 0.381 | team-20 |
| 6 | 2,145.1 | 1,670.1 | 2,811 | 10,094 | 9,657 | 0 | 63.2 | 65.7 | -0.418 | 0.479 | team-06 |
| 7 | 2,121.5 | 1,761.9 | 2,622 | 9,657 | 12,770 | 0 | 63.1 | 66.2 | 0.386 | 0.738 | team-07 |
| 8 | 2,121.5 | 1,819.3 | 2,622 | 12,770 | 16,658 | 0 | 64.1 | 67.4 | 0.617 | 0.024 | team-18 |
| 9 | 2,090.5 | 1,842.5 | 2,374 | 16,658 | 14,580 | 0 | 64.9 | 67.8 | 0.074 | 0.452 | team-06 |
| 10 | 2,035.9 | 1,846.6 | 1,937 | 14,580 | 21,698 | 0 | 64.8 | 68.1 | -0.247 | 0.548 | team-08 |
| 11 | 2,121.5 | 1,904.9 | 2,622 | 21,698 | 23,514 | 0 | 65.5 | 68.5 | -0.349 | 0.635 | team-10 |
| 12 | 2,176.1 | 1,968.6 | 3,059 | 23,514 | 19,072 | 0 | 66 | 68.3 | 0.007 | 0.275 | team-19 |
| 13 | 2,170.4 | 1,988.1 | 3,013 | 19,072 | 31,814 | 0 | 66.6 | 69 | 0.719 | 0.707 | team-23 |
| 14 | 2,121.5 | 1,984.1 | 2,622 | 31,814 | 27,233 | 0 | 66 | 68.7 | 0.463 | 0.81 | team-18 |
| 15 | 2,114 | 1,952 | 2,562 | 27,233 | 27,474 | 0 | 66.3 | 68.9 | 0.646 | 0.755 | team-17 |
| 16 | 2,066.9 | 1,883.4 | 2,185 | 27,474 | 30,197 | 0 | 66.4 | 68.9 | 0.395 | 0.349 | team-07 |
| 17 | 2,103.1 | 1,919.3 | 2,475 | 30,197 | 47,354 | 0 | 66.1 | 69.3 | -0.581 | 0.714 | team-01 |
| 18 | 2,121.5 | 1,899 | 2,622 | 47,354 | 28,225 | 0 | 65.6 | 68.5 | -0.039 | 0.072 | team-07 |
| 19 | 2,121.5 | 1,924.9 | 2,622 | 28,225 | 39,677 | 0 | 66 | 68.6 | 0.231 | 0.167 | team-12 |
| 20 | 2,121.5 | 1,875.4 | 2,622 | 39,677 | 34,000 | 0 | 66.2 | 69 | -0.54 | 0.571 | team-18 |

### Title concentration

| Tier | Distinct winners | Most titles | Longest run | Titles by club |
| --- | ---: | --- | --- | --- |
| tier-1 | 10 | team-01 (4) | team-01 (2) | team-01 4, team-03 3, team-05 3, team-02 2, team-06 2, team-11 2, team-10 1, team-14 1, team-15 1, team-24 1 |
| tier-2 | 13 | team-20 (3) | team-15 (1) | team-20 3, team-03 2, team-14 2, team-15 2, team-17 2, team-23 2, team-02 1, team-05 1, team-08 1, team-11 1, team-13 1, team-19 1, team-24 1 |
| tier-3 | 13 | team-07 (3) | team-21 (1) | team-07 3, team-18 3, team-06 2, team-17 2, team-19 2, team-01 1, team-08 1, team-10 1, team-12 1, team-14 1, team-20 1, team-21 1, team-23 1 |

Winners by season (tier 1 / tier 2 / tier 3):

1: team-03 / team-15 / team-21; 2: team-01 / team-23 / team-19; 3: team-01 / team-19 / team-17; 4: team-05 / team-17 / team-14; 5: team-01 / team-02 / team-20; 6: team-05 / team-14 / team-06; 7: team-02 / team-03 / team-07; 8: team-03 / team-20 / team-18; 9: team-02 / team-24 / team-06; 10: team-14 / team-20 / team-08; 11: team-05 / team-03 / team-10; 12: team-24 / team-20 / team-19; 13: team-01 / team-15 / team-23; 14: team-03 / team-08 / team-18; 15: team-15 / team-23 / team-17; 16: team-10 / team-17 / team-07; 17: team-06 / team-14 / team-01; 18: team-06 / team-11 / team-07; 19: team-11 / team-13 / team-12; 20: team-11 / team-05 / team-18.

A tier 3 winner that won tier 2 the next season: seasons 3, 4, 16. A tier 2 winner that won tier 1 the next season: seasons 8, 19.

### Cash growth (balances after each rollover, k)

| Season | Total, all clubs | Tier 1 total | Tier 2 total | Tier 3 total | Highest balance | team-07 | team-20 | team-17 | team-23 | team-03 |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 16,151 | 7,125 | 6,900 | 2,126 | team-21 3,975 | 975 | 0 | 0 | 975 | 2,375 |
| 2 | 29,028 | 17,325 | 7,350 | 4,353 | team-21 4,850 | 2,038 | 0 | 0 | 4,850 | 1,750 |
| 3 | 39,431 | 26,650 | 8,050 | 4,731 | team-19 7,850 | 1,601 | 0 | 3,975 | 4,225 | 1,125 |
| 4 | 49,982 | 31,325 | 12,352 | 6,305 | team-17 7,850 | 1,164 | 0 | 7,850 | 3,600 | 2,100 |
| 5 | 59,496 | 30,950 | 18,452 | 10,094 | team-17 7,225 | 727 | 3,975 | 7,225 | 2,975 | 1,575 |
| 6 | 68,674 | 39,763 | 19,254 | 9,657 | team-14 8,388 | 290 | 4,850 | 6,600 | 3,950 | 1,050 |
| 7 | 78,263 | 43,213 | 22,280 | 12,770 | team-14 7,763 | 4,265 | 5,825 | 5,975 | 4,825 | 4,925 |
| 8 | 88,214 | 47,128 | 24,428 | 16,658 | team-20 9,700 | 5,140 | 9,700 | 5,350 | 5,800 | 7,300 |
| 9 | 98,602 | 38,865 | 45,157 | 14,580 | team-20 10,675 | 6,115 | 10,675 | 4,725 | 5,275 | 6,675 |
| 10 | 108,305 | 52,317 | 34,290 | 21,698 | team-20 14,550 | 7,178 | 14,550 | 5,700 | 4,750 | 7,650 |
| 11 | 117,046 | 47,215 | 46,317 | 23,514 | team-20 15,525 | 6,741 | 15,525 | 5,175 | 4,225 | 11,525 |
| 12 | 125,833 | 63,190 | 43,571 | 19,072 | team-20 19,400 | 7,716 | 19,400 | 4,650 | 5,288 | 10,900 |
| 13 | 135,011 | 67,004 | 36,193 | 31,814 | team-20 18,775 | 8,779 | 18,775 | 4,125 | 9,263 | 10,275 |
| 14 | 144,249 | 71,504 | 45,512 | 27,233 | team-20 18,150 | 9,754 | 18,150 | 5,188 | 8,738 | 12,650 |
| 15 | 153,864 | 68,267 | 58,123 | 27,474 | team-20 19,125 | 10,817 | 19,125 | 9,163 | 12,613 | 12,025 |
| 16 | 163,236 | 69,819 | 63,220 | 30,197 | team-20 18,600 | 14,792 | 18,600 | 13,038 | 11,988 | 11,400 |
| 17 | 172,939 | 78,182 | 47,403 | 47,354 | team-20 18,075 | 15,855 | 18,075 | 12,413 | 12,963 | 10,775 |
| 18 | 182,117 | 72,932 | 80,960 | 28,225 | team-07 19,830 | 19,830 | 17,550 | 13,388 | 13,838 | 11,750 |
| 19 | 191,295 | 78,206 | 73,412 | 39,677 | team-07 19,305 | 19,305 | 17,025 | 14,263 | 13,213 | 12,813 |
| 20 | 200,473 | 78,330 | 88,143 | 34,000 | team-07 18,780 | 18,780 | 17,900 | 15,238 | 12,588 | 12,376 |

Tier totals here are for the clubs in each tier after the rollover. Clubs at a balance of 0 after the last rollover: 2 of 24.

### Match-day saves (owner item 36)

| Season | Saves | Checkpoint, first to last (MB) | Progress, last (MB) | Save, mean (ms) | Save, most (ms) | Saving, whole season (s) | Load, mean (ms) | Load, most (ms) | Opening save (ms) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 20 | 3.85 to 4.97 | 1.28 | 804 | 946 | 16.1 | 545 | 633 | 661 |
| 2 | 20 | 5.88 to 7.04 | 1.33 | 1,099 | 1,247 | 22.0 | 903 | 991 | 796 |
| 3 | 20 | 6.43 to 7.63 | 1.37 | 1,161 | 1,382 | 23.2 | 1,046 | 1,159 | 767 |
| 4 | 20 | 6.97 to 8.18 | 1.38 | 1,282 | 1,498 | 25.6 | 1,281 | 1,543 | 1,031 |
| 5 | 20 | 7.48 to 8.69 | 1.39 | 1,485 | 1,906 | 29.7 | 1,535 | 1,893 | 1,064 |
| 6 | 20 | 7.96 to 9.17 | 1.39 | 1,575 | 1,840 | 31.5 | 1,666 | 1,878 | 1,083 |
| 7 | 20 | 8.50 to 9.74 | 1.42 | 1,743 | 1,910 | 34.8 | 1,930 | 2,141 | 1,170 |
| 8 | 20 | 9.00 to 10.25 | 1.42 | 1,771 | 2,088 | 35.4 | 2,079 | 2,262 | 1,162 |
| 9 | 20 | 9.49 to 10.75 | 1.44 | 1,833 | 2,018 | 36.7 | 2,265 | 2,616 | 1,312 |
| 10 | 20 | 9.99 to 11.25 | 1.44 | 2,059 | 2,437 | 41.2 | 2,501 | 2,944 | 1,404 |
| 11 | 20 | 10.51 to 11.78 | 1.45 | 2,150 | 2,468 | 43.0 | 2,778 | 3,195 | 1,762 |
| 12 | 20 | 11.03 to 12.31 | 1.47 | 2,219 | 2,788 | 44.4 | 2,891 | 3,187 | 1,601 |
| 13 | 20 | 11.54 to 12.83 | 1.48 | 2,507 | 3,016 | 50.1 | 3,271 | 4,099 | 1,733 |
| 14 | 20 | 12.05 to 13.36 | 1.50 | 2,565 | 3,362 | 51.3 | 3,436 | 4,404 | 1,837 |
| 15 | 20 | 12.61 to 13.93 | 1.51 | 2,611 | 2,980 | 52.2 | 3,889 | 4,962 | 1,775 |
| 16 | 20 | 13.11 to 14.43 | 1.51 | 2,742 | 3,558 | 54.8 | 3,973 | 5,172 | 1,901 |
| 17 | 20 | 13.69 to 15.02 | 1.53 | 2,880 | 3,600 | 57.6 | 4,317 | 4,812 | 2,233 |
| 18 | 20 | 14.28 to 15.59 | 1.51 | 3,061 | 3,740 | 61.2 | 4,262 | 4,671 | 2,157 |
| 19 | 20 | 14.88 to 16.21 | 1.52 | 3,043 | 3,259 | 60.9 | 4,621 | 5,140 | 2,204 |
| 20 | 20 | 15.43 to 16.75 | 1.51 | 3,380 | 3,909 | 67.6 | 4,843 | 5,244 | 2,627 |

### What the save holds at each season opening (owner item 32; MB of JSON)

| Opening of season | Whole state | Lifecycle | of which retired players | historical roster packs | skill ledger | transitions | Economy | of which economy ledger | cash ledger | Nationality ledger | Career projection | Retired players (count) | Economy ledger entries |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 5.71 | 4.49 | 0.15 | 2.04 | 0.36 | 0.17 | 0.80 | 0.61 | 0.01 | 0.04 | 0.19 | 114 | 921 |
| 3 | 6.26 | 4.79 | 0.21 | 2.04 | 0.38 | 0.33 | 0.96 | 0.76 | 0.02 | 0.06 | 0.26 | 161 | 1,156 |
| 4 | 6.80 | 5.03 | 0.25 | 2.05 | 0.39 | 0.50 | 1.21 | 0.98 | 0.04 | 0.08 | 0.29 | 192 | 1,508 |
| 5 | 7.30 | 5.28 | 0.29 | 2.05 | 0.40 | 0.66 | 1.41 | 1.17 | 0.05 | 0.09 | 0.32 | 227 | 1,803 |
| 6 | 7.78 | 5.53 | 0.33 | 2.05 | 0.41 | 0.83 | 1.60 | 1.34 | 0.07 | 0.11 | 0.34 | 260 | 2,072 |
| 7 | 8.32 | 5.78 | 0.38 | 2.05 | 0.42 | 0.99 | 1.85 | 1.57 | 0.08 | 0.13 | 0.35 | 296 | 2,427 |
| 8 | 8.82 | 6.05 | 0.43 | 2.05 | 0.43 | 1.16 | 2.05 | 1.76 | 0.10 | 0.14 | 0.37 | 332 | 2,709 |
| 9 | 9.30 | 6.29 | 0.47 | 2.06 | 0.44 | 1.32 | 2.25 | 1.94 | 0.12 | 0.16 | 0.39 | 364 | 2,989 |
| 10 | 9.81 | 6.51 | 0.50 | 2.05 | 0.45 | 1.49 | 2.51 | 2.17 | 0.13 | 0.17 | 0.40 | 391 | 3,353 |
| 11 | 10.33 | 6.77 | 0.55 | 2.05 | 0.46 | 1.66 | 2.72 | 2.37 | 0.15 | 0.19 | 0.42 | 431 | 3,656 |
| 12 | 10.84 | 7.05 | 0.60 | 2.06 | 0.48 | 1.82 | 2.93 | 2.55 | 0.16 | 0.21 | 0.43 | 467 | 3,940 |
| 13 | 11.35 | 7.27 | 0.64 | 2.06 | 0.48 | 1.99 | 3.18 | 2.79 | 0.18 | 0.22 | 0.45 | 494 | 4,303 |
| 14 | 11.86 | 7.54 | 0.68 | 2.05 | 0.49 | 2.16 | 3.39 | 2.97 | 0.20 | 0.24 | 0.47 | 529 | 4,593 |
| 15 | 12.42 | 7.81 | 0.73 | 2.06 | 0.51 | 2.32 | 3.64 | 3.21 | 0.21 | 0.26 | 0.48 | 565 | 4,950 |
| 16 | 12.91 | 8.04 | 0.77 | 2.06 | 0.52 | 2.49 | 3.86 | 3.41 | 0.23 | 0.27 | 0.50 | 601 | 5,267 |
| 17 | 13.50 | 8.33 | 0.83 | 2.06 | 0.53 | 2.66 | 4.12 | 3.65 | 0.25 | 0.29 | 0.52 | 640 | 5,633 |
| 18 | 14.09 | 8.63 | 0.88 | 2.07 | 0.55 | 2.83 | 4.37 | 3.88 | 0.26 | 0.30 | 0.53 | 681 | 5,988 |
| 19 | 14.69 | 8.94 | 0.95 | 2.07 | 0.57 | 3.00 | 4.64 | 4.12 | 0.28 | 0.32 | 0.55 | 732 | 6,356 |
| 20 | 15.23 | 9.20 | 0.99 | 2.07 | 0.60 | 3.16 | 4.88 | 4.35 | 0.29 | 0.33 | 0.57 | 765 | 6,699 |
| 21 | 15.75 | 9.45 | 1.03 | 2.06 | 0.60 | 3.33 | 5.11 | 4.55 | 0.31 | 0.35 | 0.60 | 797 | 7,017 |

### Export V10 and import into a fresh store, at each season opening

| Opening of season | Export (bytes) | Export (s) | Export peak heap (MB) | Import (s) | Import peak heap (MB) | Reload (s) | Same state | Re-export same | Heap after load (MB) | Stored rows (MB) | Kept archives |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 3,911,706 | 1.8 | 216 | 5.2 | 249 | 0.5 | PASS | PASS | 108 | 22.1 | 65 |
| 3 | 7,348,528 | 2.7 | 292 | 9.9 | 275 | 0.6 | PASS | PASS | 118 | 33.6 | 133 |
| 4 | 10,518,775 | 3.8 | 357 | 14.5 | 306 | 0.8 | PASS | PASS | 149 | 41.7 | 195 |
| 5 | 13,953,340 | 5.0 | 411 | 19.2 | 304 | 0.9 | PASS | PASS | 152 | 50.2 | 263 |
| 6 | 17,640,905 | 6.7 | 366 | 26.5 | 314 | 1.1 | PASS | PASS | 155 | 58.8 | 337 |
| 7 | 21,462,778 | 7.9 | 398 | 31.1 | 348 | 1.1 | PASS | PASS | 159 | 67.7 | 414 |
| 8 | 25,017,563 | 9.7 | 533 | 38.2 | 389 | 1.4 | PASS | PASS | 163 | 76.4 | 485 |
| 9 | 28,224,192 | 9.5 | 583 | 37.5 | 400 | 1.3 | PASS | PASS | 176 | 84.5 | 547 |
| 10 | 31,360,259 | 11.2 | 640 | 46.1 | 448 | 1.6 | PASS | PASS | 179 | 92.4 | 609 |
| 11 | 34,893,749 | 12.2 | 672 | 51.8 | 455 | 1.8 | PASS | PASS | 183 | 101.0 | 680 |
| 12 | 38,492,652 | 14.0 | 586 | 54.8 | 468 | 1.7 | PASS | PASS | 186 | 109.7 | 751 |
| 13 | 41,940,842 | 17.2 | 599 | 66.3 | 458 | 2.3 | PASS | PASS | 190 | 118.2 | 819 |
| 14 | 45,060,052 | 16.9 | 633 | 69.9 | 501 | 2.5 | PASS | PASS | 194 | 126.2 | 881 |
| 15 | 47,926,484 | 17.9 | 657 | 70.9 | 527 | 2.4 | PASS | PASS | 208 | 133.6 | 937 |
| 16 | 51,194,111 | 17.5 | 700 | 78.9 | 547 | 2.6 | PASS | PASS | 211 | 142.0 | 1,002 |
| 17 | 54,619,526 | 22.2 | 738 | 84.4 | 566 | 2.8 | PASS | PASS | 215 | 150.5 | 1,070 |
| 18 | 58,029,273 | 21.8 | 779 | 87.2 | 601 | 2.8 | PASS | PASS | 221 | 159.2 | 1,138 |
| 19 | 61,848,809 | 23.4 | 792 | 94.9 | 668 | 2.9 | PASS | PASS | 225 | 168.4 | 1,215 |
| 20 | 65,828,642 | 24.9 | 849 | 98.8 | 636 | 3.1 | PASS | PASS | 229 | 177.9 | 1,295 |
| 21 | 69,483,971 | 25.7 | 865 | 106.7 | 726 | 3.3 | PASS | PASS | 243 | 186.8 | 1,369 |

### Seasons with user matches (owner item 42)

| Season | User matches | Changed elevens | Record version | Mid-season export at day | Mid-season export (bytes) | Import (s) | Resumed season = uninterrupted | Persisted = uninterrupted |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 3 | 14 | 7 | `LC_COMPLETED_TIERED_SEASON_RECORD_V2` | 10 | 8,983,136 | 12.2 | PASS | PASS |
| 8 | 14 | 7 | `LC_COMPLETED_TIERED_SEASON_RECORD_V2` | 10 | 26,668,213 | 40.3 | PASS | PASS |
| 14 | 14 | 7 | `LC_COMPLETED_TIERED_SEASON_RECORD_V2` | 10 | 46,538,113 | 71.8 | PASS | PASS |
| 20 | 14 | 7 | `LC_COMPLETED_TIERED_SEASON_RECORD_V2` | 10 | 67,702,101 | 105.2 | PASS | PASS |

### Call-ups and squads

| Season | Call-ups | Protection hits | Fewest available for a fixture | National squad sizes | Fuller searches | Free-agent pool | Kept archives | Digests |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 206 | 45 | 14 | 12 to 13 | 0 | 48 | 65 | 127 |
| 2 | 202 | 80 | 14 | 11 to 13 | 16 | 48 | 68 | 124 |
| 3 | 208 | 23 | 14 | 13 to 13 | 0 | 48 | 62 | 130 |
| 4 | 208 | 58 | 14 | 13 to 13 | 0 | 48 | 68 | 124 |
| 5 | 208 | 58 | 14 | 13 to 13 | 0 | 48 | 74 | 118 |
| 6 | 208 | 32 | 14 | 13 to 13 | 0 | 48 | 77 | 115 |
| 7 | 208 | 14 | 14 | 13 to 13 | 0 | 48 | 71 | 121 |
| 8 | 208 | 26 | 14 | 13 to 13 | 0 | 48 | 62 | 130 |
| 9 | 208 | 14 | 14 | 13 to 13 | 0 | 48 | 62 | 130 |
| 10 | 208 | 34 | 14 | 13 to 13 | 0 | 48 | 71 | 121 |
| 11 | 208 | 20 | 14 | 13 to 13 | 0 | 48 | 71 | 121 |
| 12 | 208 | 14 | 14 | 13 to 13 | 0 | 48 | 68 | 124 |
| 13 | 208 | 28 | 14 | 13 to 13 | 0 | 48 | 62 | 130 |
| 14 | 208 | 24 | 14 | 13 to 13 | 0 | 48 | 56 | 136 |
| 15 | 208 | 32 | 14 | 13 to 13 | 0 | 48 | 65 | 127 |
| 16 | 208 | 34 | 14 | 13 to 13 | 0 | 48 | 68 | 124 |
| 17 | 208 | 22 | 14 | 13 to 13 | 0 | 48 | 68 | 124 |
| 18 | 208 | 18 | 14 | 13 to 13 | 0 | 48 | 77 | 115 |
| 19 | 208 | 42 | 14 | 13 to 13 | 0 | 48 | 80 | 112 |
| 20 | 208 | 32 | 14 | 13 to 13 | 0 | 48 | 74 | 118 |

### Browser import (owner item 37)

| Measure | Value |
| --- | ---: |
| Export imported (bytes) | 69,483,971 |
| Browser | Chromium 141.0.7390.37 headless (Playwright) |
| Import time (s) | 89.8 |
| Process-tree PSS before import (MiB) | 355 |
| Peak process-tree PSS (MiB) | 955 |
| Peak process-tree RSS (MiB) | 1161 |
| PSS 5 s after import (MiB) | 613 |
| Peak page main-thread JS heap (MiB) | 17 |
| Budget (MiB) | 768 |
| Verdict | FAIL |

## 6. Deviations

1. **Four user seasons, not three.** The run used stage 5B's command unchanged, with user matches in seasons 3, 8, 14 and 20, so item 42 covers four seasons, one more than asked.
2. **No script changed.** The summary JSON was made from the report script's `--summary` output with a one-off `node -e` step in the scratch area (not committed): it renames `summaryVersion` to `LC_STEP5_STAGE5D_PROOF_SUMMARY_V1`, adds the per-item verdicts, the soak's peak RSS, both browser runs, the full hashes and a few per-season fields from `seasons.jsonl`, and drops nothing that the report tables use.
3. **The browser measure was run twice** on the same export, because PSS moves between runs (stage 5B). Both runs are over budget; the report tables show the first.
4. **The soak's peak RSS was sampled**, not taken from `/usr/bin/time`, which this container lacks. `VmHWM` is the kernel's own high-water mark, so sampling only delays reading it.
5. **Raw outputs are not committed**: the store (about 190 MB), the season 21 export, `seasons.jsonl`, `match-days.jsonl`, the logs and the browser results stay in the scratch area of this session.

## 7. Not verified

- Firefox, Windows and the owner's PC: item 37 was measured only in Playwright's headless Chromium 141 on Linux. [Inference] Other browsers will give other figures.
- Save and load times in IndexedDB: item 36's times are from the Node disk store, not a browser.
- A browser that imports and then plays on: the import was checked to finish and show season 21; no match was played after it in the browser.
- Other seeds and clubs: one seed, one managed club. Stage 5C's seven-seed comparison is not repeated here.
- Case (c) of stage 5C (no legal naming at all, `INTERNATIONAL_SQUAD_BELOW_MINIMUM`) did not occur, so its handling is not exercised.
- Unit tests, lint and the full `verify.yml` were not run locally: no code changed. Hosted `pr-gate` runs on the pull request.
- Owner gates: none is marked passed here.

## 8. Owner questions

1. **Item 37, import memory over budget (955 to 967 MiB against 768 MiB at 20 seasons).**
   - **A (recommended): a memory stage for the three-tier import.** Find where the worker or storage peak comes from (it is near the end of the import, and not in the page's heap), then write archive rows in bounded batches and release each before the next, with the season 21 export of this run as the measure. No persisted format need change. [Inference] The goal is to bring the peak under 768 MiB with room to spare.
   - B: raise budget 8 for three-tier careers. Not recommended: the peak grows with the career, so it only moves the problem.
   - C: keep fewer archives in long careers. This changes what the user keeps and needs a new version.
2. **Item 36, match-day saves.** Saves reach 3.4 s mean and loads 4.8 s by season 20, because each match day rewrites the whole opening. **Recommended: build the per-day progress version** (save the progress only, about 1.5 MB, with the opening written once a season). B: leave as is.
3. **Item 32, history in the save** grows about 0.45 MB a season (15.75 MB state at season 21). **Recommended: move retired players and the old ledger entries into finished-season rows in the same stage as question 2**, since both make the opening smaller. B: leave it, since it is now a known, linear growth.
4. **Item 27, caps.** Titles were spread (10 tier 1 champions in 20 seasons), and cash piles up unused: 200,473k across the clubs by season 20, tier 1 clubs spending 50% to 65% of their budgets. **Recommended: no cap on titles now; decide whether cash should have a use or a ceiling**, since today it only accumulates. B: cap balances. C: leave everything as is.
5. **Squads of 11 or 12 in a jointly named window.** Stage 5C's joint naming gave nations 07 and 08 squads below 13 in season 2. **Recommended: accept** (legal, rare, every club still protected). B: try to restore covers after all nations have their elevens, which would change stage 5C's rule.
