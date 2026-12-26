# One-day (50-over) standing orders: options and design

**Status: stage 1 built (stages 1 to 3 of section 7), see the [build note](ONE_DAY_STANDING_ORDERS_BUILD.md).** The text below is the design as the owner accepted it (item 227). The owner asked for these orders on 2 December (C6, [record](../decisions/OWNER_DECISIONS_2026-12-02.md)) and confirmed them on 22 December (item 218, [record](../decisions/OWNER_DECISIONS_2026-12-07.md)). The T20 design is [TACTICAL_DIRECTIVES.md](TACTICAL_DIRECTIVES.md), with [ADR 043](../decisions/ADR-043-TACTICAL-DIRECTIVES-STAGE1.md) and [ADR 049](../decisions/ADR-049-DIRECTIVES-BOWLING-LINE-DEATH-YORKERS.md). Code read at `main` `a062371`; every file and line below is that revision.

## Headline

1. **It can be built without touching the match engine or the one-day model.** Every order recommended here turns into a command the one-day engine already takes.
2. **The batting orders are the worthwhile part.** They change what happens on a visible share of balls. The bowling orders are weak: one-day bowlers barely tire in this engine, the new ball does nothing, and the off-stump and death-yorker orders have no proper trade-off on `calibrated-odi-01`.
3. **Recommended first release:** batting orders only (tempo, rotate, protect, farm the strike, target a bowler, see a bowler off), in standalone one-day exhibitions with the world's clubs, against the present computer captain.
4. **It needs two new saved formats** (a one-day order journal and a one-day export), both for the owner to approve. No existing format changes.
5. **Expect choices, not wins.** In a small pilot no order clearly changed who won.

## 1. What is T20 specific today

| Part | Finding | Where |
|---|---|---|
| Phases | Overs 1 to 6, 7 to 15, 16 to 20, fixed in the compiler. The journal stores only three numbers; their meaning is a comment | `packages/ai/src/directives.ts:90-93`; `packages/contracts/src/directive-journal.ts:37-38` |
| Innings length | "Last over" is counted from 120 balls | `packages/ai/src/directives.ts:139` |
| Short balls | Compiler limit of one an over; the stored quota already allows 0 to 2, but at one ball position | `packages/contracts/src/directive-journal.ts:33`, `:76` |
| Fifth bowler | Weakest of the best five. Also right for 50 overs at ten each | `packages/ai/src/directives.ts:107-110` |
| Schema literals | The journal may name only T20 captains V6 and V7, and has no format field | `packages/contracts/src/directive-journal.ts:28-30`, `:83-88` |
| Runtime | Reads T20 skills and refuses other formats | `apps/web/src/match/directive-runtime.ts:81-114`, `:156` |
| Computer captain | Only the T20 captain has a version that uses orders; the one-day call takes no captain version | `apps/web/src/match/advance-with-captains.ts:111`, `:118-122` |
| Worker | Starts a journal only for standalone T20; refuses the order request otherwise | `apps/web/src/match/match.worker.ts:1565`, `:1438-1439` |
| Screen | Panel shown only for T20; T20 overs in the wording | `apps/web/src/main.tsx:2296`; `apps/web/src/match/standing-orders-text.ts:6`, `:49-50` |
| "Why?" dialog | The orders section itself is format neutral and the dialog already explains one-day balls; only the lookup is limited to T20 | `apps/web/src/match/DeliveryInspector.tsx:184-196`; `apps/web/src/match/match.worker.ts:1329-1333` |
| Export | An order journal is refused unless the match is T20 | `packages/persistence/src/archive.ts:171` |
| Replay | Nothing to change: orders become ordinary recorded commands, and one-day replay uses only the reducer | `packages/simulation/src/odi-match.ts:374` |
| Save and back up | Nothing to change: the journal row is keyed by save, not format | `packages/persistence/src/index.ts:261`; `packages/persistence/src/save-bundle.ts:304` |

## 2. Which orders carry over

**The engine already reads the inputs.** The one-day request carries aggression, intent, line, length, effort and fatigue (`packages/simulation/src/odi-match.ts:619-641`). Its phases are overs 1 to 10, 11 to 40 and 41 to 50 (`packages/simulation/src/generator.ts:73`), the same as the one-day captain's (`packages/ai/src/odi-captain.ts:90`).

| Order | One-day view | Recommendation |
|---|---|---|
| Target their fifth or a named bowler; see off their strongest or a named bowler | Same meaning. A bowler has up to ten overs, so it applies for longer | Keep |
| Rotate, protect, farm the strike | Same meaning. The one-day captain already rotates through the middle overs when setting a target (`odi-captain.ts:93`), so this matters most to a player's side | Keep |
| Last over steps aside | Same rule, counted from 300 balls | Keep |
| Tempo by phase (Anchor, Floater, Finisher, custom) | Needs one-day phases and re-measured levels. The middle phase is 30 overs. A fixed tempo also replaces the captain's chase and collapse rules (`odi-captain.ts:95-107`), so the screen must say so | Keep, one-day phases |
| Effort by phase ("save for the death") | Almost nothing to save, see below | Leave out |
| Short-ball quota | Works, and one-day cricket allows two an over, but it only cost runs in the pilot | Leave out |
| Off-stump line | On this model it only gives up the bonus for bowling at the stumps (`generator.ts:388`). The channel term that made it fair in T20 is in `calibrated-t20-04` alone (`packages/simulation/src/model-registry.ts:179-183`) | Leave out |
| Death yorkers | No cost for repeating a length on this model. The computer captain already bowls every ball of overs 41 to 50 as a yorker (`odi-captain.ts:148`). For a player's side it would probably be a free gain [Inference] | Leave out |
| New-ball orders | One ball age is kept (`odi-match.ts:260`) but no one-day outcome reads it, and two new balls are not modelled | Leave out |
| Batting powerplay | The engine has fixed field limits and no choice to make (`odi-match.ts:196`) | Leave out |

**Why saving a bowler does little.** A pace ball adds 20 fatigue points and a spin ball 12, out of 10,000, scaled by effort (`odi-match.ts:355-361`; `packages/data/src/t20-conditions.ts:5`). Ten overs of pace at normal effort is about 1,200 before recovery. The highest seen in the pilot was 1,008 without orders and 1,319 flat out. The captain's own tiredness thresholds start at 3,800 (`odi-captain.ts:117`, `:143-145`), so they were never reached.

**What would need an engine or model change.** Making fatigue, new balls, line or repeated yorkers matter needs a new one-day model version, and the repeated-length count also needs an engine change: the one-day engine does not send it, and the generator refuses it outside T20 (`generator.ts:96-103`). The version without any of that is the recommended one.

**A missing one-day order.** The natural one-day bowling order is who bowls when, for example "keep three of this bowler's overs for the death". T20 has no such order. It could use the existing bowler command, but must never leave a side unable to finish its overs (`packages/ai/src/bowling-plan.ts`, `feasibleBowlerChoice`). It is new scope, so it is a later stage and an owner question.

## 3. The pilot

A throwaway script, not committed, played 50 seeds with each order on each side in turn: 100 matches an order against 50 baseline matches on `calibrated-odi-01`, both sides on the present one-day captain. The baseline gave the same innings scores as the game's own captain path in 6 of 6 matches compared. Seeds were the frozen corpus with a new suffix (repeat 40), outside the calibration repeats. No real match data was read.

Changes are for the side with the orders, with 95% intervals grouped by seed. A win is 1 match point and a tie one half. This is a pilot, not a release gate, and with nine orders one or two intervals can miss zero by chance.

| Order | Balls changed (about) | Match points | Clearest other change |
|---|---:|---|---|
| Target fifth bowler, +1 | 14% | +0.020 (-0.020 to +0.060) | +3.1 runs, +0.22 wickets lost |
| See off strongest, -1 | 21% | +0.025 (-0.008 to +0.058) | -0.35 wickets lost |
| Top three Anchor | 29% | -0.025 (-0.083 to +0.033) | none clear |
| Places 5 to 7 Finisher | 15% | -0.015 (-0.070 to +0.040) | +0.42 wickets lost |
| Everyone rotates | 35% | -0.035 (-0.089 to +0.019) | -4.2 runs |
| Attack through overs 11 to 40, +1 | 63% | -0.015 (-0.092 to +0.062) | +0.82 wickets lost |
| Effort: save for the death | 22% | -0.045 (-0.094 to +0.004) | none clear |
| Effort: flat out | 87% | -0.005 (-0.052 to +0.042) | none clear |
| One short ball an over | 16% | -0.015 (-0.045 to +0.015) | +5.4 runs conceded |

**Reading.** The batting orders mostly trade wickets against runs, as a choice should. Flat out changed 87% of balls with no visible effect, so an effort order would look like a control that does nothing. In T20 the Anchor order cost 0.081 match points and rotating all innings 0.074 (`docs/design/TACTICAL_DIRECTIVES.md:282`, `:284`); the pilot is too small to say whether one-day cricket differs.

## 4. Which modes first

| Mode | Cost | View |
|---|---|---|
| Standalone exhibitions, world clubs | Stages 1 to 3 below | **First.** Matches where T20 orders are today |
| Club tournaments | The tournament start clears the journal (`match.worker.ts:1153`); needs a start rule and tests | Later, with T20 at the same time |
| Tours, auctions, imported rosters | All of that, plus a second new export version, because a journal is refused with a roster (`archive.ts:376`) | Later |
| Scenarios | The four one-day challenges begin with 26, 18, 12 and 24 balls left, so phase orders do almost nothing, and orders could change their difficulty | Leave out |
| Rain matches | Separate engine wrapper and record | Leave out |
| Careers | No one-day matches: fixtures are T20 only (`packages/contracts/src/tiered-world.ts:150`) | Does not apply |

T20 orders are not offered in tournaments, tours, scenarios or careers either, so putting one-day orders there first would be uneven.

## 5. What would be saved

Names are proposals; use the next free number at build time.

| New version | Why | Contents |
|---|---|---|
| `LC_DIRECTIVE_JOURNAL_V3` | A V1 journal does not say which format its three phases mean, and names only T20 captains | `format: "ODI"`, the one-day captain (V2, and V3 from the start so a later stage needs no new journal), and only the orders approved |
| `LC_ARCHIVE_V13_ODI_DIRECTIVES` | The present one-day export (V9) has no place for orders | V9's layout plus the one-day journal, always present |
| `LC_ODI_DIRECTIVE_COMPILER_V1` | A rule version, not a file | Named in the "Why?" record |
| `LC_ODI_TACTICAL_CAPTAIN_V3` | Only if the computer also uses orders (stage 4) | V2 stays for existing matches |

- The save schema, match set-up, engine and model versions do not change.
- A one-day match without orders still exports as V9, byte for byte. Older builds refuse V13 rather than misread it.
- Matches already in progress do not gain orders, as in T20.
- Leaving an order out now means that adding it later needs another journal version.

## 6. How the build would be checked

**Identity.**
- A one-day match without orders gives the same commands, event hash and export bytes as before, against fixtures recorded on `main` first. One-day fixtures already exist in `tests/fixtures/calibrated-odi-01/`.
- A match with orders replays to the same hash with the journal removed, and survives export, import, back up and restore.
- T20 journals, exports and compiler output are unchanged.
- V9 refuses a journal; V13 refuses a match without one, a T20 match or a roster match.

**Effect.** Follow the T20 design: every seed twice, orders on each side, paired against the baseline, through the game's real path. Measure against two baselines, because the answers can differ: the computer captain's plan, and the default plan of a player who sets nothing.

| Matches an order | Expected half-width, match points | Machine time an order |
|---:|---:|---:|
| 100 (pilot) | 0.03 to 0.08 | about 2.5 minutes |
| 1,000 (as T20) | 0.010 to 0.024 [Inference, scaled from the pilot] | about 25 minutes of one core |
| 4,000 | 0.005 to 0.012 [Inference] | about 100 minutes of one core |

So 1,000 matches can find an order that swings results by 2 to 3 wins in 100, not one worth half a win. "No clear effect" must be reported that way, never as "no effect". **Proposed gate:** no order may have a match-point interval wholly above zero against either baseline (a free gain), and each must visibly change runs or wickets. Run 1,000 each, then 4,000 for any order near the line. The measurements run by hand, not in CI.

**Limits.** `calibrated-odi-01` failed its holdout check, as published in [D1_ODI_CALIBRATION.md](../pavilion/stage-d/D1_ODI_CALIBRATION.md), and its tactics terms are design values, not fitted to real cricket. The measurements show balance inside the game, not real one-day truth. The holdout data must not be read again.

## 7. Stages

Line counts are estimates [Inference] from the T20 files (compiler 339 lines, journal 295, runtime 219, panel 309).

| Stage | Contents | Source lines | Tests |
|---|---|---:|---|
| 1. Compiler and measurement | One-day journal contract, compiler, measurement script; nothing visible | 450 to 600 | About 250 lines of unit tests on fixed states, no full matches |
| 2. Exhibitions | Runtime, worker, panel, wording, "Why?" lookup | 250 to 350 | About 200 unit lines with at most one full match; one browser test |
| 3. Export | V13 write, read and refusals. Merges with stage 2 | 100 to 150 | About 150 lines on one shared recorded match |
| 4. Optional: computer captain V3 | The opposition uses orders that passed the gate | 150 to 200 | About 100 lines, plus its own measurement |
| 5. Optional: who bowls when | New order and journal version | 300 to 400 | About 200 lines on feasibility |

**CI time.** Unit shards are near their limit, so tests should compile fixed states and share one recorded match. A one-day match took about 1.5 seconds in the pilot.

**Bundle.** Perhaps 6 to 10 KB raw in `match.worker.js`, 2 to 4 KB raw in `main.js`, and 1 to 2 KB of total compressed script [Inference]. The total script limit is 643,500 bytes compressed (`docs/BUNDLE_BUDGETS.json:200`) and was last set close to the measured size (item 223), so expect to need the owner's approval for a raise, with measured numbers.

**Risks.**
- *Orders feel weak.* Show the "would have been" value in "Why?" and leave out orders with no visible effect.
- *An order is a free gain on this model.* The gate stops it before the screen is built.
- *T20 behaviour changes by accident.* Write a separate one-day compiler and share only format-free helpers.
- *A fixed tempo ignores the chase.* Say so on the panel, or let the captain take over late in a chase (question 3).

## 8. Questions for the owner

1. **Which one-day matches should get standing orders first?**
   (a) Single exhibition matches between the world's clubs. (b) Exhibitions and club tournaments together. (c) Every one-day mode.
   **Recommendation: (a).** It matches T20 today and is the smallest safe step.
2. **Which orders should the first version have?**
   (a) Batting orders only: tempo, rotate, protect, farm the strike, target a bowler, see a bowler off. (b) Those plus bowling effort and short balls. (c) Everything T20 has, including off-stump line and death yorkers.
   **Recommendation: (a).** In this game the one-day bowling orders either do almost nothing or have no fair cost.
3. **When a batter has a fixed tempo and the side is chasing, what should win?**
   (a) Your order always stands until the last over, as in T20. (b) Your order stands, but gives way in the last ten overs of a chase. (c) The captain can override it at any time.
   **Recommendation: (a),** with a plain note on the screen. An order that is quietly ignored is confusing, and you can change it at any time.
4. **How should the 50 overs be split for tempo?**
   (a) Three parts: overs 1 to 10, 11 to 40 and 41 to 50. (b) Four parts, splitting the middle at over 25.
   **Recommendation: (a).** It matches the fielding rules and is simpler. Four parts later would need another saved-format version.
5. **Should the computer's captain use these orders too?**
   (a) Not at first; it plays as it does now. (b) Yes, from the first version. (c) Never.
   **Recommendation: (a),** then decide from the measurements. It already plays sensibly, and changing it alters the difficulty of every new one-day exhibition.
6. **Do you want a new bowling order for who bowls when, such as keeping a bowler's overs for the end?**
   (a) Yes, as a later stage with its own design. (b) Put it in the first version. (c) No.
   **Recommendation: (a).** It is the most natural one-day bowling order, but it is new work T20 does not have.
7. **May the game add two new saved formats: one for one-day orders and one for exporting a match that has them?**
   (a) Yes, both, for new matches only. (b) Save the orders but do not allow export of those matches. (c) No.
   **Recommendation: (a).** Existing saves and exports are untouched. Older copies of the game will refuse the new export file.
8. **How much testing should an order pass before it is offered?**
   (a) 1,000 simulated matches each, and 4,000 for close calls. (b) 4,000 for every order. (c) A quick check only.
   **Recommendation: (a).** An order that wins matches for free is dropped or changed first.
9. **Should one-day bowling be made deeper, so that tiredness, the new ball, line and yorkers matter?**
   (a) Not now; note it for after release. (b) Yes, before standing orders. (c) No.
   **Recommendation: (a).** It means a new one-day model and match-engine work, with fresh calibration, and the batting orders do not need it.
