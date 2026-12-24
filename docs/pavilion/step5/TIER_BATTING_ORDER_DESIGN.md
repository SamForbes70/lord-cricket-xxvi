# Batting order, keeper and captain for your own tier matches: design

**Status: design only.** Nothing is built and no game file changes. The owner asked for this in item 40 ([record](../../decisions/OWNER_DECISIONS_2026-12-07.md)) and on 24 December moved it ahead of one-day standing orders (item 229, recorded in pull request 366). Code read at `main` `70032c0`; every file and line below is that revision.

Stage 2, remembering the order in the career save: [TIER_SAVED_ORDER_DESIGN.md](TIER_SAVED_ORDER_DESIGN.md).

## Headline

1. **The batting order matters, the keeper barely, the captain not at all.** The match captain changes no ball. The page must not suggest otherwise.
2. **No new save version is needed.** The match setup, the match link, the finished match and the archive already hold an ordered eleven, a keeper and a captain. What refuses a player's order today is one check when the match comes back.
3. **Little can be reused.** The eight-team career has no eleven screen, and nothing in the game reorders a list. The nearest thing is the exhibition set-up's keeper and captain menus. Item 40 assumed more, so the reordering list is new work.
4. **Recommended first version:** order, keeper and captain for matches you play, starting from the computer's suggestion. Remembering your order, in the browser only, comes second.

## 1. How it works today

**Before the match.** The page sends 11 names (`apps/web/src/tiered/TieredCareerApp.tsx:329`). `tieredUserEleven` runs the selection policy on exactly those 11 (`packages/simulation/src/tiered-match.ts:120-137`). The order is batting skill plus readiness, best first; the keeper is the best batter among the picked keepers (`packages/data/src/eleven.ts:73`, `:87`). The club captain captains if picked, otherwise the keeper (`packages/simulation/src/tiered-morale.ts:172-173`). Morale never sets the order (item 134).

**In the match.** A tier match uses the ordinary T20 match screen. Whenever a batter is needed the engine waits for a command (`packages/simulation/src/t20-match.ts:133-140`) and accepts any player who is not out or already in. The order is therefore only a suggestion: "Recommended" is the first unused name in it (`t20-match.ts:395-398`, reached through `apps/web/src/match/ai-opponent.ts:220` and `controller.ts:396-398`).

| Setting | Who picks the batters |
|---|---|
| Computer makes routine picks: on (the default, `routine-picks.ts:48-54`) | You are asked for both openers, any batter after the fifth wicket, any batter in the last five overs, and any batter in a tight chase (`routine-picks.ts:33-42`). Otherwise the next name in the order goes in, once you have started play (`apps/web/src/main.tsx:1165-1177`, `:1299`) |
| Routine picks off | You are asked every time |
| Batter choice handed to the computer (delegation) | The order, every time |

This is the same in manual pace and captain's highlights: the tick box is separate from the pace, and the pace is not part of the rule. A highlights passage stops when a choice is yours (`main.tsx:1199-1201`).

## 2. What each choice changes

| | Batting order | Keeper | Match captain |
|---|---|---|---|
| Match you play | Sets routine picks and the "Recommended" name. No direct effect if you pick every batter yourself | Catches off the edge, stumpings and throws use the keeper's ratings (`packages/simulation/src/generator.ts:341-342`, `:532`, `:615-618`). Cannot bowl (`t20-match.ts:402`) | Nothing. No engine or captain-policy code reads it; it is only checked and stored |
| Match left to the computer | Decides who bats when | Same | Nothing |
| Statistics | Runs and innings, through who bats when | Who is credited with catches and stumpings | Nothing. No statistic counts captaincy |
| Morale, traits | Only through the result. Morale reads who was picked, not where (`tiered-morale.ts:380-401`) | Same | Nothing. Captaincy effects use the club captain (`tiered-morale.ts:232-257`) |
| Press | Only through runs, wickets and results (`packages/simulation/src/tiered-press.ts:105-117`) | Same | Nothing. The question about the captain uses the club captain (`tiered-press.ts:197`, `:398`) |

The order does not move fielders: they are placed by player id (`t20-match.ts:56-59`). The match screen shows only the opposition captain's name, in one note (`apps/web/src/match/CloseFinish.tsx:484`).

**A small check.** A throwaway script, not committed, replayed team-17's opening fixture with different seeds and the fixture autopilot on both sides. Each row compares the same seeds.

| Change | Matches | Same scorecard | Team-17 runs an innings (95% interval) |
|---|---:|---:|---|
| Another captain | 10 | 10 | 0 |
| Other keeper (both picked; keeping 70 against 64, catching 62 against 44) | 40 | 39 | 0 |
| Swap numbers 3 and 4 | 40 | 0 | -0.7 (-2.7 to 1.3) |
| Swap numbers 10 and 11 | 40 | 0 | -0.1 (-0.4 to 0.1) |
| Order reversed | 40 | 0 | -33.8 (-39.1 to -28.5) |

One fixture and 40 seeds is enough to show direction, not to measure small changes. The scorecard does not name fielders. A bad order costs a lot, a sensible change little, and the suggested order is already close to best on skill [Inference].

## 3. Club captain and match captain

The club captain is saved, named at a season opening, and carries the morale effects (`packages/simulation/src/tiered-world-state.ts:2041-2051`; items 130 and 156). The match captain is a name on one match.

- Club captain picked: he is the suggested match captain, as now.
- Club captain not picked: the keeper is suggested, as now. The page says why, and you may choose anyone in the eleven.
- Choosing someone else for a day never changes the club captain, morale or press.
- The page says: "The captain on the day is for the record. It does not change play."

## 4. What can be reused

The eight-team career offers only a swap of one named player for another (`apps/web/src/career/service.ts:2759-2784`). The screen with captain and keeper menus is the exhibition set-up (`main.tsx:3015-3059`). Its order is simply the order names were ticked, which it never shows (`main.tsx:2989-2995`). It lives in the main bundle and is tied to two teams and a ground.

- **Reuse:** the two native menus as a pattern, the plain-word refusals (`apps/web/src/tiered/tiered-runtime.ts:673-681`), and the existing tick boxes.
- **New:** a numbered list with "Move up" and "Move down" buttons for each player. Each button names the player ("Move Smith up"). Focus stays on the same player after a move, and a polite status line says "Smith now bats 3 of 11". At the ends the button stays focusable but does nothing. No dragging, so a mouse, keyboard and screen reader use the same controls. Checking it with a real screen reader stays with the owner: NOT RUN.

The keeper menu lists only specialist keepers in the eleven, because the match setup refuses anyone else (`packages/simulation/src/roster-import.ts:102`). Each club in the shipped world starts with two, so there is a choice only when both are picked. Otherwise the page shows the name without a menu.

## 5. The design

**On the page.** After 11 are ticked, "Set batting order" opens the list, filled with the computer's order, keeper and captain for those 11. The page does not know readiness, so the career worker supplies them, reusing `prepareTieredUserMatch`, which saves nothing (`tiered-world-state.ts:1667-1705`). "Use the suggested order" puts it back. Changing the ticks refills the list. It must give nothing away about a wash-out: today the eleven is checked first either way (`tiered-runtime.ts:990-1010`), and that stays.

**Sending it.** An untouched list sends only the names, exactly as today. A changed one also sends the order, keeper and captain as a separate field. The names alone cannot carry the order, because the page already sends them in ticking order.

**Checking it.** When the match returns, `playUserTierFixture` requires the eleven to equal the policy's (`tiered-match.ts:233-234`). It would instead accept either that eleven or a legal one: the same 11 available squad players, the policy's keeper and bowler minimums, a specialist keeper in the eleven, and a captain in the eleven. All other checks stay, including the opposition's eleven.

**Same result if you accept the suggestion.** The setup, seed and commands are then identical, so the match, completion and season hashes are too. A changed order uses a new policy label inside the hashed outcome; an accepted one keeps today's. Other clubs, internationals and computer-run matches do not go through this code, and no engine file changes.

**A started match keeps its order.** "Play match" resumes a match already under way with the eleven it started with (`apps/web/src/career/managed-match.ts:33-36`). That is true of the ticks today, without a word on screen. The page should say so and lock the list, using the existing `tieredMatchWaiting` check (`managed-match.ts:144`).

### Matches left to the computer

Recommendation: they keep the computer's eleven. Today "Play to the next match day" already ignores your ticks (`tiered-runtime.ts:654-655`). If the order applied there, the same save would play differently in another browser unless the order was saved in the career, which needs a new world state version.

### Remembering an order

| Option | Cost | Result |
|---|---|---|
| Do not remember | None | You redo it before each of 14 rounds |
| **In this browser (recommended)** | One small versioned browser setting per career. No save format | Fills the list next time. Included in "back up all saves" (`packages/persistence/src/save-bundle.ts:283-285`), not in a single career export |
| In the career save | A new world state version, export and upgrade path, and a turn in the one-at-a-time queue | Follows an exported career and could also drive computer-run matches |

The browser setting only fills the list. The order used is always the one in the match, so losing the setting never changes a played result. If a remembered player is unavailable or not ticked, the others keep their relative order and each newcomer goes in at the number the computer gives him. A missing keeper or captain falls back to the suggestion. The page names what changed. "Pick for me" clears it all.

## 6. What is saved, and how it is checked

| Record | Already holds order, keeper, captain | Check |
|---|---|---|
| Match setup and commands | Yes (`packages/contracts/src/roster-import.ts:31`) | Replayed from its commands; any difference is refused (`packages/simulation/src/roster-t20-match.ts:118-139`) |
| Match link | Yes (`apps/web/src/match/protocol.ts:155`) | Launch schema; the page's copy is matched to the full launch (`match.worker.ts:1615-1634`) |
| Finished match, V2 | Yes (`packages/contracts/src/world.ts:29-34`; `packages/contracts/src/tiered-world.ts:326-332`) | Sealed in the match-day save and the season record |
| Kept archive | Yes | Hash, event chain, and the ordered eleven against the finished match (`packages/persistence/src/tiered-world.ts:690-730`) |

- **Replay** uses the stored setup and events, so it shows the order used.
- **Closing a season, export and import** work from finished matches. None of them picks your eleven again; `tieredUserEleven` runs only when a match is prepared or returned.
- **Damaged-save recovery:** matches already in the save come across as they are. A finished match still waiting is handed to the copy (`apps/web/src/tiered/tiered-link.ts:8-13`) and passes the same new check.
- **A build from before this change** should load a career with a changed order already applied, since the format is the same [Inference]. It would refuse to add a waiting match with a changed order; that match stays linked.
- **What the new check gives up:** it no longer proves the order was the computer's. It cannot, because the player may now choose it.

## 7. Stages, tests, size and risks

| Stage | Contents |
|---|---|
| 1 | The list, keeper and captain; the widened check; the started-match note |
| 2 | Remembering in the browser; in the match, "Next in your order" in place of "Recommended" on batters when you set the order |

Stage 1 is useful alone. Both stages change the game, so each needs a green full suite.

**Tests, stage 1.** In `tests/unit/tiered-user-match.test.ts`, give one match it already plays a changed order, keeper and captain, so the existing export, import and repeat checks cover it with no extra match. Add quick refusals (keeper not a specialist, captain not in the eleven, a repeated name) and one check that a sent order equal to the suggestion gives the same setup. Extend `tests/ui/tiered-career-stage4c.spec.ts` with a keyboard reorder rather than adding a spec. **Stage 2:** one small pure test of the merge rule. Aim: under 10 s added across the unit shards.

**Size [Inference, not measured].** The list goes in its own on-demand file, about 4 to 6 kB raw and 2 kB compressed, plus a few hundred bytes in `TieredCareerApp.js` and the career worker. Those limits were set just above their measured size, so expect to need a raise, plus one more script file and one more offline file. The build pull request brings measured numbers to the owner.

| Risk | Answer |
|---|---|
| A player expects the captain or keeper to matter more | Say it on the page (sections 2 and 3) |
| A poor order loses matches | The suggestion is the default and one press away |
| You set an order and are still asked at key moments | Owner question 3; the next name is marked |
| The looser check lets a bad match in | Every other check stays, and unit tests cover the refusals |

## 8. Owner questions

1. **Should your batting order, keeper and captain apply only to matches you play yourself?**
   a. Only matches you play; the computer picks when you skip a match, as now. **(Recommended)**
   b. Skipped matches too. This needs a new career save version.
2. **Should the game remember your order for the next match?**
   a. Yes, in this browser. It fills in the list next time, but does not travel with an exported career. **(Recommended)**
   b. No, start from the computer's suggestion each match.
   c. Yes, inside the career save. This needs a new save version.
3. **During a match, should you still be asked to choose batters at key moments** (the openers, after the fifth wicket, the last five overs and tight chases)?
   a. Yes, as now, with the next player in your order marked. **(Recommended)**
   b. No, once you have set an order, send it in without asking while routine picks are on.
4. **If a player in your remembered order is missing, what should happen?** (Only if question 2 is a or c.)
   a. Keep the rest of your order and put the replacement where the computer would bat him. **(Recommended)**
   b. Go back to the computer's full suggestion.
5. **When the club captain is playing, may you name someone else captain for that match?** The match captain has no effect on play, morale or the press.
   a. Yes, for that match only, with a note saying it is for the record. **(Recommended)**
   b. No, the club captain always leads when he plays. You choose only when he is missing.

## 9. Checks

| Check | Revision | Result |
|---|---|---|
| `npx tsc -b` | `70032c0` | PASS, exit 0 |
| The section 2 comparison, `npx vitest run` on a throwaway file | `70032c0` | All five comparisons finished and the test passed, but the command exited 1: the run held the event loop for 164 s, past Vitest's 60 s limit |
| Unit, browser and full suites; bundle size; screen reader | | NOT RUN (design only) |
