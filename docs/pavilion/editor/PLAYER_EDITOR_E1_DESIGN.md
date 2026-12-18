# Player Editor E1: design for the owner (read-only)

Stage E1 of the Player Editor (item 166 of the [7 December decisions record](../../decisions/OWNER_DECISIONS_2026-12-07.md); the owner's brief and the reviewer's assessment are in [PLAYER_EDITOR_BRIEF.md](PLAYER_EDITOR_BRIEF.md)). Design only: nothing is built, nothing is decided, and every number below is a proposal for the owner. Code read at `main` `ef1f669` (18 December 2026). Stage 8B's traits are read from branch `origin/step8/traits` at `f308693` (pull request #318, not merged). Code claims cite `file:line` on those revisions; anything not checked is marked [Inference] or [Unverified]. No simulation, build or test was run for this page (the machine was busy with a soak); the engine behaviour described is read from the code, not measured.

**Headline.** A player today is 14 ratings in each of three formats (42 numbers), plus name, birth date, batting hand, bowling hand, bowling style, role, eight shot-sector weights and three fields the shipped worlds hold fixed. 12 of the 14 ratings reach the match engine; `stamina` and `groundFielding` do not (they feed selection, the computer captains, development, wages and scouting). Of the owner's catalogue of 113 attributes, 29 map onto something the match engine already reads (they collapse onto 13 stored fields, so several are the same number under different names), 10 onto stored inputs of selection, development or the career, 2 onto stored display-only fields, 15 are derived from existing values, and 57 have no counterpart and would be descriptive until a calibrated engine release uses them. Of the 16 classifications, 14 can be derived from existing values and 2 are descriptive. The recommended design keeps the calibrated engines and every existing save format untouched: edits are stored as an override set (`LC_PLAYER_EDIT_SET_V1`) beside a pinned, unchanged base world; a new game started from it uses a new world copy version (`LC_NEW_GAME_WORLD_COPY_V2`) or, for a three-tier career, the next world state version; Name Correction is a display layer over player ids, as the Australian name layer already is. Fourteen owner questions close the page (section 5).

## 1. Inventory: every player attribute today

### 1.1 Stored on every player (`PlayerSchema`)

`PlayerSchema` is `packages/contracts/src/core.ts:51-64`; `RatingSchema` is an integer 0 to 100 (`core.ts:17`).

| Field | Definition | Values in the shipped worlds | Consumed by |
| --- | --- | --- | --- |
| `playerId` | `core.ts:52`, `IDSchema` `core.ts:9-13` | `p001` to `p480`; youth `py-s…` (`packages/simulation/src/player-lifecycle.ts:469`), free agents `fa-s…` (`packages/simulation/src/squad-economy.ts:568`) | Everything; every seeded draw is keyed by it (development rolls, `player-lifecycle.ts:857-865`; 8B traits, design section 3.1) |
| `name` | `core.ts:53`, 1 to 80 characters (`core.ts:28`) | fictional | Display only; never an engine, selection or draw input [checked: names are swapped after the simulation by `apps/web/src/tiered/display-names.ts:17-39`] |
| `birthDate` | `core.ts:54` | 1987 to 2007 | Age (`player-lifecycle.ts:151-155`): development phase (`:867-874`), retirement (`:1034-1076`), wage age adjustment and contract term (`squad-economy.ts:200-208`), morale age rules (`packages/simulation/src/tiered-morale.ts:68`) |
| `batHand` | `core.ts:55` | R 288, L 192 (three-tier) | Engine: field restriction validation (`packages/simulation/src/t20-match.ts:149,247`); squad rule "both batting hands" (`packages/data/src/world.ts:64`) |
| `bowlHand` | `core.ts:56` | R 360, L 120 | Display only (`apps/web/src/tiered/tiered-views.ts:386`) and the squad rule "both bowling hands" (`packages/data/src/world.ts:65`); no engine or AI read [checked by search] |
| `bowlingStyle` | `core.ts:57`, six values `core.ts:20-27`, or null | null for every batter and keeper | Engine reads only pace (FAST, MEDIUM) against spin (the other four): movement assistance from seam or turn (`packages/simulation/src/generator.ts:136-141`), the against-pace or against-spin matchup (`generator.ts:306`), stumpings off spin only (`generator.ts:612`), fatigue per ball (`t20-match.ts:107-110`). Null means cannot bowl (`t20-match.ts:143`). AI captains use pace or spin (`packages/ai/src/t20-captain.ts:57`) |
| `role` | `core.ts:58`, BATTER, BOWLER, ALLROUNDER, KEEPER | 216, 144, 72, 48 (three-tier) | Bowling capability with the style (`packages/data/src/world.ts:16-17`), the keeper of the eleven (`packages/data/src/eleven.ts:45-50`), development "role primary" (`player-lifecycle.ts:920-921`), wages (`squad-economy.ts:165-179`), playing style (`packages/projections/src/player-identity-v1.ts:155-175`). Not read by the delivery generator |
| `skills` | `core.ts:59`: one `FormatSkillsSchema` (`core.ts:35-50`) for each of T20, ODI, RED_BALL | 14 ratings per format, section 1.2 | Section 1.2 |
| `variations` | `core.ts:60` | always `["stock"]` (`packages/data/src/world.ts:72`) | The engine sends `variationId: "stock"` regardless (`t20-match.ts:256`) |
| `shotSectorWeights` | `core.ts:61`, eight counters | each 200 to 1000 | Engine: where a shot goes, 0 to 2 off side, 3 and 4 straight, 5 to 7 leg side, boosted on the bowled line (`generator.ts:321-330`); all zero is refused (`generator.ts:130`) |
| `exposureBalls` | `core.ts:62` | always 0 (`packages/data/src/world.ts:70`) | Read by nothing but the roster importer (`packages/simulation/src/roster-import.ts:28-31`) |
| `provenance` | `core.ts:63`, `core.ts:29-34` | FICTIONAL | World validation (`packages/data/src/world.ts:69`); roster import marks USER_SUPPLIED (`roster-import.ts:33`) |

**Correction to the brief.** Part 2 of the brief says `FormatSkillsSchema` holds 15 ratings. It holds 14 (`core.ts:36-49`).

### 1.2 The 14 per-format ratings

Each match engine reads its own format's set: T20 `t20-match.ts:243-271`, one-day `packages/simulation/src/odi-match.ts:584-662`, red-ball `packages/simulation/src/red-ball-match.ts:784-840`. Inside the generator a rating r becomes the feature `(r - 50) * 200` (`generator.ts:66`); logits are clamped to plus or minus 8 (`packages/simulation/src/probability.ts:29-30,50-51`), so an extreme rating saturates rather than fails.

| Rating | Match engine (all three formats unless noted) | Selection and AI | Development, economy, scouting, display |
| --- | --- | --- | --- |
| `defence` | Contact: fewer misses (-4000) and pad hits (-3000) (`packages/data/src/probability-pack.ts:48-56`, `probability.ts:293`); bowled and lbw (`generator.ts:379-388`, cancelled on calibrated T20, `packages/data/src/calibrated-t20-pack.ts:76-77`) | Batting score (`eleven.ts:18-21`; `packages/simulation/src/fixture-policy-v2.ts:36-40`); AI batting skill (`packages/ai/src/batting-policy.ts:45`) | Batting summary (`player-lifecycle.ts:166`), so scouting (`packages/simulation/src/tiered-scouting.ts:49-52`) and wages (`squad-economy.ts:165-202`); identity tags (`packages/projections/src/player-identity.ts:43`) |
| `timing` | Contact: more ground strokes (+3500), fewer edges (-4000) (`probability-pack.ts:57-68`); fours and sixes +4000 (`generator.ts:410,415`); calibrated skill terms (`calibrated-t20-pack.ts:70-75`) | As `defence`; directive power hitter (`packages/ai/src/directives.ts:291`) | As `defence` |
| `power` | Contact: aerial +2500 (`probability-pack.ts:61-64`); fours and sixes +5000 (`generator.ts:410,415`) | As `timing` | As `defence`; ages faster from 33 (`player-lifecycle.ts:969-972`) |
| `rotation` | Dot balls -3000 (`generator.ts:408,414`) | As `defence` | As `defence` |
| `vsPace`, `vsSpin` | The matchup against the bowler's family: misses and edges -2000, ground strokes +2000 (`generator.ts:306,314-315`) | Selection V1 only (`packages/simulation/src/offscreen-fixture.ts:132-142`) | Batting summary; playing styles (`player-identity-v1.ts:69-76`) |
| `control` | Length execution (`generator.ts:153`); wides and no-balls (`probability-pack.ts:32-45`, `generator.ts:499`); bowled and lbw (`generator.ts:381-386`); calibrated miss and run terms (`calibrated-t20-pack.ts:64-75`) | Bowling score (`eleven.ts:22-25`; `fixture-policy-v2.ts:42-46`); captains (`t20-captain.ts:106-108`, `packages/ai/src/odi-captain.ts:135`, `packages/ai/src/red5-captain.ts:229`) | Bowling summary (`player-lifecycle.ts:166`), scouting, wages; morale tie-break total (`tiered-morale.ts:67`) |
| `movement` | Effective movement with pitch and fatigue (`generator.ts:136-141`) into misses, pads and edges (`probability-pack.ts:48-68`); calibrated run terms | As `control` | As `control` |
| `variation` | Calibrated T20 and one-day models only (`generator.ts:93,287`; `t20-match.ts:257`; `odi-match.ts:628`); never read by red-ball (`red-ball-match.ts:811-820`) or by synthetic-alpha-01 | As `control` | As `control` |
| `stamina` | **Not read.** Per-ball fatigue depends only on pace or spin and effort (`t20-match.ts:106-110`, `odi-match.ts:352-361`, `red-ball-match.ts:562-571`) | Captains' bowler choice (`t20-captain.ts:106-108`, `odi-captain.ts:135`, `red5-captain.ts:229`); selection V1 | Bowling summary; its own ageing step (`player-lifecycle.ts:950-957`); identity tag Workhorse |
| `catching` | Catch conversion +12000 (`packages/data/src/delivery-pack.ts:21`, `generator.ts:559`); the keeper's catching too (`t20-match.ts:265`) | Selection V1 | Fielding summary (`player-lifecycle.ts:117,166`) |
| `groundFielding` | **Not read** [checked: no use in `generator.ts` or any match engine] | Selection V1 | Fielding summary, so scouting and wages; identity tag Gun fielder (`player-identity.ts:52`) |
| `throwing` | Run-outs +5000 (`delivery-pack.ts:29`, `generator.ts:443`) | Selection V1 | Fielding summary |
| `keeping` | Stumpings, off spin, at aggression above 2 (`generator.ts:610-618`) | Keeper of the eleven is chosen by batting, not keeping (`eleven.ts` rule text) | Keeping summary; specialist keeper style |

Calibrated packs were fitted with skill centres near 60 (`calibrated-t20-pack.ts:62`). The shipped worlds span 10 to 86 on every rating (three-tier world, checked from `packages/data/worlds/fictional-tiers-24-01.json`), and the lifecycle clamps every rating of every format to 18 to 86 at each season close (`player-lifecycle.ts:125-126,141-143,959-990`).

### 1.3 Held outside the player record (career state)

| Item | Where | Effect |
| --- | --- | --- |
| Nationality | Three-tier nation pack, `nationality` by player (`packages/contracts/src/tiered-world.ts:69-77`) | International call-ups; morale and bonds (same nation) |
| Squad membership | `teams[].squadIds` of the world pack; 20 per club at creation (`packages/data/src/world.ts:57`, `packages/data/src/tiered-world.ts:78-87`) | Who plays for whom |
| Condition | Fatigue, availability (`packages/contracts/src/career.ts:28-32,76-81`), readiness -3 to 3 (`career.ts:130-136,212-214`); no random injuries (`career.ts:9`) | Selection scores add readiness (`fixture-policy-v2.ts:37-46`); fatigue feeds the engine through the match's own fatigue map |
| Training and development | Training exposure, skill ledger (`packages/contracts/src/player-lifecycle.ts:90-96,178-184`); youth ceiling tier and academy focus (`player-lifecycle.ts:136-147` of the contracts) | Development steps; youth intake |
| Contracts and wages | Squad economy contracts; asking wage from the role rating, recent form and age (`squad-economy.ts:181-202`) | Budgets, renewals, auction |
| Scouting | Each club's range of four summary ratings per player (`packages/contracts/src/tiered-scouting.ts:72-82`) | What other clubs see and bid on |
| Morale, captains, bonds | `packages/contracts/src/tiered-morale.ts:65-78` | Selection points plus or minus 2 (`tiered-morale.ts:85-88,104-122`), refusals |
| Traits (stage 8B, not merged) | Five levels as five digits (`origin/step8/traits:packages/contracts/src/tiered-traits.ts:46,51`; the file is not on `main`) | Morale, refusals, captain choice; never the engine or selection |
| Flavour traits | Two of 12 from a hash of the id, never saved (`packages/projections/src/player-identity-v1.ts:186-217`) | Display only, eight-team player page |
| Portrait | Procedural from the id (`apps/web/src/world/player-visuals.ts:1-30`) | Display only |
| Display name over the id | Australian name layer (`packages/contracts/src/tiered-name-layer.ts:12-76`) | Display only |

### 1.4 Derived values (computed, never stored)

- **Summaries** (`player-lifecycle.ts:157-171`): batting = mean of six (defence, timing, power, rotation, vsPace, vsSpin); bowling = mean of control, movement, variation and stamina; fielding = mean of catching, groundFielding, throwing; keeping; stamina. These feed scouting (`tiered-scouting.ts:49-52`) and the role rating.
- **Selection scores** (`eleven.ts:18-25`, `fixture-policy-v2.ts:36-46`): batting = timing + power + defence + rotation (four, not six); bowling = control + movement + variation (three, not four). **Two different "overall batting" and "overall bowling" numbers already exist.** The editor must show which one it means.
- **Selection V1 score** (`offscreen-fixture.ts:132-142`): all 14 plus readiness; frozen with the V1 fixtures.
- **Role rating** (`squad-economy.ts:165-179`): BATTER 0.8 batting + 0.2 fielding; BOWLER 0.8 bowling + 0.2 fielding; ALLROUNDER 0.65 of the better, 0.25 of the other, 0.1 fielding; KEEPER 0.55 batting, 0.35 keeping, 0.1 fielding. Drives the asking wage (`:181-202`).
- **Captain's bowler standing** `2 control + 2 movement + variation + stamina / 2` (`t20-captain.ts:106-108`).
- **Identity tags** (`player-identity.ts:40-53`) and **playing styles** (`player-identity-v1.ts:69-105,155-175`): Finisher, Anchor, Pace enforcer, Swing and seam bowler, Specialist keeper and so on, from rating thresholds.
- **Development phase** by age: youth to 21, early to 25, prime to 30, then decline (`player-lifecycle.ts:867-874`).

### 1.5 Global constants that read like player attributes

Peak and decline ages, the growth window, retirement ages (34 voluntary, 40 mandatory) and the 18 to 86 clamp are the lifecycle model's, the same for every player (`player-lifecycle.ts:119-135`). There is no per-player potential for senior players (only a youth ceiling tier), no learning rate, no injury proneness and no recovery rate.

## 2. The attribute map

Classes: **ENG** an existing stored field the match engine reads; **SEL** an existing stored field read by selection, the computer captains, development or the career but not the engine; **DISP** an existing stored field shown only; **DER** derived from existing values (shown, recalculated live, never stored or edited); **DESC** no counterpart: descriptive only until a calibrated engine release uses it. "Merged" means the entry is the same stored number as another entry.

| # | Catalogue entry | Class | Maps to | Notes |
| --- | --- | --- | --- | --- |
| 1 | First name | DESC | new text field | The game stores one `name` |
| 2 | Surname | DESC | new text field | |
| 3 | Display name | DISP | `name` | |
| 4 | Nickname | DESC | new text field | |
| 5 | Date of birth | SEL | `birthDate` | Age drives development, retirement, wages |
| 6 | Nationality | SEL | nation pack `nationality` (three-tier only) | Eight-team world has none |
| 7 | Height | DESC | | |
| 8 | Weight | DESC | | |
| 9 | Domestic team | SEL | `teams[].squadIds` | Transfer |
| 10 | International team | DER | nationality and call-ups | |
| 11 | Photograph or avatar | DER | procedural portrait | Image imports are off (owner answer C1a) |
| 12 | Shirt number | DESC | | |
| 13 | Primary role | SEL | `role` | |
| 14 | Secondary role | DER | secondary playing style | |
| 15 | Overall batting | DER | six-skill mean or four-skill sum (1.4) | Not editable |
| 16 | Aggression (batting) | DESC | | The in-match aggression 0 to 4 is a tactic (`core.ts:77`), set by the user or the AI batting policy |
| 17 | Defensive technique | ENG | `defence` | |
| 18 | Attacking technique | DER | (timing + power) / 2 | Storing it would double count timing and power |
| 19 | Timing | ENG | `timing` | |
| 20 | Shot selection | DESC | | Overlaps defence and timing |
| 21 | Footwork | DESC | | Overlaps vsSpin and defence |
| 22 | Power hitting | ENG | `power` | |
| 23 | Strike rotation | ENG | `rotation` | |
| 24 | Concentration | DESC | | |
| 25 | Temperament (batting) | DESC | | Not 8B's temperament trait, which acts on morale only |
| 26 | Running between wickets | ENG | `rotation` (merged) | No separate running skill; run-outs read the fielder's throwing |
| 27 | Against pace | ENG | `vsPace` | |
| 28 | Against spin | ENG | `vsSpin` | |
| 29 | Against swing | DESC | | Sub-split of vsPace |
| 30 | Against seam | DESC | | Sub-split of vsPace |
| 31 | Against short-pitched bowling | DESC | | |
| 32 | Against yorkers | DESC | | |
| 33 | Under pressure | DESC | | The engine has no pressure state |
| 34 | Batting hand | ENG | `batHand` | |
| 35 | Preferred position | DESC | | Order is chosen by score or by the user |
| 36 | Opener classification | DESC | | |
| 37 | Preferred tempo | DESC | | Overlaps the aggression and intent tactics |
| 38 | Test ability | ENG | `skills.RED_BALL` (the whole set) | |
| 39 | One-day ability | ENG | `skills.ODI` | |
| 40 | T20 ability | ENG | `skills.T20` | |
| 41 | Overall bowling | DER | four-skill mean or three-skill sum | Not editable |
| 42 | Bowling style | ENG | `bowlingStyle` | Engine sees only pace or spin |
| 43 | Bowling arm | DISP | `bowlHand` | |
| 44 | Speed | DESC | | FAST and MEDIUM are the same to the engine |
| 45 | Accuracy | ENG | `control` | |
| 46 | Control | ENG | `control` (merged with 45) | |
| 47 | Consistency | ENG | `control` (merged) | |
| 48 | Swing | ENG | `movement` | Pace bowlers |
| 49 | Seam movement | ENG | `movement` (merged) | |
| 50 | Spin | ENG | `movement` (merged) | Spin bowlers |
| 51 | Turn | ENG | `movement` (merged) | |
| 52 | Bounce | DESC | | |
| 53 | Flight | DESC | | |
| 54 | Drift | DESC | | |
| 55 | Variation | ENG | `variation` | Calibrated T20 and one-day only |
| 56 | Economy | DER | an outcome, mostly control | |
| 57 | Wicket-taking | DER | an outcome, movement and variation | |
| 58 | Yorker | DESC | | Yorker length is a bowling plan tactic |
| 59 | Bouncer | DESC | | |
| 60 | Slower ball | ENG | `variation` (merged) | |
| 61 | New ball | DER | movement and style (red-ball captain's new-ball bonus, `red5-captain.ts:229`) | |
| 62 | Death bowling | DER | captain's bowler standing (`t20-captain.ts:106-108`) | |
| 63 | Reverse swing | DESC | | |
| 64 | Aggression (bowling) | DESC | | Effort is a tactic |
| 65 | Stamina (bowling) | SEL | `stamina` | Not engine fatigue (1.2) |
| 66 | Format-specific bowling | ENG | the per-format sets | |
| 67 | Overall fielding | DER | three-skill mean | |
| 68 | Catching | ENG | `catching` | |
| 69 | Slip catching | ENG | `catching` (merged) | |
| 70 | Close-in | DESC | | |
| 71 | Ground fielding | SEL | `groundFielding` | Not engine (1.2) |
| 72 | Throwing accuracy | ENG | `throwing` | |
| 73 | Throwing power | ENG | `throwing` (merged) | |
| 74 | Reflexes | DESC | | |
| 75 | Agility (fielding) | DESC | | |
| 76 | Keeping | ENG | `keeping` | |
| 77 | Stumping | ENG | `keeping` (merged) | |
| 78 | Keeping to pace | DESC | | |
| 79 | Keeping to spin | ENG | `keeping` (merged) | Stumpings happen only off spin |
| 80 | Preferred fielding positions | DESC | | Field slots are a tactic |
| 81 | Aggression (mental) | DESC | | Third "aggression" in the catalogue |
| 82 | Determination | DESC | | |
| 83 | Discipline | DESC | | |
| 84 | Confidence | DESC | | Morale is the nearest state, not an attribute |
| 85 | Composure | DESC | | |
| 86 | Decision-making | DESC | | |
| 87 | Cricket intelligence | DESC | | |
| 88 | Adaptability | DESC | | |
| 89 | Leadership | SEL | 8B trait `LEADERSHIP` (three levels, three-tier only, not merged) | Captain choice and points |
| 90 | Professionalism | DESC | | |
| 91 | Consistency (mental) | DESC | | |
| 92 | Teamwork | DESC | | 8B sociability is the nearest |
| 93 | Resilience | DESC | | |
| 94 | Competitiveness | DESC | | 8B ambition is the nearest |
| 95 | High-pressure performance | DESC | | |
| 96 | Fitness | DER | career condition (fatigue, readiness) | State, not an attribute |
| 97 | Stamina (physical) | SEL | `stamina` (merged with 65) | |
| 98 | Speed (running) | DESC | | |
| 99 | Strength | DESC | | Overlaps power |
| 100 | Agility (physical) | DESC | | Duplicates 75 |
| 101 | Endurance | SEL | `stamina` (merged) | |
| 102 | Injury susceptibility | DESC | | No injury model (`career.ts:9`) |
| 103 | Recovery rate | DESC | | Recovery is a fixed policy (`career.ts:7-8`) |
| 104 | Fatigue resistance | DESC | | |
| 105 | Current ability | DER | role rating (`squad-economy.ts:165-179`) | |
| 106 | Potential | SEL | youth ceiling tier, prospects only | None for senior players |
| 107 | Learning rate | DESC | | |
| 108 | Trajectory | DER | development phase from age | |
| 109 | Experience | DER | career statistics | `exposureBalls` exists but is unused |
| 110 | Expected peak age | DESC | | Global constant today |
| 111 | Decline rate | DESC | | Global |
| 112 | Training responsiveness | DESC | | |
| 113 | Career longevity | DESC | | Retirement is by age and usage, global |

**Counts.** ENG 29, SEL 10, DISP 2, DER 15, DESC 57 (113). The 29 ENG entries are 13 stored fields: defence, timing, power, rotation, vsPace, vsSpin, control, movement, variation, catching, throwing, keeping, and the categorical `batHand` and `bowlingStyle`, with the three format sets as the containers (that is 12 ratings and two categorical fields).

**Classifications.**

| Classification | Class | Derived from |
| --- | --- | --- |
| Specialist opener | DESC | No opener concept; order is by batting score |
| Top, middle and lower order (3) | DER | Position in the eleven's batting order |
| Finisher | DER | Playing style FINISHER (power and rotation thresholds) |
| Nightwatchman | DESC | A red-ball tactic, not modelled |
| Batting all-rounder, bowling all-rounder (2) | DER | ALLROUNDER with the stronger of the two summaries |
| Wicketkeeper-batter, specialist keeper (2) | DER | Playing styles KEEPER_BATTER, SPECIALIST_KEEPER |
| Strike bowler | DER | Bowling style row on movement or variation |
| New-ball bowler | DER | Pace style and movement |
| Defensive bowler | DER | LINE_AND_LENGTH style (control) |
| Death bowler | DER | Captain's bowler standing |
| Specialist spinner | DER | BOWLER with a spin style |
| Tailender | DER | Last places of the batting order |

The brief asks for these to influence selection, advice and computer opponents. Today selection reads the role and the composite scores, and the captains read style and their own scores; making a label an input is a new selection or captain policy version (not an engine change), outside E2 and E3.

**Double-counting risks.**

1. Accuracy, control and consistency are one number (`control`); swing, seam, spin and turn are one (`movement`); catching and slip catching; throwing accuracy and power; keeping, stumping and keeping to spin; running and rotation; three staminas. Exposing them as separate sliders bound to one field would let one edit move "several" attributes, and separate stored values would do nothing. The editor should show one slider per stored field with the catalogue names as its help text.
2. Attacking technique, shot selection, footwork, strength and the two "overall" numbers overlap timing, power and defence. If any becomes an engine input later, its release must say which existing term it replaces or splits.
3. The catalogue has three aggressions and two consistencies and two agilities. Aggression already acts in the engine as a per-ball tactic; a player-level aggression would double count it unless it only sets the AI's default.
4. Brief "temperament" and "leadership" share names with 8B traits that act on morale only. The editor should use the 8B words for the traits and other words for anything else.
5. Two composites already disagree (1.4). The editor's "overall" must name its formula.

### 2.1 The owner's three profiles on the existing skills

The illustration's six columns map to: Defence `defence`; Technique `timing`; Power `power`; Playing spin `vsSpin`; Aggression and Concentration have no player field (DESC). Unlisted skills are left at 60 for the comparison. Realism caps at 86 (section 4.2).

| Profile | defence | timing | power | vsSpin | Batting summary (mean of six) | Selection batting (four-sum) |
| --- | --- | --- | --- | --- | --- | --- |
| The Wall, Unrestricted | 95 | 92 | 45 | 88 | 73 | 292 |
| The Wall, Realism | 86 | 86 | 45 | 86 | 71 | 277 |
| The Destroyer, Unrestricted | 45 | 65 | 98 | 72 | 67 | 268 |
| The Destroyer, Realism | 45 | 65 | 86 | 72 | 65 | 256 |
| The Technician, Unrestricted | 85 | 97 | 70 | 94 | 78 | 312 |
| The Technician, Realism | 85 | 86 | 70 | 86 | 75 | 301 |

How they differ in a match, from the coefficient signs (not measured): the Wall misses and pads least (defence -4000 on misses, -3000 on pads), so is bowled and lbw least, and goes aerial least (power 45), so scores slowly and is caught least; the Destroyer goes aerial most (power +2500 aerial) and gets the largest four-and-six term (power +5000), at the cost of more misses and pads; the Technician has the most ground strokes and fewest edges (timing +3500 ground, -4000 edge) and the strongest matchup against spin (vsSpin). The best pick does depend on conditions already: seam or turn in the pitch raises the bowler's effective movement (`generator.ts:136-141`), which punishes low defence and timing. The owner's "equal overall" premise does not hold on the game's composites: the three differ by 11 points on the summary. In Realism the Wall's and the Technician's top values both hit 86, so they differ less than the owner's numbers intend (section 5, Q7).

## 3. What exists to reuse

- **World Editor** (`apps/web/src/world/WorldEditor.tsx`): team, ground and player names and team colours for a new career or exhibition; save and open a JSON world copy up to 2 MB (`WorldEditor.tsx:5,43`). Reuse its layout, the stage-or-download pattern and the file limit. It is opened from the career start (`apps/web/src/career/CareerApp.tsx:1410`) and the exhibition setup (`apps/web/src/main.tsx:1717`).
- **World copy V1** (`packages/contracts/src/new-game-world.ts:5-10`; `apps/web/src/world/new-game-world.ts:9-52`): a full world pack beside the pinned base hash, with an identity hash in the pack id. Its "names and colours only" rule is enforced in the web app (`new-game-world.ts:19-27`); persistence checks only the schema and the hash (`packages/persistence/src/season.ts:214-218`). A V1 copy with changed ratings would therefore be stored by persistence if anything produced one, so ability edits must use a new copy version, and V1 must keep meaning names and colours only.
- **Roster import** (`LC_ROSTER_IMPORT_V1`, `packages/contracts/src/roster-import.ts:14-29`; `packages/simulation/src/roster-import.ts:17-53`): a JSON world of user-supplied players, missing ratings filled with 50, provenance USER_SUPPLIED, 25 MB limit, with a template download (`apps/web/src/career/RosterCareerApp.tsx:168`, `apps/web/src/main.tsx:1244-1258`) for imported-roster exhibitions and roster careers. This is already a full-database JSON import for those modes. E3 should reuse its validation steps and template code and leave it unchanged; the editor can also save an effective world as a roster import file.
- **Name layer** (`packages/contracts/src/tiered-name-layer.ts:12-76`; `packages/simulation/src/tiered-name-layer.ts:15-27`; `apps/web/src/tiered/display-names.ts:17-39`): ids never change, names are swapped after the simulation, so no hash moves. It accepts only the one pinned layer file. Name Correction is the same mechanism with a user-supplied layer under a new version.
- **Identity projections** (`player-identity.ts`, `player-identity-v1.ts`): tags and styles recalculate live from edited ratings; use them for the "derived" panel.
- **Portraits** (`player-visuals.ts`): keyed by id, so an edited or renamed player keeps his face; a created player gets one from his new id.
- **Default world validators** (`packages/data/src/world.ts:57-72`, `packages/data/src/tiered-world.ts:78-98`): the squad rules (20 players, two keepers, six bowling-capable, three roles, both hands) that selection relies on.

## 4. Proposed design for E2 and E3

### 4.1 Where edits apply

| Game | E2 proposal |
| --- | --- |
| Exhibitions (T20, one-day, red-ball) with the world's clubs | New games from an edit set, through world copy V2 |
| New three-tier career | Started from an edit set, through a new world identity version and the next world state version |
| Existing three-tier career | Name Correction any time (display only); ability edits per Q4 |
| Eight-team career | Keeps world copy V1 (names and colours). Its world states and fixtures are frozen and pinned (8B design, section 3.2) |
| Scenario challenges | Never edited: they read the fixed base world (`apps/web/src/scenario/ScenariosApp.tsx:8`), so personal bests stay comparable |
| Imported-roster exhibitions and roster careers | Unchanged; already user-supplied |

### 4.2 Modes

The active mode is shown in the editor header and on every player row it has touched.

**Realism** (proposed numbers; every shipped player passes them, checked against the three-tier world file):

- Each of the 14 ratings, each format: 10 to 86 (the shipped range; 86 is the lifecycle ceiling).
- A rating's three format values within 37 of each other (the shipped maximum spread, power).
- The 14 T20 ratings sum to at most 810 (shipped maximum 809).
- A KEEPER's T20 keeping at least 55 (shipped keepers 55 to 83). BOWLER and ALLROUNDER need a bowling style; BATTER and KEEPER have none (the world rule `world.ts:16-17`).
- Age 17 to 39 in the first season of the game it is used in (youth minimum 17, mandatory retirement 40, `player-lifecycle.ts:127,132`).
- Shot-sector weights 200 to 1000 each.
- `variations` stays `["stock"]`, `exposureBalls` stays 0.
- Squad rules as the base world's validator.

Values under 18 are allowed because shipped players have them; the lifecycle raises them to 18 at the next season close, as it does today.

**Unrestricted**: each rating 0 to 100, ages the schema and lifecycle accept, sector weights 0 to 1000 and not all zero (`generator.ts:130`), "overall" sliders that scale the underlying ratings in proportion (the stored values are still the 14 ratings). Kept: role and style coherence and the squad rules (selection fails without a keeper or five bowlers, `fixture-policy-v2.ts:56-75`); the hand-variety rules relax to warnings. Two warnings shown in the editor: values above 86 are outside the range the calibrated models were fitted on [Inference from the centres and the shipped range], and the lifecycle pulls every rating above 86 back to 86 at the first season close (`player-lifecycle.ts:141-143`) unless the owner chooses otherwise (Q8). Logits are clamped (`probability.ts:50-51`), so extreme values saturate and cannot break a match.

**Name Correction**: only `name` and the descriptive identity fields. Nothing hashed changes, so it is a display layer (4.4).

A set's mode is the most permissive mode its values need; the editor refuses to save a Realism set with a value outside Realism and offers to switch.

### 4.3 Persistence: overrides beside the original

New contract, sketched (field names are proposals):

```ts
// LC_PLAYER_EDIT_SET_V1, hash-sealed like other records
{
  editSetVersion: "LC_PLAYER_EDIT_SET_V1",
  editSetId: ID,                 // "es-" + 16 hex, made once at creation, never changes
  label: string,                 // 1 to 80 characters
  baseWorldPackId: "fictional-eight-01" | "fictional-tiers-24-01",
  baseWorldCanonicalSha256: Hash, // must equal the pinned base
  mode: "REALISM" | "UNRESTRICTED" | "NAME_CORRECTION",
  createdAt: datetime, modifiedAt: datetime,
  overrides: [{ playerId, name?, birthDate?, batHand?, bowlHand?, bowlingStyle?, role?,
                skills?: { T20?: Partial<FormatSkills>, ODI?: ..., RED_BALL?: ... },
                shotSectorWeights?, teamId? }],        // at most 2,000; one entry a player
  created: [{ player: Player, teamId, clonedFrom: ID | null, replacesPlayerId: ID }], // at most 200
  descriptive: [{ playerId, firstName?, surname?, nickname?, heightCm?, weightKg?, shirtNumber? }],
  traits?: [{ playerId, traits: "01210" }],            // three-tier, once 8B is merged (Q11)
  history: [{ seq, at, playerId, path, before, after }], // at most 5,000, oldest dropped
  editSetSha256: Hash
}
```

- **Originals kept.** The base world is the pinned file and is never written. The effective world is a pure function `applyEditSet(base, set)` (players in code-point id order), validated with the generic world validator and the squad rules. Restore one attribute: delete that key. Restore one player: delete his entry. Restore everything: an empty set. A created player is removed by deleting his `created` entry, which puts back the player he replaced.
- **Several databases.** Each edit set is one "custom database". They live in a new IndexedDB object store `playerEditSets` (a new store, so a new database version; no existing store or row changes [Inference: persistence opens version `DB_VERSION = 1`, `packages/persistence/src/index.ts:59`]). The last five saved versions of each set are kept as backups.
- **Undo and redo** are in memory for the open editor only; the saved `history` is the change log the brief asks for.
- **World copy V2** (`LC_NEW_GAME_WORLD_COPY_V2`): `{ copyVersion, baseWorldCanonicalSha256, editSet, worldCanonicalSha256 }`, the effective world rebuilt from the set on load and checked against the hash; pack id `world-edit2-<hash>`. Older builds refuse it because `copyVersion` is a literal [Inference from `new-game-world.ts:6` of the contracts]. Exhibition saves store it where they store V1 copies today, under a reader that accepts V1 or V2; persistence's stored-copy check gains a V2 branch that also re-applies the set.
- **Three-tier careers**: a new identity version (`LC_PERSISTENT_WORLD_IDENTITY_V3_EDITED`: today's V2 fields, `worldPackId` the base, plus `editSetId`, `editSetCanonicalSha256`, `effectiveWorldCanonicalSha256` and `mode`; V2 pins the base world literally, `packages/contracts/src/tiered-world-state.ts:155-165`) and the next free world state version after those merged at build time (V18 if 8B's V17 is merged first [Inference]), with its own match-day, stored-opening and export versions as each earlier step added. The edit set file travels inside the export. The career keeps the set it was started with; later edits to the set in the editor never reach it (as world copies behave today).
- **Name layer with an edit set**: a career started with the Australian name layer and an edit set needs both references; whether that combination is offered is Q13.

### 4.4 Name Correction

`LC_PLAYER_NAME_LAYER_V1` (user-supplied): `{ baseWorldCanonicalSha256, entries: [{ playerId, name }] }`, at most 512 KB, applied by the existing swapper (`display-names.ts`). Rules: names 1 to 80 characters, no control characters, no surrounding spaces (as `new-game-world.ts:12-18`); duplicate display names are refused, because text swapping cannot tell two players with one name apart (`display-names.ts:8-9`). Because it changes no hashed state, it can apply to a career already in progress. It is stored as a presentation row keyed by save id, outside the hashed world state and outside career exports, and exported on its own; no existing export version changes.

### 4.5 Identifiers for new and cloned players

`"ed-" + 12 hex` of SHA-256 over `["LC_PLAYER_EDIT_ID_V1", editSetId, creationOrdinal]`. The prefix cannot collide with `p###`, `py-`, `fa-` or `acad-` ids. Never derived from name or team, never reused after deletion (the ordinal only rises). Seeded draws keyed by id (development, retirement, 8B traits) then work for created players unchanged. A clone gets a new id and records `clonedFrom`; renaming never changes an id, so records, statistics and team links follow the id.

### 4.6 Custom-career marking

A game from a non-empty edit set (any mode but Name Correction) shows "Custom players" (and "Unrestricted" when so) on the title's continue card, the career and save lists, the season review, the honours board and the export file name. Every match already records the world hash (`core.ts:73`), so an edited world's matches are distinguishable in archives. [Unverified] No online leaderboard or multiplayer exists (the leaderboards found are in-career statistics, `packages/contracts/src/historical-stats.ts:234`), so marking is the whole of "no unfair advantage", plus keeping scenarios on the base world.

### 4.7 Import and export (E3)

- **JSON** files: the edit set itself (at most 2 MB, as world copies) and the name layer file. Downloadable templates generated from the base world: "full" (every player's current values) and "names only" (id and name).
- **Pipeline**: size check; strict UTF-8 JSON parse; strict schema; base world hash must match; every id must exist (or be a created id in the file); no duplicate ids; ranges by the file's mode; role and style coherence; build the effective world; squad rules; then a **preview** (counts of players, fields and created players; original against new per player; warnings such as duplicate display names or values beyond Realism). Apply is one IndexedDB transaction; the previous set is kept as a backup row; abort leaves everything as it was.
- **Missing fields** mean "no change" (unlike the roster import, which fills 50).
- **Matching** is by `playerId` only. Names are never used to apply a change; a names-only file with unknown ids is refused with the list.
- **Conflicts** when importing into an existing set: replace the set, merge with the file winning, or merge with the current set winning; the preview lists every conflicting field.
- **CSV**: only if the owner allows (Q2). If allowed: a fixed column list (`playerId`, `name`, then `T20.defence` and so on), the RFC 4180 subset (quoted fields, doubled quotes, no multi-line fields), a small hand-written parser with no dependency, converted to the JSON model and passed through the same pipeline. [Unverified] The owner's earlier rule for the Australian data, "do NOT build a CSV loader, parser or runtime importer", is quoted from the brief; its original was not found in the repository.

### 4.8 Validation summary

Schema strictness; base hash; id existence and uniqueness; ranges by mode; role, style, keeper and bowler rules; squad sizes (20 at creation; a created player replaces a chosen player, who leaves an exhibition world or becomes a free agent in a three-tier career, Q14); birth dates as real dates in range; sector weights not all zero; names as 4.4; history bounded; file sizes. Every refusal names the player id and field.

### 4.9 Bundle cost estimate

[Inference, not measured] A lazy `PlayerEditor` chunk of about 25 to 40 KB raw, 8 to 12 KB gzip (for scale: `RosterCareerApp.js` 18,415 raw and 6,137 gzip, `TieredAuctionRoom.js` 5,303 raw, `docs/BUNDLE_BUDGETS.json`), with a hand-drawn SVG radar chart and no chart library. The edit set contract and `applyEditSet` add about 3 to 6 KB raw to `main.js` and to the career workers that start games from a set (`tiered-career.worker.js` 488,407 raw today). First load unchanged if the editor is lazy from the title. E3 adds about 5 to 10 KB raw to the editor chunk, plus about 2 KB for a CSV parser if allowed. Budgets are raised only in the pull request that grows them, as `docs/PERFORMANCE_BUDGETS.md` requires.

### 4.10 Tests

Unit: every editable field round-trips; each Realism and Unrestricted boundary (10, 86, 0, 100, 37, 810, 55, ages 17 and 39) accepted and one past it refused; `applyEditSet` is pure, order-independent and restores exactly the base world when empty; created and cloned ids are unique, stable and never reused; renames keep ids, statistics and team links; V1 copies still mean names and colours only and an edited-ratings V1 copy is refused; V2 copies round-trip and older-version readers refuse them; import: valid, invalid, duplicate ids, unknown ids, oversize, wrong base hash, conflicts, all-or-nothing with a forced failure mid-apply; name layer duplicates refused; old saves and exports of every existing version load unchanged (the existing fixtures). Engine: a seeded, repeatable comparison of distributions (not set results) on edited worlds, for example a high-defence batter's dismissal rate below a low-defence one's across many seeds, run under the hosted suite, never on this busy machine. Selection: computer elevens on an edited world pick by the edited ratings. Browser: open, edit, undo, redo, save, restore, start an exhibition and a three-tier career from a set, the custom marks, at 390 px and at 150 per cent. Large: an edit set touching all 480 players and 200 created players within the size and time limits.

## 5. Questions for the owner

**Q1. Where does the editor sit in the plan?** (a) Fold into plan step 10, "world pack editor"; (b) its own track E2 and E3 now, with step 10 later building on the same edit set. **Recommended (b)**: the World Editor already covers step 10's team and ground names, and the edit set is the piece step 10 would need anyway. [Unverified] The definition of plan step 10 is quoted from the brief; its source was not found in the repository.

**Q2. CSV.** (a) JSON only; (b) CSV allowed for the editor, if the "no CSV loader" rule was only for the Australian data; (c) CSV export only. **Recommended (a) for E3**, with (b) as a small later addition if the owner confirms the rule was dataset-only.

**Q3. Descriptive attributes.** Accept that the 57 descriptive entries (and making any classification an input) change nothing until a calibrated engine release, or a new selection or captain policy version, uses them, each its own stage after E3? **Recommended yes.** No engine probability changes in E2 or E3.

**Q4. Editing during a career.** (a) New games only; (b) also at a season opening, marked; (c) any time. **Recommended (a) for ratings and roles in E2, Name Correction any time.** Mid-career rating edits would break stored invariants: each club's scouting range must contain the true rating (`packages/contracts/src/tiered-scouting.ts:74-82`), and the development ledger records last season's ratings (`player-lifecycle.ts:178-184` of the contracts). (b) can follow as its own stage with rules for those.

**Q5. Staging.** **Recommended**: E2a Name Correction and the edit set for exhibitions; E2b three-tier careers from an edit set; E3 import and export; E4 onwards engine inputs, one calibrated release each.

**Q6. Which games.** **Recommended**: exhibitions and new three-tier careers; the eight-team career keeps the names-only V1 copy; scenarios never edited.

**Q7. Realism numbers.** Approve 10 to 86 per rating, 37 across formats, 810 total, keeper at least 55, ages 17 to 39, sector weights 200 to 1000? **Recommended yes**, since every shipped player passes them. The cost is that profiles like the owner's Wall and Technician meet at 86.

**Q8. Unrestricted and the lifecycle ceiling.** Values above 86 fall to 86 at the first season close. (a) Keep (lifecycle model V1 unchanged); (b) a new lifecycle model version that keeps an edited player's ceiling. **Recommended (a)** with the editor's warning; (b) changes development for the whole game.

**Q9. Unrestricted in careers.** (a) Allowed, career marked "Unrestricted" for good; (b) exhibitions only. **Recommended (a)**.

**Q10. What descriptive data to store.** (a) Identity text only (first name, surname, nickname, height, weight, shirt number); (b) also descriptive ratings (mental, physical and so on), labelled "not used by the game". **Recommended (a)**, following the brief's "no cosmetic attributes": numbers that do nothing invite tuning that changes nothing.

**Q11. 8B traits in the editor.** Once 8B is merged, may the five traits be set for players of a new three-tier career (levels 0 to 2, stored in the edit set)? **Recommended yes**; they are existing career inputs and act only on morale.

**Q12. "Overall" shown.** (a) The role rating (`squad-economy.ts:165-179`, what wages use); (b) the selection sums; (c) both, labelled. **Recommended (c)**, never editable except through Unrestricted's proportional sliders.

**Q13. Name layer plus edit set.** May a three-tier career use the Australian name layer and an edit set together? **Recommended yes**, in the same new world state version, names from the edit set winning where both name a player.

**Q14. Creating players.** (a) A created player replaces a chosen squad player (squads stay at 20); (b) created players start as free agents (three-tier only). **Recommended (a)**, with (b) as an option at the first opening of a three-tier career.

## 6. Evidence for this page

- Read at `main` `ef1f669` and `origin/step8/traits` `f308693`. Shipped-world ranges computed with Python from `packages/data/worlds/fictional-tiers-24-01.json` and `packages/data/worlds/fictional-eight-01.json` (read-only).
- NOT RUN: builds, `npx tsc -b`, unit tests, simulations and browser tests (the machine's cores were reserved for a soak; this pull request changes documentation only).
