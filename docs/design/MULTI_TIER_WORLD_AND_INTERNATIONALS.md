# Multi-tier world and international calendar (design, plan step 5)

Status: **design for the owner's review, stage 1 of plan step 5 of the production directive "Path to 85%+".** Documents only: no code, schema, test or data change. Nothing here is built. The owner's decisions of 7 December 2026 ([record](../decisions/OWNER_DECISIONS_2026-12-07.md)) set the scope; [ADR 050](../decisions/ADR-050-MULTI-TIER-WORLD-AND-INTERNATIONALS.md) (Proposed) records the architecture. By decision 6 this design comes back to the owner before any code is written. On 8 December 2026 the owner answered the ten design questions (section 12, same record), accepting nine recommendations and choosing tier-based money inside step 5 (question 8); section 13 designs that money. Later that day the owner accepted the five tier-money recommendations (M1 to M5) and added a title bonus and an assisting fee paid into a new club cash balance (section 13.9). On 9 December the owner accepted the six recommendations on how cash is spent and limited (N1 to N6, section 13.9.6). **No owner question remains open for stage 2.**

Every code fact below was checked on `main` at `e8cc3b2` (7 to 9 December 2026) and is cited by file and line. Every figure marked **estimate** is a calculation from the measurements it names, not a measurement of this design.

## 1. Summary

- **World.** A new, separate fictional world of 24 clubs in three tiers of eight, with 24 grounds and 480 players (20 a squad), and eight fictional nations. It is offered only to new careers, next to the current eight-team world, which stays exactly as it is.
- **Nationality** lives in a new nation pack bound by hash to the new world pack. Player records keep their current shape, so the frozen engines, the match set-ups and the world hash rules see nothing new.
- **Season.** Each tier is a double round robin of 56 fixtures on the existing scheduler algorithm (168 league fixtures a season), all three tiers on the same 14 match days. Promotion and relegation move clubs between tiers at the season rollover: two up and two down, no playoff (owner, 8 December).
- **Internationals.** T20 only and simulated. Two windows a season; in each window the eight nations play four three-match series (24 international matches a season). National squads of 13 are chosen by a fixed rule from the club squads; called-up players miss their clubs' two fixtures in that window. A club-protection rule keeps every club able to field a legal eleven.
- **Persisted format.** New careers in the multi-tier world start on a new world state, **world state V8**, with export **V9** (`LC_PERSISTENT_WORLD_PORTABLE_V9_WORLD_V8`), new competition, schedule, season and season-record schemas, and no widening of any existing schema. No existing career is migrated.
- **Storage.** Only the user's own tier and the internationals of nations that called up the user's players keep full ball-by-ball archives; every other match keeps its scorecard and match digest. **Estimate:** 4.1 to 4.8 MB of stored archives a season, so 26 to 31 seasons under the 128,000,000-byte ceiling, against about 38 for the eight-team world today (keep rule decided by the owner, 8 December).
- **Money.** Club wage budgets differ by tier (owner, 8 December). The economy the code models today is a wage cap per club with no cash, income or prize money, so tier money is a wage budget per tier (2,500k, 2,100k, 1,750k), a rule that a club's budget never falls below the wages it already owes, and a one-season cushion for relegated clubs. The owner added a cash balance carrying two one-off payments: a 3,000k title bonus to each tier winner and a 1,500k assisting fee to each promoted or relegated club, spent only as a wage top-up at each rollover, limited to 25% of the club's tier figure a season (owner, 9 December). New economy model, state and cash versions; the eight-team economy is unchanged and has no cash (section 13).
- **Model.** New multi-tier careers play every T20 match, club and international, on `calibrated-t20-03`, the model new careers use today.
- **Build.** Four more stages after this one (contracts; scheduler and simulation; interface; proof with a full verify run and a fresh 20-season soak), each its own branch and draft pull request.

## 2. What the owner decided (7 December 2026)

From the [record](../decisions/OWNER_DECISIONS_2026-12-07.md):

1. The 4 December statement "the world does not change" (decision 10 of [4 December](../decisions/OWNER_DECISIONS_2026-12-04.md)) is lifted for plan step 5.
2. World shape: three tiers of eight teams (24 teams).
3. International format: T20 only.
4. Internationals are simulated, not played by the user, for now; call-ups take players away from their clubs during international windows.
5. Existing careers stay exactly as they are; the multi-tier world is offered only to new careers, alongside the current eight-team world.
6. Stage 1 is this design pull request only; the design comes back to the owner before any code.

On 8 December 2026 the owner answered the ten design questions (same [record](../decisions/OWNER_DECISIONS_2026-12-07.md), "Decisions of 8 December 2026"): every recommendation was accepted except question 8, where the owner chose club money that differs by tier, built in step 5, and question 10, where the owner set 150,000 ms. Section 12 lists the answers.

## 3. Where the code stands (checked at `e8cc3b2`)

| Fact | Where |
| --- | --- |
| The career world is one T20 league of 8 teams, 160 players and 8 grounds, 20 players a squad; `validateDefaultWorld` asserts exactly that and the `team-01` to `team-08` id convention | `packages/data/src/world.ts:24` (function), `:43` (counts), `:47` to `:49` (ids), `:57` (20 a squad) |
| The world pack is `fictional-eight-01`, made once by `LC_FICTIONAL_WORLD_GENERATOR_V1` from a recorded seed, with its canonical hash pinned | `packages/data/worlds/fictional-eight-01.manifest.json`, `scripts/generate-fictional-world.py`, `scripts/audit-fictional-world.py` |
| The competition is `LC_T20_LEAGUE_01`: double round robin, 14 rounds of 4, 56 fixtures, rounds 3 days apart, no playoffs, scheduler `CIRCLE_REVERSE_VENUES_V1` | `packages/data/src/competition.ts:3` to `:24` |
| The competition, schedule request and schedule schemas fix the world and the size as literals: `worldPackId: "fictional-eight-01"`, 8 teams, 14 rounds, 56 fixtures, fixture ordinal at most 55 | `packages/contracts/src/competition.ts:4` to `:33`, `:36` to `:48`, `:50` to `:62`, `:72` to `:86` |
| The schedule is made by `generateSeasonSchedule`, called once per season by the persistent world | `packages/simulation/src/season-scheduler.ts:218`; `packages/simulation/src/persistent-world.ts:154` |
| No countries anywhere. `TeamSchema` has no nation; `PlayerSchema` has no nationality | `packages/contracts/src/configuration.ts:34` to `:42`; `packages/contracts/src/core.ts:51` to `:64` (the survey placed `PlayerSchema` in `configuration.ts`; it is in `core.ts`) |
| `WorldPackSchema` allows 2 to 500 teams and up to 10,000 players | `packages/contracts/src/configuration.ts:113` to `:121` |
| The latest persisted world state is V7; new careers start on V7 and stay V7 | `packages/contracts/src/squad-economy.ts:56` to `:59`; [ADR 037](../decisions/ADR-037-GAMEPLAY-MODEL-CAREERS.md) |
| Export V8 is `LC_PERSISTENT_WORLD_PORTABLE_V8_WORLD_V7`: export number N holds world state N minus 1, from V5 onwards | `packages/contracts/src/portable-v4.ts:32`, `:47`, `:62`, `:78`; `packages/persistence/src/archive.ts:1954`, `:1976` to `:1980` |
| Since world state V5, finished seasons are hashed and stored by reference (`recordSha256`), not inside the per-save hash | [WORLD_STATE_V5_SEASON_REFS.md](WORLD_STATE_V5_SEASON_REFS.md), "Design", items 2 and 4 |
| `CompletedSeasonRecord` fixes a table of 8 and exactly 56 completed matches; at most 200 seasons | `packages/contracts/src/persistent-world.ts:52`, `:55`, `:15` |
| The archive ceiling is 128,000,000 stored bytes on every path | `packages/contracts/src/persistent-world.ts:16`; [ADR 042](../decisions/ADR-042-ARCHIVE-LIMIT-STORED-BYTES.md) |
| The only absence concept is `LC_T20_AVAILABILITY_PACK_V1` (manual unavailable dates, tied to `fictional-eight-01`, at most 320 entries); the default pack is empty | `packages/contracts/src/career.ts:12` to `:26`; `packages/data/src/career-condition.ts:21` to `:27` |
| Fixture policy V2 leaves unavailable players out, and throws if fewer than 11 are available, if no keeper is available, or if fewer than five bowling-capable players remain | `packages/simulation/src/fixture-policy-v2.ts:58`, `:68`, `:72`; [CAREER_FIXTURE_POLICY_V2.md](../pavilion/CAREER_FIXTURE_POLICY_V2.md) |
| A season match completion (selected elevens and scorecard) has fixture ordinal at most 55 and round at most 14 | `packages/contracts/src/season-projections.ts:8` to `:24` |
| New careers play every T20 fixture on `GAMEPLAY_T20_MODEL_ID`, which is `calibrated-t20-03` | `packages/simulation/src/model-registry.ts:196`; [ADR 037](../decisions/ADR-037-GAMEPLAY-MODEL-CAREERS.md) |
| Red-ball calibration stopped after E7 and the project moves to plan step 5 | `docs/pavilion/stage-e/E7_RED_BALL_ROUND_7.md:208` and `:213` |
| The club wage budget is one figure for every club | `packages/contracts/src/squad-economy.ts:61` |
| Money in a career is a wage cap per club; there is no cash balance, income, gate, broadcast or prize money anywhere in the economy | `packages/contracts/src/squad-economy.ts:72` to `:86` (model), `:127` to `:135` (club budget), `:236` to `:246` (economy state); section 13.1 |
| Memory budget 768 MiB (process-tree PSS); observed about 596 MiB once, 13 November, headless Chromium | [PERFORMANCE_BUDGETS.md](../PERFORMANCE_BUDGETS.md), budget 8 and "Observed" table |

## 4. World

### 4.1 Twenty-four clubs in three tiers of eight

A new world pack, `fictional-tiers-24-01`, in the existing `WorldPackSchema` shape (schema version `1.0.0`, unchanged): 24 teams, 24 grounds (one home ground each), 480 players, 20 to a squad, the same three rule sets (`LC_T20_01`, `LC_ODI_01`, `LC_RED5_01`) and every per-squad rule `validateDefaultWorld` applies today (two keepers, six bowling-capable players, three roles, both batting hands, both bowling hands). A new validator, `validateTieredWorld`, checks this pack; `validateDefaultWorld` is not touched.

Ids follow the existing convention: `team-01` to `team-24`, `ground-01` to `ground-24`, players `p001` to `p480`. The pack id, not the team id, tells the two worlds apart, as it does today.

**Decided 8 December (Q6): the eight existing clubs and their 160 players are carried over unchanged** as `team-01` to `team-08` and `p001` to `p160`, and start in tier 1. Sixteen new clubs (`team-09` to `team-24`) start in tiers 2 and 3. A returning player meets familiar clubs at the top, and the new clubs are generated with a gentle strength gradient: tier 2 squads somewhat weaker than tier 1, tier 3 weaker again. The size of the gradient is set in stage 2 and checked by a recorded simulated round robin (target: a tier 1 club beats a tier 3 club in about 60 to 70 of 100 matches, so promotion means something but an upset is common). The alternative, 24 new clubs, was not taken.

Every name is fictional: no real club, ground, player or nation. Stage 2 checks every generated name against a recorded list of real national and first-class team names and nation names, and the check is part of the independent audit script. Provisional names are in appendix A.

### 4.2 Fictional nations and nationality

Eight fictional nations (decided 8 December, Q2), ids `nation-01` to `nation-08`.

Nationality is **not** added to `PlayerSchema`. Player records travel into every match set-up and are covered by the world hash and the frozen engines' validators; a new field would touch every match path. Instead a new, separately versioned **nation pack**, `LC_NATION_PACK_V1`, `fictional-nations-08-01`:

| Field | Meaning |
| --- | --- |
| `nationPackVersion` | `LC_NATION_PACK_V1` |
| `nationPackId` | `fictional-nations-08-01` |
| `worldPackId`, `worldCanonicalSha256` | binds it to `fictional-tiers-24-01` by hash |
| `nations` | eight entries: `nationId`, `name`, `colours` (two hex colours, as clubs) |
| `clubHomeNation` | each of the 24 clubs to one nation: three clubs a nation, one in each starting tier |
| `nationality` | each of the 480 players to one nation |

Generation rule: about 14 of each club's 20 players are from the club's home nation and the other 6 spread over the other nations, so each nation starts with 60 players (exact split fixed by the generator and recorded). Nationality never changes in a career.

Players who join after the pack (youth intake, generated free agents) get a nationality when they are created: a youth prospect takes the home nation of the club whose academy produced them; a generated free agent takes a nation from the seeded counter stream at the point the agent is created. Both are recorded in a **nationality ledger** in the world state (section 7), append-only, so a nation's player list is always the pack plus the ledger.

### 4.3 How the pack is made and pinned

- A new generator version, `LC_FICTIONAL_WORLD_GENERATOR_V2`, in a new script beside `scripts/generate-fictional-world.py`. The V1 generator and `fictional-eight-01.json` stay byte for byte. V2 reads the V1 pack, copies the eight clubs and 160 players (Q6), and generates the rest from a recorded seed with the SHA-256 counter stream, as V1 does.
- Output committed once under `packages/data/worlds/`: `fictional-tiers-24-01.json`, its manifest (generator version, seed, generator source hash, file hash, canonical hash, byte length, team and ground ids, home grounds, initial tiers) and `fictional-nations-08-01.json`.
- Pins in code next to `FROZEN_WORLD_PINS` (`packages/data/src/world-pins.ts`), checked at load as today.
- The independent Python audit (`scripts/audit-fictional-world.py` style, no production imports) is extended to the new pack and the nation pack: counts, squad rules, every player in exactly one squad, every player with exactly one nation, three clubs a nation, the name check, and hashes.

### 4.4 The eight-team world stays available, unchanged

The new-career screen offers two worlds: the current eight-team league and the three-tier world. Choosing the eight-team league starts exactly the career it starts today: world state V7, `fictional-eight-01`, `LC_T20_LEAGUE_01`, `calibrated-t20-03`, the same bytes. No existing file, schema, pin or test expectation for the eight-team world changes, and stage 3 proves it with the existing season and career fixtures (`npm run season:fixtures`, `npm run career:fixtures`) and a byte comparison of a new eight-team career's first save.

## 5. Season

### 5.1 Three leagues on one calendar

Each tier is a double round robin of its eight clubs: 14 rounds of 4 fixtures, 56 fixtures, the same points (win 2, tie 1, no result 1) and table order (points, wins, net run rate, head to head, team id) as `LC_T20_LEAGUE_01`. In all, **168 league fixtures a season**.

All three tiers play on the same match days: round N of every tier is on the same date, rounds 3 days apart, so a club match day has 12 fixtures and the season keeps its present length (round 1 on day 0, round 14 on day 39).

The scheduler algorithm is reused, not changed: `CIRCLE_REVERSE_VENUES_V1` already works on any list of eight team ids. Stage 3 separates the algorithm from the schema literals (`competitionId`, `worldPackId`, which `SeasonScheduleRequestSchema` fixes) so that one function serves both. The existing eight-team request and schedule schemas and their committed fixtures do not change, and `npm run season:fixtures` must reproduce them byte for byte. Each tier's schedule takes its own seed, derived from the season seed and the tier id, so the three tiers' fixture lists and match seeds are independent and repeatable.

Order of play on a match day is fixed: tier 1, then tier 2, then tier 3, each in fixture ordinal order. Clubs in different tiers share no players, so the order does not change any result; it is fixed so that saves and logs are repeatable.

### 5.2 Champion and tables

The tier 1 winner is the champion. Each tier has its own table, leaders and awards (the existing award rules, applied to each tier separately). The user's tier is shown first.

### 5.3 Promotion and relegation (decided 8 December, Q1)

At the season rollover, after the last round, the clubs that finish in the movement places change tier for the next season. Table ties are already broken down to team id, so the result is always decided.

| Option | Movement | Extra fixtures | For | Against |
| --- | --- | --- | --- | --- |
| A | 1 up, 1 down | none | simplest; tiers stable | one place in eight decides it; most clubs have nothing to play for by mid-season |
| **B (decided)** | **2 up, 2 down** | **none** | twice the stakes at both ends of every table; no new fixture kind; easy to read | a club can drop two tiers in two seasons |
| C | 1 up, 1 down, plus a playoff: 7th of the upper tier against 2nd of the lower tier, one match at the upper club's ground after round 14 | 2 a season | drama at the end of the season | a new fixture kind in the schedule, season record, archive rule and interface; lengthens the season |
| D | 2 up, 2 down, plus a playoff for a third place | 2 a season | most movement | as C, and the most churn |

**Decided: B**, two up and two down, no playoff, as recommended. A playoff can come later as a new competition version (`..._V2`) without changing this one.

### 5.4 The user's club

**Decided 8 December (Q5):** the user may choose any of the 24 clubs, listed by tier. Starting in tier 3 and climbing is the natural story, but nothing forces it. The managed club moves tier with promotion and relegation like any other.

## 6. International calendar

### 6.1 Nations and fixtures (decided 8 December, Q2 and Q3)

Eight nations. In each window the nations are paired into four bilateral series of three T20 matches each: **12 international matches a window, 24 a season.** Pairings come from the circle method over the eight nations (seven distinct pairings), advancing one step each window, so each pair of nations meets about every three and a half seasons. The host of each series alternates by season; the three matches of a series are played at the home grounds of the host nation's three clubs, in team id order (club home nations never change, so venues do not depend on tiers).

| Option | Nations | Matches a window | A season | Players called up a window (13 a squad) | Note |
| --- | --- | --- | --- | --- | --- |
| Fewer nations | 4 | 6 (two 3-match series) | 12 | 52, about 2 a club | deep national pools; little effect on clubs |
| **Decided** | **8** | **12 (four 3-match series)** | **24** | **104, about 4 a club** | three clubs a nation, one in each tier; a real but survivable effect on clubs |
| More nations | 12 | 18 (six 3-match series) | 36 | 156, about 6 or 7 a club | thin national pools; heavy club losses; more storage |
| Single matches | 8 | 4 | 8 | 104 | same disruption to clubs for a third of the cricket |

### 6.2 Windows

Two windows a season, set so that a called-up player misses two club rounds per window (four of 14 in a season):

| Window | Squads named | Club rounds missed | International match days | Back for |
| --- | --- | --- | --- | --- |
| 1 | after round 4 (day 9) | rounds 5 and 6 (days 12 and 15) | days 13, 14 and 16 | round 7 (day 18) |
| 2 | after round 9 (day 24) | rounds 10 and 11 (days 27 and 30) | days 28, 29 and 31 | round 12 (day 33) |

International matches fall on days with no club fixture, so there is no clash and the club schedule is untouched. Squads are named three days before the window so the user sees the call-ups before picking a side for round 5 or round 10.

### 6.3 Selection rule (decided 8 December, Q4)

For each window, at the end of the naming day, each nation names a squad of **13**:

1. **Pool:** every player under contract with one of the 24 clubs whose nationality is that nation and who is not unavailable on the naming day.
2. **Eleven:** apply career fixture policy V2's eleven (`LC_SEASON_XI_BASELINE_V2`, the same skills and condition) to the pool.
3. **Cover:** add the best remaining keeper, then the best remaining bowling-capable player, by the same ratings.
4. **Club protection:** a player is passed over (and the next in order taken) if calling them up would leave their club, for the window, with fewer than 14 available players, or no available keeper, or fewer than six bowling-capable players. Nations are processed in nation id order and players in the rule's own order, so the result is fixed. If a nation cannot name 13 under protection, it names as many as it can, and at least 11 with a keeper and five bowling-capable players; a nation that cannot is an invariant break that the soak checks for. (Since stage 3B part 2 a fuller search runs where the pass-over rule fails; since stage 5C, where a nation has no legal eleven left after the nations before it, the window is named again jointly so that every nation can name one, and only a window with no legal naming at all stops: [STAGE5C_CALLUP_FIX.md](../pavilion/step5/STAGE5C_CALLUP_FIX.md).)
5. **Order and ties** as policy V2 (lower fatigue, then player id by code point). No randomness.

Each international match then picks its eleven from the squad with policy V2 and is captained by `LC_FIXTURE_CAPTAIN_V2`, as a computer-run club fixture is.

The user has no say over call-ups in this version (decision 4 of 7 December: simulated for now; Q9, 8 December). The user's club is treated like every other club, protection included.

### 6.4 Effect on clubs: availability

A called-up player is unavailable for every club fixture between the first and last day of the window. This reuses the existing absence concept rather than widening it: `LC_T20_AVAILABILITY_PACK_V1` stays as it is (a static manual pack bound to `fictional-eight-01`), and the season gains a new record of call-ups, `LC_INTERNATIONAL_CALL_UPS_V1`, whose entries have the same shape as a manual entry (`playerId`, `startDate`, `endDate`, `reason`) plus `nationId`, `clubTeamId`, `windowIndex` and `source: "INTERNATIONAL_CALL_UP"`. Selection reads one combined list: the manual entries and the call-up entries. Fixture policy V2 already leaves unavailable players out, so the selection code needs the combined list, not a new rule. The club-protection minimums keep policy V2 away from its three refusals (`fixture-policy-v2.ts:58`, `:68`, `:72`).

In the interface a called-up player shows as "On international duty (nation), back for round 7".

### 6.5 Condition, statistics and awards

- **Condition:** an international match updates the player's fatigue exactly as a club match does (`LC_T20_CAREER_CONDITION_V1`), so players can come back tired.
- **Statistics:** international matches are kept apart from club statistics: a player's profile gains an international section (matches, runs, wickets), and each season has a nations table (played, won, lost, tied, no result, net run rate) for display only. Club tables, club leaderboards and club awards count club fixtures only.
- **Awards:** none for internationals in this version.

### 6.6 How internationals are simulated

Like a computer-run club fixture: the same roster engine and season roster pack (every player is in it), a national side built from the squad, the season's gameplay model, policy V2 and captain V2. Match seeds come from the season seed, the window, the series and the match number through the existing hasher. A new outcome version, `LC_T20_INTERNATIONAL_OFFSCREEN_FIXTURE_V1`, records the nations, squads and model so a match can be checked and, where its events are kept, replayed.

## 7. Persisted format

### 7.1 Version numbers: world state V8, export V9

New multi-tier careers start on **world state V8** (`LC_PERSISTENT_WORLD_STATE_V8`, save schemas `LC_PERSISTENT_WORLD_SAVE_V8` and `..._V8_PRESENTATION`, repository tier 8) and export as **V9** (`LC_PERSISTENT_WORLD_PORTABLE_V9_WORLD_V8`).

Why these numbers:

- **The sequence is the rule.** World states run V1 to V7 and exports run so that export N holds world state N minus 1 (`..._V6_WORLD_V5`, `..._V7_WORLD_V6`, `..._V8_WORLD_V7`). World state V8 and export V9 follow both without a gap. Skipping a number (say, world state V9 to keep it apart from export V8) would suggest a missing version and break the pattern every reader's version switch follows.
- **The export name already says both.** `PORTABLE_V9_WORLD_V8` cannot be mistaken for `PORTABLE_V8_WORLD_V7`. To avoid "V8" meaning two things in prose, documents and code comments for this step always write "world state V8" and "export V9", never a bare "V8".
- **A separate family was considered and rejected** (for example `LC_TIERED_WORLD_STATE_V1`). The repository's tier rule ("a save never moves to a lower tier") and every reader are keyed on the one sequence; a second family would need a parallel ordering and a second set of readers for no gain.

World state V8 is a sibling of V7, not its successor for every career: new eight-team careers keep starting on V7, and no career ever moves between world states V7 and V8. World state V8 holds only the multi-tier world (`fictional-tiers-24-01`); world state V7 holds only the eight-team world. Each refuses the other's world.

### 7.2 New records (stage 2), none widening an existing one

| Record | New version | Replaces nothing; why new rather than widened |
| --- | --- | --- |
| Nation pack | `LC_NATION_PACK_V1` | new concept |
| Competition manifest | `LC_T20_TIERED_LEAGUE_COMPETITION_V1`, competition `LC_T20_TIERED_LEAGUE_01` | the eight-team manifest fixes 8 teams and `fictional-eight-01` as literals (`competition.ts:4` to `:33`). Holds the world and nation pack hashes, three tiers and their starting clubs, the per-tier league rules (copied values of `LC_T20_LEAGUE_01`), the movement rule (Q1) and the international calendar rules (Q2 to Q4) |
| Tier schedule | `LC_T20_TIER_SEASON_SCHEDULE_V1` | the existing schedule fixes the competition and world ids. Same fields as `LC_T20_SEASON_SCHEDULE_V1` plus `tierId`; built by `CIRCLE_REVERSE_VENUES_V1` |
| International calendar | `LC_INTERNATIONAL_T20_CALENDAR_V1` | new: windows, series, hosts, dates, match seeds |
| Call-ups | `LC_INTERNATIONAL_CALL_UPS_V1` | new (section 6.4) |
| Club match completion | `LC_T20_TIER_MATCH_COMPLETION_V1` | V1's fields plus `tierId` (the V1 completion has no tier and is shared by the eight-team world) |
| International match completion | `LC_T20_INTERNATIONAL_MATCH_COMPLETION_V1` | new: nations, window, series, scorecard |
| Season state | `LC_T20_TIERED_SEASON_STATE_V1` | the lifecycle season state V3's fields (model id and hash) with three tier schedules and their completions, the calendar, call-ups and international completions |
| Completed season record | `LC_COMPLETED_TIERED_SEASON_RECORD_V1` | the V1 record fixes a table of 8 and 56 matches (`persistent-world.ts:52`, `:55`). Holds three tier tables, champions, promoted and relegated clubs, every completion and the nations table |
| Nationality ledger | inside world state V8 | new (section 4.2) |
| Club cash and its ledger | `LC_CLUB_CASH_STATE_V1`, `LC_CLUB_CASH_LEDGER_ENTRY_V1` (inside economy state V2) | new (section 13.9) |
| Economy model | `LC_SQUAD_ECONOMY_MODEL_TIERED_V1` | the V1 model is one strict object with a single `annualClubWageBudgetK` and a literal version (`squad-economy.ts:72` to `:86`); section 13.5 |
| Club budget | `LC_CLUB_BUDGET_STATE_V2` (inside economy state V2) | V1's fields plus tier and budget basis (section 13.5) |
| Contract and free-agent record | `PlayerContractV2`, `FreeAgentRecordV2` (inside economy state V2) | V1 caps a player's clubs at 8 (`squad-economy.ts:105`, `:120`); 24 here |
| Economy state | `LC_SQUAD_ECONOMY_STATE_V2` | V1 fixes exactly 8 club budgets (`squad-economy.ts:241`) |
| Match event archive | club fixtures: the existing `LC_COMPLETED_CAREER_MATCH_EVENT_ARCHIVE_V3_LIFECYCLE_MODEL` if stage 2 confirms its fields fit (fixture ids are unique across tiers); internationals: a new `..._V4_INTERNATIONAL` | an international side is not a club |
| World state | `LC_PERSISTENT_WORLD_STATE_V8` | section 7.1 |
| Export | `LC_PERSISTENT_WORLD_PORTABLE_V9_WORLD_V8` | section 7.4 |

Each new schema gets its generated JSON Schema file; no existing generated schema file may change (checked by `npm run schemas:check` and a byte comparison, as in earlier format changes).

### 7.3 Hashing, consistent with V5 season references

- The world state V8 hash is the SHA-256 of the canonical JSON of its core with `completedSeasons` replaced by each record's `recordSha256`, in order, exactly as V5 to V7 do. Each finished season is stored once in its own row (`COMPLETED_TIERED_SEASON_RECORD_V1`, a new row scope beside `COMPLETED_SEASON_RECORD_V1`) and the stored checkpoint carries `{ seasonId, recordSha256 }` references. Loading checks every row against its reference; a damaged row fails that checkpoint and recovery falls back as today.
- The world pack and nation pack are bound by their canonical hashes in the competition manifest and the world identity.
- Every match completion carries its source hash as today; a match without kept events is still bound by its completion's `sourceCompletionSha256` and `scorecardSha256`.
- The current season's completions (up to 192 by season end) are held inline in the state, as today. **Estimate:** about 1 MB of completion JSON by season end (section 8.3). Stage 3 measures day-advance time with them inline; if it is over budget, world state V8 stores completed rounds by reference too (rows bound by hash, the V5 pattern), which is allowed because world state V8 is not released until stage 5.

### 7.4 Export and import

Export V9 keeps the layout of export V8: `game.json(.gz)` with the full world state V8, and `match-events.ndjson.gz` with only the archives the career keeps (section 8). Streaming export and import ([ADR 044](../decisions/ADR-044-STREAMING-CAREER-EXPORT.md)) and the stored-bytes ceiling ([ADR 042](../decisions/ADR-042-ARCHIVE-LIMIT-STORED-BYTES.md)) apply unchanged. The V9 reader accepts only world state V8; every earlier reader refuses V9, and export V9 refuses exports V1 to V8. An older build cannot open a world state V8 save or read a V9 export (no rollback, as with every earlier version).

### 7.5 Migration: none

No existing career is migrated, copied or offered a move into the multi-tier world (decision 5). V1 to V7 saves, exports, archives, digests and hashes stay byte for byte. There is no "copy to three-tier world" button.

### 7.6 Not changed

The frozen scoring kernel, engines, generator, random stream and probability tables; `PlayerSchema`, `TeamSchema`, `WorldPackSchema`; `fictional-eight-01` and its manifest; `LC_T20_LEAGUE_01` and every eight-team competition, schedule, season and season-record schema; `LC_T20_AVAILABILITY_PACK_V1`; `LC_SQUAD_ECONOMY_MODEL_FICTIONAL_V1`, `LC_SQUAD_ECONOMY_STATE_V1` and the economy ledger entry V1; fixture policy V2 and captain V2; every model.

## 8. Storage and performance budget

### 8.1 Measured inputs

| Input | Value | Source |
| --- | --- | --- |
| Archive ceiling | 128,000,000 stored bytes | `persistent-world.ts:16`, ADR 042 |
| Stored archives after 20 seasons, 1,120 matches | 66.8 MB (52.2% of the ceiling) | [seed B soak](../verification-stage16/LONG_CAREER_SOAK_ADDENDUM_2026-12-04_SEED_B.md), summary table |
| So, stored bytes a full archive | 66,800,000 / 1,120 = **59,643** (about 60 KB; season 1 alone: 3.4 MB / 56 = about 61 KB) | derived from the line above |
| Raw bytes a full archive | 309.9 MB / 1,120 = about 277 KB | same soak, season 20 |
| A season match completion (elevens and scorecard) | mean 5,388 bytes raw JSON, about 1.3 KB gzipped (4 completions) | measured for this design on `tests/fixtures/season/persistence-active-state.json` |
| A match digest | "a few hundred bytes" | [MATCH_ARCHIVE_STORAGE_V2.md](MATCH_ARCHIVE_STORAGE_V2.md), "Design" |
| A finished season record, eight-team world | about 335 KB | [WORLD_STATE_V5_SEASON_REFS.md](WORLD_STATE_V5_SEASON_REFS.md), "Problem" |

### 8.2 Match archives against the ceiling (estimates)

A full archive is assumed to cost the same 59,643 stored bytes whether it is a club match or an international; both are 20-over T20 matches on the same engine. "Typical" assumes the user's club has players in two national squads (each nation plays 6 internationals a season, so up to 12); "upper" assumes all 24 internationals.

| Option | Full archives a season | Stored a season | Seasons before the ceiling | Stored after 20 seasons |
| --- | --- | --- | --- | --- |
| Eight-team world today (reference) | 56 | 3.34 MB | about 38 | 66.8 MB (measured) |
| A: every match keeps its archive | 168 + 24 = 192 | 11.45 MB | **11** (refused during season 12) | over the ceiling |
| **B (decided): the user's tier and the internationals of nations that called up a user's player** | 56 + 12 = 68 typical, 56 + 24 = 80 upper | 4.06 MB typical, 4.77 MB upper | **31 typical, 26 upper** | 81.1 MB (63%) typical, 95.4 MB (75%) upper |
| C: the user's own 14 fixtures and those internationals | 14 + 12 = 26 typical, 38 upper | 1.55 MB typical, 2.27 MB upper | 82 typical, 56 upper | 31.0 MB typical, 45.3 MB upper |

All figures in this table except the reference row's measured 66.8 MB are **estimates**.

**Decided: B** (8 December, Q7), as recommended. Option A fails a 20-season career. Option B keeps every match the user can see in their own league and every international their players are in, and still leaves at least 26 seasons, more than the 20-season soak. Option C gives the most headroom, but the user could no longer replay matches between other clubs in their own tier, which the eight-team world allows today.

Under B, a match without a kept archive keeps:

- its completion (selected elevens and full scorecard) in the season state and the finished-season record;
- its match digest (ground, crease order, fielding credits), written when the match is simulated, before its events are dropped, so fielding statistics and awards stay complete. Without this the digest could not be derived later, because the digest is made from the events.

It cannot be replayed ball by ball; the interface says so ("Ball-by-ball not kept for this match"). Which matches keep archives is decided when the match is simulated, from facts fixed before it (the user's tier for the season; the squads named for the window), so it never depends on the result.

Export size, **estimate**: raw archives under B are about 277 KB x 80 = 22 MB a season at the upper bound, about 443 MB raw after 20 seasons, inside the 1 GiB expanded-export cap; the gzip file scales like today's (52.5 MB for 66.8 MB stored), so about 75 MB at 95 MB stored, inside the 160 MB file cap.

### 8.3 Other storage (outside the archive ceiling; estimates)

- **Completions:** 192 a season x 5,388 bytes = about 1.03 MB a season, against 56 x 5,388 = 0.30 MB today.
- **Digests:** 192 a season x a few hundred bytes = well under 0.1 MB a season.
- **Finished season record:** about 1.1 to 1.3 MB each (the completions, plus statistics for about 480 players instead of 160), against about 335 KB today; about 22 to 26 MB of rows after 20 seasons. These rows are outside the per-save hash (V5 pattern), but the in-memory state still holds every finished season in full, so they count against memory (section 8.4).
- **World state, current season:** up to about 1 MB more by season end than the eight-team world (the completions above), rewritten on each commit (section 7.3).

### 8.4 Memory (estimates; to be measured in stage 3)

The budget is 768 MiB for the whole application (PERFORMANCE_BUDGETS budget 8), observed about 596 MiB once in headless Chromium on 13 November. The multi-tier world adds, as estimates: about 3 times the season roster (480 players and their lifecycle and economy records), about 3 times the current-season completions, and 22 to 26 MB of finished-season JSON after 20 seasons, which as JavaScript objects may take several times that on the heap. This could take a long multi-tier career over the budget. Stage 3 measures heap after seasons 1, 3 and 10 against an eight-team career on the same machine; if the finished seasons dominate, world state V8 loads finished-season records on demand (history screens) instead of holding them all, which changes only world state V8's in-memory handling and is decided before world state V8 is released.

### 8.5 Simulation time a season (estimates; to be measured in stage 3)

- A season has 192 matches instead of 56: 3.4 times as many. On a club match day the computer runs 11 fixtures instead of 3 (the user plays one), and each international day adds 4.
- The 56-match league budget is 60,000 ms, observed 20,866 ms on 13 November on `synthetic-alpha-01` (PERFORMANCE_BUDGETS). Scaled linearly (**estimate**), 192 matches would take about 71,500 ms, over that figure if it were applied unchanged. **The owner set the budget for a 192-match season at 150,000 ms** (8 December, Q10), measured as the 56-match budget is. The linear estimate is within it with about twice the margin, but the observed figure was on another model and machine, so stage 3 measures it on `calibrated-t20-03` and reports any miss.
- The seed B soak played season 1 in 65.2 s and the whole 20 seasons in about 92 minutes (Node, loaded container, `calibrated-t20-03`). Scaled by 3.4, a 20-season multi-tier soak takes about 5 to 6 hours in the same conditions.
- If one day advance holds the page too long, the computer-run fixtures of the other tiers move to the existing match worker, a day at a time; their results are the same, since each match depends only on its seed and inputs.

## 9. Gameplay model

New multi-tier careers play every T20 match on `GAMEPLAY_T20_MODEL_ID`, which is `calibrated-t20-03` (`model-registry.ts:196`), as new eight-team careers do ([ADR 037](../decisions/ADR-037-GAMEPLAY-MODEL-CAREERS.md)). The season state records the model and hash (as lifecycle season state V3 does), every club fixture in every tier and every international uses it, and a career never changes model. `calibrated-t20-04` is released for standalone exhibitions only ([ADR 048](../decisions/ADR-048-GAMEPLAY-MODEL-T20-04.md)) and is not used here; moving careers to it would be a separate owner decision. One-day and red-ball formats are not part of careers and are not touched.

## 10. Staged build plan

Each stage is its own branch and draft pull request from `main` (stacked on the previous stage if it has not merged). By the owner's decision of 2 December 2026 ([record](../decisions/OWNER_DECISIONS_2026-12-01.md), section 6), stages 2 to 5 change the game, persisted data or the interface, so each merges only when the full suite (`gh workflow run verify.yml --ref <branch>`) is green on its final head as well as `pr-gate`. Every owner question in this design has been answered (the ten design questions and the tier-money questions on 8 December, sections 12 and 13.8; the cash questions on 9 December, section 13.9.6), so none remains open for stage 2. Stage 2 starts once this design pull request has merged.

| Stage | Branch (proposed) | Contents | Done when |
| --- | --- | --- | --- |
| 1 (this) | `design/step5-multi-tier-world` | this design, ADR 050 (Proposed), the 7 to 9 December decision record, the tier-money and cash design (section 13) | every owner question answered (done, 9 December); this pull request merged |
| 2 Contracts and data | `step5/contracts` | every schema in section 7.2 and their JSON Schemas; generator V2, the committed world pack, nation pack, manifest and pins; `validateTieredWorld`; the extended independent audit with the name check; the strength-gradient round robin recorded; the tiered economy model and economy state V2 schemas with the owner's tier budget figures (section 13.7); no game path uses any of it yet | schemas, audit and pins pass; every existing generated schema and the eight-team pack unchanged byte for byte; full suite green |
| 3 Scheduler and simulation | `step5/simulation` | tier schedules on the shared algorithm; international calendar, selection with protection, call-up availability; computer-run tier fixtures and internationals; promotion and relegation at rollover; nationality ledger; world state V8 seal, commit, load and recovery; export V9 and import; the archive keep rule with digests written at simulation; the per-club budget lookup, tier budgets, the budget floor and the relegation cushion (section 13); headless tests; measurements in section 8 (storage over three seasons, heap, day advance, a 192-match season against 150,000 ms) and the 24-club economy horizon (section 13.7) recorded | a headless three-season multi-tier career passes every invariant; eight-team fixtures and a new eight-team career byte-identical to `main`; measurements published with every miss listed; full suite green |
| 4 Interface | `step5/interface` | the world choice on the new-career screen; three tier tables with movement places; the international page (calendar, squads, results, nations table); "on international duty" in the selection room; nationality and international statistics on player profiles; the tier budget, cushion and "budget held at wages owed" wording on the home and contracts screens; "ball-by-ball not kept" wording; keyboard and screen-reader labels; browser tests, none skipped | browser suite green in Chromium and Firefox; full suite green |
| 5 Proof | `step5/proof` | a full verify run on `main` after stage 4; a fresh 20-season soak of a new multi-tier career with export, import into a fresh profile and reload every season (soak script extended for the new world), on a new recorded seed, with invariants for call-up protection, tier sizes and the economy (every club's budget validates every season; budgets, committed wages and squad strength reported by tier); the eight-team soak not repeated unless stage 3 or 4 touched its path | full suite green; soak PASS or its failure published; results recorded as PASS, FAIL, BLOCKED or NOT RUN |

Nothing here marks an owner gate passed. The owner's playtest, PC measurements and screen-reader walkthrough stay with the owner.

## 11. Risks

1. **Less storage headroom.** 26 to 31 seasons (estimate) against about 38 today. Mitigation: option B, as decided.
2. **Memory.** Three times the roster and up to 26 MB of finished-season JSON after 20 seasons may press the 768 MiB budget (section 8.4). Mitigation: measure in stage 3; load finished seasons on demand in world state V8 if needed.
3. **Day-advance time and page responsiveness.** About 3.7 times the computer-run matches on a club day. Mitigation: measure; move other tiers' matches to the worker.
4. **Squad depth.** Call-ups on top of squads of 18 or 19 (the soak's range) could leave a club short, and policy V2 then throws. Mitigation: the protection rule (section 6.3) and a soak invariant; the protection numbers can be tuned in stage 2 from measured call-up counts.
5. **Player lifecycle and economy at 24 clubs.** Youth intake, retirements and the free-agent pool (16 to 40 players, `squad-economy.ts:69` and `:70`, sized for eight clubs) were tuned for eight clubs; a 24-club market may run thin, and computer-run transfers may flatten the tiers. Tier budgets (section 13) push the other way, since players take the highest offer (`squad-economy.ts:2083`) and richer tiers can bid more; they could also lock clubs into their tier. Mitigation: stage 3 runs three seasons and the 24-club economy horizon, and reports squad sizes, pool size, budgets and tier strength by season.
6. **Nation depth drift.** Youth take their club's home nation, so a nation whose clubs sink may thin out. Mitigation: the soak checks that every nation can name a legal squad every window.
7. **Version confusion** between world state V8 and export V8. Mitigation: the naming rule in section 7.1.
8. **Fictional names** colliding with real ones. Mitigation: the recorded name check in the audit.
9. **Fewer replays.** Under option B a user cannot replay other tiers' matches. Mitigation: clear wording; full scorecards remain.
10. **Scope.** The interface stage is large. Mitigation: four separate pull requests; stage 4 may be split further.
11. **Pinned test counts.** New schemas change the pinned counts in `tests/unit/contracts.test.ts` and `tests/unit/scoring-fixtures.test.ts`, as every contract change does; expected, and updated in stage 2 only.
12. **Tier money locking clubs in.** Richer tiers outbid poorer ones, so relegated clubs may sink further and promoted clubs struggle to stay up. Mitigation: the cushion (section 13.4) and the stage 3 economy horizon, reported by tier; figures can be revised by the owner before release.
13. **Cash snowballing.** The title bonus flows to the strongest club each season and can compound into more titles (section 13.9.4); assisting fees may make relegated clubs bounce straight back. Mitigation: the per-season limit (N2), and title concentration reported in stage 3 and the soak.
14. **Cash bookkeeping errors.** A balance below 0 or a ledger out of step would corrupt the economy. Mitigation: balances rebuilt from the hash-chained ledger on every load, and soak invariants.

## 12. The owner's answers to the design questions (8 December 2026)

The owner's words were "1 yes, 2. 8 nations 3. Go with recommended 4. as recommended 5. yes 6. Yes 7. yes 8. 5 9. yes 10 150"; asked what "5" meant for question 8, the owner chose "Tier-based money now". [Record](../decisions/OWNER_DECISIONS_2026-12-07.md), "Decisions of 8 December 2026".

| # | Question | Decided |
| --- | --- | --- |
| Q1 | How many clubs go up and down between tiers each season? | **2 up, 2 down, no playoff** (option B, section 5.3), as recommended |
| Q2 | How many fictional nations? | **8**, as recommended |
| Q3 | How many international windows and matches? | **2 windows a season; in each, four three-match series; 24 matches a season**, as recommended |
| Q4 | National squad size and club protection | **Squads of 13; a call-up never leaves a club with fewer than 14 available players, no keeper, or fewer than 6 bowling-capable players**, as recommended |
| Q5 | Which clubs may the user choose? | **Any of the 24, listed by tier**, as recommended |
| Q6 | What is the starting world? | **The eight existing clubs and players, unchanged, as tier 1, plus 16 new clubs in tiers 2 and 3 with a gentle strength gradient**, as recommended |
| Q7 | Which matches keep full ball-by-ball archives? | **The user's tier and the internationals of nations that called up a user's player**; every other match keeps its scorecard and digest (option B, section 8.2), as recommended |
| Q8 | Should money differ by tier? | **Yes, built in step 5** ("Tier-based money now"). This differs from the recommendation ("not in step 5"). Designed in section 13; its sub-questions were answered (section 13.8) and the owner added club cash (section 13.9) |
| Q9 | Should the user be able to refuse or influence call-ups? | **No, for now**, as recommended |
| Q10 | What simulation-time budget applies to a 192-match season? | **150,000 ms**, measured as the 56-match budget is. The recommendation was 180,000 ms |

## 13. Tier-based money (owner, 8 December 2026, question 8)

### 13.1 How money works today (checked at `e8cc3b2`)

Contracts paths are `packages/contracts/src/squad-economy.ts` ("contracts") and simulation paths are `packages/simulation/src/squad-economy.ts` ("simulation") unless named.

| Fact | Where |
| --- | --- |
| One fictional economy model, `LC_SQUAD_ECONOMY_MODEL_FICTIONAL_V1`, a strict object with a literal version and one `annualClubWageBudgetK` for every club | contracts `:20`, `:72` to `:86`; simulation `:102` to `:118` |
| Its values: club wage budget 2,500k a season; player wages 35k to 450k; youth rookie 40k; contracts 1 to 3 seasons; 3 negotiation rounds; a released player costs 50% of a year's wage as dead cap; free-agent pool 16 to 40 | contracts `:61` to `:70` |
| Its own description: "symmetrical club wage budgets ... Auctions and international release rules are deferred" | simulation `:107` |
| Each club's budget for a season: budget, committed wages, dead cap, wages reserved by open offers, space left | contracts `:127` to `:135` |
| `computeClubBudgets` sets every club's budget to the model's one figure and throws `CLUB_OVERSPENT` if committed wages plus dead cap exceed it; every validation recomputes and compares (`BUDGET_INVARIANT_MISMATCH`) | simulation `:242` to `:281`, `:263` to `:266`, `:440` to `:458` |
| Initial contracts are scaled so a squad costs at most 86% of the budget | simulation `:700` |
| An offer is refused if it would take the club over budget | simulation `:1092`, `:1109` |
| A player takes the highest-wage acceptable offer that fits the offering club's budget | simulation `:2083`, `:2107`, `:2119` |
| Computer-run clubs bid for free agents only with space of at least the minimum wage plus 40k, and renew only within 90% of the budget | simulation `:1855`, `:2525` |
| The squad floor (18 players, a keeper, 6 bowling-capable) is topped up with minimum-wage rookies; if the budget has no room, the highest-wage non-essential player is released to free agency | simulation `:2773` to `:2826` |
| A player's asking wage depends on the player (rating, recent form, age), not on the club | simulation `:181` to `:202` |
| The economy state holds exactly 8 club budgets, and a contract or free agent lists at most 8 clubs | contracts `:236` to `:246`, `:241`, `:105`, `:120` |
| Every ledger entry records the budget in force (`teamBudgetLimitK`, 500k to 20,000k) | contracts `:196` to `:221` |
| The world state carries the economy | contracts `:264` |
| The career screens show the cap; the contracts screen falls back to a literal 2500 | `apps/web/src/career/HomeScreen.tsx:485`; `apps/web/src/career/ContractsScreen.tsx:63` |

So money in a career is a **wage cap per club**. There is no cash balance, income, gate takings, broadcast money, sponsorship or prize money anywhere in the economy, so none of those can be scaled by tier without inventing a new system. Tier money is therefore built from what exists: the club wage budget, plus the two rules promotion and relegation make necessary.

### 13.2 What differs by tier

- **The club wage budget**, one figure per tier, in a new economy model (section 13.5). Decided (M1, 8 December, as recommended): **tier 1 2,500k** (today's figure, so the eight existing clubs keep the budget they have in the eight-team world), **tier 2 2,100k**, **tier 3 1,750k**. **Estimate:** at the existing 86% scaling a tier 3 squad of 20 starts at up to about 1,505k, about 75k a player, which fits the weaker squads the gradient makes (asking wages for ratings near 46 to 62 are 35k to about 83k by the rule at simulation `:181` to `:202`).
- **Everything that already follows the budget scales with it unchanged:** the 86% initial scaling, the 90% renewal ceiling, the free-agent bidding headroom, the over-budget offer refusals and the squad-floor release. Because players take the best offer that fits, richer tiers can outbid poorer ones for free agents: that is the gameplay effect of tier money, and it needs no new rule.
- **Not by tier (decided, M3):** the player wage band (35k to 450k), the youth rookie wage, contract terms, the 50% buyout and the negotiation rounds. A player's asking wage stays a property of the player.
- **Not added:** gate, broadcast or other income (M5). The owner's two one-off payments, a title bonus and an assisting fee, are the only cash (section 13.9).
- **Sized for 24 clubs, not by tier:** the free-agent pool bounds (16 to 40 today, sized for 8 clubs) are set in stage 2 for 24 clubs and checked in stage 3 (**estimate:** about three times, 48 to 120, within the model schema's limits at contracts `:84` and `:85`).

### 13.3 Promotion

A promoted club's budget rises to its new tier's figure at the rollover, before the season-close economy steps (renewals, youth contracts, free agents, top-ups), so it can use the new space in the first window of its new tier. Contracts are unchanged.

### 13.4 Relegation, and the rule that keeps budgets valid

Today `computeClubBudgets` throws if a club owes more than its budget (simulation `:263` to `:266`). A relegated club can owe more than its new tier's figure, so one rule is required, not optional:

**Budget floor ("held at wages owed").** At each rollover, once the new season's tiers are known and before the season-close economy steps run, each club's budget for the new season is the larger of:

1. its tier's figure, plus the relegation cushion if it was relegated at this rollover (M2), plus any cash top-up (section 13.9); and
2. the wages it already owes for the new season: contracts that run into it plus dead cap.

The season-close steps then use that budget exactly as they use the single budget today. A club whose budget is held at wages owed has no space, so it cannot add wages until contracts expire (at most three seasons, contracts `:66`); its budget then falls towards its tier's figure at each rollover. With cash, wages owed above this budget are first charged to the club's cash (section 13.9.2, N5). No club is ever overspent, so `CLUB_OVERSPENT` and `BUDGET_INVARIANT_MISMATCH` keep their meaning. If such a club falls below its squad floor, the existing release-and-top-up step (simulation `:2773` to `:2826`) applies as it does today.

**Cushion (decided, M2).** For the first season after relegation, the club's budget is its new tier's figure plus **50% of the gap** between its old and new tiers' figures: 2,300k for a club dropping from tier 1 to tier 2, 1,925k from tier 2 to tier 3 (with the M1 figures). It gives a relegated club room to renew key players rather than only shed them. It is a budget, not a payment. A relegated club also receives the 1,500k assisting fee into its cash (section 13.9).

**Contracts when a club drops (decided, M4).** Every contract is honoured in full: no wage cut, no release clause, no automatic departure. The manager can still release a player at the existing 50% buyout. Computer-run clubs follow exactly the same rules.

### 13.5 New persisted schemas (none widened)

| Record | Version | Content |
| --- | --- | --- |
| Economy model | `LC_SQUAD_ECONOMY_MODEL_TIERED_V1` | the V1 model's fields except `annualClubWageBudgetK`, plus `tierBudgetsK` (three figures, tier 1 to 3), `relegationCushionPercent` (0 means no cushion), the 24-club free-agent pool bounds and `budgetFloorRule: "WAGES_OWED"` |
| Club budget | `LC_CLUB_BUDGET_STATE_V2` | the V1 fields (`annualWageBudgetK` is the budget in force) plus `tierId`, `tierBudgetK`, `cushionK` and `basis`: `TIER`, `TIER_WITH_CUSHION` or `HELD_AT_WAGES_OWED` |
| Contract and free agent | `PlayerContractV2`, `FreeAgentRecordV2` | the V1 fields with a player's clubs up to 24 |
| Economy state | `LC_SQUAD_ECONOMY_STATE_V2` | the tiered model, V2 contracts, free agents and 24 club budgets; the negotiation window, ledger (entry V1, unchanged: `teamBudgetLimitK` already records the budget in force) and season transition summaries as V1; hashed (`economySha256`) as V1 is |
| Finished season | inside `LC_COMPLETED_TIERED_SEASON_RECORD_V1` (section 7.2) | each club's tier, budget, basis and committed wages at season end, for the history screens |

World state V8 holds only economy state V2; world state V7 keeps economy state V1. Each refuses the other.

### 13.6 The eight-team world stays byte for byte

`LC_SQUAD_ECONOMY_MODEL_FICTIONAL_V1`, `FICTIONAL_SQUAD_ECONOMY_MODEL_V1`, economy state V1 and the ledger entry V1 do not change. Stage 3 routes each read of the single figure (simulation `:264`, `:274`, `:700`, `:1092`, `:1109`, `:2107`, `:2119`, `:2525`, `:2791` and the others listed by a search for `annualClubWageBudgetK`) through one per-club budget function, which for the V1 model returns exactly the model's figure. Proof: every existing economy test and fixture passes unchanged, and a new eight-team career's first save and a three-season eight-team economy horizon (`runSquadEconomyDiagnosticHorizon`, simulation `:3292`) are byte-identical to `main`.

### 13.7 Changes to stages 2 to 5

- **Stage 2:** the schemas in sections 13.5 and 13.9.5 and their JSON Schemas; the tiered model constant with the owner's figures (M1, M2, the 3,000k bonus, the 1,500k fee and the N2 limit) pinned.
- **Stage 3:** the per-club budget function; at rollover, tiers first, then payments, then budgets (cushion, cash top-up, cash charge, floor), then the season-close steps; the cash ledger and its verification; computer-run clubs on the same rules; a five-season 24-club economy horizon reporting, by tier and season, budgets, committed wages, squad sizes, mean squad rating, clubs held at wages owed, promoted clubs relegated straight back, **cash balances, payments and top-ups by tier, and title concentration** (per tier: distinct champions, repeat champions, and how often a club wins tier 3 and tier 2 in successive seasons). These are reported, not judged against a target the owner has not set.
- **Stage 4:** the managed club's tier budget and basis on the home and contracts screens ("Relegation cushion: one season", "Held at wages owed until contracts end", "Cash top-up"), the cash balance, its ledger and the top-up setting, a table of every club's budget by tier, and the literal 2500 fallback replaced for the multi-tier world only.
- **Stage 5:** the soak checks that every club's budget and cash ledger validate every season, that no balance is below 0, and publishes the per-tier money, cash and title-concentration report each season.

### 13.8 Decided: tier money (8 December 2026)

The owner's words: "Do as recommended." ([record](../decisions/OWNER_DECISIONS_2026-12-07.md), "Second answer, 8 December").

| # | Question | Decided |
| --- | --- | --- |
| M1 | Club wage budget per tier | **Tier 1 2,500k, tier 2 2,100k, tier 3 1,750k** |
| M2 | A cushion for relegated clubs? | **Yes: one season, 50% of the gap between the two tiers' budgets** (2,300k from tier 1, 1,925k from tier 2) |
| M3 | Different player wage limits by tier? | **No:** one player market, 35k to 450k |
| M4 | What happens to contracts when a club is relegated? | **Honoured in full; the budget is held at wages owed until contracts end; no wage cuts or release clauses** |
| M5 | Prize money, gate or broadcast income? | **No gate, broadcast or other income.** Partly superseded by the owner's addition in the same answer: a cash balance carrying only a title bonus and an assisting fee (section 13.9) |

### 13.9 Club cash: title bonus and assisting fee (owner, 8 December 2026)

The owner added two one-off payments and chose to pay them into a cash balance: "there should be a bonus one off payment of $3000 dollars to any team that wins the comp. There also should be an 'assisting fee' of $1500 off fee to any team that is promoted or relegated." Clarified: the figures are 3,000k and 1,500k; every tier winner receives the bonus; they are paid into a club bank balance that carries over between seasons; a relegated club receives the assisting fee on top of its cushion, and a promoted club receives the fee only ([record](../decisions/OWNER_DECISIONS_2026-12-07.md), "Second answer, 8 December").

This is the only cash in the game. Nothing else pays into it: no gate, broadcast, sponsorship or other prize money (M5, as amended).

#### 13.9.1 What is paid, and when

At each season rollover, after the final tables and before any budget is set:

| Payment | To | Amount |
| --- | --- | --- |
| Title bonus | the winner of each tier (three a season) | 3,000k each |
| Assisting fee | each promoted and each relegated club (eight a season: 2 down from tier 1, 2 up and 2 down for tier 2, 2 up from tier 3) | 1,500k each |

A tier 2 or tier 3 winner is also promoted, so it receives both: 4,500k. The tier 1 champion receives 3,000k. A relegated club receives 1,500k plus its one-season cushion (section 13.4). A runner-up promoted receives 1,500k. In all, 21,000k is paid into the game each season (9,000k of bonuses and 12,000k of fees), against 50,800k of wage budgets across the 24 clubs (8 x 2,500k + 8 x 2,100k + 8 x 1,750k): about 41%. Every club starts a career with a balance of 0.

#### 13.9.2 How cash is spent (decided 9 December, N1 and N5)

Cash means nothing unless it can be spent, and the only thing money buys in the code today is wage space. The use decided is the smallest one that fits:

- **Wage top-up (N1).** Cash is spent only this way. At each rollover a club may move cash into that season's wage budget. The budget becomes tier figure + cushion (if any) + top-up. The top-up is spent at once and is not returned if unused. Cash can never go below 0 and there is no borrowing.
- **Wages owed above the budget are paid from cash (N5).** A contract can run for up to three seasons (contracts `:66`), so a top-up in one season can fund wages that are still owed in the next. When the budget floor (section 13.4) would hold a budget above tier figure + cushion + top-up, the difference is charged to cash first, as far as the balance goes; only what cash cannot cover is held at wages owed as before. Without this, one season's top-up would buy up to three seasons of extra wages for free.

The order at rollover is: final tables; tier moves; payments credited; for each club, the base budget (tier figure plus cushion), the top-up (the smallest of the club's balance, the per-season limit in N2 and the club's setting in N4), then any wages owed above that charged to cash; the budget is the larger of that total and the wages owed; then the existing season-close steps (renewals, youth, free agents, top-ups) run on that budget as today. Every step is a pure function of the state, with ties by team id, so it is repeatable.

Alternatives not taken for N1: cash spent only on new free-agent signings (each signing's wages above the budget charged to cash), which needs every offer and renewal check to know where its money came from; or cash is shown but cannot be spent, which makes the payments meaningless.

#### 13.9.3 Computer clubs and the user (decided 9 December, N3 and N4)

- **Computer clubs (N3):** every computer club tops up by the most it may each season (the smallest of its balance and the N2 limit). One fixed rule, no randomness, and the same opportunities as the user, as the existing economy's "symmetrical club wage budgets" (simulation `:107`) intend.
- **The user (N4):** a standing setting on the contracts screen, "Cash into the wage budget each season": "as much as allowed" (the default, the same as computer clubs), a fixed amount, or none. It is applied at each rollover and can be changed at any time for the next one. A setting rather than a prompt keeps the rollover a single step that needs no input.

#### 13.9.4 Balance: does it snowball? (estimates; decided 9 December, N2 and N6)

With the M1 budgets and the cushion, under three choices for the per-season limit on cash spent (N2). "Seasons" is how long the balance lasts at the limit, ignoring later payments.

| Club and cash | Tier budget | No limit | Limit 50% of tier figure | **Limit 25% of tier figure (decided)** |
| --- | --- | --- | --- | --- |
| Tier 3 winner, promoted: 4,500k | tier 2, 2,100k | 6,600k in its first tier 2 season (264% of a tier 1 budget) | 3,150k for about 4.3 seasons | 2,625k for about 8.6 seasons (just above a tier 1 club's 2,500k) |
| Tier 2 winner, promoted: 4,500k | tier 1, 2,500k | 7,000k in its first tier 1 season | 3,750k for 3.6 seasons | 3,125k for 7.2 seasons |
| Tier 2 runner-up, promoted: 1,500k | tier 1, 2,500k | 4,000k for one season | 3,750k for 1.2 seasons | 3,125k for 2.4 seasons |
| Tier 1 club relegated: cushion + 1,500k | tier 2, 2,100k (2,300k with cushion) | 3,800k for one season | 3,350k, then 2,550k | 2,825k, then 2,625k, then 2,550k |
| Tier 1 champion, every season it wins: +3,000k | tier 1, 2,500k | 5,500k each title season | 3,750k; 1,750k a season left over | 3,125k; 2,375k a season left over |

What the numbers say (assessment, not measurement):

- **It can snowball.** Players take the best-paid offer that fits (simulation `:2083`, `:2107`, `:2119`), so extra budget buys the best free agents, which raises the chance of the next title, which pays 3,000k more. A club that wins tier 3 and then tier 2 reaches tier 1 with about 9,000k of payments in two seasons. With no limit, its first tier 1 budget could be nearly three times any rival's. This is the strongest effect of the owner's payments and the main reason for a limit.
- **It also helps promoted clubs survive.** Today a promoted club enters a richer tier with the lowest budget there. With the fee, and a 25% limit, a tier 3 winner spends about 2,625k in tier 2 against rivals' 2,100k, and a tier 2 runner-up spends about 3,125k in its first tier 1 season against 2,500k, falling back after about 2.4 seasons. That is the intended effect of the assisting fee.
- **Relegated clubs may bounce straight back.** Cushion plus fee gives a relegated tier 1 club about 2,825k in its first tier 2 season and 2,625k in its second (25% limit), about a third and then a quarter more than its new rivals.
- **Cash piles up for repeat champions.** Under any limit, a club that keeps winning receives more than it may spend, so its balance grows without bound (for example 2,375k a season at 25%). That is harmless while it is capped by the per-season limit, but it is a lever for later snowballing if the limit is ever lifted.

**Decided (N2): a per-season limit of 25% of the club's tier figure** (625k in tier 1, 525k in tier 2, 437k in tier 3, rounded down to a whole 1k). It keeps a promoted club near the level of its new tier rather than above it, keeps a champion's edge to a quarter of a budget, and still makes every payment usable. **Decided (N6): no cap on the payments or on the balance, and no reduced payments for repeat winners, for now.** The owner accepted measuring first, knowing that a repeat champion's balance grows without bound (about 2,375k a season for a repeat tier 1 champion under the 25% limit, estimate). Stage 3 measures title concentration and cash growth by tier, and the owner then revisits with the numbers.

#### 13.9.5 Persisted schemas (new; none widened)

- **Economy model** `LC_SQUAD_ECONOMY_MODEL_TIERED_V1` (section 13.5, not yet built, so this adds to its design rather than widening a format): adds `titleBonusK: 3000`, `assistingFeeK: 1500`, `cashTopUpLimitPercent` (N2), `computerClubTopUpRule: "MAXIMUM_ALLOWED"` (N3) and `wagesOwedAboveBudget: "CHARGE_CASH_THEN_HOLD"` (N5).
- **Club cash** `LC_CLUB_CASH_STATE_V1`, inside economy state V2: one balance per club (24, whole thousands, never below 0), the user's top-up setting (N4) and the cash ledger.
- **Cash ledger entry** `LC_CLUB_CASH_LEDGER_ENTRY_V1`: `sequence`, `entryId`, `seasonNumber`, `date`, `teamId`, `tierId`, `type` (`TITLE_BONUS`, `ASSISTING_FEE`, `WAGE_BUDGET_TOP_UP`, `WAGES_OWED_CHARGE`), `creditK`, `debitK`, `balanceAfterK`, `summary`, `prevEntrySha256` and `entrySha256`: a hash chain like the economy ledger's (simulation `:283` to `:338`).
- **Club budget** `LC_CLUB_BUDGET_STATE_V2` (section 13.5): adds `cashTopUpK` and `cashChargedK`, and the basis gains `TIER_WITH_CASH`.
- **Finished season** (`LC_COMPLETED_TIERED_SEASON_RECORD_V1`): each club's payments and balance at season end.

Hashing: the cash state is inside the economy state, so `economySha256` and therefore the world state V8 hash cover it; each ledger entry is chained to the one before. A loaded state rebuilds every balance from the ledger and refuses a mismatch, as the economy ledger is verified today. Export V9 carries it in `game.json` with the rest of the state; nothing new in the export layout.

**The eight-team world has no cash.** `LC_SQUAD_ECONOMY_MODEL_FICTIONAL_V1` and economy state V1 gain nothing; world state V7 never holds a cash state, and economy state V1 refuses one. The byte-identity proof in section 13.6 covers it.

#### 13.9.6 Decided: cash (9 December 2026)

The owner's words: "N1 to N6 as recommended" ([record](../decisions/OWNER_DECISIONS_2026-12-07.md), "Third answer, 9 December").

| # | Question | Decided |
| --- | --- | --- |
| N1 | How can cash be spent? | **As a wage top-up at each rollover:** cash moves into that season's wage budget; never below 0; no borrowing |
| N2 | A limit on cash spent in a season? | **Yes: 25% of the club's tier figure** (625k, 525k, 437k) |
| N3 | Do computer clubs spend their cash? | **Yes: every season, as much as the limit allows** |
| N4 | How does the user spend cash? | **A standing setting, default "as much as allowed", applied at each rollover** |
| N5 | Are wages owed above the budget paid from cash? | **Yes, as far as cash goes, then held at wages owed as before**, so a top-up cannot buy three seasons of wages for one season's cash |
| N6 | A cap on the payments or the balance, or less for repeat winners? | **Not now:** stage 3 measures title concentration and cash growth, then the owner revisits |

## Appendix A: provisional names (to be checked in stage 2)

Invented for this design and not yet run through the stage 2 name check. Any that matches a real nation, club, ground or player is replaced.

- Nations: Aldmoor, Caradine, Estravel, Halvenor, Korrisand, Lunethra, Marrowen, Quellan.
- New clubs (tiers 2 and 3): Brindle Cove, Cinder Reach, Duskwater, Fernhollow, Glasswick, Hollin Bay, Juniper Sound, Kestrel Downs, Lanternfield, Mistral Point, Pebblemoor, Quarry Heath, Saltmarsh Vale, Umberlee, Wrenfield, Yarrow Bend.
- The eight existing clubs keep their names (Aster Harbour, Copper Vale, Northlight Ridge, Westmere Isles, Ember Plains, Silver Fen, Larchwood, Moonstone Bay), as decided (Q6).
