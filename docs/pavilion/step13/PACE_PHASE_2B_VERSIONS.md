# Bowling speed and stamina: build order for the smallest safe release

**Status:** a plan on paper. No contract, saved format or game code has been written. Building waits until the owner has seen the [second trial's results](PACE_TRIAL_2.md) (item 302).

**The release:** new single T20 matches between the world's clubs, with the world's players as they are. Every other match, and every saved match, plays as it does now.

**`calibrated-t20-05` is meant to carry two things:** speed and stamina, and the bowler's choice of ball (swing, seam, spin types, yorkers), which the owner has since asked for. The ball choices are designed separately, on top of this branch. Both share the one new match version and the numbers below. This plan covers speed and stamina only. For the shared version:

- The model's hash, set-up V4, journal V5 and export V15 are fixed once, after both designs are settled. None is released with one half and widened later.
- The trials measured speed and stamina alone. The two together need their own check, with marks written first, and the likely-total and win-chance tables are made only from the final model.
- If the ball choices are not ready for 2 January, the owner decides whether speed ships first. The ball choices would then need the next model number and a second set of versions.

## 1. Version numbers

Checked on 26 December 2026 against `feature/captain-chase-everywhere` at `81e3f65`, which takes four of the numbers this plan had first listed. That branch is assumed to merge first. Check again on the day building starts.

| What | Taken by the captain branch | This release uses |
| --- | --- | --- |
| Watched captain | `LC_T20_TACTICAL_CAPTAIN_V8` | **`LC_T20_TACTICAL_CAPTAIN_V9`** |
| Batting policy | `LC_T20_BATTING_POLICY_V4` | V4, unchanged |
| Directive journal | `LC_DIRECTIVE_JOURNAL_V4` | **`LC_DIRECTIVE_JOURNAL_V5`** |
| Match export | `LC_ARCHIVE_V14_T20_EXHIBITION_CAPTAIN_V8` | **`LC_ARCHIVE_V15_...`** |
| World state | V23 and V24 | None. Careers wait, and later need V25 or above |
| T20 model | | **`calibrated-t20-05`** |
| T20 conditions | | **`LC_T20_CONDITIONS_V2`** |
| Match manifest | | **A second manifest, engine `LC_T20_MATCH_V4`** (V2 and V3 are skipped because `LC_T20_MATCH_ROSTER_V2` and `V3` exist) |
| Set-up request | | **`LC_T20_SETUP_V4`**, the shape of V3 |
| Super-over record | | **`LC_T20_SUPER_OVER_RECORD_V4`** |
| Decision record | | **ADR 051** |

Two choices keep this small:

- **V15 always carries a V5 journal,** with or without standing orders. Today a match without a journal is captained by V6, which knows nothing of stamina, so an imported match must always name its captain.
- **Set-up V4 does not name a star pack.** Single matches use the eight-club world, which has no star pack. Lachlan Stuart's named speed waits for careers.

## 2. How the speed-aware captain sits on V8

V9 is V8 with four steps added. V8's own code is not changed, so V8 matches stay the same.

| Order | Step | From |
| --- | --- | --- |
| 1 | For the choice of bowler only, V8 is shown a fifth of the bowler's tiredness, or "spent" if they need rest | New |
| 2 | V8's base advice: bowler, length, effort, field, and in a chase rule K4 | V8 |
| 3 | The fastest bowler opens | New |
| 4 | Temperament rules, then V8's standing orders | V8 |
| 5 | Batting: one level less against a bowler seen to reach 160, one more against one nearly spent | New |
| 6 | Bowling effort: when to bowl flat out, and never below the stamina floor | New |

- Steps 5 and 6 come after V8's orders because V8 gives no effort orders of its own. Its batting orders could otherwise undo step 5.
- A person's standing orders are never moved by steps 5 and 6. The engine's stamina floor still applies to them.
- **Not yet measured.** Both trials put these steps on V6. Step 5 can also pull against K4, which sets the least a chasing side should attack. So V9 needs its own check on fresh seeds before release (build step 5). If step 5 costs wins in a chase, use it only when setting a total.

## 3. Build order

Each step is one commit, and its tests pass before the next starts.

| Step | Files | Tests |
| --- | --- | --- |
| **1. Model** | `packages/data`: a speed pack with a hash over the speed function's version, the stamina table and the terms. `packages/contracts/src/probability.ts`, `generator.ts` (one optional speed field, in memory only). `packages/simulation/src/model-registry.ts`, `generator.ts` | The game plays the trial's matches ball for ball, as `calibrated-t20-04-release.test.ts` does for `-04`. The new field is refused for every other model |
| **2. Engine** | `packages/contracts/src/t20-match.ts`, `world.ts`; `packages/simulation/src/t20-match.ts` (stamina under conditions V2, chosen by the match's manifest), `world-setup.ts`, `delivery-inspector.ts` | Replay gives the same hashes. Stamina rebuilt from the events equals stamina played. The 100-match corpus and vectors are identical |
| **3. Super over** | `packages/contracts/src/super-over.ts`, `packages/simulation/src/t20-super-over.ts` | A tied match plays, saves and reopens its super over |
| **4. Captain and journal** | `packages/ai/src/directives.ts`, a new `packages/ai/src/pace-captain.ts`, `packages/contracts/src/directive-journal.ts`, `apps/web/src/match/ai-opponent.ts`, `directive-runtime.ts`, `match.worker.ts` | V6, V7 and V8 matches are unchanged. V9 never sees the other side's exact stamina. A match keeps the captain it started with |
| **5. Check V9 and the final model** | `scripts/step13/pace` | Marks written first, fresh seeds from repeat 340 (the ball choice trial has 250 to 339): M1, M2b, M4, and V9 against V8 in chases |
| **6. Save and export** | `packages/persistence/src/archive.ts`, `index.ts`; `apps/web/src/offline-update.ts` and `vite.config.ts` (the list of engines a build can open) | V15 round trip with and without orders and with a super over. V11, V12 and V14 refuse a `-05` match, and V15 refuses any other. Every old fixture still opens |
| **7. Likely total and win chance** | `scripts/pavilion-t20-expectation.ts`, two generated tables, `packages/projections/src/match-situation.ts` | The script's `--check`. Without this step the panels must be hidden for `-05`, not borrowed from `-04` |
| **8. Screen** | `apps/web/src/match`: ball speed, stamina as a percentage for your bowlers and as a label for theirs, the cost of Flat out, `controller.ts`, `model-label.ts`; `packages/projections/src/tactical-briefing.ts` (its tiredness words were set for much smaller changes) | Browser tests: play, save, reopen and export. The other side's exact stamina never reaches the page |
| **9. Turn it on** | `apps/web/src/main.tsx`, `AboutPage.tsx`, `scripts/package-game.mjs`, ADR 051, `HOW_TO_PLAY.md`, `CAPABILITY_MATRIX.md` | The full suite on Linux and Windows, and the size limits |

**Step 9 is the switch.** Until it lands, no screen can start a `-05` match, so steps 1 to 8 can merge without changing play. If any step is late for 2 January, leave step 9 out and the playtest runs on `-04`. Once a person has started a `-05` match, older builds cannot open it.

## 4. What can wait

- Careers, tournaments, tours, auctions, scenarios, rain and player-review matches, one-day and five-day cricket.
- Matches with edited players or imported squads. They stay on `calibrated-t20-04` with captain V7, or `calibrated-t20-03`.
- `LC_FIXTURE_CAPTAIN_V4`, the unwatched captain. Only career fixtures need it.
- Post-match notes measured on `-05`. The panel already says when its notes come from another model.
- Named speeds in other worlds.
- **Unusual moments, and no event is reserved.** Reserving one is real work: older engines must refuse it, and an export with one in it must be tested. Moments will need their own match version later.

## 5. Questions to settle first

**No 160 bowler in the playtest.** The eight-club world used by single matches has 11 fast bowlers. One is express and none can pass 160, so testers would never see a ball at 160. To change that, the owner would name one bowler in that world to get a 160 speed. It is a small change to `NAMED_BOWLING_SPEEDS`, made in step 1. Halen Orinmere (`p143`), that world's one express bowler (best 157), is the natural choice. The speed is part of the model's hash, so it cannot be added later without a new version.

1. **The captain branch merges first.** Steps 4 and 6 touch the same files (`directive-journal.ts`, `archive.ts`, `ai-opponent.ts`, `directive-runtime.ts`, `match.worker.ts`).
2. **The three new players are also meant for quick matches** (item 311). Set-up V3 and V4 both pin the eight-club world by its hash, so a changed world needs its own set-up or pin. If both ship on 2 January, settle one set-up version for the two before step 2.
3. **Size limits.** The added code will probably pass some of the download limits. Item 314 allows raises for commentary, scenes and the captain. It does not name bowling speeds, so ask the owner.

## 6. What does not change

- The scoring kernel, the random stream, the draws, the event chain and every existing table.
- **Match state keeps its shape.** Stamina is stored as the existing `fatigueBp`, 10,000 less stamina. The lasting cost of overs at 160 is counted from the recorded balls.
