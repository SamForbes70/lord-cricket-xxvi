# Stage 9B: whole-fixture wash-outs in three-tier careers. Build plan

Build plan for plan step 9, stage 9B, read from `main` at `1e957d7` (19 December 2026). Docs only: nothing is built, no code, schema, budget or test is changed, and no simulation, build or test was run for this page. Every `file:line` below is on `main` at `1e957d7`. Anything not checked in code is marked [Inference] or [Unverified]. Files this page calls new (for example `tiered-weather.ts`, the stage 9B tests and soak script) do not exist yet; they are what the build would add. Game rule and budget choices stay with the owner; section 9 puts them as questions, each with a recommendation.

## 1. What the owner accepted

Item 171 (`docs/decisions/OWNER_DECISIONS_2026-12-07.md:484`) accepted all eleven recommendations of [the step 9 options paper](STEP9_WEATHER_PITCH_OPTIONS.md) (section 4). For 9B that means:

- **Whole-fixture wash-outs only**: a fixture is abandoned before a ball, with no rain-shortened matches (options paper Q2 (b), `STEP9_WEATHER_PITCH_OPTIONS.md:117-120`).
- **A flat fictional 5% chance per fixture** (Q3 (a), `:122-125`), labelled fictional. No real wash-out rate is stored in the repository, and Cricsheet does not list matches abandoned without a ball [Unverified] (`:48`).
- **No result and 1 point each, out of net run rate**: the table rule that already exists.
- **An uncertain forecast band, the same for user and computer clubs**, on the red-ball pattern of a noise draw in the `PREDICTION` domain (Q4 (b), `:127-130`).
- **Three-tier careers only, with a one-way upgrade at a season opening** (Q10 (a), `:156-159`). The eight-team career, exhibitions, tournaments and limited-overs rain matches do not change.
- **Not now**: rain-shortened career matches, synthetic overcast or dew, a groundsman, season-long wear (item 171).

Stage 8C rules that bind a no-result match, both already built:

- Item 178 (`OWNER_DECISIONS_2026-12-07.md:496`): a no-result match has no result question. The conference asks only a drawn second question when one is eligible, otherwise none is held; round 1 still asks the target as its only question. The item says this rule is "in the first build, ahead of step 9B's wash-outs".
- Item 204 (`:564`), reading (1): a tie counts as no result, so there is no result question.

Stage 9A (pitch report, live wear, advice, stale texts) is merged (`e3d1c92`, pull request 329); its panels are in the lazy chunk `PitchPanels.js` ([build note](STAGE9A_PITCH_DISPLAY.md)). 9B builds its forecast into the same chunk (section 6).

## 2. Sequencing with Player Editor stage E2b

- **Today on `main`:** world state V18 (`LC_PERSISTENT_WORLD_STATE_V18_PRESS`), its match-day save, stored opening V9 and export V19 (`packages/contracts/src/tiered-press.ts:35-38`), approved as built in item 202 (`OWNER_DECISIONS_2026-12-07.md:562`).
- **E2b, building in parallel on `editor/e2b-careers`,** takes the next world state, V19. Under item 191 (`:532`) and the stage 10A format page, that one version takes a world edit set and is the head for every new three-tier career, edited or not (item 196, `:542`; `docs/pavilion/step10/STAGE10A_WORLD_EDIT_FORMAT.md` sections 3.2 to 3.4). By that page's pattern, E2b's set is world state V19 with its match-day save, stored opening V10 and export V20 [Inference: the branch was not on the remote when this page was written, so its numbers are not read from code].
- **9B takes the version after E2b's:** world state V20, match-day V20, stored opening V11, export V21. 9B extends E2b's head, so it inherits E2b's identity and lifecycle unions (`STAGE10A_WORLD_EDIT_FORMAT.md` section 3.4: "Later steps (8C press, 9B wash-outs, anything after) extend V(n) once and inherit both unions").
- **9B merges only after E2b.** Its branch starts from `main` after E2b merges. If 9B code is written earlier, it is written against E2b's branch head and brought up to date by merging `main`, never by rewriting pushed history.

### 2.1 How 9B renumbers if E2b's numbering changes

9B's numbers are relative, not fixed. At the start of the build and again before the merge, the builder:

1. Reads the chain head from code: the highest `PERSISTENT_WORLD_STATE_V<n>_VERSION`, `TIERED_STORED_OPENING_V<k>_VERSION` and `PERSISTENT_WORLD_PORTABLE_V<m>_ARCHIVE_VERSION` in `packages/contracts/src/` (today 18, 9 and 19 in `tiered-press.ts:35-38`).
2. Sets 9B's world state and match-day save to n+1, stored opening to k+1 and export to m+1, keeping the suffix (`..._WASHOUTS`). The tier completion, season progress and completed season record versions (section 4) are numbered from their own chains (today completion V2, progress V2, record V2), so they move only if another stage takes those numbers first.
3. Makes the renumbering one commit touching only the version constants, the migration's source version, the export table entry (`packages/persistence/src/tiered-portable.ts:59-71`), the schema pins (`tests/unit/contracts.test.ts`, `tests/unit/scoring-fixtures.test.ts`) and this page's table, so a reviewer can see that nothing else moved.
4. Chains the upgrade (section 5) from the head it found, not from a hard-coded V19.

Cases: if E2b lands as V19 (expected), 9B is V20 and export V21. If another stage merges between them, 9B moves up by one for each format that stage took. If E2b is abandoned or deferred past 9B, the owner decides whether 9B waits (Q11 recommends it) or takes V19 itself, in which case E2b renumbers by the same rule.

## 3. The wash-out draw and how it stays deterministic

### 3.1 Where the draw happens

The season is played day by day in `playTieredSeasonDay` (`packages/simulation/src/tiered-season.ts:225-295`). Each tier's fixtures of the day are played in schedule order (`:243-258`): either the user's match (`input.userMatch.play`) or `simulateTierFixture` (`:247`), then morale (`:248`), the condition state, the completion, the keep record and the digest. The day's press follows (`:260`).

9B adds one branch at the top of the fixture loop, before the user match or the computer fixture is chosen:

```
if (ctx.weather && tieredFixtureWashedOut(ctx.weather, fixture)) -> washOutTierFixture(...)
else -> as today (user match or simulateTierFixture)
```

`ctx.weather` is null for every season of a world state below V20, so V18 and V19 seasons run the existing code path unchanged.

A new pure module, `packages/simulation/src/tiered-weather.ts`, holds the draw, the forecast and the wash-out completion builder. Its config is `LC_TIERED_WEATHER_CONFIG_V1` in `packages/data` (rate 500 bp; the forecast table of section 6.1).

### 3.2 The draw

One draw per tier fixture, from the address-hashed random service (`packages/simulation/src/determinism.ts:36-51`, address schema `packages/contracts/src/determinism.ts:10-24`):

| Field | Value |
| --- | --- |
| `seed` | the season seed (`input.seasonSeed`, fixed at the opening; derived by `deriveTieredSeasonSeed`, `tiered-season.ts:453-455`) |
| `domain` | `WEATHER` (already in the enum; the enum is not changed) |
| `entityId` | the fixture id (unique in a season: `FIXTURE_IDS_NOT_UNIQUE`, `tiered-season.ts:305-306`) |
| `eventOrdinal` | the season number |
| `stageName` | `tier-washout` (new) |
| `drawIndex` | 0 |

The fixture is washed out when, with `SCALE = 10000n` BigInt arithmetic, `(BigInt(u) * SCALE) >> 32n < 500n`, where `u` is the 32-bit draw. That is 214,748,365 of 4,294,967,296 values, a rate of 0.0500000000 to ten places [Inference, arithmetic: ceil(500 x 2^32 / 10,000)]. No floating point is used.

The draw is versioned as `LC_TIERED_WASHOUT_DRAW_V1` and recorded in each wash-out completion, so a later rule is a new draw version, not a changed one.

### 3.3 Why no existing draw moves

- **Draws are addresses, not a stream.** `uint32` is the first four bytes of SHA-256 over the canonical address (`determinism.ts:43-49`). Nothing counts draws, so a new address cannot shift or consume any other.
- **No collision with an existing address.** The `WEATHER` domain is used today only by red-ball weather (stage `markov_segment`, `packages/simulation/src/red5-weather.ts:8`, `:54-60`) and limited-overs rain (stage `lo-rain-plan`, `packages/simulation/src/rain-match.ts:239`), both with match seeds and match ids. `PREDICTION` is used only by the red-ball forecast (stage `forecast_noise`, `red5-weather.ts:122-130`). No three-tier code draws in either domain: the career's draws are the nationality draws in `WORLD_GENERATION` (`packages/simulation/src/tiered-nationality.ts:34-35`, `:57-58`), the renewal refusals and the press draw, which hashes its own versioned tuple (`packages/simulation/src/tiered-press.ts:90-92`). A unit test lists every `stageName` literal in `packages/simulation/src` and checks the two new names appear only in `tiered-weather.ts`.
- **The frozen delivery code is not touched.** `DELIVERY_DRAW_REGISTRY` (`packages/simulation/src/generator.ts:33-46`), the generator's and probability's `SCALE = 10000n` (`generator.ts:51`, `probability.ts:28`), the exp table and the probability packs do not change, and no delivery request reads weather. A washed-out fixture creates no session, so it makes no delivery draw at all; every played fixture's session is created from its own `matchSeed` (`tiered-match.ts:179-182`), which the schedule fixes at the opening. The build checks `git diff main -- packages/simulation/src/generator.ts packages/simulation/src/probability.ts` is empty and runs `npm run vectors:check`, `npm run probability:check` and `npm run fixtures:engine`.
- **What does change, on purpose.** In a V20 season, a fixture after a wash-out plays from a different condition state (no fatigue added to the two squads that day) and different morale, so its elevens, and so its result, can differ from the same fixture in a V19 season with the same seed. Its deliveries still come from the same seed and the same frozen code. The test of section 7.1 item 5 shows that with the rate set to 0 a V20 season is the V19 season byte for byte apart from version labels.
- **The seed of later seasons.** The next season's seed hashes the finished season's result (`tiered-season.ts:453-455`; `tiered-world-state.ts:1108`). A season with wash-outs has a different result, so later seasons of a V20 career draw differently from a V19 career. That affects new and upgraded careers only.

### 3.4 What a wash-out does on the day

`washOutTierFixture` (in `tiered-weather.ts`) for one fixture:

1. **No selection, no session, no deliveries.** Neither eleven is picked; `selectTieredEleven` and `createRosterT20Session` are not called.
2. **Condition state.** An empty fatigue delta (`playerFatigueDeltaBp: {}`, allowed by `MatchConditionDeltaSchema`, `packages/contracts/src/career.ts:41-47`) is applied with `applyTieredMatchCondition` (`packages/simulation/src/tiered-career-condition.ts:80-91`). The condition state version is unchanged, the fixture is recorded once in `appliedMatchConditions`, and the season's count of 192 holds (`tiered-season.ts:304`, `:354`). Players recover that day as on any day (`advanceTieredCareerDay`, `tiered-career-condition.ts:59-77`).
3. **The completion** is a tier match completion V3 (section 4.2): the fixture's identity, `outcome: "ABANDONED_WITHOUT_A_BALL"`, the draw and config versions, and no elevens, scorecard or digest.
4. **Keep record**: `keepsArchive: false, digestWritten: false`. No archive and no digest is written.
5. **Availability**: the two clubs' available counts are noted as on a played day (`noteAvailable`, `tiered-season.ts:236`, `:251-252`), from the same unavailable set, so the soak's squad floor stays comparable [Inference: the count does not need an eleven].
6. **Morale, press, statistics**: section 5.

## 4. Persisted versions

No existing format is widened. Every new version sits beside its parent; older careers keep theirs.

### 4.1 Version table

| Format | On `main` | After E2b (planned) | 9B (new) | Content |
| --- | --- | --- | --- | --- |
| World state | V18 `LC_PERSISTENT_WORLD_STATE_V18_PRESS` (`tiered-press.ts:35`) | V19 (E2b's world edit head) | **V20** `LC_PERSISTENT_WORLD_STATE_V20_WASHOUTS` | V19's fields plus `weather: { configVersion: "LC_TIERED_WEATHER_CONFIG_V1", configSha256 }` |
| Match-day save | V18 (`tiered-press.ts:36`, `:102-112`) | V19 | **V20** `..._V20_WASHOUTS_MATCH_DAY` | V19's, with season progress V3 and the V20 opening |
| Stored opening | V9 (`tiered-press.ts:37`, `:115-122`) | V10 | **V11** `LC_TIERED_STORED_OPENING_V11` | A V20 opening as stored, as V9 holds V18 |
| Export | V19 (`tiered-press.ts:38`, `:125-128`) | V20 | **V21** `LC_PERSISTENT_WORLD_PORTABLE_V21_WORLD_V20` | V20's layout with `stateVersion` the V20 pair |
| Tier match completion | V1, V2 (`packages/contracts/src/tiered-world.ts:26-28`, `:319-334`) | unchanged [Inference] | **V3** `LC_T20_TIER_MATCH_COMPLETION_V3` | A wash-out only (section 4.2) |
| Season progress | V2 (`packages/contracts/src/tiered-match-day.ts:46`, `:123-129`) | unchanged [Inference] | **V3** `LC_TIERED_SEASON_PROGRESS_V3` | V2's fields; tier completions V1, V2 or V3; the keep record rule of section 3.4 |
| Completed season record | V2 and its row scope (`packages/contracts/src/tiered-world-state.ts:42-43`, `:135-149`) | unchanged [Inference] | **V3** `LC_COMPLETED_TIERED_SEASON_RECORD_V3`, row scope `COMPLETED_TIERED_SEASON_RECORD_V3` | V2's fields; tier records whose 56 completions may include V3 |
| Season state | V2 (`tiered-world.ts:36`, `:390-392`) | unchanged | **V3 only if needed** | [Inference] A world state holds its season at the opening with no completions (`tiered-world-state.ts:1883`), so a season state V3 is needed only if the build finds a persisted path that holds a season state with completions. The build checks and records the answer |
| Season result (hashed, seeds the next season) | `LC_STEP5_TIERED_SEASON_RESULT_V1` (`tiered-season.ts:40`) | unchanged | **V2 label** for V20 seasons | So the byte-pinned V18 and V19 results (`tests/unit/tiered-season-run.test.ts`) cannot move |
| Weather config | none | none | **`LC_TIERED_WEATHER_CONFIG_V1`** (`packages/data`) | Rate 500 bp, forecast table (section 6.1), draw and forecast versions |

Unchanged in 9B: morale state V3 and rules V3, press record V1 and the press draw and officer versions (`tiered-press.ts:28-34`; but see Q7), the condition delta and condition state, the match digest, every archive format, the scouting, auction, renewal and economy states, the season history index, the career projection's row shapes (they already count no results), and every eight-team, exhibition and tournament format.

### 4.2 Tier match completion V3 (a wash-out)

A strict object, not an extension of the season match completion (whose scorecard must hold exactly two innings, `packages/contracts/src/t20-match.ts:36-38`):

| Field | Value |
| --- | --- |
| `completionVersion` | `LC_T20_TIER_MATCH_COMPLETION_V3` |
| `seasonId`, `scheduleSha256`, `fixtureId`, `matchId`, `fixtureOrdinal`, `roundNumber`, `matchDayDate`, `homeTeamId`, `awayTeamId`, `tierId`, `groundId` | As the fixture |
| `outcome` | `"ABANDONED_WITHOUT_A_BALL"` |
| `drawVersion`, `weatherConfigVersion` | `LC_TIERED_WASHOUT_DRAW_V1`, `LC_TIERED_WEATHER_CONFIG_V1` |
| `careerStateSha256Before`, `careerStateSha256After` | The condition state around the empty delta |
| `sourceCompletionSha256` | Hash of the above, as V1 and V2 seal theirs (`tiered-match.ts:193-205`) |

Played fixtures in a V20 career stay V1 (computer) or V2 (user), byte for byte. Only the stage 9B containers (progress V3, record V3 and any season state V3) accept V3.

### 4.3 Save size

[Inference] A V3 completion is about 600 bytes, against a played completion with two elevens and a scorecard of a few kilobytes, plus a digest or (in the user's tier) a ball-by-ball archive. About 8.4 wash-outs a season (section 8) make a V20 career slightly smaller than a V19 one. The weather field adds about 100 bytes to each state copy. The 21-season import is still re-measured (item 83, `OWNER_DECISIONS_2026-12-07.md:290`).

## 5. The one-way upgrade

### 5.1 What it does

`migrateTieredWorldStateV19ToV20` (working name), following the V17 to V18 pattern (`packages/simulation/src/tiered-world-state.ts:1880-1888`):

- Accepts only a season opening: `revision === 0`, no international completions and no tier completions in the current season (the `MIGRATION_NOT_AT_SEASON_OPENING` check, `:1883`). A match-day save is refused, as the runtime's `upgrade` helper already refuses one (`apps/web/src/tiered/tiered-runtime.ts:485-487`). So no career with a pending user match can be upgraded.
- Copies every field unchanged, revision included, and adds the weather field. The V19 state is read, never changed; the same V19 state gives the same V20 state. There is no way back.
- Is offered on the career screen as `addWeather`, beside `addPress` (`tiered-runtime.ts:937-938`). Older careers chain through the existing upgrades first: V14 to V15, V15 or V16 to V17, V17 to V18 (`tiered-world-state.ts:1797`, `:1862`, `:1880`), then V18 to V19 by E2b's label-only step (`STAGE10A_WORLD_EDIT_FORMAT.md` section 3.4, second bullet), then V19 to V20. Whether the chain runs as one action or one step at a time follows E2b's choice for its label step [Inference].

### 5.2 Fixtures already played

- **Finished seasons are never rewritten.** Their completed season record rows (V1 or V2) keep their scope and hash (`packages/persistence/src/tiered-world.ts:412-415`); they had no wash-outs and keep every result, table, statistic and archive.
- **The season being upgraded has no played fixture** (the opening check), so nothing played is re-drawn. Its wash-outs are drawn from that season's seed, which was fixed at the opening, exactly as a new V20 career's season with that seed would draw them [Inference].
- **A career saved mid-season** is offered the upgrade at its next opening only.
- **The career projection** (team history rows, career player statistics) carries on; the rows already have no-result counts, so a wash-out adds to `noResults` and `points` like any no result (`tiered-world-state.ts:466-484`).

### 5.3 New careers

Every new three-tier career starts on V20 (with E2b's identity and lifecycle unions), edited or not, as item 196 does for V19. The eight-team career stays as it is.

## 6. Effects, and how each handles a no-result

A wash-out is the first three-tier no result with no innings. Today a no result can come only from a played match, and a tie is read as no result by the press (item 204 (1)). Each reader below is checked against a V3 completion. The rule throughout: **a wash-out is a fixture with a result (no result) and no cricket.**

### 6.1 Points tables, net run rate and tie-breaks

- **The rule already exists.** `LC_T20_LEAGUE_01` copied into each tier: win 2, tie 1, no result 1, loss 0; no rain-adjusted net run rate; no playoffs (`packages/data/src/tiered-competition.ts:32-43`). Ordering: points, wins, net run rate as exact fractions, head-to-head points within a level group, team id (`packages/simulation/src/tiered-tables.ts:9-14`, `:86-104`).
- **Change.** `appliedMatchFromResult` (`tiered-tables.ts:26-43`) needs a scorecard with both innings and asserts `INNINGS_MISSING` otherwise (`:27-29`). A V3 completion becomes an `AppliedSeasonMatch` (schema unchanged, `packages/contracts/src/season-projections.ts:26-43`) with `resultKind: "NO_RESULT"`, `winnerTeamId: null`, 1 point each, `nrrEligible: false` and zero runs and balls. `rankLeagueTable` then counts it as played and a no result (`tiered-tables.ts:68-71`) and leaves it out of net run rate (`:72-75`).
- **Head-to-head.** A wash-out between two level clubs gives each 1 head-to-head point, from the applied points (`:94-97`), as any no result does.
- **Net run rate of a club with only wash-outs so far** has no denominator and sorts as 0 (`:45-46`), as today for a club with no eligible match.
- **The projections copy.** `seasonTableAfter` in `packages/projections/src/season.ts` is the copy the tests compare with (`tiered-tables.ts:10-12`); it takes the same branch, and the agreement test runs on a season with wash-outs.
- **The page.** `resultText` (`apps/web/src/tiered/tiered-views.ts:146-158`) reads a scorecard; a V3 completion gets its own line: "Home v Away: abandoned without a ball (rain). No result, 1 point each." The tables already show an NR column (`tiered-views.ts:20`, `:170`).

### 6.2 Finals and promotion

- **There are no finals.** `playoffs: false` and `TWO_UP_TWO_DOWN_NO_PLAYOFF` (`tiered-competition.ts:39`, `:49`). Promotion, relegation and the tier 1 champion come from the final tables (`seasonEnd`, `tiered-season.ts:307-308`), so a wash-out reaches them only through points, wins and net run rate as above.
- **Money that follows the table**: the tier winner's 3,000k and the 1,500k to each promoted or relegated club (`packages/simulation/src/tiered-economy.ts:135`) follow the final table unchanged.
- **The soak measures** how often a movement place or the title is decided by a margin of 1 point or less, V20 against V19 (section 8).

### 6.3 Player statistics and records

- **Players**: a wash-out adds no match, innings or figure to anyone. `playerStatistics` (`tiered-tables.ts:123-138`), `tierSeasonPlayers` (`tiered-world-state.ts:152-181`) and `applyCareerPlayers` (`:414-464`) skip V3 completions (they have no elevens and no innings). So a player's matches count only matches with a ball bowled (Q4).
- **Clubs**: `applyTeamHistory` (`:466-484`) counts the wash-out as played and a no result with 1 point, as the tables do, and adds nothing to runs or balls.
- **Leaders and records**: `seasonLeaders` and `careerLeaders` (`:183-200`, `:488-495`) read the player rows only, so nothing changes. [Inference, from a search of `apps/web/src/tiered`, `packages/simulation/src/tiered*.ts` and `packages/persistence/src/tiered-*.ts`] The three-tier career has no awards, stories or season review of its own; the eight-team versions in `packages/projections/src/awards.ts` and `season-review.ts` are not used by it.
- **Scouting insight**: `matchesSeenInSeason` (`packages/simulation/src/tiered-scouting.ts:217-226`) counts players in each eleven; a wash-out has none, so nobody is seen. That feeds the 8B trait insight (`packages/simulation/src/tiered-traits.ts:200-201`), which therefore grows a little more slowly in a wet season. That is the natural reading; no rule changes.
- **Replays**: a V3 completion has no archive, so the replay viewer offers nothing for it.

### 6.4 Morale, 8B traits and 8C press

**Morale (8A).** The tracker's `club` step (`packages/simulation/src/tiered-morale.ts:378-400`) gives each squad member the club result, a picked, dropped or not-picked change and a drift towards neutral. For a wash-out 9B **skips the step entirely**: no result change, no selection change, no drift, no "played" or "together" count (Q5). The replay helper that rebuilds morale from a save (`applyTieredSeasonMatches`, `tiered-morale.ts:805-827`, through `replayTieredSeasonMorale`, `tiered-season.ts:389-399`) skips V3 completions the same way, so play and replay agree.

**Traits (8B).** Traits act through morale's hooks (scaling and drift) and the captain rule; with no morale step there is nothing for them to act on. Trait insight: see 6.3. No trait rule changes.

**Press (8C).** The day's conferences run after the day's club matches (`tiered-season.ts:259-260`). For a wash-out:

- **Slot 1, the result question**: `tieredPressResultOf` (`tiered-press.ts:96-98`) gives `"N"` for any non-win, so there is no result question (`:179`). This is item 178 applied unchanged.
- **Slot 2**: drawn from the eligible pool as item 178 says. Round 1 still asks the season target as its only question (`:182-184`). After a wash-out: TARGET (run-in) as usual; STAR and MISFIRE cannot arise (they read the match's own figures, `:202-211`, and MISFIRE needs a loss); CAPTAIN, SLUMP and FORM read the club's recent matches (`:187-200`). If none is eligible, no conference is held (`:216`).
- **Recent matches and streaks.** Today `formOf` counts picks and figures over the club's last tier matches (`:104-117`, `:194`) and the losing streak stops at any non-loss (`:191-192`). Recommended (Q6): a wash-out is left out of the form span and does not break or extend a losing streak, because no cricket was played; it still shows as "N" in the conference's last results.
- **The slump promise** (item 180, `OWNER_DECISIONS_2026-12-07.md:498`): judged by the eleven of the managed club's next tier match (`tiered-press.ts:374-386`). A wash-out has no eleven. Recommended (Q6): the promise counts as excused (`promisesExcused`), with no morale change, and does not carry to a later match.
- **Computer clubs** hold their conferences by the same rules (item 173, Q6), so the same handling applies to them.

### 6.5 The economy and gate money

**There is no gate money.** The three-tier economy has no per-match income: at each rollover it pays prize and movement money, sets budgets and charges wages (`tiered-economy.ts:128-145`). So a wash-out costs no club money directly, and 9B makes no economy change (Q8). Wages are seasonal, not per match. [Inference] If the owner later wants gate money, it is a new economy rule and its own stage, with wash-outs as one input.

### 6.6 Match-day saves and the user's own fixture

- **Progress V3** holds wash-outs among the tier completions. The resume check (`checkResumeCursor`, `tiered-season.ts:330-357`) gains one rule: each due fixture is a V3 completion exactly when its draw says wash-out (`RESUME_WASHOUT_MISMATCH`), and the digest rule (`:355-356`) excludes wash-outs, which have neither archive nor digest. The match count (`:354`) holds because each wash-out applies one condition entry.
- **The user's fixture is never offered as playable and then lost.** The draw is fixed at the opening, but the page must not learn it early (section 6.7 of this page; Q10). So:
  - `tieredUserMatchFixtureId` (`tiered-world-state.ts:1461-1465`) and `prepareTieredUserMatch` (`:1476-1515`) behave the same for a washed-out fixture as for a dry one: the Home screen offers the same "Play match" and XI picker either way.
  - When the user starts the match (`prepareMatch`, `tiered-runtime.ts:796`), the worker checks the draw first. For a wash-out it creates no match session: it plays the day as `advance` does (`:762-795`) and returns the view with the abandonment, so no match screen opens and no session is saved.
  - `playUserTierFixture` (`packages/simulation/src/tiered-match.ts:215-270`) refuses a washed-out fixture (`USER_MATCH_WASHED_OUT`), so a forged or stale session cannot be applied over a wash-out.
  - A pending user match cannot meet a wash-out: a session exists only for a dry fixture, and the upgrade runs only at an opening (5.1).
- **The kept archive rule** (`keepsTierFixtureArchive`, `tiered-match.ts:354-356`) is not consulted for a wash-out.

### 6.7 Exports

- **Export V21** (`LC_PERSISTENT_WORLD_PORTABLE_V21_WORLD_V20`) is V20's layout (E2b's, with its world edit set entry) with `stateVersion` the V20 pair, added to the export table (`packages/persistence/src/tiered-portable.ts:59-71`). `completed-seasons.ndjson.gz` carries record V3 rows; `match-digests` and `match-events` simply have no entry for wash-outs.
- **Import checks** re-derive each season's draws from its seed and refuse a record or match-day save where a wash-out is missing, added or moved (`IMPORT_WASHOUT_MISMATCH`), on top of the existing hash checks.
- **Older exports** (V9 to V20) import as today and are never rewritten. An older build refuses V21, world state V20, progress V3, record V3 and completion V3 as it refuses every newer literal.
- **Byte stability**: the same save and the same `exportedAt` give the same bytes (`tiered-portable.ts:74-79`).

## 7. The forecast band UI

### 7.1 The band

The forecast is derived, never saved, and computed only in the worker. For each tier fixture: the wash-out draw `u` (section 3.2) gives `wet`; a second, independent draw in the `PREDICTION` domain (same seed, entity and ordinal, `stageName: "tier-washout-forecast"`) gives `v = (BigInt(n) * SCALE) >> 32n` in 0 to 9,999. The band is read from cumulative basis points conditioned on `wet` (config `LC_TIERED_WEATHER_CONFIG_V1`; numbers proposed for the owner, Q2):

| Band | Chance of the band if the fixture will be washed out | Chance if it will not | Share of fixtures [Inference] | Chance of a wash-out given the band [Inference] |
| --- | --- | --- | --- | --- |
| FAIR | 1,000 bp | 7,500 bp | 71.75% | 0.70% |
| UNSETTLED | 3,000 bp | 2,000 bp | 20.50% | 7.32% |
| WET | 6,000 bp | 500 bp | 7.75% | 38.71% |

[Inference, arithmetic] With a 5% rate: FAIR 0.05 x 0.10 + 0.95 x 0.75 = 0.7175 and 0.005 / 0.7175 = 0.70%; UNSETTLED 0.015 + 0.19 = 0.205 and 7.32%; WET 0.03 + 0.0475 = 0.0775 and 38.71%. Every band can come with either outcome, so no band ever reveals the draw; the overall rate stays 5% because the band never changes `wet`.

The page shows the band's words and its rounded chance, for example "Unsettled: about a 7% chance of no play", with a fixed help line: "Wash-outs are fictional: each fixture has a 5% chance. The forecast is a guide, not a promise." The chances shown are computed from the config by a test, not typed.

### 7.2 Where it shows

- **Home, next fixture**: one line in the 9A pitch report (`NextPitch`, `apps/web/src/match/PitchPanels.tsx:23`), so it loads with the existing lazy chunk.
- **Fixtures list**: a band beside each fixture of the next match day in the managed club's tier (Q3). Nothing further ahead.
- **After the day**: the forecast is replaced by the result line of 6.1.
- **Accessibility**: words and a text chance, never colour or an icon alone (the 9A panels' pattern).

### 7.3 The same information for user and computer clubs

- The band is a pure function of the season seed and the fixture id, the same for everyone. The view carries only `{ fixtureId, band }` for the fixtures above, built by the worker beside `tieredPitchView` (`apps/web/src/tiered/tiered-runtime.ts:447`), never the draw, the seed or `wet`. The step 7B leak test pattern (as in `tests/unit/stage9a-ground-report.test.ts`) checks the view's keys and that its JSON holds no seed or draw.
- In 9B no computer rule reads the forecast or the weather: selection, the toss and the press officer are unchanged, and nothing is added to the public-observation DTOs in `packages/ai/src/`. If 9C later lets computer clubs plan by the weather, they read this same band through the public observation, never the draw.
- The user's Home screen before the fixture differs between a washed-out and a dry fixture only in the band (6.6).

### 7.4 Bundle

[Inference] The draw, completion and table branches add 3 to 6 KB raw to `tiered-career.worker.js`; the forecast line about 0.5 to 1 KB to `PitchPanels.js`; the result line a few hundred bytes to `TieredCareerApp.js`. Under item 201 (`OWNER_DECISIONS_2026-12-07.md:558`) the measured raise is its own commit touching only `docs/BUNDLE_BUDGETS.json`, after merging `main`, for the owner's approval. Budgets must pass without `--update`.

## 8. Test plan and soak plan

### 8.1 Unit tests (new file `tests/unit/stage9b-washouts.test.ts` unless stated)

1. **Rate**: over 100,000 synthetic fixture ids, the wash-out share is within 0.05 ± 0.0021 (three binomial standard deviations, [Inference] sqrt(0.05 x 0.95 / 100,000) = 0.00069). The threshold count (214,748,365) is checked exactly in BigInt.
2. **Determinism**: the same seed, season and fixture give the same answer; the same season played twice, and played to a match day, saved, resumed and finished, gives the same wash-outs and the same hashes.
3. **Frozen code untouched**: `DELIVERY_DRAW_REGISTRY` is deep-equal to a pinned copy; `generator.ts` and `probability.ts` show no diff; `npm run vectors:check`, `npm run probability:check`, `npm run fixtures:engine` pass. The stage name test of 3.3.
4. **Older versions pinned**: `tests/unit/tiered-season-run.test.ts` unchanged and passing; a V18 and a V19 season give the same bytes as on `main`.
5. **Rate zero**: with a test-only config of 0 bp, a V20 season equals the V19 season from the same opening apart from version labels.
6. **Tables**: a wash-out gives played +1, no result +1, 1 point each, no net run rate; head-to-head; `rankLeagueTable` agrees with the projections copy on a season with wash-outs.
7. **Condition**: the empty delta; 192 condition entries; no fatigue added that day.
8. **Morale and press** (also in `tests/unit/tiered-press.test.ts`): no morale step for a wash-out; no result question; round 1 target only; STAR and MISFIRE never after a wash-out; the form span and streak rules of Q6; the promise excused; computer clubs' conferences likewise.
9. **Statistics**: player matches unchanged by a wash-out; team history counts it; scouting matches seen unchanged.
10. **User fixture**: `prepareMatch` on a washed-out fixture plays the day, saves no session and returns the abandonment; `playUserTierFixture` refuses it; the Home view before the day is identical for wet and dry fixtures apart from the band.
11. **Upgrade**: V19 to V20 at an opening only; a match-day save refused; the same input twice gives the same bytes; the chain from V14, V15 or V16, V17 and V18; finished season record rows unchanged by hash.
12. **Export and import**: V21 round trip byte-stable; a forged, removed or moved wash-out refused; V9 to V20 exports still import.
13. **Forecast**: band shares and conditional chances over 100,000 fixtures near section 7.1's; every band seen with both outcomes; the view holds no seed or draw; the displayed chances match the config.
14. **Schemas**: `npm run schemas:check`; the pinned schema counts in `tests/unit/contracts.test.ts` and `tests/unit/scoring-fixtures.test.ts` updated for the new schemas.
15. **CI shard weights**: any long new test weighted in `scripts/ci-unit-weights.json` (`tests/unit/ci-pr-gate.test.ts`), as 9A did.

### 8.2 Browser tests

One new Chromium spec, `tests/ui/stage9b-washouts.spec.ts`: a career with a seed chosen (by a small script, recorded in the spec) so that the managed club's first or second fixture is washed out: the forecast line shows; "Play match" on that fixture shows the abandonment and opens no match screen; the table shows NR and 1 point; export and import keep it. Firefox and the Windows legs run it in `verify.yml`. No skipped test.

### 8.3 Checks before merge

`NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b`, `npx tsc -p tsconfig.tools.json --noEmit`, `npm run lint`, the targeted unit files, the one spec locally, `npm run build` and the budget check; `pr-gate` on the pull request; the full suite on the branch (`gh workflow run verify.yml --ref <branch>`), because 9B changes the game, persisted data and the user interface (`docs/AI_CONTINUATION.md:221`).

### 8.4 Soak plan

Following items 165 and 203 (`OWNER_DECISIONS_2026-12-07.md:463`, `:563`): a script `scripts/step9/stage9b-washout-soak.ts` on the pattern of `scripts/step8/stage8c-press-soak.ts`.

- **Runs**: six seeds of 20 seasons, V20 against V19 from the same base seeds (paired), managed club `team-12` as in 8C; the upgrade at season 3 on one seed; one career taken from V17 through 8C, E2b's label step and 9B at one opening; one name layer career; one edited career from E2b if E2b's soak tooling allows [Inference].
- **Every season**: export, import and reload; the reload's world state hash equal to the played one.
- **Reported, not tuned**: wash-outs a season (expected about 8.4 of 168 [Inference]) by tier and by club over 20 seasons (expected 14 a club, standard deviation about 3.6 [Inference, sqrt(280 x 0.05 x 0.95)]; any club outside a 99.9% binomial band flagged); the managed club's wash-outs; forecast band counts and wash-outs per band; titles and movement places decided by 1 point or less, V20 against V19; item 153's figures and team-05's title share (items 153, 176); refusals and season-end mean morale against V19; press topic counts, one-question and no-conference counts, promises excused; the smallest squad available; save bytes a season; season time.
- **The 21-season browser import** within 768 MiB: make the V21 input (a `stage9b-upgrade-export.ts` on the pattern of `scripts/step8/stage8c-upgrade-export.ts`) and measure it with `scripts/step5/tiered-proof-browser-import.ts` (item 83).
- **Time** [Inference]: the 8C build measured 4 to 5 minutes a V18 season in a container (`docs/pavilion/step8/STAGE8C_PRESS.md:97`), so 240 paired seasons is about 16 to 20 hours of one process. It runs one process at a time; what does not finish is recorded as NOT RUN with the command to finish it.
- **Merge rule**: by item 168's precedent (`:476`), 9B merges after the soak has finished and been checked, unless the owner chooses "merge, then full soak" as for 8C (item 203). Q12.

## 9. Owner questions

**Q1. Do internationals wash out too?**
- (a) Tier fixtures only. **(Recommended)** Item 171 speaks of fixtures in three-tier careers; internationals are computer-run and their nations table is for display only (`tiered-tables.ts:111-117`). Trade-off: international windows are always dry.
- (b) Internationals too, at the same rate. Trade-off: a second completion version (international V2), and call-up and morale rules to check for a match with no players.

**Q2. The forecast's reliability.**
- (a) The table of section 7.1: FAIR about 0.7%, UNSETTLED about 7%, WET about 39% chance of a wash-out. **(Recommended)** Every band is uncertain, and a WET forecast is worth noticing. Trade-off: fictional numbers with nothing real behind them.
- (b) A weaker forecast (for example WET about 15%). Trade-off: the band barely helps.
- (c) A stronger one (WET over 60%). Trade-off: close to revealing the draw.

**Q3. How far ahead and where is it shown?**
- (a) The managed club's next fixture on Home and every fixture of the next match day in its tier on the fixtures list. **(Recommended)** Enough to plan rest and selection, with little to show. Trade-off: no long-range view.
- (b) The next fixture only. Trade-off: less information.
- (c) The whole next round of all three tiers. Trade-off: more on screen for little use.

**Q4. Does a wash-out count as a match for players?**
- (a) No: players' matches, innings and figures count only matches with a ball bowled; clubs count it as played with a no result. **(Recommended)** Nobody took the field; the tables already count it for clubs. Trade-off: a player's matches and the club's played column differ.
- (b) Yes, as an appearance for the named elevens. Trade-off: needs elevens picked for a match never played, and it raises "picked" counts the press and morale read.

**Q5. Morale on a wash-out day.**
- (a) No morale step at all: no result, selection, drift or played count. **(Recommended)** No cricket, nothing to feel; simple to test. Trade-off: a wet season drifts a little less towards neutral.
- (b) Drift only. Trade-off: a morale change with no event to explain it on the player page.

**Q6. Press after a wash-out (items 178 and 180 applied).**
- (a) Item 178 unchanged (no result question; a drawn second question if eligible, else none); wash-outs left out of the form span and of losing streaks; a slump promise whose next match is washed out counts as excused. **(Recommended)** Questions follow cricket actually played; no promise crosses a match or a season. Trade-off: three small rule cases to test.
- (b) Item 178 unchanged, with wash-outs counting in the form span and ending a streak, as a tie does today. Trade-off: a wash-out can end a losing run without a win, and shrinks the slump evidence.
- (c) No conference after a wash-out at all. Trade-off: departs from item 178, which was built ahead of 9B for this case.

**Q7. New morale or press rule identifiers for the wash-out cases?**
- (a) None: world state V20 and completion V3 are the version boundary; morale rules V3 and press V1 keep their names, and every V18 and V19 path is pinned byte for byte by tests. **(Recommended)** The new cases arise only in a V20 career. Trade-off: rules V3 read slightly more widely in a V20 career than the name alone says.
- (b) Morale rules V4 and a press officer V2 for V20 careers. Trade-off: two more versions, a larger upgrade and more schema pins, with no behaviour difference outside wash-outs.

**Q8. Gate money?**
- (a) None in 9B: the economy has no per-match income today, so a wash-out costs nothing directly. **(Recommended)** No new economy rule. Trade-off: a wet season costs a club only points.
- (b) Add gate money with a loss on a wash-out. Trade-off: a new economy feature and version, with balance to measure; better as its own stage.

**Q9. Which careers are upgraded?**
- (a) Every earlier three-tier career, through the existing chain, at a season opening, one way. **(Recommended)** As 8A to 8C did. Trade-off: the chain grows by one step.
- (b) New careers only. Trade-off: existing careers never get weather.

**Q10. When does the user learn of a wash-out at their own fixture?**
- (a) Only when they press "Play match" or play the day; before that the screen is the same for wet and dry fixtures apart from the band. **(Recommended)** The forecast stays a forecast. Trade-off: a user may pick an XI for a match that does not happen.
- (b) At the start of the match day, before the XI picker. Trade-off: the day's outcome shows before anything is played, and the computer clubs have no matching moment.

**Q11. Sequencing with E2b.**
- (a) 9B merges after E2b and takes the next numbers by section 2.1, renumbering in one commit if E2b's change. **(Recommended)** One chain, as items 191 and 196 set it. Trade-off: 9B waits for E2b.
- (b) Whichever is ready first takes V19 and the other renumbers. Trade-off: E2b's design and pins would move.

**Q12. Soak before merge.**
- (a) Six seeds of 20 seasons paired V20 against V19, plus the upgrade, chain and name layer runs, finished and checked before merge (as item 168). **(Recommended)** Wash-outs touch the tables, morale and press of every season. Trade-off: about a day of machine time before merging.
- (b) Merge, then the full soak (as item 203). Trade-off: a balance problem would be found after merge.

**Q13. Record the config in the world state?**
- (a) Yes: `weather.configVersion` and its hash in V20, so a later rate or forecast change is a new config version under a new world state, never a changed one. **(Recommended)** Trade-off: about 100 bytes a state.
- (b) No: the rate is implied by the world state version. Trade-off: any later change needs a new world state anyway, with nothing in the save to say which rule it played.

## 10. Build order

1. Contracts: completion V3, progress V3, record V3 (and season state V3 if 4.1 finds it needed), world state V20 and its match-day save, stored opening V11, export V21, the weather config. Schemas regenerated; pins updated.
2. `tiered-weather.ts` (draw, forecast, wash-out completion) with tests 1 to 3 and 13.
3. The season loop branch, tables, statistics, morale and press cases (tests 4 to 9).
4. World state migration, persistence rows, export and import (tests 11 and 12).
5. Worker and page: forecast line, fixtures list band, result line, `prepareMatch` branch (test 10, the Chromium spec).
6. Bundle measurement and the budget-only commit; `verify.yml` on the branch; the soak and the 21-season import; a build note `STAGE9B_WASHOUTS.md` with PASS, FAIL, BLOCKED or NOT RUN for each.

## 11. Evidence for this page

| Check | Command | Result |
| --- | --- | --- |
| Line references read on `1e957d7` | `git show 1e957d7:<file>` and `sed -n` in the worktree | Read by hand |
| No en or em dashes | `python3` scan of this file for U+2013 and U+2014 | PASS before commit |
| Build, tests, soak | none: docs only | NOT RUN |
| Holdout | not read | |
