# Stage 8A: the morale model, rule proposal for the owner

Read-only design. Code read at `main` `f968650` (16 December 2026); the step 8 scope, pull request #307, has since merged to `main` at `ea6402d` with documentation changes only: `docs/pavilion/step8/STEP8_OPTIONS.md` and items 119 to 127 of `docs/decisions/OWNER_DECISIONS_2026-12-07.md`. Nothing is built or decided; every number is a proposal (item 85). Code claims cite `file:line` on `f968650`; anything unchecked is marked [Inference] or [Unverified].

**Headline.** Each player has an integer morale from 0 to 100, starting at 50. It moves after each of his club's tier matches (result, playing time) and at each season end and opening (titles, tier moves, contracts, captaincy, long-standing team-mates), and drifts back towards 50. It sets the renewal refusal chance (10% at 50) and shifts a computer club's selection by at most 2 points per skill. Nothing reaches the match engine. Only the season-opening value is saved; match-day morale is recomputed from it and the season's recorded completions. In a scratch simulation of real three-tier seasons (section 5), morale stayed centred on 50 (10th to 90th percentile 33 to 66), computer clubs refused about 13% of renewals, and the recommended selection weight changed 2.3% to 3.8% of computer elevens, almost always by one player.

## 1. Scale, start, drift and timing

| Rule | Proposal |
| --- | --- |
| Scale | Integer 0 to 100, 50 neutral; one number per contracted player and free agent of a world state V15 career |
| Start | 50 for every player of a new career, youth graduate and new free agent |
| Match update | After each of his club's 14 tier matches: add the driver points (section 2), subtract the drift `trunc((m - 50) / 16)`, clamp to 0 to 100 |
| International | +1 for each international played; no drift step |
| Season end | Rollover effects in a fixed order (2.7), then the off-season drift `m = 50 + trunc((m - 50) * 3 / 4)` |
| Arithmetic | Integers only, `trunc` towards zero, no random draw (the refusal hash, section 3, is the only seeded step) |

The drift makes results a window: a steady `d` points a match settles near `50 + 16d` [Inference: from the rule]. Readiness is the precedent for a small integer state that shapes selection but not the engine (`packages/simulation/src/tiered-career-condition.ts:51`, `:59-77`; `packages/simulation/src/fixture-policy-v2.ts:37-46`).

## 2. The drivers (item 119)

**2.1 Team results.** Each tier match, every player of the club's squad: win +1, loss -1, tie or no result 0, from the completion's scorecard (`packages/simulation/src/tiered-tables.ts:30-32`).

**2.2 Playing time.** At each season opening a **regular** is a player in his club's eleven chosen by today's rule on a fully fit squad (`selectSeasonXIV2` with zero fatigue and readiness, `fixture-policy-v2.ts:56-74`); everyone else is a **squad player**. Each tier match, for a player available that day (not in `unavailablePlayerIds`, `packages/simulation/src/tiered-match.ts:141`):

| | Picked | Not picked |
| --- | --- | --- |
| Regular | 0 | -3 ("dropped") |
| Squad player, 23 or older | +2 | -1 |
| Squad player, 22 or younger | +2 | 0 |

**2.3 Contract situation.** Contract year: -2 at the opening of the season his contract ends. Renewed: +4 when he signs a renewal. Underpaid: -3 at an opening if his wage is under 75% of his asking wage (`estimatePlayerMarketWageK`, the renewal wage, `packages/simulation/src/tiered-economy.ts:893`); there is no wage negotiation (item 114), so this is the only wage signal. New club: a player who joins a club starts at `50 + trunc((m - 50) / 2) + 3`.

**2.4 Promotion, relegation and titles.** At the rollover, every player of the club: promoted +8, relegated -8, tier 1 champion +6, tier 2 or 3 champion +2 on top of promotion. Applied before the refusal draw.

**2.5 Captaincy.** Today there is no club captain: an eleven's captain is always its keeper (`packages/data/src/eleven.ts:86`, used by `fixture-policy-v2.ts:66`), and `captainId` exists only per match (`packages/contracts/src/world.ts:32`).
- **C1, match captain, nothing stored:** the player who captained the club's last tier match. Made +5, replaced while still picked -6. Nearly inert: it fires only when the keeper changes.
- **C2, a club captain (Recommended):** one per club, in the morale record. At each opening a computer club keeps its captain if he is still a regular there, else names the regular with the longest tenure, then the highest skill total, then player id. The user may name his own captain at an opening (one new command). Made captain +5; stripped while still at the club -6. He captains the eleven when picked, otherwise the keeper does. [Inference] `captainId` is validated and passed through set-up (`packages/simulation/src/world-setup.ts:548`, `roster-t20-match.ts:128`) but not read by the ball generator; a test must show the same elevens with another captain give the same deliveries.
- **C3, defer to 8B** (a leadership trait). Not recommended: item 119 puts captaincy in 8A.

**2.6 Team-mates.** Tenure is a player's consecutive seasons at his current club (1 in the first).
- **R1, squad harmony, nothing stored:** each match +1 if the club's mean morale is 60 or more, -1 if 40 or less. Free, but a feedback loop, and about no one in particular.
- **R2, long-standing team-mates (Recommended):** two players with tenure 3 or more at the same club have shared at least three seasons. At the rollover, -2 for each such team-mate who left, at most -6; at an opening, +2 if he has 4 or more of them ("settled"). Stores one small tenure number per player, which an 8B loyalty trait can reuse.
- **R3, named bonds:** up to three stored friend or rival ids per player from shared seasons and a seeded draw; friend leaves -3, rival leaves +1. Best wording, but about 25 to 30 more bytes a player, a seeded draw and another hidden value.

**2.7 Order.** Rollover: (1) titles and tier moves; (2) refusal draws; (3) renewals +4; (4) team-mates who left; (5) off-season drift. Opening: new-club reset, captains, contract year, underpaid, settled, new standings.

**2.8 Hooks for 8B and 8C.** The rule function takes a per-player scale for each driver in tenths (10 as written; an 8B temperament trait might set 5 to 15) and a list of extra events `[playerId, points, reason]` per match day and rollover (8C press answers). 8A passes 10 and no events and records `LC_TIERED_MORALE_RULES_V1`, so 8B and 8C arrive as rules V2 and V3 without changing 8A careers.

## 3. Renewal refusal (item 121)

The draw is unchanged in form (the first 8 hex digits of SHA-256 over version, base seed, season and player, modulo 100, below the percent; `packages/simulation/src/tiered-renewals.ts:66-69`) under a new version `LC_TIERED_RENEWAL_REFUSAL_V2`, with the percent from his morale after step (1). It applies to the managed club's kept players (shown on confirming, item 117) and to every player a computer club's plan renews (item 122; `planComputerRenewals`, `tiered-renewals.ts:95-111`, called at `tiered-economy.ts:901-902`). A computer refuser goes to the auction like a player let go; the club does not re-plan.

| Morale | 0 | 10 | 20 | 30 | 40 | **50** | 60 | 70 | 80 | 90 | 100 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| P1 gentle | 20 | 18 | 16 | 14 | 12 | **10** | 9 | 8 | 7 | 6 | 4 |
| **P2 (Recommended)** | 35 | 35 | 31 | 24 | 17 | **10** | 8 | 6 | 4 | 2 | 2 |
| P3 steep | 50 | 50 | 40 | 30 | 20 | **10** | 8 | 5 | 3 | 0 | 0 |

P2: from 50 up `max(2, 10 - trunc((m - 50) * 8 / 35))`; below 50 `min(35, 10 + trunc((50 - m) * 25 / 35))`. Measured with P2 (section 5) the mean percent drawn was 12.4% to 13.0%, because the curve rises faster below 50 than it falls above. [Inference, not simulated] P1 would sit nearer 11%, P3 nearer 14%.

## 4. Selection by computer clubs (item 120)

A new policy `LC_SEASON_XI_MORALE_V3` is policy V2 plus one term. With `e = trunc((m - 50) / 20)` (S4: -2 at 10 or below, -1 from 11 to 30, 0 from 31 to 69, +1 from 70 to 89, +2 at 90 or above): batting score + 4e, bowling score + 3e. That is at most 2 points on each skill the score sums, against readiness's 3 (`fixture-policy-v2.ts:39`, `:45`; `packages/data/src/career-condition.ts:48`), on skills of roughly 20 to 80. Morale decides **who plays** only: batting order, keeper and captain use the V2 scores, so the user's own chosen eleven is ordered as today (`tiered-match.ts:115-131`).

It applies to every computer-chosen club eleven: computer fixtures (`tiered-match.ts:169-170`), the opponent in a user match (`:144`), and the managed club's eleven when left to the computer, including the suggestion (`packages/simulation/src/tiered-world-state.ts:1165`), since a club knows its own players (item 61). National squads keep V2 (`packages/simulation/src/tiered-call-ups.ts:295`). The hashed outcome records the new policy id where V2's is recorded (`tiered-match.ts:187`). A club reads only its own players' morale.

Measured (section 5): 2.3% and 3.8% of computer elevens changed, almost all by one player, in bursts after big moves and none in quiet seasons.

## 5. Simulation evidence

**Method (simplified model on real code).** A scratch script played World state V14 careers on the real 24-club world with a copy of the compiled simulation in the scratchpad, patched with three hooks: the selection term, the refusal percent, and computer refusals. Nothing in the repository was written or built. Every match on auto; the managed club `team-12` kept the computer's suggestion each season end and dropped out of every auction lot. Morale followed sections 1 to 3 with C2, R2, P2 and S4, except the underpaid rule and the user naming a captain (not modelled). Ten seasons a run, about 20 minutes each. **Open loop:** morale measured only, results identical to `main`. **Closed loop:** S4 and P2 applied to every club.

| Run, 10 seasons | Season-end morale p10 to p90 | Lowest, highest | Share 40 to 59 | Elevens changed | Computer renewals refused | Managed: kept, refused | Lots sold a season |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Open, seed a, drift /16 | 33 to 65 | 18, 72 | 55% | 0.6% (would be) | 12.6% (would be) | 48, 2 (flat 10%) | 60 |
| **Closed, seed a, /16** | 33 to 65 | 12, 86 | 55% | **3.8%** | **13.0%** (159 of 1,226) | 34, 4 | 83 |
| **Closed, seed b, /16** | 33 to 66 | 6, 86 | 54% | **2.3%** | **13.3%** (173 of 1,300) | 49, 4 | 79 |
| Closed, seed a, drift /10 | 38 to 60 | 30, 69 | 79% | 0.1% | 13.4% | 49, 5 | 80 |

Also: mean morale stayed between 49 and 51 every season; regulars ended seasons near 55, squad players near 44. On the closed runs other weights would have changed 1.3% to 2.6% (S1, `trunc((m - 50) / 25)`), 2.2% to 3.7% (S2, bands) and 11.4% to 11.8% (S3, `trunc((m - 50) / 12)`) of elevens. Every squad stayed at 18 to 21 players. Refusals put about 20 more players a season through the auction. Tier 1 titles: open run team-05 four, team-04 three; closed runs team-05 five and four, so no clear change on item 84 from 2 seeds [Inference: too few seeds]. The unpruned morale map reached 21 KB of JSON at season 10 against an 11.0 to 11.3 MB opening; the closed openings were 2% larger from extra ledger lines. NOT RUN: the managed club's own choices, the underpaid rule, more than two seeds, a browser run.

## 6. What the player sees (own squad only, item 124)

| Morale | 0 to 19 | 20 to 39 | 40 to 59 | 60 to 79 | 80 to 100 |
| --- | --- | --- | --- | --- | --- |
| Word | Very unhappy | Unhappy | Settled | Happy | Delighted |

- **Squad** (`apps/web/src/tiered/TieredCareerApp.tsx:555-574`, own players only): a "Morale" column, "62, Happy", and the captain marked; at an opening, "Make captain".
- **Player profile** (`PlayerProfileView`, `apps/web/src/tiered/tiered-views.ts:53-61`): for an own player "Morale 38, Unhappy. Dropped from the side." Another club's player has no morale key at all.
- **Renewals** (`apps/web/src/tiered/TieredRenewals.tsx:86`): "Morale" and "Chance he refuses" ("38, Unhappy"; "21%"); the draw stays hidden until confirming (item 117).
- **Reason line:** the driver with the largest total over the club's last five matches (or, at an opening, the last rollover): "Club winning", "Club losing", "Playing regularly", "Dropped from the side", "Few matches this season", "Promoted", "Relegated", "Won the title", "New contract", "Contract ends this season", "Underpaid", "Made captain", "Lost the captaincy", "Team-mates have left", "Settled in the dressing room", "New at the club"; ties in that order.

## 7. Persistence and upgrade

**Saved, at each opening only:** `LC_TIERED_MORALE_STATE_V1`, hash-sealed: the rules version, each live player in id order as `[playerId, morale, tenure, reasonCode]`, and each club's captain. Match-day morale is recomputed from it and the season's completions, which the match-day save already holds with `selectedTeams` and scorecards (`TieredSeasonProgressV2`, `packages/contracts/src/tiered-match-day.ts:122-125`), so season progress is unchanged.

| New version (nothing widened) | Why |
| --- | --- |
| `LC_TIERED_MORALE_STATE_V1` | the record |
| World state V15 `LC_PERSISTENT_WORLD_STATE_V15_MORALE` and its match-day version | V14 (`packages/contracts/src/tiered-renewals.ts:85-101`) plus `morale` |
| Stored opening V6; export V16 `LC_PERSISTENT_WORLD_PORTABLE_V16_WORLD_V15` | hold and carry V15 |
| Renewal record V2 | V1 (`tiered-renewals.ts:48-70`) has one flat `refusalPercent`; V2 records each player's morale and percent |
| `LC_TIERED_RENEWAL_REFUSAL_V2`; `LC_SEASON_XI_MORALE_V3`; a captain command (C2) | sections 3, 4, 2.5 |

About 14 to 16 new JSON schemas [Inference: 7F added 13], so the pins in `tests/unit/contracts.test.ts` and `tests/unit/scoring-fixtures.test.ts` change.

**Size [Inference].** About 20 to 24 bytes a player; about 600 live players (480 contracted plus 60 to 130 free agents in the runs): 12 to 15 KB per opening, about 0.1% of an 11 MB opening (measured), also inside each match-day save's opening. No growth per season, because no history is kept; the extra churn adds ledger lines (2% measured).

**Upgrading V14 careers (item 126 left it open):**
- **U1 (Recommended):** a one-way upgrade offered at a season opening, as items 78 and 113: everyone at 50, captains by the C2 rule, tenure from the economy ledger's last joining line for his club, else 1 [Inference: the ledger keeps these from season 1; to check]. Same twice; the V14 state is never changed.
- **U2:** as U1, but seed morale by replaying the last finished season's completions. Closer to a native career; more code and import work.
- **U3:** no upgrade; V14 careers never get morale.

## 8. Determinism and replay

The only random step is the seeded refusal hash. Match-day morale is a pure function of the opening's sealed record and the completions in play order, so a reload, import or replay gives the same morale and elevens. Tests: same facts give the same record; morale recomputed after a reload equals the value before; V14 rollovers stay pinned (`tests/unit/tiered-renewals.test.ts:104`); an upgrade twice is identical; export V16 round-trips byte-stable.

## 9. Risks

- **Pinned checks** that run without a morale record and so must stay identical (a test should say so): the byte-pinned part A season (`tests/unit/tiered-season-run.test.ts:29`, `:46`), the call-up pin (`tests/unit/tiered-callup-joint.test.ts:168`), the tier gradient run (`scripts/step5/tier-gradient-round-robin.ts`) and the V13 and V14 rollover pins (`tiered-renewals.test.ts`). The model tests (`tests/unit/stage-c-calibrated-03-model.test.ts:57-98`) cannot move: engine and ratings are unchanged. V15 seasons need new pins.
- **Results.** Changed elevens and more refusals move new careers' tables, depth and champions; rerun item 84's champion check on more seeds with morale on.
- **Bundle budgets.** The worker has 21 raw and 29 gzip bytes left, `TieredCareerApp.js` 74 and 43 (`docs/BUNDLE_BUDGETS.json:105-106`, `:142-143`; `docs/pavilion/step7/STAGE7F_RENEWALS.md` section 6). [Inference] 8A adds 6 to 10 KB raw to the worker and about 1 KB to the page, so a measured raise is certain (item 92); keep the captain control in a lazy chunk.
- **Import memory.** Highest measured 658 MiB of 768 (the #305 review note). 15 KB a state copy is small [Inference], but 8A adds data, so measure the 21-season import (item 83).
- **Hidden information.** Every club's morale lives in the career worker. Test the squad, profile and renewal views, worker replies and the launch page copy (stage 7B, `docs/pavilion/step7/STAGE7B_CLOSE_LEAKS.md`) for any morale or captain data of other clubs. The opponent eleven shows who played, never why. A club's choices must not read another club's morale.
- **Time.** Soaks must yield inside Vitest's 60 s (`docs/HANDOVER.md:128`).

## 10. Owner questions

**Q1. Scale and drift.** (a) 0 to 100, start 50, match drift `/16`, off-season three quarters. **(Recommended)**: measured spread 33 to 65 with some extremes, enough to matter. (b) The same with drift `/10`: tighter (38 to 60), selection almost never changes (0.1%). (c) Basis points 0 to 10,000: finer, harder to read.

**Q2. Approve the driver table** (2.1 to 2.4: results ±1; regular dropped -3; squad player picked +2, not picked -1 from age 23; international +1; contract year -2; renewed +4; underpaid -3 under 75%; new club half plus 3; promoted +8, relegated -8, champions +6 or +2). (a) Approve as written **(Recommended)**: simulated, centred on 50. (b) Tier and contract effects halved: calmer, fewer refusals after relegation. (c) Playing time doubled: unhappier benches, more refusals.

**Q3. Captaincy.** (a) C1, match captain from the eleven. (b) C2, a club captain stored per club, the user names his own at an opening, ±5 and -6 **(Recommended)**: gives captaincy a real meaning at about 0.5 KB. (c) C3, defer to 8B.

**Q4. Team-mates.** (a) R1, squad harmony. (b) R2, long-standing team-mates from a tenure count **(Recommended)**: cheap, explainable, reusable by 8B loyalty. (c) R3, named friend and rival bonds.

**Q5. Refusal curve.** (a) P1 gentle (20% to 4%). (b) P2 (35% to 2%, 10% at 50; measured mean 12.4% to 13.0%) **(Recommended)**: morale clearly matters at the extremes. (c) P3 steep (50% to 0%). And: a computer refuser goes to the auction and the club does not re-plan (Recommended), or the club re-plans once.

**Q6. Selection weight.** (a) S1, ±1 point per skill from 25 away from 50 (1.3% to 2.6% changed). (b) S4, `trunc((m - 50) / 20)`, up to ±2 (2.3% to 3.8%) **(Recommended)**: strength stays dominant, morale visible. (c) S3, up to ±4 (11.4% to 11.8%). (d) S2, bands, unhappy players hurt more (2.2% to 3.7%). With it: the managed club's suggested eleven weighs morale too (Recommended) or not.

**Q7. Existing V14 careers.** (a) U1, offered one-way upgrade, everyone 50 **(Recommended)**: as items 78 and 113. (b) U2, seeded from last season's replay. (c) U3, no upgrade.

**Q8. What the player sees.** (a) Exact number, word and reason line on Squad, profile and Renewals, with the refusal chance **(Recommended)**: item 124 makes own morale exact. (b) Word and reason only. (c) Number only.
