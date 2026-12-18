# Player Editor: a development rule for edited ratings above 86

Owner proposal for item 174 of the [7 December decisions record](../../decisions/OWNER_DECISIONS_2026-12-07.md): Realism allows ratings up to 95, a rating edited above the shipped ceiling must not be pulled back by the lifecycle at the first season close, careers that use edited players need a new, versioned development rule, existing careers and unedited worlds keep today's rule, and "the exact rule comes back to the owner with numbers before it is built". This page is that return. Nothing is built and nothing is decided. Code read at `main` `af395bd` (18 December 2026); every `file:line` is on that revision. The numbers in sections 1 and 3 were measured on that revision with a throwaway script outside the repository (section 6).

Related: items 175 (the other editor answers: careers from an edit set are new three-tier careers only, ratings edited for new games only, Unrestricted allowed in careers and marked for good) and 182 (edited abilities reach exhibitions through the roster import path; exhibitions have no season close, so this rule does not touch them). The editor's design is [PLAYER_EDITOR_E1_DESIGN.md](PLAYER_EDITOR_E1_DESIGN.md) (section 4.2 Realism, 4.3 persistence, Q7 and Q8); the brief is [PLAYER_EDITOR_BRIEF.md](PLAYER_EDITOR_BRIEF.md).

**Headline.** Today every rating of every format is clamped to 18 to 86 at each season close, whatever the player's age or form, so an edited 87, 90 or 95 is 86 (or lower) one close later: a loss of 1, 4 or 9 points at once, measured on all 30 edited test players. Three candidate rules keep the edited value: **A** the player's own edited value becomes that rating's ceiling; **B** edited players get the Realism maximum (95; 100 in Unrestricted) as their ceiling; **C** a rating above 86 can only fall, never rise, and follows today's rule once it is back at 86 or below. A and C gave the same number in all 270 measured cells; B differs in 40, all for young players with one high rating, who grow past their edited value (an 87 at 20 reaches 92, a 90 at 20 reaches 95). None of the three changes a single rating of an unedited player (0 of 3,308 player season closes, on an unedited world and on an edited one), whereas simply raising the ceiling to 95 for the whole career would (51 player closes, 75 ratings, up to 89). Under every rule ageing still takes edited players down from 31 at the same pace it takes anyone else. **Recommended: C**, as a new lifecycle model version chosen only by new three-tier careers started from an edit set with ability edits (section 5).

## 1. Today's rule

### 1.1 Where a rating above 86 is pulled back

- The lifecycle model's ceiling is a stored number: `maxPermanentSkill: 86` (`packages/simulation/src/player-lifecycle.ts:126`, in `FICTIONAL_PLAYER_LIFECYCLE_MODEL_V1`, `:119-135`; floor 18 at `:125`).
- `clampSkill` rounds and clamps to 18 to 86 (`player-lifecycle.ts:141-143`).
- At each season close `developPlayerAcrossOffseason` (`player-lifecycle.ts:840-1032`) computes one step per discipline and applies it to all 14 ratings of each of the three formats through `clampSkill` (`applySteps`, `:959-988`, for T20, ODI and red ball at `:990-992`). The clamp runs on every rating every close, even when the step is 0 (`jitter` returns 0 for a 0 step, `:960-965`, and `clampSkill` still applies). So a rating above 86 falls to 86 at the first close, by exactly its excess, before any ageing.
- The same function runs for every career: the three-tier career calls `advancePlayerLifecycleAtSeasonClose` (`player-lifecycle.ts:1085`) on a lifecycle V2 view (`packages/simulation/src/tiered-economy.ts:825-834`; `packages/simulation/src/tiered-lifecycle.ts:33-35` says the rules are run unchanged), which takes the model from the stored lifecycle state (`player-lifecycle.ts:1107`) and calls the development step for every active player (`:1139-1149`). The eight-team career uses it too (`apps/web/src/career/world-state.ts:707`, `packages/simulation/src/squad-economy.ts:2392`).
- Other uses of the 86 ceiling, which create players rather than develop them and are not affected by any rule below: academy prospects at creation (`player-lifecycle.ts:444,460`) and their training bump (`:1170`), and generated free agents (`squad-economy.ts:536-540`).

### 1.2 The growth gates that matter for edited players

Growth is gated by the player's **T20 summary for the discipline** (the mean of the six batting ratings, of control, movement, variation and stamina, or of the three fielding ratings; `player-lifecycle.ts:157-171`, read at `:878`), not by the rating itself:

| Phase (age after the close) | Gate | Code |
| --- | --- | --- |
| Youth, up to 21 | gain at most 1 from a summary of 74; none from 80 | `:886-887` |
| Early development, 22 to 25 | at most 1 from 73; none from 79 | `:893-894` |
| Prime, 26 to 28 | none from 77 | `:900` |
| Late prime, 29 to 30 | +1 only below 76, otherwise 0; 25% chance of -1 | `:905-906` |
| Veteran, 31 and over | -0 or -1 (31, 32), -1 or -2 (33 to 35), -2 or -3 (36 on), less 1 with mitigation | `:908-917` |

Two consequences for edited players, true under every rule below. A player whose whole discipline is edited high (a summary of 80 or more) never grows again; only the clamp decides whether he keeps his number. A player with **one** high rating and an ordinary summary keeps growing on every rating of that discipline, the high one included, until the summary reaches the gate; today the clamp stops the high rating at 86.

Retirement does not read ratings (`shouldPlayerRetire`, `player-lifecycle.ts:1034-1075`: age, matches played and a seeded draw), so it is the same under every rule.

### 1.3 Measured: today's rule on edited players

Thirty shipped BATTERs of the three-tier world (`packages/data/worlds/fictional-tiers-24-01.json`), the lowest player ids of each age, edited before season 1 (2027, the three-tier start year, `apps/web/src/tiered/tiered-runtime.ts:92`), in all three formats alike:

- **Profile U (uniform):** all six batting ratings set to 87, 90 or 95. The table shows the T20 batting summary (mean of the six, one decimal).
- **Profile S (spike):** only `defence` set to 87, 90 or 95, everything else as shipped (T20 batting summary after the edit 62.8 to 76.5). The table shows T20 `defence`.

Assumptions (section 2): every player plays 14 matches a season (batters face 280 balls), and every club trains by the computer club policy for a 120-day season.

**Profile U, today's rule (T20 batting summary):**

| Player | Age in season 1 | Edited to | Start | Close 1 | Close 2 | Close 3 | Close 4 | Close 5 | Close 6 | Close 7 | Close 8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| p016 | 20 | 87 | 87 | 86 | 86 | 86 | 86 | 86 | 86 | 86 | 86 |
| p036 | 20 | 90 | 90 | 86 | 86 | 86 | 86 | 86 | 86 | 86 | 86 |
| p073 | 20 | 95 | 95 | 86 | 86 | 86 | 86 | 86 | 86 | 86 | 86 |
| p019 | 23 | 87 | 87 | 86 | 86 | 86 | 86 | 86 | 86 | 86 | 85.5 |
| p118 | 23 | 90 | 90 | 86 | 86 | 86 | 86 | 86 | 86 | 86 | 86 |
| p137 | 23 | 95 | 95 | 86 | 86 | 86 | 86 | 86 | 86 | 86 | 85.2 |
| p056 | 28 | 87 | 87 | 86 | 86 | 86 | 86 | 85.3 | 84.7 | 82.8 | 81 |
| p179 | 28 | 90 | 90 | 86 | 86 | 86 | 85.2 | 84.3 | retired | retired | retired |
| p259 | 28 | 95 | 95 | 86 | 86 | 85 | 84.3 | 82.3 | 81.3 | 79.5 | retired |
| p017 | 31 | 87 | 87 | 86 | 84.3 | 83.5 | 82.5 | 79.7 | 77 | retired | retired |
| p035 | 31 | 90 | 90 | 86 | 85 | 84.3 | 83.5 | retired | retired | retired | retired |
| p040 | 31 | 95 | 95 | 86 | 84.2 | 83.3 | 81.3 | retired | retired | retired | retired |
| p055 | 34 | 87 | 87 | 85.3 | 82.5 | retired | retired | retired | retired | retired | retired |
| p159 | 34 | 90 | 90 | retired | retired | retired | retired | retired | retired | retired | retired |
| p176 | 34 | 95 | 95 | 86 | 84.2 | 81.5 | 78.5 | retired | retired | retired | retired |

**Profile S, today's rule (T20 `defence`):**

| Player | Age in season 1 | Edited to | Start | Close 1 | Close 2 | Close 3 | Close 4 | Close 5 | Close 6 | Close 7 | Close 8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| p077 | 20 | 87 | 87 | 86 | 86 | 86 | 86 | 86 | 86 | 86 | 86 |
| p079 | 20 | 90 | 90 | 86 | 86 | 86 | 86 | 86 | 86 | 86 | 86 |
| p094 | 20 | 95 | 95 | 86 | 86 | 86 | 86 | 86 | 86 | 86 | 86 |
| p152 | 23 | 87 | 87 | 86 | 86 | 86 | 86 | 86 | 86 | 86 | 86 |
| p220 | 23 | 90 | 90 | 86 | 86 | 86 | 86 | 86 | 85 | 85 | 85 |
| p236 | 23 | 95 | 95 | 86 | 86 | 86 | 86 | 86 | 86 | 86 | 86 |
| p279 | 28 | 87 | 87 | 86 | 86 | 85 | 85 | 85 | 83 | 82 | 79 |
| p297 | 28 | 90 | 90 | 86 | 86 | 85 | 85 | 85 | 83 | 82 | retired |
| p352 | 28 | 95 | 95 | 86 | 86 | 85 | 85 | 83 | 82 | 82 | retired |
| p054 | 31 | 87 | 87 | 86 | 85 | 83 | retired | retired | retired | retired | retired |
| p076 | 31 | 90 | 90 | 86 | 85 | 84 | 82 | 79 | 77 | 76 | 73 |
| p155 | 31 | 95 | 95 | 86 | 85 | 84 | 83 | 80 | retired | retired | retired |
| p213 | 34 | 87 | 87 | 85 | 82 | retired | retired | retired | retired | retired | retired |
| p272 | 34 | 90 | 90 | 86 | 83 | retired | retired | retired | retired | retired | retired |
| p293 | 34 | 95 | 95 | 86 | retired | retired | retired | retired | retired | retired | retired |

Every edited rating is 86 or lower after the first close, in all 30 players and all three formats. From there the player follows the shipped curve, as if he had been edited to 86.

Note: 9 of the 15 profile U players break the proposed Realism total of 810 for the 14 T20 ratings (E1 design section 4.2; for example p176 at 95 sums to 887), so in the editor they would need Unrestricted. They are kept as a stress case: the rules below do not read the mode. Profile S stays inside every Realism limit [Inference: checked for the total and the format spread; the other limits are unchanged by a `defence` edit].

## 2. How the numbers were measured

- **Today's rule, real code.** The script built the tiered lifecycle with `createInitialTieredLifecycleState` on the shipped world (and on the edited copy), recorded each season's training with `recordTieredSeasonTraining(state, 120)` and ran eight closes of `advancePlayerLifecycleAtSeasonClose` on the V2 view, as `tiered-economy.ts:825` does. No matches are played; each player's season statistics are a fixed profile (14 matches; 280 balls faced for non-bowlers and 40 for bowlers; 240 legal balls bowled for bowlers and all-rounders), so the matches and balls thresholds of the growth step (`player-lifecycle.ts:924-949`) are met. Transfers, the auction and the economy are not run; squads change only by retirement and youth promotion.
- **Candidate rules.** The development step was ported line for line into the script with the clamp's upper bound as a parameter. Check: with today's bound, the port gave the same 42 ratings as the real code for every player at every close, **3,487 player closes, 0 mismatches** on the unedited world and **3,487, 0** on the edited world; and the port's chain for the 30 edited players matched the real code's `defence` at every close (0 mismatches). Each candidate then runs the port from the same start, with the real run's training exposure, statistics and retirements.
- **Unedited players.** At each of the eight closes, every unedited player who stayed active was developed one close from the real pre-close state under today's rule and under each candidate, and the 42 ratings compared (3,308 player closes per world).
- Run time about 50 s on one core.

## 3. Candidate rules

Each rule changes only the upper bound of the clamp; the floor of 18, the growth step, ageing, the seeded draws (`player-lifecycle.ts:855-865`, the same draws in the same order under every rule) and retirement are today's.

### 3.1 Rule A: the edited value is that rating's ceiling

Upper bound for a rating = max(86, the value it was edited to), per player, per format, per rating. Players not in the edit set, and edited ratings of 86 or less, have today's 86.

**Profile U, rule A (T20 batting summary):**

| Player | Age in season 1 | Edited to | Start | Close 1 | Close 2 | Close 3 | Close 4 | Close 5 | Close 6 | Close 7 | Close 8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| p016 | 20 | 87 | 87 | 87 | 87 | 87 | 87 | 87 | 87 | 87 | 87 |
| p036 | 20 | 90 | 90 | 90 | 90 | 90 | 90 | 90 | 90 | 90 | 90 |
| p073 | 20 | 95 | 95 | 95 | 95 | 95 | 95 | 95 | 95 | 95 | 95 |
| p019 | 23 | 87 | 87 | 87 | 87 | 87 | 87 | 87 | 87 | 87 | 86.5 |
| p118 | 23 | 90 | 90 | 90 | 90 | 90 | 90 | 90 | 90 | 90 | 90 |
| p137 | 23 | 95 | 95 | 95 | 95 | 95 | 95 | 95 | 95 | 95 | 94.2 |
| p056 | 28 | 87 | 87 | 87 | 87 | 87 | 87 | 86.3 | 85.7 | 83.8 | 82 |
| p179 | 28 | 90 | 90 | 90 | 90 | 90 | 89.2 | 88.3 | retired | retired | retired |
| p259 | 28 | 95 | 95 | 95 | 95 | 94 | 93.3 | 91.3 | 90.3 | 88.5 | retired |
| p017 | 31 | 87 | 87 | 86.3 | 84.7 | 83.8 | 82.8 | 80 | 77.3 | retired | retired |
| p035 | 31 | 90 | 90 | 89 | 88 | 87.3 | 86.5 | retired | retired | retired | retired |
| p040 | 31 | 95 | 95 | 94 | 92.2 | 91.3 | 89.3 | retired | retired | retired | retired |
| p055 | 34 | 87 | 87 | 85.3 | 82.5 | retired | retired | retired | retired | retired | retired |
| p159 | 34 | 90 | 90 | retired | retired | retired | retired | retired | retired | retired | retired |
| p176 | 34 | 95 | 95 | 93.3 | 91.5 | 88.8 | 85.8 | retired | retired | retired | retired |

**Profile S, rule A (T20 `defence`):**

| Player | Age in season 1 | Edited to | Start | Close 1 | Close 2 | Close 3 | Close 4 | Close 5 | Close 6 | Close 7 | Close 8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| p077 | 20 | 87 | 87 | 87 | 87 | 87 | 87 | 87 | 87 | 87 | 87 |
| p079 | 20 | 90 | 90 | 90 | 90 | 90 | 90 | 90 | 90 | 90 | 90 |
| p094 | 20 | 95 | 95 | 95 | 95 | 95 | 95 | 95 | 95 | 95 | 95 |
| p152 | 23 | 87 | 87 | 87 | 87 | 87 | 87 | 87 | 87 | 87 | 87 |
| p220 | 23 | 90 | 90 | 90 | 90 | 90 | 90 | 90 | 89 | 89 | 89 |
| p236 | 23 | 95 | 95 | 95 | 95 | 95 | 95 | 95 | 95 | 95 | 95 |
| p279 | 28 | 87 | 87 | 87 | 87 | 86 | 86 | 86 | 84 | 83 | 80 |
| p297 | 28 | 90 | 90 | 89 | 89 | 88 | 88 | 88 | 86 | 85 | retired |
| p352 | 28 | 95 | 95 | 95 | 95 | 94 | 94 | 92 | 91 | 91 | retired |
| p054 | 31 | 87 | 87 | 87 | 86 | 84 | retired | retired | retired | retired | retired |
| p076 | 31 | 90 | 90 | 89 | 88 | 87 | 85 | 82 | 80 | 79 | 76 |
| p155 | 31 | 95 | 95 | 94 | 93 | 92 | 91 | 88 | retired | retired | retired |
| p213 | 34 | 87 | 87 | 85 | 82 | retired | retired | retired | retired | retired | retired |
| p272 | 34 | 90 | 90 | 88 | 85 | retired | retired | retired | retired | retired | retired |
| p293 | 34 | 95 | 95 | 93 | retired | retired | retired | retired | retired | retired | retired |

- Edited players keep their number through their 20s and lose it with age at the shipped pace: the 95 aged 28 is 95 for three closes and 88.5 at 35; the 95 aged 31 is 89.3 after four closes; the 95 aged 34 falls to 85.8 at 38. The shape is today's curve moved up by the excess (compare p259: 86, 86, 85, 84.3 today; 95, 95, 94, 93.3 under A).
- A rating that dips can climb back to its edited value (only possible at 29 and 30, or after a rust season, for a player whose summary is below the gates) [Inference from the code; it did not happen in the 30 measured players].
- **Unedited players: 0 of 3,308 player closes changed** on the unedited world, and 0 of 3,308 on the edited world's unedited players.
- **Stored data:** the ceilings. Either frozen into the lifecycle model at career creation (a list of player, format, rating and ceiling for every edited rating above 86: at most 42 entries a player), or read at each close from the career's edit set (E1 section 4.3 keeps the set with the career and in its export), which makes the season close depend on one more input.

### 3.2 Rule B: edited players get the mode's maximum as their ceiling

Upper bound = 95 for every player with an ability edit in a Realism set (100 in an Unrestricted set), 86 for everyone else.

Profile U under B is identical to rule A, cell for cell (the uniform players' summaries are above every growth gate, so they never grow).

**Profile S, rule B (T20 `defence`):**

| Player | Age in season 1 | Edited to | Start | Close 1 | Close 2 | Close 3 | Close 4 | Close 5 | Close 6 | Close 7 | Close 8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| p077 | 20 | 87 | 87 | 88 | 90 | 90 | 90 | 91 | 92 | 92 | 92 |
| p079 | 20 | 90 | 90 | 92 | 94 | 95 | 95 | 95 | 95 | 95 | 95 |
| p094 | 20 | 95 | 95 | 95 | 95 | 95 | 95 | 95 | 95 | 95 | 95 |
| p152 | 23 | 87 | 87 | 89 | 91 | 91 | 92 | 92 | 92 | 93 | 93 |
| p220 | 23 | 90 | 90 | 92 | 94 | 94 | 95 | 95 | 94 | 94 | 94 |
| p236 | 23 | 95 | 95 | 95 | 95 | 95 | 95 | 95 | 95 | 95 | 95 |
| p279 | 28 | 87 | 87 | 88 | 88 | 87 | 87 | 87 | 85 | 84 | 81 |
| p297 | 28 | 90 | 90 | 89 | 89 | 88 | 88 | 88 | 86 | 85 | retired |
| p352 | 28 | 95 | 95 | 95 | 95 | 94 | 94 | 92 | 91 | 91 | retired |
| p054 | 31 | 87 | 87 | 87 | 86 | 84 | retired | retired | retired | retired | retired |
| p076 | 31 | 90 | 90 | 89 | 88 | 87 | 85 | 82 | 80 | 79 | 76 |
| p155 | 31 | 95 | 95 | 94 | 93 | 92 | 91 | 88 | retired | retired | retired |
| p213 | 34 | 87 | 87 | 85 | 82 | retired | retired | retired | retired | retired | retired |
| p272 | 34 | 90 | 90 | 88 | 85 | retired | retired | retired | retired | retired | retired |
| p293 | 34 | 95 | 95 | 93 | retired | retired | retired | retired | retired | retired | retired |

- Young players with one high rating grow past their edited value: the 87 aged 20 reaches 92, the 90 aged 20 reaches 95 in three closes, the 87 aged 23 reaches 93. 40 of 270 cells differ from A, all in profile S and all upward.
- It also lets an edited player at 86 or below grow above 86 (any player in the set, edited to 80 say, can reach 95) [Inference from the rule; not measured]. That is a change of development for edited players beyond item 174's "must not be pulled back".
- **Unedited players: 0 of 3,308 changed** on both worlds.
- **Stored data:** the list of edited player ids and the cap (95 or 100) in the lifecycle model.

### 3.3 Rule C: above 86, decline only

Upper bound for a rating = max(86, that rating's value before this close). A rating above 86 can stay or fall but never rise; once it is at 86 or below it follows today's rule, 86 ceiling included.

- **Same numbers as rule A in all 270 measured cells** (both profiles, all 15 players each, start and 8 closes). The profile tables for A above are the tables for C.
- The one difference from A: a rating above 86 that dips cannot climb back (A would let it); in the same case today's rule would have held it at 86 anyway.
- **Unedited players: 0 of 3,308 changed** on both worlds. An unedited player's rating is never above 86 before a close (the world and every creation path are clamped at 86, section 1.1), so for him C is today's clamp exactly [Inference from the code; consistent with the measurement].
- **Stored data:** none per player. The rule reads only the rating before the close, which the lifecycle state already holds; the lifecycle model needs only a new version saying which rule applies.

### 3.4 Rejected: a career-wide ceiling of 95

The smallest-looking change is to set the stored `maxPermanentSkill` to 95 for a career from an edit set; the model schema would already accept it (`packages/contracts/src/player-lifecycle.ts:79` allows 80 to 100). It fails item 174's condition on both counts:

- **It changes unedited players.** Today's clamp does bind on shipped players: on the real unedited trajectory, **51 of 3,308 player closes (75 ratings)** would end differently, the highest reaching **89**. Over a career those differences compound.
- It would be a different rule under the same model version name (`LC_PLAYER_LIFECYCLE_MODEL_FICTIONAL_V1`), which the project's versioning rule does not allow.

For the edited players its numbers are those of rule B.

### 3.5 Side by side

| | Today | A: own ceiling | B: mode maximum | C: decline only |
| --- | --- | --- | --- | --- |
| Edited 95 after one close | 86 | 95 (or lower with age) | 95 | 95 (or lower with age) |
| Can an edited rating grow past its edited value? | No (86 cap) | No | Yes, to 95 (100) | No |
| Can a dipped rating above 86 recover? | No | Yes, to its edited value | Yes, to 95 | No |
| Measured cells equal to A (of 270) | | 270 | 230 | 270 |
| Unedited players changed (of 3,308 closes) | (the reference) | 0 | 0 | 0 |
| New stored data | | ceilings per edited rating (or the edit set at each close) | edited ids and the cap | none |

## 4. Version and format

The same plan suits each candidate; it differs only in what the new model record holds.

- **Why a new version is needed.** The model is stored inside every lifecycle state (`model: FictionalPlayerLifecycleModelSchema`, `packages/contracts/src/player-lifecycle.ts:188`), and the schema pins the version literally (`modelVersion: z.literal(...)`, `:32,:75`). The three-tier lifecycle V3 extends that schema (`packages/contracts/src/tiered-lifecycle.ts:32-35`). A second rule therefore cannot be written into an existing state without widening a persisted format.
- **Proposed:** a new lifecycle model version (working name `LC_PLAYER_LIFECYCLE_MODEL_FICTIONAL_V2_EDITED`: today's fields unchanged, plus a rule literal `"EDITED_CEILING_OWN" | "EDITED_CEILING_MODE_MAX" | "ABOVE_CEILING_DECLINE_ONLY"` for the chosen rule only, and for A or B the extra data of section 3), held by a new tiered lifecycle state version (`LC_PLAYER_LIFECYCLE_STATE_V4_...`, the V3 fields with the model field accepting the new model only). The development step takes its upper bound from the model; under today's model the code path, draws and results stay exactly as now.
- **Who gets it:** only new three-tier careers started from an edit set (E2b). They already need a new world identity and the next free world state version (E1 design section 4.3); the new lifecycle state rides inside that same world state version, so no extra world state, match-day or export version is needed if both are built in E2b [Inference: depends on E2b's final shape]. Existing careers, eight-team careers (names only, item 175 Q6), exhibitions (item 182) and three-tier careers without an edit set keep lifecycle V3 and model V1, byte for byte.
- **Older builds** refuse the new world state version as they refuse every newer one; no existing save is upgraded or migrated.
- **Tests when built:** the port-fidelity check of section 2 becomes a unit test (the new model with no edited player above 86 gives today's results for every player of the shipped world over several closes); boundary tests at 86, 87, 95 and 100; a test that the eight-team and unedited three-tier careers still validate only model V1; a world state hash fixture for an edited career.

## 5. Owner questions

**Q1. Which rule?**
- (a) A: the edited value is that rating's ceiling. Trade-off: stores (or re-reads) a ceiling for each edited rating; lets a dipped rating recover, which C does not.
- (b) B: edited players may reach the mode's maximum. Trade-off: edited youngsters grow past the number the user chose (87 to 92 or 93 within eight seasons, 90 to 95 in three), and players edited at 86 or below can grow above 86; a bigger change than item 174 asks for.
- (c) C: above 86, decline only. **(Recommended)** Keeps every edited value until age takes it, gave the same numbers as A in all 270 measured cells, changes no unedited player, and stores nothing per player. Trade-off: a rating that dips above 86 cannot recover (A would allow it; today it would have been 86 anyway).

**Q2. Which careers use the new rule?**
- (a) Every new three-tier career started from an edit set that has ability edits, whether or not any rating is above 86. **(Recommended)** One simple condition, shown with the career's custom mark; for players at 86 or below the result is today's rule (measured: 0 differences).
- (b) Only careers whose edit set has a rating above 86. Trade-off: the same results, but the rule depends on the set's contents, one more thing to explain and test.
- (c) Every new three-tier career. Trade-off: no difference in results on an unedited world (measured), but unedited worlds would no longer use today's rule version, against item 174.

**Q3. Unrestricted values (up to 100) in careers?**
- (a) The same rule, with the edited value up to 100 kept until age takes it. **(Recommended)** Item 175 Q9 allows Unrestricted in careers, marked for good; a second rule for one mode adds nothing.
- (b) Keep today's 86 pull-back for Unrestricted sets. Trade-off: the editor's Unrestricted warning stays, and Realism would keep higher values than Unrestricted.

**Q4. Should edited players grow beyond their edit?**
- (a) No: the edited value is the peak; growth gates stay as shipped. **(Recommended)** The user sets the number they want; growth past it (rule B's 87 to 92) is better as its own later question with a potential attribute, which the game does not have for senior players (E1 design section 2).
- (b) Yes, as in rule B. Trade-off: see Q1 (b).

**Q5. When is it built?**
- (a) Inside E2b (new three-tier careers from an edit set), in the same new world state version. **(Recommended)** No career can hold a rating above 86 before E2b, so the rule has nothing to act on earlier, and building it there avoids a second world state version.
- (b) As its own pull request before E2b. Trade-off: a lifecycle version with no career to use it until E2b ships.

**Q6. The editor's warning text.**
- (a) Replace the "values above 86 fall to 86 at the first season close" warning (E1 design section 4.2) with "In a career, ratings above 86 are kept and fall only with age (from about 31)". **(Recommended)** States the rule in one line where the user sets the number.
- (b) No warning. Trade-off: the user may expect growth or permanence.

**Q7. The Realism total of 810 and a 95 ceiling.** Item 174 kept the other Realism limits. Six batting ratings at 95 leave 240 for the other eight T20 ratings, so 9 of the 15 measured uniform players exceed 810 and would need Unrestricted. Not a development question, but it decides who can be made in Realism.
- (a) Keep 810 as decided. **(Recommended)** A world-class specialist is still possible (a spike profile, or a few ratings at 95); all-round 95s are Unrestricted, marked.
- (b) Raise the total for Realism (for example 880). Trade-off: needs new numbers checked against the shipped world and the editor's tests.

## 6. Evidence for this page

| Check | Command | Revision | Result |
| --- | --- | --- | --- |
| Install | `npm ci` | `af395bd` | PASS (exit 0) |
| Build of the compiled packages | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | `af395bd` | PASS (exit 0) |
| Measurement | `node measure.mjs <worktree> out.json` (throwaway script in the agent's scratch directory, not committed; it imports `packages/simulation/dist`) | `af395bd` | PASS (exit 0): port fidelity 3,487 of 3,487 on each world; results as in sections 1 and 3 |
| Unit, browser and engine suites | | | NOT RUN: this pull request changes documentation only; `pr-gate` runs on push |
| Full career run with matches | | | NOT RUN: the measurement uses fixed season statistics instead of played matches (section 2) |

- Raw outputs (the per-player series) were not committed. They are reproducible from the script and the inputs above.
- The table values for profile S under rule C and for profile U under rules B and C were compared cell by cell with the tables shown, not printed separately.
