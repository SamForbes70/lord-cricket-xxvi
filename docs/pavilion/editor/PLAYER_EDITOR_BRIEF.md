# Player Editor: the owner's brief and the reviewer's assessment

Status: on the build list (item 166 of the [7 December decisions record](../../decisions/OWNER_DECISIONS_2026-12-07.md)). Not scheduled. Nothing here is approved for building until the owner answers the open questions at the end, in the same way as every other stage: rule numbers and choices go to the owner before code is written.

The owner asked on 17 December for "an editor" to be added to the game, in their words "only add it into your build list, doesn't need to be the next thing you do, but must be part of the game". Their brief is recorded in part 1 so the record does not depend on the conversation. Part 2 is the reviewing session's assessment against the code on main at 95ee75b.

## Part 1: the owner's brief (condensed, nothing dropped)

**Objective.** A Player Editor in the existing game that lets a player change any cricketer's identity, abilities, characteristics and playing style: to recreate real cricketers, update abilities from form, create fictional players and build custom squads, without harming the core management and simulation game.

**Assess the code first.** Inspect the architecture, player data, engine and saves; list every player attribute, hidden and calculated; reuse existing parts; map which attributes drive which outcomes; keep existing saves working; no needless architecture changes or duplication.

**Attribute catalogue (to be reconciled with the existing model, extended where appropriate).**

- Identity: first name, surname, display name, nickname, date of birth, nationality, height, weight, domestic team, international team, photograph or avatar, shirt number, primary role, secondary role.
- Batting: overall batting, aggression, defensive technique, attacking technique, timing, shot selection, footwork, power hitting, strike rotation, concentration, temperament, running between wickets, against pace, spin, swing, seam, short-pitched bowling and yorkers, under pressure, batting hand, preferred position, opener classification, preferred tempo, Test, one-day and T20 ability.
- Bowling: overall bowling, style, arm, speed, accuracy, control, consistency, swing, seam movement, spin, turn, bounce, flight, drift, variation, economy, wicket-taking, yorker, bouncer, slower ball, new ball, death bowling, reverse swing, aggression, stamina, format-specific ability. Classifications: fast, fast-medium, medium-fast, medium, off-spin, leg-spin, left-arm orthodox, left-arm wrist spin.
- Fielding and keeping: overall fielding, catching, slip catching, close-in, ground fielding, throwing accuracy, throwing power, reflexes, agility, keeping, stumping, keeping to pace, keeping to spin, preferred positions.
- Mental and personality: aggression, determination, discipline, confidence, composure, decision-making, cricket intelligence, adaptability, leadership, professionalism, consistency, teamwork, resilience, competitiveness, high-pressure performance.
- Physical: fitness, stamina, speed, strength, agility, endurance, injury susceptibility, recovery rate, fatigue resistance.
- Development: current ability, potential, learning rate, trajectory, experience, expected peak age, decline rate, training responsiveness, career longevity.

**Classifications** (should influence selection, tactical advice, computer opponents and the simulation): specialist opener, top order, middle order, lower order, finisher, nightwatchman, batting all-rounder, bowling all-rounder, wicketkeeper-batter, specialist keeper, strike bowler, new-ball bowler, defensive bowler, death bowler, specialist spinner, tailender.

**Interface.** Reached from the main menu, player profiles and squad screens, with a pencil icon beside editable names and sections. Searchable player list; filters by country, team, age, ability and role; attribute tabs; number inputs and sliders; descriptions and help; radar charts; original against modified comparison; live recalculation of derived ratings; undo and redo; save, cancel and reset; clear marks on modified players; consistent with the game's look on every supported screen size.

**Rating scale.** Use the existing scale if there is one. Otherwise 0 to 100: 0 to 19 extremely limited; 20 to 39 below professional; 40 to 54 domestic development; 55 to 69 established domestic; 70 to 79 international; 80 to 89 elite international; 90 to 95 world class; 96 to 100 generational. Exact numbers, not bands. Overall ratings are derived from attributes, not edited, unless an unrestricted mode is switched on.

**Creating and managing players.** Create, clone, modify and create fictional players; assign and transfer between squads; retired or historical players where supported; bulk edit; restore originals; several custom databases; historical eras and fantasy databases. New players get unique, permanent identifiers independent of name and team.

**Import and export.** CSV and JSON, both name-only correction files and full attribute databases, with downloadable templates. Validation, preview, duplicate detection, range checks, missing-field handling, conflict resolution, matching on stable identifiers, all-or-nothing apply with rollback, schema versions, backup of affected data. Sharing databases needs no source changes. No bundled unauthorised likenesses, proprietary datasets or third-party property.

**Modes.** Realism (changes within realistic limits), Unrestricted (anything, including very strong fictional players), Name Correction (identity only, abilities untouched). The active mode is always shown.

**Simulation (critical).** No cosmetic attributes: each one either drives a simulation, selection, development or tactical mechanism, or is labelled descriptive. Examples: aggression raises attacking shots and dismissal risk; defensive technique raises survival; accuracy steadies deliveries; death bowling matters in the closing overs; low stamina brings fatigue; composure matters under pressure; opening ability matters against the new ball; leadership feeds captaincy. No double counting. Keep uncertainty: a 95 usually beats a 65, not always. Account for opposition, pitch, weather, format, fatigue, tactics and match situation.

**Balance and integrity.** Separate original and custom databases; editor access in a career optional; optional lock during active competitions; custom careers clearly marked; validation and defaults; no save corruption; historical statistics kept; calculated attributes and development handled. Name changes never break records, team links or statistics. No unfair advantage in any competitive mode or leaderboard.

**Persistence.** Survives restarts. Original records, custom overrides, database versions, change history, created and modified times, restore one player, selected attributes or a whole database, backup and recovery. A non-destructive override design is preferred.

**Tests.** Every attribute edit, creation and cloning, name changes keeping identifiers, valid and invalid imports, duplicates, save and restore, old saves, boundaries, simulation effect, computer selection, history integrity, large databases, gameplay regression. Seeded, repeatable simulation comparisons that test distributions, not set results.

**Done when** every appropriate attribute is editable; players can be created, customised, cloned and restored; names are editable in the interface; correction files and full databases import and export; changes persist; edited attributes change the simulation; old saves work; selection and tactics are intact; the interface fits the game; all tests pass.

**Design recommendation from the owner.** The data and the engine should be driven by individual attributes, not one overall rating. The owner's illustration (Defence, Aggression, Technique, Power, Playing spin, Concentration): The Wall 95/35/92/45/88/94, The Destroyer 45/98/65/98/72/60, The Technician 85/75/97/70/94/87. They should play very differently even with equal overall ratings, so the best pick depends on conditions, opposition, format and situation. The owner noted the catalogue, scale and modes are proposals to be reconciled with the existing code.

## Part 2: assessment against main (95ee75b)

What already exists, checked in the code:

- **The engine is already attribute-driven, per format.** `FormatSkillsSchema` in `packages/contracts/src/core.ts` holds 15 ratings for each format: defence, timing, power, rotation, vsPace, vsSpin, control, movement, variation, stamina, catching, groundFielding, throwing, keeping, plus the `PlayerSchema` fields batHand, bowlHand, bowlingStyle, role, variations and eight shot-sector weights. The owner's design recommendation is the current design; the editor should expose these rather than add an overall rating.
- **A World Editor exists** (`apps/web/src/world/WorldEditor.tsx`, 88 lines). For a new game it edits team names, ground names, colours and player names, and saves or opens a JSON world copy (2 MB limit). It does not edit abilities.
- **Plan step 10 is "world pack editor".** The Player Editor overlaps it heavily.
- **Names already have a display layer** (name layer, PR #314): identifiers never change and screens swap names. This is most of Name Correction mode.
- **Personality is being built separately.** Stage 8B adds five traits (temperament, ambition, loyalty, leadership, sociability) that drive morale, captaincy and friendships (items 154 to 165).

Risks and conflicts the owner should weigh before this is scheduled:

1. **Most of the catalogue cannot drive the simulation without a new calibrated engine.** The match models are calibrated against real ball-by-ball data, checked against a held-out set and fixed by hash. About 15 skills per format feed the engine today; the brief lists well over 100 attributes. [Inference] Wiring each into the engine would be a new engine release per format with recalibration, and many would double count (for example timing, shot selection, footwork and attacking technique all overlap with the existing timing and power). The honest route is: edit the existing skills; label the rest descriptive; add engine inputs one at a time as separate, calibrated releases.
2. **CSV import conflicts with an earlier owner rule.** For the Australian data the owner ruled "do NOT build a CSV loader, parser or runtime importer". This brief asks for CSV import and templates. That rule may have applied only to that dataset; the owner should say.
3. **"Proceed autonomously, do not stop at a proposal"** conflicts with the project's working agreement that each stage's rule numbers and choices go to the owner before building. The reviewer follows the agreement unless the owner changes it.
4. **Saves.** Edited players in a career need a new save version that stores overrides beside the original records; existing formats are never widened.
5. **Competitive modes.** [Unverified] The reviewer has not found multiplayer or leaderboards in the game; if none exist, that requirement only needs custom careers to be marked.
6. **Size.** This is larger than any single stage so far. It should be built in stages, each with its own design page, owner answers and pull request.

## Suggested staging (for the owner to approve or change)

- **E1, design:** attribute map (each catalogue entry marked engine input, selection or development input, or descriptive), rating scale (the existing one), modes, save version, import format; owner questions.
- **E2, editor on existing skills:** edit, create, clone, restore and transfer players on the existing per-format skills, roles and styles; radar chart; undo and redo; Name Correction mode built on the name layer; new-game worlds and careers marked custom.
- **E3, import and export:** JSON (and CSV if the owner confirms), templates, preview, validation, all-or-nothing apply.
- **E4 onwards, engine inputs:** each new attribute that should change matches is its own calibrated engine release, with seeded distribution tests.

## Open questions for the owner (to be asked when the editor is scheduled)

Stage E1's design, with the full attribute inventory, the attribute map and these questions refined into fourteen, is [PLAYER_EDITOR_E1_DESIGN.md](PLAYER_EDITOR_E1_DESIGN.md).

1. Fold the Player Editor into plan step 10 (world pack editor), or keep it as its own step after step 11?
2. Does the "no CSV loader" rule apply only to the Australian data, so that CSV import is allowed here?
3. Accept that attributes beyond the existing skills are descriptive until a calibrated engine release uses them?
4. Editing during a career: allowed, allowed only between seasons, or new games only?
5. Is the staging above (E1 to E4) acceptable?
