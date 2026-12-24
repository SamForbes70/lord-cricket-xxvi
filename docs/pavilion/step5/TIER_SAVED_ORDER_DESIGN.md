# Remembering your batting order in the career save: design

**Status: design only.** Nothing is built. This is stage 2 of [the batting order design](TIER_BATTING_ORDER_DESIGN.md). On 24 December the owner chose to remember the order inside the career save, knowing it needs a new save version (item 231; items 230 to 234 are being recorded separately). Code read at `main` `4a6099e`; every file and line is that revision. New names are working names.

## Headline

1. **Save one small list, under 1 KB, in a new world state V21.** It sits in the match-day save, which is already rewritten after every match day, and passes to the next season's opening.
2. **It cannot change a skipped match.** No simulation code reads it except the code that prepares or accepts a match you play. Two careers that differ only in the list play the same matches.
3. **It is written with the day's result,** so there is no extra save. A rained-off day keeps your order too, and nothing on the page hints at the rain first.
4. **Careers on V20 can add it at a season opening.** Older ones take their earlier upgrades first.
5. **No other planned stage needs a world state version soon.** Take V21 alone, after stage 1 merges.

## 1. What is saved, and where

`LC_TIERED_USER_ORDER_V1`, or null when you have never set one:

| Field | Holds |
|---|---|
| `battingOrder` | 1 to 22 player ids of your squad, in order, or null for the computer's order. Squads hold at most 22 (`packages/contracts/src/player-lifecycle.ts:71`). It can be longer than 11 because a player who misses a match keeps his place |
| `keeperId` | Your chosen keeper, or null for the computer's |
| `standInCaptainId` | Who captains when the club captain is not picked, or null (question 4) |

It does not hold the eleven, the ticks or any rating. The order used in each match is already in the finished match.

### Where to put it

| Place | For | Against |
|---|---|---|
| Season opening only | Simple; the scouting order works this way (`packages/simulation/src/tiered-world-state.ts:1869-1876`) | Each change rewrites the whole stored opening: 5.24 MB at season 2, 10.37 MB at season 21 ([stage 5E](STAGE5E_SAVE_SIZE.md)) |
| **Match-day save, carried into the next opening (recommended)** | The press record already sits here (`packages/contracts/src/tiered-press.ts:102-109`). The day's save is written anyway (0.17 to 1.53 MB), so the list adds under 1 KB and no write | A field in two places. Rule: the match-day value is the current one; the opening's is the value at the start of the season |
| A separate row beside the save, not sealed in the state | No world state version or upgrade; damage loses only the list | Export formats match world states one to one (`packages/persistence/src/tiered-portable.ts:289-298`), so every version still in use would need a new export. Recovery copies only the rows it knows (`packages/persistence/src/tiered-recovery.ts:38-93`). An older build would ignore the row and export without it |
| Nowhere: read it back from the last match you played | No new format | The finished match has no readable mark of who chose the order: the policy label exists only inside a hash (`packages/simulation/src/tiered-match.ts:243-258`). A player who missed that match would lose his place |

### Should a preference be in the hashed state?

In principle a preference that never changes a result need not be. In practice it should be here: sealing it lets the existing load, export, import and recovery paths carry and check it. The name layer, also display only, is already sealed. What sealing does and does not affect:

| | Effect |
|---|---|
| Skipped matches | None. The next season's seed comes from the base seed and the season's result hash (`tiered-world-state.ts:1243`), not the state hash. The list must never enter a season result, season record or match |
| Save hashes | Two careers that differ only in the list have different `stateSha256` values. Their result and season record hashes stay equal. Tests must compare those, not the save hash |
| Replay | None. A replay uses the match's own setup |
| Season re-derivation | Closing a season works from finished matches. The close must copy the list from the match-day save; the plan is built from the opening alone (`tiered-world-state.ts:1739`) |
| Checkpoints | An older checkpoint brings back the list as it was that day, which matches the rest of the save |
| Started match | Its link names the day's condition state, not the save hash (`tiered-world-state.ts:1692`), so the list cannot break it |

## 2. When it is written

| Event | What happens to the list |
|---|---|
| You press Play match | Nothing is written. The order goes into the match |
| The result returns | Updated by the rule in section 5, in the same save as the day |
| The match is rained off | The order you pressed Play with is treated the same way, in the save that records the wash-out |
| You leave a match unfinished | Nothing yet. The started match keeps its order, and the list on the page stays locked |
| You then skip that fixture | The list stays as it was before the match. The unfinished match is set aside, as now (`apps/web/src/career/managed-match.ts:182-184`) |
| You skip a match, answer the press or change scouting | Carried unchanged |

**Rain.** Today the eleven is checked before the wash-out (`apps/web/src/tiered/tiered-runtime.ts:999-1010`). The order, keeper and captain are checked at the same point, with the same refusals, so a bad order fails alike on a wet or a dry day. The day's view gains no weather field.

A separate "Save order" button is possible (question 2). It would add a save, and each save replaces one of only three recovery checkpoints.

## 3. New versions

| New | Contents |
|---|---|
| `LC_TIERED_USER_ORDER_V1` | Section 1 |
| World state V21, `LC_PERSISTENT_WORLD_STATE_V21_USER_ORDER`, and its match-day save | V20's fields and `userOrder` (the list or null) in both |
| Stored opening V12 | A V21 opening as stored |
| Export V22, `LC_PERSISTENT_WORLD_PORTABLE_V22_WORLD_V21` | Export V21's layout for a V21 save; no new file inside |

Match completions, season progress V3, season record V3 and the weather rules are reused. No earlier schema changes. Wash-outs needed 20 new schema files; this needs about 10 [Inference]. The pattern is `packages/contracts/src/tiered-washouts.ts:122-155`.

**New checks on every save, load and import:** no repeated id; every id in the managed club's squad; the keeper is a specialist; the list is null without a managed club. The checks cannot prove that you chose the order, and need not.

| Path | Result |
|---|---|
| Export and import | The list travels in the state. Export V22 must still demand the wash-out check, which is tied to V21 by name today (`tiered-portable.ts:763`, `:775`) |
| Damaged-save recovery | Needs no new row: the copy takes the checkpoint and opening as stored, with that day's list |
| Saved careers and Continue | No change. They read the catalogue row, which holds no world state version (`apps/web/src/tiered-saves.ts:22-48`) |
| Back up all saves | No change. Rows are copied exactly as stored (`packages/persistence/src/save-bundle.ts:6-10`) |
| 768 MiB import limit | Under 1 KB more in the state. The last 21-season import peaked at 645 to 655 MiB ([9B, section 7](../step9/STAGE9B_WASHOUTS.md)). One new run confirms it |
| Older build, exported file | Refused with "This file is not a three-tier career that this version of the game can read. Nothing was imported..." (`apps/web/src/tiered/tiered-problem.ts:33`) |
| Older build, stored career | A new V21 career is listed but will not open: "...damaged, or was made by a newer version of the game" (`tiered-problem.ts:25`). A just-upgraded one may instead open read-only at an earlier V20 checkpoint and offer to continue in a copy. That is the same as for earlier upgrades, and the original is kept [Inference: from the code, not tried] |

## 4. Careers already under way

New careers start on V21 with an empty list. For the rest, the wash-out pattern: a one-way "Remember my batting order" offer at a season opening.

| Career | Path |
|---|---|
| V20 (wash-outs) | One step: every field kept, list empty |
| V18 or V19 | "Add wash-outs" first (one press takes both steps, `tiered-runtime.ts:1151-1156`), then this offer. Both fit in one season opening |
| V10 to V17 | Their earlier upgrades first, as now |
| V8 and V9 | No upgrade (item 216) |
| Started from a Player Editor set | Same path: V20 already holds edited and unedited worlds, so V21 inherits both |

Unlike the wash-out offer, this one is safe while a started match waits for its result, because no fixture changes. A career that stays on V20 still has stage 1: you can set an order for each match, but it is not remembered.

Letting V18 and V19 careers take this without rain is possible: V21's weather would be optional. But the code uses the version itself to mean "has wash-outs" (`tiered-world-state.ts:722`), so tables, records, progress and import checks would all need a second path. Question 5 asks.

## 5. The merge rule (item 233)

**Filling the list.** Let R be the remembered order, P the 11 ticked players and C the computer's order for those 11.

1. No R, or nobody in R is ticked: use C.
2. Each ticked player not in R takes the exact number C gives him. Two newcomers never clash, because C gives each a different number.
3. The remembered players who are ticked fill the other places from the top, in R's order.
4. Keeper: the remembered one if ticked, otherwise the computer's.
5. Captain: the club captain if ticked; otherwise the remembered stand-in if ticked; otherwise the computer's choice, which is the keeper.
6. The page names each newcomer and where he bats, and any keeper or captain change.

The worker does this, not the page. "Missing" means not ticked for any reason: on international duty, left out, or gone.

**Updating the list after the day.** For the order and the keeper separately:

1. You used exactly what the rule filled in: no change. A one-match replacement never enters the list.
2. Otherwise, you used the computer's suggestion: forget your choice.
3. Otherwise: remember what you used. A remembered squad player who missed the match goes straight after the nearest player who was ahead of him in the old list, or first if there is none.

The stand-in captain changes only on a day the club captain is not picked, by the same three steps.

**Cases.** R is A B C D E F G H I J K. L and M are newcomers.

| Case | Result |
|---|---|
| Opener A away; computer bats L at 7 | B C D E F G **L** H I J K. B and C open. When A returns, the original order is back |
| Opener A away; computer opens with L | **L** B C D E F G H I J K |
| A and B away; computer bats L at 2 and M at 9 | C **L** D E F G H I **M** J K |
| Remembered keeper away | The other keeper bats at the computer's number and keeps. The first choice keeps again on his return |
| Club captain away | The remembered stand-in leads, or the computer's choice. The club captain leads again on his return |
| Player transferred, released or retired | Removed at the rollover; the others close up. If he later rejoins the club he is a newcomer |
| Season rollover | The rest carries over. New signings are newcomers. A list with nobody left becomes null |

The cases and the return of A were run through a throwaway script of these steps. It is not a test of game code.

**A change from the parent design.** It said "Pick for me" clears the remembered order. "Pick for me" only chooses who plays, and the page already starts from that pick (`apps/web/src/tiered/TieredCareerApp.tsx:180`, `:529`), so it should leave the order alone. "Use the suggested order" clears it.

A remembered order counts as "set" for item 232, so the openers go in without asking while routine picks are on.

## 6. Other stages that might want a version

| Stage | New world state? |
|---|---|
| 10D, careers from edited worlds | No [Inference]. V19 was built to take world edit sets, and V20 and V21 inherit that ([10A, section 3.4](../step10/STAGE10A_WORLD_EDIT_FORMAT.md); [review](../../COMPLETION_REVIEW_2026-12-22.md), item 7) |
| 10E, import and export of edits | No [Inference]. It moves edit set files, not careers ([10A](../step10/STAGE10A_WORLD_EDIT_FORMAT.md), line 351) |
| 10F, the shipped preset | No [Inference]. It is an edit set |
| One-day standing orders | No. Two new formats, in exhibitions first (item 227) |
| A change to press morale | Perhaps, for new careers, but only after the owner has played it (item 222) |
| Eight-team morale and press; 9C, 9D and E4 | Undecided, or after release (items 214 and 215) |

**Recommendation: do not share V21.** Nothing else is ready to share it, and a shared version would hold this small change behind a larger one. Order: stage 1, then this stage, then 10D and 10E. These can be built in parallel; only this one takes the version slot in the merge queue. If another stage needs a version first, this becomes the next number.

## 7. Stages, tests, size and risks

| Part | Contents |
|---|---|
| 2a | The formats, the merge and update rules as pure functions, save, load, export, import, recovery and the upgrade |
| 2b | The page: filled list, notes on who came in, the upgrade offer; and "Next in your order" in the match |

One pull request, because 2a alone gives the player nothing. It needs a green full suite.

**Short tests.** No soak: match rules do not change.

- The section 5 cases as a table test, with no matches played.
- The same computer-run days from a V20 career and its V21 upgrade, with the list empty and set: equal matches and result hashes, different save hashes.
- In the match `tests/unit/tiered-user-match.test.ts` already plays: the list after the result, then export, import, recovery and close.
- A rained-off day keeps the order, and a bad order is refused the same way wet or dry. Refusals for a repeated id, an outsider and a non-keeper.
- One browser spec extended: set an order, play, reload, see it filled in.
- By script, outside CI: three paired seasons, skipped throughout, and one 21-season import in Chromium.

Aim: under 15 s added across the unit shards [Inference].

**Size [Inference, not measured].** Wash-outs, which also added rules and tables, grew the career worker by about 13.2 kB raw and 3.4 kB compressed. Limits sit within about 100 bytes of the size last measured, so each file below will probably need the owner's approval for a raise.

| File | Estimated growth, raw / compressed |
|---|---|
| `tiered-career.worker.js` | 5 to 8 kB / 1.5 to 2.5 kB |
| `tiered-base.js` | 1 to 2.5 kB / 0.3 to 0.7 kB |
| `TieredCareerApp.js` and `TieredPress.js` together | 1 to 2 kB / 0.3 to 0.7 kB |
| Total script (worker excluded) | 2 to 4.5 kB / 0.6 to 1.4 kB |

| Risk | Answer |
|---|---|
| A path that seals the save forgets the list (day, press answer, scouting, close) | The field is required, so the schema refuses a save without it; one test for each path |
| Code that asks "is this V20?" misses V21, so wash-outs silently stop | Replace it with "has wash-outs" checks; the paired test includes a wash-out |
| The list leaks into a result hash | The paired test |
| The computer rotates players and the order looks scrambled | Missing players keep their places, and the page names newcomers |

## 8. Owner questions

1. **Do you approve the new save formats in section 3** (the order itself, world state V21 with its match-day save, stored opening V12 and export V22)? Older versions of the game will not be able to open these careers.
   a. Yes. **(Recommended)**
   b. No, or with changes.
2. **When should the game remember your order?**
   a. When the match result comes in, or the match is rained off. If you never finish a match, its order is not remembered. **(Recommended)**
   b. Also with a "Save order" button, at any time before a match.
3. **Who should be ticked for the next match?** Your order applies to whoever plays.
   a. The computer's pick for the day, as now. It allows for tired players. **(Recommended)**
   b. Your last eleven, with the computer replacing anyone unavailable. This also saves your eleven, and needs its own rules for the replacements.
4. **You may name another captain for one match. What should the next match start with?**
   a. The club captain whenever he plays. Your stand-in is remembered only for matches he misses. **(Recommended)**
   b. Whoever you last named, until you change it.
5. **Which careers already under way should be offered this?** It would be a button at a season opening and could not be undone.
   a. Careers with wash-outs. Older careers must add wash-outs first. **(Recommended)**
   b. Also press-conference and Player Editor careers without wash-outs, with no need to add rain. This is more work and more to test.
   c. None: new careers only.

## 9. Checks

| Check | Revision | Result |
|---|---|---|
| Section 5 cases, throwaway Python script | not game code | PASS, exit 0 |
| Build, unit, browser and full suites; bundle size; import memory | | NOT RUN (design only) |
