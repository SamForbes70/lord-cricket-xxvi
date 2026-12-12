# Plan step 5, stage 5C: international squad naming always finishes when it can

Branch `step5/callup-fix`, from `main` at `554f55d` (the brief named `6ba5e16`; `main` had moved on by one merge, #278, the stage 5A replay viewer, which touches no call-up code). The owner approved this fix stage after the stage 5B proof run stopped ([STAGE5B_PROOF.md](STAGE5B_PROOF.md), owner question 1, option A).

**Headline.** The seed `lcxxvi-step5-proof-v1` stop was case (b): after the seven nations before it, nation-08 had no legal eleven left, but a legal naming of all eight nations existed. Naming now finishes whenever a legal naming of the window exists. The stage 3 naming still runs first, unchanged, so every window it names keeps its bytes. Only where it would stop does the new code take over. Every season that passes today kept its `careerSeasonSha256` on all seven seeds (21 seasons). The pinned seed also gave all ten stage 3C pins. Seed v1 now plays three seasons with every driver invariant holding, and the stuck proof save of 2028-03-07 plays on from where it stopped. No persisted format, version id or rule constant changed. Where no legal naming exists at all, the season still stops with `INTERNATIONAL_SQUAD_BELOW_MINIMUM`, as before. The owner decides what should happen then (section 7).

## 1. Diagnosis

The failing day was captured once from the stage 3B driver (`scripts/step5/tiered-career-run.ts --seed lcxxvi-step5-proof-v1 --managed team-12`, at `554f55d`). A temporary hook, not committed, saved the input to `nameWindowSquads` when it threw. The input is the season 2 roster world, the nation pack, the nationality ledger, the calendar and the condition state at the end of 2028-03-10. The capture's bytes are SHA-256 `capturedInputSha256` in the fixture. The unit fixture `tests/fixtures/step5/callup-naming-seed-v1-2028-03-10.json` (103 KB) keeps only the fields naming reads. Two checks show the trimming is faithful: the trimmed fixture names exactly the squads the full capture names (same result hash, `290de1b7…39edb`), and on `main` it fails with the same `INTERNATIONAL_SQUAD_SEARCH_LIMIT:nation-08:window-1` error.

**The exact check.** Whether a nation can name a legal eleven depends only on how many players of each kind leave each club. A legal eleven needs 11 players, a keeper and five bowling-capable players, and these kinds are disjoint, since a keeper is never bowling-capable. Each club must keep 14 available players, a keeper and six bowling-capable players. So existence is a flow problem with integer capacities, and the maximum flow is exact, not a sample of elevens (`legalElevensExist` in `packages/simulation/src/tiered-call-ups.ts`). An independent check, a Python max-flow and a per-club enumeration written for this diagnosis and not committed, gave the same answers.

`node --import tsx scripts/step5/callup-naming-diagnosis.ts` on the fixture:

| Question | Exact answer |
| --- | --- |
| Can nation-08 name a legal eleven after nations 01 to 07 as stage 3 named them (13, 13, 13, 13, 13, 13, 13)? | **No.** At most 9 of 11 flow units. Its bowling-capable players can leave their clubs at most 3 times (team-03 1, team-08 1, team-24 1, every other club with none to spare), against the 5 needed |
| Can it after their elevens only, without their 14 covers? | Yes |
| Can it before any call-up? | Yes |
| Can all eight nations name legal elevens at once? | **Yes** (88 of 88) |

So it is **case (b)**: no legal eleven was left for nation-08 given the earlier nations' call-ups, but one exists under a different choice for the earlier nations. Their keeper and bowling covers used up the bowling room at team-08, team-15 and team-23, the three clubs that hold 39 of nation-08's 57 players. Case (a) did not hold: the fuller search was not merely short of its limit, because no eleven was there to find. Case (c) did not hold either.

Nation-08's room after the stage 3 squads (spare = above the floor):

| Club | Available | Spare players / keepers / bowling-capable | Nation-08 keepers / bowling-capable / others |
| --- | ---: | --- | --- |
| team-08 | 19 | 5 / 2 / 1 | 2 / 4 / 7 |
| team-15 | 19 | 5 / 2 / 0 | 2 / 4 / 8 |
| team-23 | 17 | 3 / 1 / 0 | 1 / 6 / 5 |
| team-03 | 17 | 3 / 1 / 1 | 0 / 1 / 0 |
| team-24 | 15 | 1 / 0 / 2 | 0 / 2 / 0 |
| team-19 | 14 | 0 / 2 / 1 | 0 / 1 / 0 |
| 10 other clubs | | no bowling room | 0 / 5 / 9 in all |

## 2. The fix

All of it is in `packages/simulation/src/tiered-call-ups.ts`. `nameWindowSquads` runs the stage 3 naming first: the stage 3A pass-over rule, then the stage 3B part 2 fuller search up to 20,000 elevens. Where that names a nation, nothing changes. Only at its two stopping points does stage 5C act:

1. **The fuller search reaches its limit or runs out.** The exact check asks whether this nation still has a legal eleven given the nations before it.
   - **Yes (case a): the guided search.** Start from policy V2's eleven. If it breaks a club's floor, leave out one member of the conflict: the violator first, as the pass-over rule does, then the club's other players in that eleven. Take the first choice after which a legal eleven still exists (the exact check), and pick again. A legal eleven of the remaining players cannot hold the whole conflict, so it lacks one member, and one choice always keeps the check true. Each step leaves out one more player, so the search ends within `pool - 10` elevens, with no backtracking and no randomness. The earlier nations keep their squads.
   - **No (case b):** the window is named again, jointly.
2. **Joint naming.** The whole window is named again in nation id order. Each nation's eleven comes from the guided search, which now also requires that every later nation can still name a legal eleven (the exact check over all of them). If an eleven is legal but would leave a later nation short, one of its players is left out, last in its batting order first. A keeper or bowling cover is taken only if every later nation can still name a legal eleven after it. The induction holds from the window's start to its last nation, so the joint naming always finishes once a joint naming exists.
3. **No legal naming of the window at all (case c).** The season stops with `INTERNATIONAL_SQUAD_BELOW_MINIMUM:<nation>:window-<n>: no legal eleven under club protection (no joint naming of nations nation-01 to <nation> exists)`. It names the first nation that cannot join the nations before it. No fallback rule was added (section 7).

Determinism: the same inputs give the same squads. The flow runs over a fixed node order, ties follow policy V2's order, and nothing reads the clock or a random stream. The unit test pins the failing day's result hash and repeats it.

What is recorded (no schema change): `NationalSquad.fullerSearch.elevensTried`, which is optional and already persisted, is set as follows. Where the guided search follows the fuller search, it is the 20,000 elevens plus the guided search's elevens. In a jointly named window it is set on all eight squads, with each nation's guided-search elevens, so such a window can be told from the saved squads. The protection hits on the guided path are recorded as before. A player left out, or a cover skipped, only to keep a later nation able to name its eleven is not recorded: `ProtectionHit.reason` has no value for it, and adding one would widen the format.

## 3. Search cost

Let P be a nation's pool (54 to 69 players in the runs so far).

| Part | Worst case for one window |
| --- | --- |
| Stage 3 naming (unchanged) | at most P + 1 elevens a nation by the pass-over rule, then at most 20,000 elevens for each nation the fuller search reaches |
| Guided search after the limit | at most P - 10 elevens and 11 (P - 10) exact checks, one nation |
| Joint naming | for each of 8 nations at most P - 10 elevens and 12 (P - 10) + 2P exact checks; at most 9 checks at its start. With P = 70: at most 480 elevens and about 6,900 exact checks |
| One exact check | Edmonds-Karp with at most 11 augmenting paths a nation (88 for eight), over about 600 nodes |

Measured on the failing day (Linux container, 4 CPUs, Xeon 2.10 GHz, Node 22.23.5, other runs on the machine), `scripts/step5/callup-naming-diagnosis.ts --repeat 5`:

| Measure | Value |
| --- | ---: |
| Whole naming of 2028-03-10, the 20,000-eleven fuller search included | 831 to 895 ms |
| The same with the fuller search stopped after one eleven (same result): the stage 3 pass-over rule plus the joint naming | 29 to 33 ms |
| One exact check of all eight nations, median of 200 | 1.0 to 1.2 ms |
| Elevens tried in the joint naming, nations 01 to 08 | 1, 3, 4, 3, 3, 8, 10, 19 |

[Inference] The worst case for one window, from the bound and the measured check, is about 7 s of exact checks plus under 1 s of stage 3 search. It is bounded, though a long day. Naming happens twice a season, and only a window that stops today pays any of it.

## 4. Before and after: season hashes

`node --import tsx scripts/step5/tiered-career-run.ts --seasons <n> --seed <seed> --managed <club>`. Before: `main` at `554f55d` in a separate worktree. After: this branch at `e136808`. The `careerSeasonSha256` values below are truncated to 16 hex characters. The full values are in the runs' summaries (not committed).

| Seed (club) | Season | Before | After | |
| --- | ---: | --- | --- | --- |
| `lcxxvi-step5-proof-v1` (team-12) | 1 | `516b0e9190d763a7` | `516b0e9190d763a7` | same |
| | 2 | stops: `INTERNATIONAL_SQUAD_SEARCH_LIMIT:nation-08:window-1` (exit 1) | `5d5efc96994a2d89` | new: both windows named jointly |
| | 3 | not reached | `e4005fd0dfdc12b9` | new |
| `lcxxvi-step5-proof-v2` (team-12) | 1 to 3 | `370e0ca740521c4a`, `ddfb45fb9a4339f2`, `890242d6de769622` | the same three | same |
| `lcxxvi-step5-proof-v3` (team-12) | 1 to 3 | `2ebe0408de611dca`, `c9fd8464881d3ed3`, `e5643ddce073327c` | the same three | same |
| `lcxxvi-step5-proof-v4` (team-12) | 1 to 3 | `2133e723174f4158`, `585a86f0df1eb31e`, `92ff60f931a783d4` | the same three | same |
| `lcxxvi-step5-proof-v5` (team-12) | 1 to 3 | `6116352daf1fba4a`, `0d9179495db6cd26`, `d4e6986e98fcca22` | the same three | same |
| `lcxxvi-step5-stage3b-run-v1` (team-17, pinned) | 1 to 3 | `c3e4f91795aba7f3`, `cd3c1dd61c3de280`, `0f62d0244f96bf85` | the same three | same |
| | 4 to 10 | not run before; stage 3C's pins | `d57cb8b7…`, `15d87f43…`, `8408d5b9…`, `b0c0a4c8…`, `74f079c7…`, `6f81357d…`, `7c072e4e…` | all ten stage 3C pins |
| `lcxxvi-step5-stage3b-run-v2` (team-17) | 1 to 3 | `4de6516e83795336`, `88da2b930facb733`, `1a1fa19c65b286f1` | the same three | same, including the two fuller searches of season 2 (nation-08, 1,099 elevens in each window) |

The before values on seeds v1 to v5 equal stage 5B's ([stage5b-proof-summary.json](stage5b-proof-summary.json)). Every after run exited 0 with every driver invariant holding. On seed v1 season 2, all 16 squads were named (sizes 12 and 13), with 100 protection hits and 204 call-ups. Every club kept 14 available players, a keeper and six bowling-capable players.

## 5. The stuck save

Stage 5B's stopped store was rebuilt with `main`'s code: `scripts/step5/tiered-proof-soak.ts --work-dir <dir> --seasons 3 --seed lcxxvi-step5-proof-v1 --managed team-12 --user-seasons 3 --mid-day 10 --keep-export-season 3`. That gave season 1 `78565400e7dd…`, as stage 5B recorded, then stopped in season 2 with the same error. Its last save is 2028-03-07, revision 24, world state V9 match day.

The same command with `--resume`, on this branch at `e136808`, loaded that save from the store and played on. It played 2028-03-10 (the stopping day), the rest of season 2 (`b598740e0e5e…`), the rollover, export V10 and import, and season 3 with all 14 of team-12's tier fixtures played as user matches, including the mid-season export and import. Every match day's persisted state equalled the unpersisted twin's, and every season invariant held. Exit 0, 0 failures. No version decision was needed: the save's format is unchanged, and nothing it already held changed.

## 6. Persisted data and versions

No persisted schema, record version, rules object or constant changed. The economy constant `8c3dda70…fb94b` and the competition rules are untouched. Squads, call-ups and protection hits keep their shapes, and `fullerSearch` was already optional. Every window today's code names is named byte for byte the same (sections 4 and 8). A window the new code names jointly can only come from an input on which today's code stops, so no existing save or export holds anything different. An older build can load a save that has passed such a window: squads are stored, and a resumed cursor is checked, not renamed. [Inference] An older build that replays such a season from its opening would stop at that window, as it does today. No version is added for that, since builds do not roll back (handover, "Limits a newcomer must know").

## 7. Owner question: when no legal naming exists at all

Case (c), where no choice of squads lets every nation name 11 with a keeper and five bowling-capable players while every club keeps 14, a keeper and six bowling-capable players, still stops the season. The error now names the window and the first nation that cannot be fitted. None of the runs here met it. [Inference] It needs thin national pools concentrated at clubs that are themselves short, which layers 1 and 3 of owner decision 25 work against, so it should be rare, but it cannot be ruled out. Options:

- **A (recommended): relax club protection for that window only, by the least needed, in a fixed order.** First the 14-player floor, down to 13 and then 12, which still leaves 11 and a spare. Then the six-bowling-capable floor, down to 5, which policy V2's minimum still meets. Never the keeper floor. Recorded on the window under a new call-up record version, so a reader sees which clubs were short. Every series is still played and every club can still field 11.
- B: the nation that cannot be fitted plays no series that window. Its opponent's series is not played, both nations' squads are empty, and the nations table records no result. This needs a no-result rule for a series that never starts, and that rule is close to the forfeit the owner chose not to invent.
- C: name a squad from beyond the clubs. Free agents of that nation, or a one-window emergency call-up from the free-agent pool, would fill the gap. This touches the economy and contracts, needs new records, and is the largest change.
- D: keep the stop. Simple, but a stuck career has no way out (the stage 5B problem again).

Recommendation: **A**, built as its own small stage with a new record version, and only if the owner wants case (c) covered now. Today it stops with a clear error.

## 8. Checks

Machine: Linux container, 4 CPUs (Xeon 2.10 GHz), 17 GB, Node v22.23.5. Several runs shared the machine.

| Check | Command | Revision | Result |
| --- | --- | --- | --- |
| Install and build | `npm ci`, `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | `554f55d` and `e136808` | PASS, exit 0 |
| Lint and boundaries | `npm run lint` | `e136808` working tree | PASS, exit 0 |
| Typecheck, tools and tests | `npx tsc -p tsconfig.tools.json --noEmit` | `e136808` working tree | PASS, exit 0 |
| Web build and bundle budgets | `npm run build`, `node scripts/bundle-budgets.mjs` (no `--update`) | `e136808` working tree | PASS, exit 0, 77 metrics within budget |
| New unit regression (4 tests, about 3 s) | `npx vitest run tests/unit/tiered-callup-joint.test.ts` | `e136808` | PASS |
| Every tiered unit file, with the pinned hashes: stage 3A `326409e6…`, season 1 `c3e4f917…`, economy `8c3dda70…fb94b`, stage 4C's | `npx vitest run tests/unit/tiered-*.test.ts tests/unit/ci-pr-gate.test.ts --maxWorkers=2` | `e136808` | PASS, exit 0: 13 files, 341 tests |
| Seven seeds before and after | section 4 commands | `554f55d`, `e136808` | PASS: every passing season unchanged; seed v1 now 3 seasons, exit 0 |
| Stage 3C's ten pins | `node --import tsx scripts/step5/tiered-career-run.ts --seasons 10` | `e136808` | PASS, all ten |
| Stuck save resumes | section 5 commands | `554f55d` then `e136808` | PASS, exit 0 |
| The failing day on `main` | the fixture named with `main`'s code (throwaway script, not committed) | `554f55d` | fails as stage 5B reported (`INTERNATIONAL_SQUAD_SEARCH_LIMIT:nation-08:window-1`) |
| Hosted `pr-gate` and `verify.yml` | on the final head | | recorded in the pull request description, so this report does not change the head it reports on |
| 20-season proof run (stage 5B items 27, 32, 36, 37, 42) | | | NOT RUN: out of scope here (stage 5B owner question 2, option A: rerun after this fix) |

## 9. Files

| File | What |
| --- | --- |
| `packages/simulation/src/tiered-call-ups.ts` | the exact check (`legalElevensExist`), the guided search, the joint naming and the clear error; the stage 3 path unchanged |
| `tests/unit/tiered-callup-joint.test.ts` | the failing day: the diagnosis by the exact check, a legal naming with every club protected, nations 01 to 06 as stage 3 named them, the pinned result hash; the guided search after the fuller search's limit on a constructed world (a test-only `fullerSearchElevenLimit` reaches it cheaply) |
| `tests/fixtures/step5/callup-naming-seed-v1-2028-03-10.json` | the failing day's naming input, trimmed (103 KB) |
| `scripts/step5/callup-naming-diagnosis.ts` | the diagnosis and timing above, from the fixture |
| `scripts/ci-unit-weights.json` | the new unit file, 4 s |
| `docs/design/MULTI_TIER_WORLD_AND_INTERNATIONALS.md` | section 6.3 points here |

No raw outputs, stores, exports or worlds are committed.

## 10. Deviations

1. **Base.** `main` was `554f55d`, not `6ba5e16`: one merge (#278, the replay viewer) landed in between. It touches no call-up code.
2. **The fixture was captured by a temporary hook**, not by a committed script: the season API has no way to hand out the naming input of a day that throws. The capture's SHA-256 is in the fixture. On `main` the fixture fails as reported, and after the fix it names the same squads as the full capture.
3. **Exclusions made only to keep a later nation able to name its eleven are not recorded as protection hits**, because the hit's reason cannot express them without widening the format. A jointly named window is marked by `fullerSearch` on all eight squads instead.
4. **A test-only input field**, `fullerSearchElevenLimit`, lets the unit test reach the guided search without trying 20,000 elevens. The game never sets it, and it is not persisted.
5. **Case (c) is unchanged in behaviour** (it still stops), with a clearer message. Its fix is the owner's decision (section 7).
