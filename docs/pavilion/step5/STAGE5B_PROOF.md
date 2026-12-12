# Plan step 5, stage 5B: the proof run of the three-tier world

Branch `step5/proof`, from `main` at `323bfbd`. Inputs: the design (`docs/design/MULTI_TIER_WORLD_AND_INTERNATIONALS.md`, section 10, row "5 Proof", and section 13.7), the stage reports in this folder (especially stage 3C, 4A and 4C), and the owner's items 27 to 42 (`docs/decisions/OWNER_DECISIONS_2026-12-07.md`).

**Headline: FAIL.** The 20-season proof run on the new recorded seed `lcxxvi-step5-proof-v1` stopped in season 2. On the way to the first international window (squads named on 2028-03-10), nation-08 could not be named: `INTERNATIONAL_SQUAD_SEARCH_LIMIT:nation-08:window-1: no legal eleven within 20000 elevens tried`. A career on this seed cannot get past its save of 2028-03-07: every attempt to play the next match day stops with that error. The same failure happens with user matches in season 1, and in the existing stage 3B driver with other world and career ids. Four more new seeds played three seasons without it. As the brief requires, the run was stopped there and nothing was fixed.

Season 1 passed every check: persisted and unpersisted hashes equal at every match day and at the season's end, export V10 and import into a fresh store, call-up protection, legal national squads, tier sizes, and the economy and cash ledgers. In a separate one-season run with 14 user matches, the season resumed after a mid-season export and import ended on the same `careerSeasonSha256`, record and next opening as the uninterrupted run (owner item 42, one season, not the three asked for).

The 20-season measurements (owner items 27, 32, 36 and 37) were **not run**: the soak never reached them. Season 1 figures are given below so the method can be checked.

## What was built

All new files are scripts and this report. No game, simulation, economy, persistence or interface code changed, and no persisted format changed.

| File | What it does |
| --- | --- |
| `scripts/step5/tiered-proof-soak.ts` | The proof soak. A new 24-club career (world state V9, user matches allowed) played match day by match day, as the web app plays it, through the stage 4A and 4C store path on an on-disk store (`scripts/step5/disk-tiered-store.ts`). Every match day is played from the save loaded back from the store, committed, and loaded again. An unpersisted twin plays the same career in memory with the same inputs and is never saved; every match day's state hash and each season's `careerSeasonSha256`, record and next opening must equal the persisted path's. At every season opening the career is exported V10 (streamed), imported into a fresh store (streamed), loaded there and exported again. In the chosen seasons the user plays every tier fixture of the managed club through `prepareTieredUserMatch`, the match played to its end by the fixture autopilot, and `playTieredWorldToNextMatchDayAsync` (the stage 4C path, not the interface): odd rounds with a changed eleven, even rounds with the policy's. After match day 10 of those seasons the career is exported, imported into a fresh store and played on there to the season's end, and must end as the twin does. It checks the invariants below every season, records the measurements, keeps a log, and can resume after a restart (`--resume`). An error the engine raises stops the run and is recorded as a FAIL. |
| `scripts/step5/tiered-proof-browser-import.ts` | Owner item 37. Serves the built app on its own port, launches Playwright's Chromium as a server so its process id is known, imports an export through the three-tier screen's import control in a fresh context, and samples the browser's whole process tree (PSS and RSS from `/proc/<pid>/smaps_rollup`) every 200 ms, as budget 8 in `docs/PERFORMANCE_BUDGETS.md` is measured. |
| `scripts/step5/tiered-proof-report.ts` | Turns the soak's work directory into this report's tables and a compact JSON summary. |
| `docs/pavilion/step5/stage5b-proof-summary.json` | The compact summary (11 KB): both soak runs, the five stage 3B driver seeds, the season 2 nation-08 pool and the browser result. |

The eight-team soak (`scripts/long-career-soak.ts`) drives the eight-team career service and its repositories, which the three-tier world does not use, so the three-tier soak is a new script beside the other step 5 tools rather than a change to it. The eight-team soak was not repeated: stage 4C showed its path unchanged.

## How it was run

Machine: Linux container (kernel 6.18), Intel Xeon at 2.10 GHz, 4 logical CPUs, 17 GB, Node v22.23.5, run with `--expose-gc`. Another session's browser tests were running on the same machine, so times are indicative.

Proof run, at `934a35a` (the soak script as committed):

`NODE_OPTIONS=--max-old-space-size=6144 node --expose-gc --import tsx scripts/step5/tiered-proof-soak.ts --work-dir <dir> --seasons 20 --seed lcxxvi-step5-proof-v1 --managed team-12 --user-seasons 3,8,14,20 --mid-day 10 --keep-export-season 20`

World `world-step5-proof`, career `career-step5-proof`, start 2027-03-01, managed club `team-12` (tier 2), new career opening `stateSha256` `5073c515cfc3…`. Started 03:33:26 UTC, stopped 03:39:20 UTC on 12 December 2026 (355 s), exit 1.

User-match run, at `934a35a`, the same seed and club with user matches in season 1 only:

`NODE_OPTIONS=--max-old-space-size=6144 node --expose-gc --import tsx scripts/step5/tiered-proof-soak.ts --work-dir <dir> --seasons 1 --seed lcxxvi-step5-proof-v1 --managed team-12 --user-seasons 1 --mid-day 10 --keep-export-season 1`

Exit 0, 411 s, no failure.

## Checks

| Check | Command | Revision | Result |
| --- | --- | --- | --- |
| Build | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | `323bfbd` (worktree after `npm ci`) | PASS, exit 0 |
| Typecheck, tools and scripts | `npx tsc -p tsconfig.tools.json --noEmit` | `acc3090` | PASS, exit 0 |
| Lint and boundaries | `npm run lint` | `acc3090` | PASS, exit 0 |
| Web build (for the browser measure) | `npm run build` | `323bfbd` app code | PASS, exit 0 |
| 20-season proof soak | the proof run command above | `934a35a` | **FAIL**: stopped in season 2 (`INTERNATIONAL_SQUAD_SEARCH_LIMIT:nation-08:window-1`); season 1 PASS |
| Every nation names a legal squad every window | proof soak | `934a35a` | **FAIL** in season 2, window 1 (nation-08); PASS in season 1 (16 of 16 squads) |
| Call-up protection | proof soak | `934a35a` | PASS, season 1 (fewest available players in a window 14; 206 call-ups, 45 protection hits); NOT RUN from season 2 |
| Tier sizes | proof soak | `934a35a` | PASS, season 1; NOT RUN from season 2 |
| Every club's budget and cash ledger validate, no balance below 0 | proof soak | `934a35a` | PASS, season 1 (the economy during the season, after the rollover, and as reloaded; lowest balance 0k); NOT RUN from season 2 |
| Persisted hashes equal unpersisted | proof soak | `934a35a` | PASS for the 20 match days of season 1, its close, and the 3 match days of season 2 played before the stop |
| Export V10, import into a fresh store, reload | proof soak | `934a35a` | PASS at the season 2 opening (same state hash; re-export the same file apart from its kind); NOT RUN from season 3 |
| Item 42: a season with user matches, resumed after a mid-season export and import, equals the uninterrupted run | user-match run | `934a35a` | PASS for 1 season (14 user matches); NOT RUN for the 3 seasons asked for |
| Item 27: title concentration and cash growth over 20 seasons | proof soak | `934a35a` | NOT RUN (season 1 only, below) |
| Item 32: history inside the save over 20 seasons | proof soak | `934a35a` | NOT RUN (season 1 only, below) |
| Item 36: match-day save size and time over 20 seasons | proof soak | `934a35a` | NOT RUN (season 1 only, below) |
| Item 37: browser import peak memory at season 20 against 768 MiB | `node --import tsx scripts/step5/tiered-proof-browser-import.ts --export <season-21-opening> --season 21` | | NOT RUN: no season 20 export exists. The method was checked on a season 2 export (below) |
| Reproduction in the stage 3B driver | `node --import tsx scripts/step5/tiered-career-run.ts --seasons 2 --seed lcxxvi-step5-proof-v1 --managed team-12` | `934a35a` | Same failure (exit 1, see below) |
| Four more seeds | `node --import tsx scripts/step5/tiered-career-run.ts --seasons 3 --seed lcxxvi-step5-proof-v<N> --managed team-12`, N = 2 to 5 | `934a35a` | PASS, each 3 seasons, every driver invariant held |
| Hosted `pr-gate` and `verify.yml` | on the final head | | recorded in the pull request description, so this report does not change the head it reports on |

No unit test was added, and the 20-season run is not in the unit suite or CI.

## The failure

**What happens.** Season 2 of the career on seed `lcxxvi-step5-proof-v1` names its window 1 squads on 2028-03-10, which is also round 4's match day. Nations are named in id order. Nation-08 is last; the stage 3A pass-over rule cannot name a legal eleven, and the stage 3B part 2 fuller search (owner decision 25, layer 2) stops at its limit of 20,000 elevens (`FULLER_SEARCH_ELEVEN_LIMIT`, `packages/simulation/src/tiered-call-ups.ts`) with `INTERNATIONAL_SQUAD_SEARCH_LIMIT`. The season cannot go on. In the web app the user's "Play to the next match day" from the save of 2028-03-07 (revision 24, `stateSha256` `96b307d3af22…`) would stop with the same error every time; there is no way past it.

**Reproduced four ways, all at `934a35a`:**

1. The proof run, every match on auto: season 1 ended normally (`careerSeasonSha256` `78565400e7dd…`, tier champions team-03, team-15 and team-21); season 2 played match days 1 to 3 and stopped going to match day 4.
2. The same career with the user playing all 14 of team-12's tier fixtures in season 1 (a different season 1, `0d48029195fd…`): the same error in season 2, window 1, nation-08. Resumed from its stored save of 2028-03-07, it stopped again with the same error, so it is repeatable from the store.
3. The existing stage 3B driver (`scripts/step5/tiered-career-run.ts`, no persistence and none of this stage's code), with that driver's own world and career ids, so a different season 1 (`516b0e9190d7…`, champion team-05): the same error in season 2, window 1, nation-08.
4. The disk store of run 1 kept the stopped save, so the failing input is available to whoever fixes it (not committed; the commands above rebuild it in about 6 minutes).

User matches therefore do not cause it, and nor does the persistence or this stage's script.

**How common.** The same driver on four more new seeds (`lcxxvi-step5-proof-v2` to `-v5`, team-12, three seasons each) completed every season with every invariant holding. So it is seed-dependent: 1 of 5 new base seeds stopped within three seasons. Stage 3B part 2's three seeds played five seasons, and stage 3C and 4C's pinned seed ten. [Inference] A longer run on any seed may meet it later, since nation pools drift with the lifecycle; this run cannot say how often.

**Nation-08's pool at the season 2 opening** (proof run's save, from the world the season is played with):

| Measure | Nation-08 | Other nations, range |
| --- | ---: | --- |
| Players of the nation in club squads | 57 | 55 to 66 |
| Keepers | 5 | 5 to 12 |
| Clubs holding the nation's players | 15 | 17 to 21 |
| Most each club could release under protection, ignoring other nations (players / keepers / bowling-capable) | 36 / 5 / 15 | 36 to 44 / 4 to 11 / 13 to 24 |

All five nation-08 keepers are at three clubs: team-08 (2 of its 3 keepers), team-15 (2 of 3) and team-23 (1 of 2), which also hold 39 of the 57 players. Each of those clubs can release at most one or two keepers and one to three bowling-capable players before protection (14 players, a keeper, 6 bowling-capable) stops it.

[Inference] Judged alone, nation-08 could name a legal eleven: the upper bounds above are well over 11 players, 1 keeper and 5 bowling-capable players. The failure most likely comes from the seven nations named before it taking the same clubs' spare places (each call-up uses up a club's room under protection), and then either no legal eleven being left, or one being left that the fuller search does not reach within 20,000 elevens. Which of the two it is was not established; that needs the call-ups of nations 1 to 7 on the naming day and an exhaustive search, which is diagnosis for the fix, not measurement.

## Season 1 results (the proof run)

### Headline

| Season | User matches | Managed tier, finish | `careerSeasonSha256` | Persisted = unpersisted | Protection | Legal squads | Tier sizes | Economy and cash | Stage 3B checks | Champion | Match-day checkpoint, last (MB) | Export (MB) | Import (s) | Stored (MB) | Wall (min) |
| --- | ---: | --- | --- | --- | --- | --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 0 | tier-2, 6 | `78565400e7dd` | PASS | PASS | PASS | PASS | PASS | PASS | team-03 | 4.97 | 3.9 | 5.3 | 22.1 | 4.9 |
| 2 | | | | PASS (match days 1 to 3) | | **FAIL** | | | | | 6.03 (day 3) | | | | |

"Stage 3B checks" are stage 3B's other driver checks: the lifecycle validates, every player has a nationality, squads of 18 to 22 (all 20), each player in one squad, free-agent pool 48 to 120 (48). "Persisted = unpersisted" covers every match day's state hash, the `careerSeasonSha256`, the record (`recordSha256` and its canonical JSON), the digest set and the next opening, and the export and import at the next opening.

### Money and strength by tier, season 1

Figures for the eight clubs in each tier during the season. The squad and XI indexes are stage 3B's descriptive strength index (a player's T20 batting mean or bowling mean, whichever is higher; the XI is policy V2's), not a game rule. Spearman is a rank correlation over the tier's eight clubs.

| Tier | Mean budget (k) | Mean committed (k) | Cash top-ups (k) | Cash after the rollover (k) | Mean squad index | Mean XI index | XI against finish (Spearman) | Winner |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 1 | 2,500 | 1,623.9 | 0 | 7,125 | 62.2 | 63.9 | 0.714 | team-03 |
| 2 | 2,100 | 1,530.1 | 0 | 6,900 | 61.3 | 63.3 | 0.826 | team-15 |
| 3 | 1,750 | 1,389.3 | 0 | 2,126 | 59.5 | 61.5 | 0.381 | team-21 |

Every club starts with 0 cash, so season 1 has no top-ups, and budget against strength cannot be compared within a tier (every club has its tier's figure). After the rollover 9 clubs held cash (16,151k in all: three title bonuses of 3,000k and eight assisting fees of 1,500k, less the first top-ups for season 2); the highest was team-21, 3,975k (tier 3 winner, promoted). Moves: team-02 and team-07 down from tier 1; team-15 and team-09 up and team-10 and team-13 down from tier 2; team-21 and team-23 up from tier 3.

Title concentration and cash growth (owner item 27) need many seasons; one season gives one winner a tier. **NOT RUN.**

### Match-day saves, season 1 (owner item 36)

| Season | Saves | Checkpoint, first to last (MB) | Progress, last (MB) | Save, mean (ms) | Save, most (ms) | Saving, whole season (s) | Load, mean (ms) | Load, most (ms) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 20 | 3.85 to 4.97 | 1.28 | 738 | 931 | 14.8 | 566 | 727 |
| 2 (days 1 to 3) | 3 | 5.88 to 6.03 | 0.32 | 1,006 | 1,052 | | 783 | 794 |

A match-day checkpoint is the whole season opening plus the progress; the opening grew from 3.69 MB (season 1) to 5.71 MB (season 2). MB here is 1,000,000 bytes. The 20-season trend is **NOT RUN**.

### What the save holds at the season 2 opening (owner item 32)

| Part | MB of JSON |
| --- | ---: |
| Whole state | 5.71 |
| Lifecycle | 4.49 |
| of which historical roster packs | 2.04 |
| of which the active roster pack | 1.02 |
| of which the skill ledger | 0.36 |
| of which retired players (114) | 0.15 |
| of which transitions | 0.17 |
| Economy | 0.80 |
| of which the economy ledger (921 entries) | 0.61 |
| of which the cash ledger (20 entries) | 0.01 |
| Career projection | 0.19 |
| Nationality ledger (234 entries) | 0.04 |

One season gives no growth rate. **NOT RUN** for 20 seasons.

### Export V10 and import at the season 2 opening

| Export (bytes) | Export (s) | Export peak heap (MB) | Import into a fresh store (s) | Import peak heap (MB) | Reload (s) | Same state | Re-export the same file | Heap after load (MB) | Stored rows (MB) | Kept archives |
| ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| 3,911,706 | 1.7 | 225 | 5.3 | 203 | 0.5 | PASS | PASS | 108 | 22.1 | 65 |

Heap is Node's `heapUsed`: after two forced collections for "after load", sampled every 20 ms for "peak". Season 1 had 206 call-ups, 45 protection hits, national squads of 12 or 13, no fuller search, and 14 as the fewest available players any club had for a fixture.

## Owner item 42: a season with user matches, resumed

The user-match run (season 1, team-12 in tier 2):

| User matches | Changed elevens | Record version | Mid-season export after match day 10 (bytes) | Import (s) | Resumed season = uninterrupted | Persisted = uninterrupted |
| ---: | ---: | --- | ---: | ---: | --- | --- |
| 14 | 7 | `LC_COMPLETED_TIERED_SEASON_RECORD_V2` | 2,201,675 | 2.9 | PASS | PASS |

The user played all 14 tier fixtures: rounds 2, 4 and so on with the policy's eleven ("Pick for me"), rounds 1, 3 and so on with one like-for-like change (for example p225 out, p224 in). The record holds 14 `USER_MATCH` completions. The season was played three ways: from the store with a load before and after every match day; in memory without saving (the uninterrupted run); and from the mid-season export imported into a fresh store and played to its end there. All three ended on the same `careerSeasonSha256` (`0d48029195fd…`), record (`recordSha256` `f39c866d714f…` and the same canonical JSON), digest set and next opening (`d7db4bcdb0d0…`). An earlier run of the script before it was committed, the only difference being how an engine error is recorded, exported after match day 3 instead and gave the same hashes.

This replaces the check stage 4C removed from its unit test (deviation 12) for one season only. The proof run's user seasons (3, 8, 14 and 20) were never reached, so the three seasons asked for are **NOT RUN**.

## Owner item 37: browser import peak memory

**NOT RUN at season 20**: the soak stopped in season 2, so no season 20 export exists.

To check the method, the user-match run's season 2 opening export (3,903,222 bytes, one finished season) was imported in the browser:

`node --import tsx scripts/step5/tiered-proof-browser-import.ts --export <season-2-opening.lcxxvi> --season 2`

| Measure | Value |
| --- | ---: |
| Browser | Chromium 141.0.7390.37 headless shell (Playwright 1.56), fresh context |
| Import time | 5.9 s |
| Process-tree PSS before the import | 357 MiB |
| Peak process-tree PSS | 566 MiB (6 processes) |
| Peak process-tree RSS | 803 MiB |
| PSS 5 s after the import | 498 MiB |
| Peak page main-thread JS heap | 18 MiB |
| Against 768 MiB | within, for one season only |

PSS shares pages between processes, including another session's Chromium on this machine, so it moves between runs: a first run of the same file (before the scripts were committed) gave 284 MiB before and 477 MiB at the peak. The import's checks run in the three-tier worker, whose heap is inside the renderer process and so inside the process-tree figure; the page's own heap stays small. These figures say nothing about season 20 (stage 4A measured 829 MB of Node heap for a season 10 import).

## Deviations

1. **The run stopped in season 2.** As the brief requires, the failure is reported and not fixed, and no other seed was used to finish the 20 seasons. Every 20-season measurement is NOT RUN.
2. **A new soak script, not a change to the eight-team soak.** The eight-team soak drives the eight-team career service; the three-tier career uses other packages and repositories.
3. **Every season is played match day by match day, with a save at each.** This is how the web app plays a three-tier career (owner item 31), and it gives item 36's figures for every season. Stage 4A's unit test shows a season played in one go gives the same season.
4. **The unpersisted twin is a second, in-memory career, not `tieredCareerRunSteps`.** The stage 3B driver cannot play user matches, and the twin must play the same user matches as the persisted path. It is played the same way, match day by match day, so its states, revisions included, must equal the persisted ones hash for hash.
5. **User matches are played by the fixture autopilot**, as stage 4C's unit test plays them, through the store path, not the interface.
6. **The managed club is team-12** (tier 2), not stage 3's team-17, with a new seed, so the run shares nothing with earlier pinned runs.
7. **Item 42 was run on season 1 in a separate one-season run**, because the proof run stopped before its first user season.
8. **The browser figures are for a season 2 export**, only to show the method works.
9. **The stopped store is kept outside the repository** (about 25 MB), with the commands to rebuild it, not committed.

## Owner questions

1. **The squad-naming stop.** A new career on seed `lcxxvi-step5-proof-v1` stops for good in season 2 because nation-08 cannot be named. How should it be fixed?
   - **A (recommended): a fix stage before the proof is rerun.** It makes naming always finish when a legal squad exists (for example an exhaustive search for the last nations, or naming the thinnest nation first), decides what happens when none exists (for example the protection floor relaxed by one player for that window, or that nation's series not played), and changes nothing where naming succeeds today, so every season that plays today keeps its bytes. This seed's season 2 becomes its regression case.
   - B: raise the 20,000-elevens limit only. Cheap, but it fixes nothing if no legal eleven is left.
   - C: leave it as rare. Not recommended: a stuck career has no way out.
2. **The proof run.** When should the 20-season proof (items 27, 32, 36, 37 and 42) run?
   - **A (recommended): after the fix, on the same seed `lcxxvi-step5-proof-v1`**, so the same run proves the fix and gives the measurements.
   - B: now, on a seed that passes (for example `lcxxvi-step5-proof-v2`), for the measurements only, and again after the fix. This gives the numbers about three hours sooner [Inference, from about 5 minutes a season and growing], at the cost of a second run.
3. **Saves already stuck.** A career that has met this error cannot advance. Should the fix let such a save continue from where it stopped, under its own version? (Recommended: yes. If the fix changes behaviour only where today's code stops, the stuck save's season can be played on without changing any hash it already holds.)
