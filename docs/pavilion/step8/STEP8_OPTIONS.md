# Plan step 8: morale, personalities and press. Options for the owner

Research paper only, read from `main` at `f968650` (16 December 2026). Nothing is built, decided or changed. Game rules and scope are the owner's to choose; this paper proposes. Anything not checked in code is marked [Inference] or [Unverified].

## 1. What step 8 covers and what exists now

### 1.1 What the directive says

- The repository does not hold the step list of the directive "Path to 85%+". The 1 December record lists the owner's decisions on it, not its steps (`docs/decisions/OWNER_DECISIONS_2026-12-01.md:1-41`). The name "morale, personalities and press" for step 8 comes from this brief and is [Unverified] against a written source.
- The only written reference to step 8 is the stage 7F options paper: "refusals wait for morale in step 8" (`docs/pavilion/step7/STAGE7F_RENEWALS_OPTIONS.md:49`). The owner did not take that option. Item 112 chose a flat 10% seeded refusal now (`docs/decisions/OWNER_DECISIONS_2026-12-07.md:361`), and item 117 draws it from the seed and shows it when the player confirms (`:371`). So step 8 inherits a working refusal rule, `tieredRenewalRefuses(baseSeed, season, playerId, percent)`, whose percent is already a parameter (`packages/simulation/src/tiered-renewals.ts:66-68`). Morale can drive that percent.
- The 25 November direction puts personality in the "Pavilion Personality" workstream: "Temperament, ambition, leadership, confidence, mentoring, loyalty, player relationships", to start after Discovery's first slice (`docs/pavilion/DIRECTION_2026-11-25.md:68`). Discovery (scouting) is now built in step 7. News sits in "Pavilion Legacy" as P11 (`:69`). The P01 audit lists personalities and news among items still to be scoped (`docs/pavilion/P01_AUDIT.md:86`).
- Fixed rules that bind step 8: existing careers are not changed (`OWNER_DECISIONS_2026-12-07.md:31-35`); no persisted format is widened (`AGENTS.md:51`); a change that alters results needs a new model version (`docs/AI_CONTINUATION.md:27`); each part's rule numbers and budgets go to the owner before building (item 85, `OWNER_DECISIONS_2026-12-07.md:297`).

### 1.2 What exists

| Area | What is there | Where |
| --- | --- | --- |
| Morale | Nothing. "Morale, happiness or player requests. Not modelled" | `docs/pavilion/creative/CP07_CLUBHOUSE.md:68`, `:139`; `docs/pavilion/creative/CREATIVE_PRODUCTION_REPORT.md:39` |
| Personality | 12 flavour traits (Larrikin, Fierce competitor, Natural mentor and others), two per player from an FNV-1a hash of the player id; never saved; no effect | `packages/projections/src/player-identity-v1.ts:181-217`; `docs/pavilion/PLAYER_IDENTITY_V1.md:28`, `:38`, `:52` |
| Where traits show | The eight-team career's player page only, headed "Personality · flavour, not a rating" | `apps/web/src/career/PlayerPage.tsx:679-684` |
| Captain temperament | A computer captain's style from a hash of its team id; tactics only | `apps/web/src/match/ai-opponent.ts:148-150` |
| Form | Last five league matches with a trend (up, level, down) | `packages/projections/src/player-identity.ts:81-111` |
| Readiness | A saved per-player value from minus 3 to plus 3 for batting, bowling and fielding; used only in selection | `packages/contracts/src/career.ts:130-136`; `packages/simulation/src/fixture-policy-v2.ts:39`, `:45` |
| Stories and reviews | Career stories (Stage 11), season review, match report, post-match analysis, commentary | `packages/projections/src/career-stories.ts`, `season-review.ts`, `match-report.ts`, `commentary.ts` |
| Three-tier screens | Home, Tables, Results, Internationals, Squad, Contracts, Scouting, History; no player identity, stories, season review or news | `apps/web/src/tiered/TieredCareerApp.tsx:17-19` |
| Press or news | No news feed or press code found; "news" in the clubhouse is a roster strip | grep over `packages/*/src` and `apps/web/src`; `CP07_CLUBHOUSE.md:139` |

**Reusable:** the trait list and hashing (as names or as the seed of fixed traits); readiness as the pattern of a small integer state that changes selection but not the engine; the seeded refusal function; the scouting ranges and "matches seen" for revealing traits; the fact-only projections (stories, season review, match report) as the text source for a news feed. None of the eight-team projections is wired into the three-tier screens yet [Inference: reuse means new wiring in the tiered worker].

### 1.3 Game modes and the match engine

- **Modes.** The three-tier career is the live line of work (world state V14, `packages/contracts/src/tiered-renewals.ts:28`). The eight-team career is on world state V7 and unchanged since step 5 (`docs/HANDOVER.md:80`; `docs/design/MULTI_TIER_WORLD_AND_INTERNATIONALS.md:97`).
- **How skill reaches a ball.** Each delivery passes the striker's T20 ratings (defence, timing, power, rotation, against pace and spin) and the bowler's control, movement, variation and in-match fatigue to the frozen generator (`packages/simulation/src/t20-match.ts:245-262`). Match fatigue starts at 0 every match (`t20-match.ts:102`). Career fatigue and readiness only shape the eleven (`packages/simulation/src/tiered-match.ts:92-106`). Every three-tier match runs on `calibrated-t20-03` (`packages/simulation/src/tiered-season.ts:31`; `model-registry.ts:196`).
- **Calibration risk.** An in-match morale effect would either change the generator (forbidden, `AGENTS.md:28`, `:51`) or change the ratings fed to it. Either way results change, which needs a new model version (`AI_CONTINUATION.md:27`) and, by the 1 December rules, a calibration report, every metric outside the ±5% band listed, and one holdout read at release (`OWNER_DECISIONS_2026-12-01.md:7-16`). Pinned checks would also move: the calibrated-t20-03 model tests (`tests/unit/stage-c-calibrated-03-model.test.ts:57-98`), the byte-pinned full season (`tests/unit/tiered-season-run.test.ts:45`) and the tier gradient target of 60 to 70 wins in 100 (`MULTI_TIER_WORLD_AND_INTERNATIONALS.md:65`; `npm run world:gradient:tiers`). An off-field morale model avoids all of this.

### 1.4 Hidden information

A club knows its own squad exactly (item 61, `OWNER_DECISIONS_2026-12-07.md:233`); others are scouted ranges that narrow with matches seen (items 59, 60, 63, 64; `:231-241`); computer clubs act only on believed values (items 54, 93; `:216`, `:320`); stage 7B removed other clubs' true ratings from views, storage and launch data (items 85a, 87, 88; `:297-305`). The renewal view already passes the page no hidden fields (`docs/pavilion/step7/STAGE7F_RENEWALS.md:16`). Morale and any trait with a game effect are hidden values by the same logic: exact for one's own players, estimated or withheld for others. Today's flavour traits are shown for anyone because they do nothing (`PLAYER_IDENTITY_V1.md:38`).

### 1.5 Persisted formats, save size and memory

- Any new saved field needs a new world state (V15), its match-day and stored-opening versions, and a new export (V16), as 7F did for V14 (`STAGE7F_RENEWALS.md:20-30`). Changing the refusal percent needs a new refusal version (`LC_TIERED_RENEWAL_REFUSAL_V1`, `tiered-renewals.ts:14`).
- **Estimate [Inference].** One morale entry such as `{"playerId":"p123","moraleBp":5400}` is about 35 to 40 bytes of JSON. Over 480 contracted players (`MULTI_TIER_WORLD_AND_INTERNATIONALS.md:9`) plus the free-agent pool (size [Unverified]), about 20 to 25 KB per state copy, so about 40 to 50 bytes per player per season if a season-end copy is kept in history (about 0.5 MB over 20 seasons). Press answers: 14 user matches a season at about 100 bytes, about 1.5 KB a season. Fixed traits derived from a hash cost 0 bytes; stored traits about 30 bytes per player once. Against a 10.37 MB opening row at season 21 (`docs/pavilion/step5/STAGE5E_SAVE_SIZE.md:5`) this is under 0.5%.
- **Import memory.** The last measured peaks were 640 MiB after stage 7C and 629 MiB at stage 7D, against 768 MiB (items 44, 89; `OWNER_DECISIONS_2026-12-07.md:309`; `docs/pavilion/step7/STAGE7D_TARGETED_SCOUTING.md:63-65`). Stage 7F's pull request was not measured by its build agent (`STAGE7F_RENEWALS.md:40-42`), but the reviewing session measured it before the merge: 15 runs on main and the 7F head, highest 658 MiB, all PASS (recorded in the step 8 scope decisions). [Inference] Step 8 would add a few MiB at most, but item 83 asks that a stage which adds data measure it, so 8A should rerun the 21-season import.

### 1.6 Bundle budgets

After 7F the budgets were set a few bytes over the measurements: worker 560,779 against 560,800 raw (21 bytes) and 167,371 against 167,400 gzip (29 bytes); `TieredCareerApp.js` 37,626 against 37,700 raw (74) and 9,457 against 9,500 gzip (43) (`STAGE7F_RENEWALS.md:50-53`; `docs/BUNDLE_BUDGETS.json:105-106`, `:142-143`). The merged `main` may differ by a few bytes [Unverified]. **Estimate [Inference]:** 8A adds 6 to 12 KB raw (2 to 4 KB gzip) to the worker and 0.5 to 1 KB to the page; 8C's press screen would be a lazy chunk like `TieredRenewals.js` (5.5 KB raw). Each stage therefore needs a measured raise approved by the owner (item 92, `:314`), and screens should go into lazy chunks.

## 2. Suggested stages

| Stage | Content | Order | Rough size [Inference] |
| --- | --- | --- | --- |
| 8A Morale model | Per-player morale updated from recorded facts on match days and at rollover; shown for your own squad; drives the renewal refusal percent; one-way upgrade from V14 | First: the refusal hook already exists and 8B and 8C feed it | Like 7F: about 1,500 to 2,500 lines with tests, 13 or so new schemas, one budget raise |
| 8B Personalities | A few fixed traits with a game effect that scale morale changes; your own players exact, others revealed by scouting and matches seen | Second: it modifies 8A's rules (morale rules V2) | Smaller: mostly rules, views and the reveal |
| 8C Press | A news feed from recorded facts, and a post-match question whose answer moves morale | Third: needs morale to matter | Medium: text, a lazy screen chunk, a press record |

Each stage brings its rule numbers to the owner first, then a build pull request with a measured budget proposal, as 7D to 7F did.

## 3. Owner questions

**Q1. What drives morale?**
- (a) Results and playing time only: team wins and losses, and whether the player was picked. Trade-off: simple, but contract and tier moves have no voice.
- (b) Results, playing time, contract and tier: also renewals kept or delayed, promotion or relegation, call-ups. **(Recommended)** Uses facts the save already records, and links naturally to renewals. Trade-off: more numbers to tune.
- (c) All of (b) plus captaincy and team-mate relationships. Trade-off: relationships need pairwise data (480 squared is too large; would need limits), and there is no club captain in the career state today (`captainId` exists only per match selection, `packages/contracts/src/world.ts:32`).

**Q2. What does morale change?**
- (a) Off-field only: the renewal refusal chance, and a line on the squad and renewal screens. **(Recommended)** No engine or model change, so no calibration, holdout read or pinned-season change. Trade-off: morale never shows on the field.
- (b) As (a), plus computer and suggested elevens weigh morale like readiness (`fixture-policy-v2.ts:39`). Trade-off: computer-run results change, so the season pins move for new careers, though the engine does not.
- (c) A small in-match effect (for example plus or minus 2 rating points) through a new model version. Trade-off: needs a calibration report, ±5% listing and a holdout read (`OWNER_DECISIONS_2026-12-01.md:7-16`), and weeks of work.

**Q3. How does morale set the renewal refusal (item 112)?**
- (a) Keep the flat 10%; morale is shown only. Trade-off: morale has no effect yet.
- (b) Scale it by morale, with about 10% at average morale (for example 2% when happy, 30% when unhappy), drawn from the seed and shown on confirm as item 117. **(Recommended)** Keeps today's average while making morale matter. Trade-off: a new refusal version and renewal record V2.
- (c) As (b), plus an unhappy player may ask to leave at a season end and goes to the auction. Trade-off: harsher; more squad churn.

**Q4. Personality traits: how many, and do they change?**
- (a) Keep the 12 flavour traits as they are, with no effect. Trade-off: nothing to build, but step 8's "personalities" stays flavour.
- (b) Three fixed traits with an effect (for example temperament, ambition, loyalty), each low, medium or high, from a seeded hash; the 12 flavour traits stay as words. **(Recommended)** Zero save bytes if derived, small and testable. Trade-off: a fixed trait never grows.
- (c) As (b), but traits can shift with age or events. Trade-off: stored per player, more rules.

**Q5. Who can see personality?**
- (a) Everyone sees every trait. Trade-off: once traits have an effect, this gives away hidden values, against the item 54 and 59 principle.
- (b) Your own players exactly; other players' traits revealed as matches seen and scouting level grow, using the step 7 knowledge. **(Recommended)** Matches items 59 to 61 and reuses scouting. Trade-off: one more reveal rule to test for leaks.
- (c) Other players' traits never shown. Trade-off: simple, but recruitment ignores character.

**Q6. Press: what form?**
- (a) A news feed only, written from recorded facts (results, milestones, renewals, refusals, tier moves). Trade-off: no player choice.
- (b) The news feed plus one post-match question after each of your tier matches, three answers (for example praise the side, single out a player, stay neutral) that move morale a little, recorded as decisions so replays hold. **(Recommended)** Gives press a game role at small size. Trade-off: text to write and a press record in the save.
- (c) Pre- and post-match press with several questions and board reactions. Trade-off: largest text and design load; board confidence does not exist yet.

**Q7. Do computer clubs model morale?**
- (a) Yes: every player has morale, and computer clubs' renewals use the same refusal rule. **(Recommended)** Symmetric, like items 54 and 93. Trade-off: computer rollovers change for new careers; champion spread (item 84) should be rechecked on seeds.
- (b) Only your club's players. Trade-off: smaller and simpler, but one-sided.

**Q8. Which careers?**
- (a) Three-tier only: new careers start on V15, and V14 careers are offered a one-way upgrade at a season opening. **(Recommended)** Follows items 78 and 113; the eight-team career stays unchanged (decision 5). Trade-off: the eight-team career gets nothing.
- (b) Three-tier as (a), plus the eight-team career. Trade-off: a new eight-team world state and export line; more tests and budget.
- (c) New three-tier careers only, no upgrade. Trade-off: less work; existing careers never get it.

## 4. Build sketch for stage 8A under the recommended set (1b, 2a, 3b, 7a, 8a)

**Rules.** A pure, integer, deterministic module `packages/simulation/src/tiered-morale.ts`: morale in basis points (0 to 10,000, start 5,000) per player; a match-day update from the fixture result and selection; a rollover update from contract outcome, tier move and call-ups; no random draws (facts only). Numbers in `LC_TIERED_MORALE_CONFIG_V1` (`packages/data/src/tiered-morale.ts`), sent to the owner before building (item 85).

**Integration.** The day advance and rollover in `packages/simulation/src/tiered-world-state.ts` and `tiered-economy.ts` update morale for every player (Q7a). `tieredRenewalRefuses` gains a V2 with a morale-scaled percent (`tiered-renewals.ts:66-68`); computer clubs' renewals use it under V15 only. V14 and older keep the flat 10% and the computer rollover bit for bit.

**New persisted versions (none widened).**
- `LC_TIERED_MORALE_STATE_V1`: players in id order with their morale, sealed.
- World state V15 (`LC_PERSISTENT_WORLD_STATE_V15_MORALE`) with its match-day version, stored opening V6 and match-day progress version; export V16 (`LC_PERSISTENT_WORLD_PORTABLE_V16_WORLD_V15`).
- `LC_TIERED_RENEWAL_REFUSAL_V2` and renewal record V2 (records each player's percent).
- A V14 to V15 upgrade at a season opening, one-way and identical twice.
- [Inference] Season history keeps a season-end morale copy only if the season review needs it; otherwise nothing.

**Views.** Morale shown as words (for example "Content", "Unsettled") for your own players on Squad and Renewals; no other club's morale in any message to the page. Put any new panel in a lazy chunk.

**Tests.** `tests/unit/tiered-morale.test.ts`: rules at their edges; same facts give the same state; V14 rollover pinned unchanged (as 7F, `STAGE7F_RENEWALS.md:38`); upgrade identical twice; export V16 imports byte-stable; view keys carry no other club's morale; refusal rate near 10% at average morale over 10,000 draws. Engine checks to show nothing moved: `npm run vectors:check`, `npm run probability:check`, `npm run fixtures:engine`, `tests/unit/tiered-season-run.test.ts`. A browser spec `tests/ui/tiered-career-stage8a-morale.spec.ts` in Chromium and Firefox. A 20-season soak `scripts/step8/stage8a-morale-soak.ts` for refusal counts, squad floors and champion spread. Schema pins in `tests/unit/contracts.test.ts` and `scoring-fixtures.test.ts`. The 21-season browser import within 768 MiB (item 83).

**Risks.** Worker and page budgets have tens of bytes left (section 1.6), so a measured raise is certain [Inference]. Morale-scaled refusals for computer clubs may push more players into auctions and change squad depth. Leaks of other clubs' morale through views or launch data (stage 7B). Save growth is small but must be measured. Long synchronous soaks must yield inside Vitest's 60 s limit (`docs/HANDOVER.md:128`).
