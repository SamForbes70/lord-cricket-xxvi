# Creative production report

Studio Production Directive 05 (Creative Production), report on passes CP01 to CP13 as merged to `main` up to `543ec4a` (merge of #193), written 28 November 2026.

> **This is an AI self-score. It is not acceptance.** It was written by the agent that has done most of the creative passes, marking its own work against the directive's target. No person has played, listened to, read or used any of the changed screens with a screen reader. Under the directive ([DIRECTIVE_05_2026-11-27.md](../DIRECTIVE_05_2026-11-27.md)) the target is "subject to independent acceptance. A self-assigned score is not acceptance." Acceptance needs the owner's own words and recorded human evidence (see "Human evidence missing" below). Nothing in this report marks a gate passed, and no ledger row is moved beyond INTEGRATED.

## Result in one table

| | Value |
| --- | --- |
| Overall self-score | **58 of 100** (CP01 baseline: 42 of 100) |
| Lowest category | **Sound and musical identity, 3 of 10 (30%)** |
| Directive target | at least 85 of 100, no category below 70% of its marks |
| Target met | **No.** The total is 27 points short, and eight of the ten categories are below 70% |
| Human evidence behind any score | None. Every point above the baseline rests on automated checks, screenshots and measurements taken by the agent |

## Which rubric this uses

The directive's own 100-point Creative Production Scorecard is **not in the repository**. [DIRECTIVE_05_2026-11-27.md](../DIRECTIVE_05_2026-11-27.md) records only the target ("at least 85/100 on the directive's 100-point Creative Production Scorecard, no category below 70% of its marks"), and [CP01_CREATIVE_AUDIT.md](CP01_CREATIVE_AUDIT.md) says "The directive's own text is not in the repository. The 100-point rubric and the CP02 to CP13 pass numbers are used as relayed in the owner's instruction for this pass". A search of `docs/` for "Directive 05", "85/100", "Creative Production Scorecard" and the category names found no other rubric text.

This report therefore uses **the ten categories and weights of the CP01 baseline score** ([CP01_CREATIVE_AUDIT.md](CP01_CREATIVE_AUDIT.md), "Baseline score"), unchanged, so the two scores can be compared. If the directive's scorecard differs, this report should be re-scored against it.

## How the score was set

- Each category starts from its CP01 baseline. Points are added only where a merged pass recorded evidence (a screenshot, a measurement, a test) that a defect CP01 named is gone or a missing element now exists.
- Half points are used. Where a judgement fell between two values, the lower was taken.
- A category whose quality can only be judged by a person (how it sounds, how it reads, whether it feels rewarding) gets little credit from automated evidence alone. Sound is the clearest case: nothing has been heard.
- An open defect in the [register](CREATIVE_DEFECT_REGISTER.md) holds its category down even where other work landed.
- "Addressed" below means a pass recorded the fix and it is merged to `main`. It does not mean a person has confirmed it.

## Scores by category

| Category | Marks | CP01 | Now | Per cent | Evidence (merged passes) | Held back by |
| --- | --- | --- | --- | --- | --- | --- |
| Original visual identity | 10 | 5 | 5.5 | 55% | Semantic tokens and the night palette ([CP03](CP03_MATCH_BROADCAST.md), `apps/web/src/tokens.css`, #183); chart palette tokens ([CP08](CP08_STATISTICAL_VISUALISATION.md), #187); Georgia gone (CP03 record; no match for "Georgia" in `apps/web/src` at `543ec4a`) | No logo mark or favicon (CD-029: `apps/web/index.html` still has `<link rel="icon" href="data:," />`); one painting for eight grounds (CD-033); flat figures on painted art (CD-034). Image generation is an open owner decision |
| Interface design and consistency | 15 | 6 | 9.5 | 63% | One masthead on every mode screen, words instead of ids and enum spellings, shared table style, no en or em dash in `apps/web/src` with a unit check, Text scale reaching tokens, aligned settings ([CP02B](CP02B_CONSISTENCY.md), `cp02b/screens/`, `tests/unit/cp02b-ui-strings.test.ts`, `tests/ui/settings-scale.spec.ts`, #190); compact career masthead, content from y=290 to y=184 ([CP07](CP07_CLUBHOUSE.md), `cp07/after-metrics.json`, #182) | Tokens are used by the match screen and new work only: unique hex colours in `apps/web/src` CSS are 269 at `543ec4a` (257 outside `tokens.css`) against CP01's 251, and font-size declarations 72 against 60 (CP01's own commands, see Appendix). Open: CD-003 native file inputs, CD-008 squad table (Form still wraps to four lines and the Training select runs past the row in `cp02b/screens/12-squad_after_1366x768.webp`, agent's reading of the capture), CD-036 Office as stacked tables, CD-050 three selected states, CD-009 only in part, CD-010 two navigation rows remain |
| Live match presentation | 15 | 6 | 10 | 67% | Two columns from 1280 px, field from y=2,084 to y=181 at 1366x768, primary advance pair, field labels at least 12 px, legality card 0 contrast failures of 162 ([CP03](CP03_MATCH_BROADCAST.md), `cp03/screens/`, `tests/unit/match-broadcast-cp03.test.ts`, #183); match moments, result card, dismissal text ([CP04](CP04_MATCH_MOMENTS.md), `cp04/screens/`, `tests/unit/match-moments-cp04.test.ts`, #184); balls grouped by over ([CP08](CP08_STATISTICAL_VISUALISATION.md), #187); focus kept on the control used after each ball ([CP13](CP13_ACCESSIBILITY_PERFORMANCE.md), `tests/ui/keyboard-quick-match-cp13.spec.ts`, #193) | Below the jump bar (tactics, scorecard, commentary) the match screen keeps the older form layout (CP03 self-critique 5, CP04 self-critique 5); controls not pinned and the hint line 15 px below the fold at 1280x720 in a career match (CD-012 in part); name-only batter and bowler choice (CD-037); no toss ceremony (CD-038); no per-ball reveal (CD-053); the live field diagram drew a ball on the other side from the wagon wheel and commentary until [ADR-041](../../decisions/ADR-041-SHOT-SECTOR-CONVENTION.md) (1 December 2026) redrew it; the engine's fielder choice still uses the other orientation; result shown three times at full time (CP04 self-critique 1) |
| Player and club identity | 10 | 5 | 5.5 | 55% | Player page names the player once with a neutral award note, ids removed ([CP02B](CP02B_CONSISTENCY.md), #190); portraits in moments, the result card and the Clubhouse squad strip ([CP04](CP04_MATCH_MOMENTS.md), [CP07](CP07_CLUBHOUSE.md)) | Passes CP05 (club identities) and CP06 (player portraits and profiles) not started. Open: CD-035 club cards say nothing about the club, CD-009 prospects without portraits, CD-037, CD-045 skill bars all one gradient, CD-033 |
| Career experience and emotional rewards | 10 | 4 | 5.5 | 55% | Clubhouse front page: next match as the one focal point, last result, table and form guide, board objective, squad news; "Season not started" replaces the misleading "#1" and "0.0% fatigue"; no text on the painting ([CP07](CP07_CLUBHOUSE.md), `cp07/screens/`, `cp07/before-metrics.json`, `cp07/after-metrics.json`, `tests/unit/clubhouse-front-page.test.ts`, #182); result card with Continue to career ([CP04](CP04_MATCH_MOMENTS.md), CP11 section, #184) | No champion reveal (CD-025) and no new-season moment (CD-039); pre-season squad news is a roster, not news (CP07 self-critique 1); injuries, news, board confidence and morale do not exist (CP07 dependencies). Whether any of it feels rewarding has not been tested with a person |
| Sound and musical identity | 10 | 2 | 3 | 30% | Fours, sixes and runs now reach their own cues (they were all classified as dots), balls filed under MILESTONE make a sound, moment stings, sound question in view on first launch ([CP09](CP09_AUDIO.md), `cp09/cp09-metrics.json`, `tests/unit/audio-cp09.test.ts`, `tests/ui/audio-cp09.spec.ts`, #189) | **Nothing has been heard by anyone** (the container has no audio output: CP09 checks table, "Listening test NOT RUN"). No music (CD-043, owner decision on approach). CP09's own self-critique: "The sounds are thin". The extra point is for cues that were unreachable now playing, not for sound quality |
| Commentary and narrative | 10 | 4 | 6 | 60% | Lines specific to the recorded length, contact and sector; captain's notes apart; no list numbering; corpus of 100 T20 matches: dashes 6,137 lines to 0, distinct delivery line shapes 531 to 5,111, repeated three-word openings 8.7% to 0.9% ([CP10](CP10_COMMENTARY.md), `scripts/cp10-commentary-variety.ts`, `cp10/screens/lines-*.txt`, `tests/unit/commentary-cp10.test.ts`, #188) | No person has read it (CP10 limitations); the engine records three facts per ball, so there is little about how the ball behaved; full names in every line; no voices or personalities; red-ball context lines off; narration not listened to |
| Statistical visualisation | 10 | 4 | 6.5 | 65% | Grouped Manhattan with axes and wicket markers, worm with axes and markers per innings, oriented wagon wheel with cricket region names, readable pitch-length bars, shared data-table style, text alternatives; measured contrast 4.18:1 to 15.28:1 for every element that carries information ([CP08](CP08_STATISTICAL_VISUALISATION.md), `cp08/screens/`, `tests/unit/chart-layout-cp08.test.ts`, #187) | Charts appear at full time only (no live analytics, a worker dependency); wagon wheel names rest on a sector convention the live field diagram contradicted until [ADR-041](../../decisions/ADR-041-SHOT-SECTOR-CONVENTION.md); wagon wheel small at 390 px and Text scale 150% (CP08 self-critique 2) |
| Onboarding and accessibility | 5 | 3 | 3.5 | 70% | Title as the front door, Continue, Settings route, coach names and points at the control ([CP12](CP12_ONBOARDING.md), `cp12/cp12-metrics.json`, `tests/ui/title-front-door-cp12.spec.ts`, #191); Quick match always starts a new match ([CP12B](CP12B_QUICK_MATCH.md), `tests/ui/title-new-match-cp12b.spec.ts`, #192); screen titles, focus on route change and after each ball, live region changes in one game 318 to 12, form field boundaries from 1.89:1 to 2.59:1 up to at least 5.19:1, reduced motion settings reach their whole screens, keyboard-only Quick match ([CP13](CP13_ACCESSIBILITY_PERFORMANCE.md), `cp13/cp13-a11y-before.json`, `cp13/cp13-a11y-after.json`, #193) | No screen-reader walkthrough (NVDA, VoiceOver or any other): the live-region design is reasoned, not heard. No career onboarding (CP01). The Settings page's Reduced motion reaches the title, Scenarios, Tournaments and Rain ([CP13B](CP13B_MOTION_SETTING_REACH.md), `tests/ui/motion-setting-reach.spec.ts`). Each ball is announced as one sentence (bowler, batter, what happened, the score) and the caption is no longer announced ([CP13C](CP13C_SPOKEN_BALL_CAPTION.md), `tests/ui/spoken-ball-caption.spec.ts`, #216); not yet heard with a screen reader. Text over paintings is outside what the contrast walk can measure |
| Performance and creative technical quality | 5 | 3 | 3 | 60% | Career, roster career and Rain screens load on demand: `main` script 1,578.49 kB to 1,199.18 kB (385.08 to 287.62 kB gzip); about 97 KB less compressed script on the title, exhibition and tournament routes; no regression in per-ball timings in CP03 and CP04 ([CP13](CP13_ACCESSIBILITY_PERFORMANCE.md), `cp13/cp13-load-before.json`, `cp13/cp13-load-after.json`; [CP03](CP03_MATCH_BROADCAST.md) and [CP04](CP04_MATCH_MOMENTS.md) measurement tables) | `main` still 1.2 MB with Vite's 500 kB warning; workers 768 to 930 kB not examined; bundle and first-load budgets now exist and fail CI when exceeded ([PERFORMANCE_BUDGETS.md](../../PERFORMANCE_BUDGETS.md), `docs/BUNDLE_BUDGETS.json`, #214), set about 10% above the `4995e8b` build, so they stop growth but do not cut size; all timings from a Linux container, none from Windows hardware; time differences within run-to-run noise (CP13). No score change |
| **Total** | **100** | **42** | **58** | | | |

The score rose 16 points from the baseline. The largest gains are where merged passes removed defects that CP01 could see in a screenshot (live match, interface, statistics, commentary). The smallest are where the remaining work is either taste that needs a person (sound) or a pass not yet started (club and player identity, CP05 and CP06).

## Human evidence missing

None of the following exists in the repository. Each is needed before any row can be HUMAN TESTED or ACCEPTED, and before this score can be offered for independent acceptance.

| Evidence | What it would cover | Why it is missing | Where it would be recorded |
| --- | --- | --- | --- |
| Playtests | A new player and a returning player through the title, a Quick match to the result, a career match and the Clubhouse; whether moments, the result card and the front page land | Participants are recruited and observed by the owner (directive, working decision 4). None recorded | [PLAYTEST_PROTOCOL.md](../PLAYTEST_PROTOCOL.md); quoted observations in each CP record |
| Listening tests | Every cue and sting at default and full volume, on headphones and laptop speakers, in Chromium and Firefox; the crowd murmur over a whole match; speech narration | The agent's container has no audio output ([CP09](CP09_AUDIO.md), "Human listening test outstanding") | CP09 record |
| Screen-reader walkthroughs | At least NVDA (Windows) and VoiceOver (macOS or iOS), by a person, over the title, a Quick match to the result and the Clubhouse; the moment announcements, settled legality verdict and quiet captions | No screen reader has been run ([CP13](CP13_ACCESSIBILITY_PERFORMANCE.md), "Remaining work"). The earlier screen-reader gate is owner declared with no measurement stored ([HANDOVER.md](../../HANDOVER.md)) | CP13 record |
| Windows hardware checks | The game played on the owner's PC or other real Windows hardware: load, per-ball pacing, audio output, text over the paintings at real display scaling | Every measurement is from a Linux container or hosted CI ([HANDOVER.md](../../HANDOVER.md): "nobody has played this build on the owner's PC") | A dated record beside [PERFORMANCE_BUDGETS.md](../../PERFORMANCE_BUDGETS.md) |
| Reading of the commentary | Whether the new lines read naturally to a cricket follower | No person has read them ([CP10](CP10_COMMENTARY.md)) | CP10 record |
| Owner acceptance | The owner's own words, with the date, for any pass | Not given for any creative pass | [CREATIVE_PRODUCTION_LEDGER.md](CREATIVE_PRODUCTION_LEDGER.md) |

No participant, quotation, rating or reaction appears in this report, because none has been recorded.

## Ledger changes in this report

Checked on 28 November 2026 with `git log origin/main` and `gh api repos/SamForbes70/lord-cricket-xxvi/commits/<sha>/check-runs`. A row moves from IMPLEMENTED to INTEGRATED (the ledger's own status, "Merged to `main` with both hosted checks green on the final head") only when the pull request's final head **and** the merge commit's own run on `main` are green on every hosted check (pass07a, Windows core, Chromium, Firefox and the combined `windows-browser-acceptance`).

| Row | Pull request | Final head | Head run | Merge commit | Run on `main` | Status |
| --- | --- | --- | --- | --- | --- | --- |
| CP04 (first slice) | #184 | `c7478e1` | [46049768684](https://github.com/SamForbes70/lord-cricket-xxvi/actions/runs/46049768684) green | `8f5f7ef` | [46064330085](https://github.com/SamForbes70/lord-cricket-xxvi/actions/runs/46064330085) green | IMPLEMENTED to INTEGRATED |
| CP11 (first slice) | #184 (with CP04) | `c7478e1` | as above | `8f5f7ef` | as above | IMPLEMENTED to INTEGRATED |
| CP08 (first slice) | #187 | `d4bfd92` | [46073978517](https://github.com/SamForbes70/lord-cricket-xxvi/actions/runs/46073978517) green | `2e6e785` | [46081527920](https://github.com/SamForbes70/lord-cricket-xxvi/actions/runs/46081527920) green | IMPLEMENTED to INTEGRATED |
| CP10 (first slice) | #188 | `bf0a2cf` | [46087902696](https://github.com/SamForbes70/lord-cricket-xxvi/actions/runs/46087902696) green | `bfe629b` | [46095140078](https://github.com/SamForbes70/lord-cricket-xxvi/actions/runs/46095140078) green | IMPLEMENTED to INTEGRATED |
| CP09 (first slice) | #189 | `5caf703` | [46101002079](https://github.com/SamForbes70/lord-cricket-xxvi/actions/runs/46101002079) green | `a6429d9` | [46107497260](https://github.com/SamForbes70/lord-cricket-xxvi/actions/runs/46107497260) green | IMPLEMENTED to INTEGRATED (human listening test still outstanding) |
| CP02B | #190 | `e216795` | [46120468777](https://github.com/SamForbes70/lord-cricket-xxvi/actions/runs/46120468777) green | `f05ecf5` | [46127544301](https://github.com/SamForbes70/lord-cricket-xxvi/actions/runs/46127544301) green | IMPLEMENTED to INTEGRATED |
| CP12 (first slice) | #191 | `6083612` | [46133645696](https://github.com/SamForbes70/lord-cricket-xxvi/actions/runs/46133645696) green | `183ce1e` | [46139417755](https://github.com/SamForbes70/lord-cricket-xxvi/actions/runs/46139417755) green | IMPLEMENTED to INTEGRATED |
| CP12B | #192 | `cca1858` | [46144333831](https://github.com/SamForbes70/lord-cricket-xxvi/actions/runs/46144333831) green | `412f19c` | [46150358986](https://github.com/SamForbes70/lord-cricket-xxvi/actions/runs/46150358986) **red**: Windows Chromium 140 passed, 1 failed (`tests/ui/roster-career.spec.ts`, `locator.setInputFiles: Timeout 10000ms exceeded` waiting for the "Roster JSON" field); `windows-browser-acceptance` failed | **Stays IMPLEMENTED.** Merged, head green, but the merge commit's own run is red. The same test passed on #193's head `e6d8c33`, which contains `412f19c` [Inference: likely intermittent, not caused by CP12B, which does not touch the roster career; not investigated] |
| CP13 (first slice) | #193 | `e6d8c33` | [46161691365](https://github.com/SamForbes70/lord-cricket-xxvi/actions/runs/46161691365) green | `543ec4a` | [46167285341](https://github.com/SamForbes70/lord-cricket-xxvi/actions/runs/46167285341) in progress at 16:53 UTC | **Stays IMPLEMENTED** until that run finishes green |

Unchanged: CP01 stays INTEGRATED (its own note explains why it is not VERIFIED); CP03 and CP07 stay VERIFIED. No row was set to VERIFIED, HUMAN TESTED or ACCEPTED by this report.

## Open defects, consolidated and ranked

From [CREATIVE_DEFECT_REGISTER.md](CREATIVE_DEFECT_REGISTER.md), read against the CP records. The register has annotations for CP02B, CP04, CP08, CP09, CP10, CP12 and CP13, but none for CP03's and CP07's fixes to CD-001, CD-002, CD-004, CD-005, CD-006, CD-010, CD-011, CD-013, CD-014, CD-015 and CD-054 (those passes were written before the register reached `main`). Their state below is taken from the CP03 and CP07 records; annotating the register is listed under remaining work.

**Count, as read here:** of 54 defects, 29 addressed by a merged pass (self-assessed), 1 resolved by the owner (CD-032), 9 addressed in part, 14 open, and 1 unrecorded: CD-007 (P1, "AVAILABLE0.0%" collision) is not claimed as fixed by any pass, though `cp02b/screens/12-squad_after_1366x768.webp` shows "Available" and "0.0%" apart (agent's reading of the capture). No P0. At P1: CD-009 and CD-012 in part, CD-007 unrecorded.

Ranked by player impact and by how far each holds a category below 70%:

| Rank | ID | Pri | State | What is left | Category held back | Blocked on |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | CD-043 | P2 | In part | No music; no cue or sting has been heard | Sound (30%) | Owner decision on music approach; a person with audio output |
| 2 | CD-012 | P1 | In part | Controls not pinned; hint line below the fold at 1280x720 in a career match | Live match | Design: a pinned tray without duplicating controls (CP03 limitations) |
| 3 | CD-009 | P1 | In part | Prospects have no portraits | Player and club identity | CP06 |
| 4 | CD-035 | P2 | Open | Club cards show crest, name and ground only | Player and club identity | CP05 |
| 5 | CD-037 | P2 | Open | Batter and bowler choice is name-only, disabled options first | Live match, identity | CP04 or CP06 follow-up |
| 6 | CD-025 | P2 | Open | No champion reveal | Career | CP11 follow-up |
| 7 | CD-039 | P2 | Open | No new-season moment; page left scrolled mid-Clubhouse | Career | CP07 or CP11 follow-up |
| 8 | CD-033 | P2 | Open | One painting for eight grounds; identical scenario art | Visual identity | Owner decision on image generation |
| 9 | CD-029 | P2 | Open | No logo mark, app icon or favicon | Visual identity | Design; art decision |
| 10 | CD-034 | P2 | Open | Flat vector figures over the painted title art | Visual identity | Owner decision on image generation |
| 11 | CD-036 | P2 | Open | Office is 8,366 px of stacked tables, mixed money formats | Interface | Interface pass |
| 12 | CD-008 | P2 | Open | Squad: Form wraps to four lines, Training select past the row, zero readiness columns | Interface | Interface pass |
| 13 | CD-007 | P1 | Unrecorded | Collision not visible in the CP02B capture; no pass records a fix or a measurement | Interface | A capture at 1920x1080, where CP01 saw it, and a register note |
| 14 | CD-040 | P2 | In part | Wide screens: match screen scales at 2200 px, other screens capped near 1440 px | Interface, live match | Interface pass |
| 15 | CD-010 | P2 | In part | Masthead compacted (content from y=184), two navigation rows remain | Interface | Shared navigation pass |
| 16 | CD-013 | P2 | In part | Career banner is one compact line (CP03) rather than a tag in the header | Live match | Interface pass |
| 17 | CD-003 | P2 | Open | Native "Choose File" inputs | Interface | Interface pass |
| 18 | CD-031 | P2 | In part | Office offer status shows stored spelling ("PENDING_ROUND") | Interface | Spec update with care (CP02B) |
| 19 | CD-053 | P3 | Open | Finish over has no per-ball reveal | Live match | CP04 follow-up |
| 20 | CD-038 | P3 | Open | Toss has no ceremony | Live match | CP04 follow-up |
| 21 | CD-051 | P3 | In part | `main` 1.2 MB; Scenarios, Tournaments, `reviews` chunk and workers not split | Performance | Owner decision on a budget |
| 22 | CD-045 | P3 | Open | Skill bars one gradient regardless of value | Identity | CP06 |
| 23 | CD-050 | P3 | Open | Three different selected states in navigation | Interface | Shared navigation pass |
| 24 | CD-030 | P3 | In part | None in `apps/web/src`; 38 lines with an en or em dash remain in 5 files of `packages/projections/src` (Appendix) | Interface | Projection text pass |

## Remaining work from each CP record

| Pass | Remaining work recorded in its record |
| --- | --- |
| [CP01](CP01_CREATIVE_AUDIT.md) | Audio, speech narration, screen reader, Firefox and Windows captures NOT RUN; flows captured only at their start (recruitment, renewal, youth promotion, auction, tour, tournament matches) |
| [CP03](CP03_MATCH_BROADCAST.md) | Score bug repeats "Match phase"; batters panel wraps at 1280 px; field panel scrolls inside itself at 1280x720 and 1366x768; open slots as heavy as occupied ones; lower match screen untouched; tokens on the match screen only; 2560 px scale-up on the match screen only |
| [CP04 and CP11](CP04_MATCH_MOMENTS.md) | Competition consequence and next fixture not on the result card (needs the career table in the match page); partnership in the score bug (needs a live partnership projection from the worker); result shown three times at full time; Brief mode covers the stage's sentence; hat-trick not across innings |
| [CP07](CP07_CLUBHOUSE.md) | Injuries, news feed, board confidence, morale, contract prompts and live V3 milestones are dependencies, not built; pre-season squad strip is a roster; "rev N" in the save badge (later removed by CP02B); new-season moment |
| [CP08](CP08_STATISTICAL_VISUALISATION.md) | Sector convention decided ([ADR-041](../../decisions/ADR-041-SHOT-SECTOR-CONVENTION.md)); engine fielder choice left for a future model version; analytics during the live match (worker dependency); wagon wheel small at 390 px and 150%; tables behind disclosures |
| [CP10](CP10_COMMENTARY.md) | Sector convention decided ([ADR-041](../../decisions/ADR-041-SHOT-SECTOR-CONVENTION.md)); red-ball context lines off; reviews, super overs and rain events keep older wording; surnames after first mention; "caught behind" never said (the event does not say who caught it) |
| [CP09](CP09_AUDIO.md) | Human listening test; music (CD-043); narration not listened to; super overs, rain and scenarios not played through; sting and cue tails overlap |
| [CP02B](CP02B_CONSISTENCY.md) | Dashes and enum spellings in `packages/projections` text; Office offer status; roster career lacks `text-scale-root` and keeps its copy form; "Inning s 1" wraps at 390 px and 150%; CD-009 in part, CD-050 open; full Firefox `tests/ui` not run locally |
| [CP12](CP12_ONBOARDING.md) | Continue picks one save and does not mention the other; Continue reads full career catalogue rows on each title visit (not measured); roster career not considered by Continue; `HOW_TO_PLAY.md` table names older tabs; career and match keep separate text scale and density |
| [CP12B](CP12B_QUICK_MATCH.md) | Custom match moves the active-save pointer when the setup opens; title note only when Continue offers the match; restored match drawn for a moment before the new one (not measured) |
| [CP13](CP13_ACCESSIBILITY_PERFORMANCE.md) | Screen-reader walkthrough (now including the per-ball sentence from #216); further code splitting; full Firefox `tests/ui` and `tests/m4` not run locally |
| Not started | CP02 proper (tokens across every screen), CP05 club identities, CP06 player portraits and profiles, CP14 integrated creative acceptance |
| Housekeeping | Annotate the register rows fixed by CP03 and CP07; investigate the `roster-career.spec.ts` failure on `main` at `412f19c`; move CP13 to INTEGRATED if run 46167285341 finishes green |

## Owner decisions outstanding

| Decision | Options and what each would change | Recommendation |
| --- | --- | --- |
| **Shot-sector convention** | [ADR 013](../../decisions/013-conditional-delivery-provisional-pack-and-address-registry.md) ("off 0,1,2; straight 3,4; leg 5,6,7"), used by the frozen generator's line weighting, the commentary and the wagon wheel; or [ADR 004](../../decisions/004-configuration.md)'s field template (`packages/data/src/defaults.ts`), which numbers its fielders the other way, is used by the generator's `coveringFielder`, and is how the live field diagram draws. Today the two screens can disagree about the same ball (CP08, CP10) | **ADR 013**, recorded as one versioned sector definition. Then redraw the live field diagram to it (presentation only). Whether the engine's fielder choice follows is a separate decision: changing it changes outcomes and needs a new model version [Inference: from CP08's analysis] Decided 1 December 2026 (owner approval relayed in the session brief): ADR 013 adopted for every display and the live field diagram redrawn to it; the engine's fielder choice is recorded as a known inconsistency for a future model version ([ADR-041](../../decisions/ADR-041-SHOT-SECTOR-CONVENTION.md)) |
| **Image generation that spends credits** | The only image tool available spends credits on a third-party account, a purchase the directive reserves to the owner (directive, working decision 2). Without it, ground paintings, painted figures and a logo stay procedural or hand-made | Owner's call. If approved, set a spend limit and record service, model, date and terms per asset as `docs/design/GROUND_ART_PROMPTS.md` now does for Aster Quay |
| **Music approach (CD-043)** | Synthesised in code (no licence question, limited quality), or an original recording with its licence recorded; or no music | Owner's call; whichever is chosen needs a person to listen before it is scored |
| **Bundle and load budget** | None exists ([PERFORMANCE_BUDGETS.md](../../PERFORMANCE_BUDGETS.md) has eight budgets, none for script size or first load). CP13's measurements are a starting point | Set one if CD-051 is to be closed; without it the category cannot pass or fail on size |
| **Motion setting scope** | Whether the career's Reduced motion (or the match's Highlight motion) should also stop the 0.3 s fades on the title, Scenarios, Tournaments and Rain | Decided (owner, 1 December 2026: "go with your recommendations"): the Settings page's Reduced motion now reaches them and the page says so ([CP13B](CP13B_MOTION_SETTING_REACH.md)) |
| **Fuller spoken per-ball caption** | Keep the terse caption ("0.3 · 1", "FOUR!") or announce a sentence (bowler, batter, runs, score), which adds a second announcement per ball | Decide after a screen-reader walkthrough, not before |
| **Text scale stored separately for career and match** | Unifying them needs a change to stored preferences, which needs a new version identifier and the owner's approval of the versioning (CP12 self-critique) | Owner's call; not to be done without a versioned format |
| **Human testing** | Recruit and observe participants ([PLAYTEST_PROTOCOL.md](../PLAYTEST_PROTOCOL.md)); a listening session; NVDA and VoiceOver walkthroughs; a Windows hardware run | The most useful next step. No row can pass HUMAN TESTED without it, and no score here can be accepted without it |

## Top five next steps

1. Human evidence: one recorded playtest, one listening session, one NVDA and one VoiceOver walkthrough, one run on Windows hardware.
2. Sound: the music decision, then a listening review of every cue and sting (lifts the lowest category).
3. Done 1 December 2026: the sector convention decided and the live field diagram redrawn to match the wagon wheel and commentary ([ADR-041](../../decisions/ADR-041-SHOT-SECTOR-CONVENTION.md)).
4. Player and club identity: start CP05 (club cards with strength, style, budget, board expectation, rival) and CP06 (prospect portraits, selection cards, banded skill bars).
5. Career rewards: a champion reveal and a new-season moment (CD-025, CD-039), with the image generation decision deciding how much art they can carry.

## Validation

| Check | Command | Revision | Result |
| --- | --- | --- | --- |
| Merge with `main` | `git merge-tree --write-tree origin/main HEAD` | `2f5f3a4` (this branch's first commit) on `origin/main` `543ec4a` | PASS (exit 0, tree `0fdeee8`, no conflicts); the commit adding this line is rerun in the pull request |
| Build, typecheck, tests | | | NOT RUN: this change is documentation only |
| CI status of each merge | `gh api repos/SamForbes70/lord-cricket-xxvi/commits/<sha>/check-runs` | the sixteen heads and merge commits in the ledger table above | Recorded above |

## Appendix: counts taken for this report

At `543ec4a`, in a worktree of `origin/main`:

```bash
grep -rhoE "#[0-9a-fA-F]{3,8}\b" apps/web/src --include=*.css | tr A-F a-f | sort -u | wc -l                      # 269 (CP01: 251)
grep -rhoE "#[0-9a-fA-F]{3,8}\b" apps/web/src --include=*.css --exclude=tokens.css | tr A-F a-f | sort -u | wc -l # 257
grep -rhoE "font-size:\s*[^;]+" apps/web/src --include=*.css | sort -u | wc -l                                    # 72 (CP01: 60)
grep -rn "Georgia" apps/web/src                                                                                   # no match
grep -n 'rel="icon"' apps/web/index.html                                                                          # href="data:,"
grep -rc "$(printf '\342\200\223')\|$(printf '\342\200\224')" packages/projections/src | grep -v ":0$"   # en dash (U+2013) or em dash (U+2014)
# field-presentation.ts 6, audio-cues.ts 2, tactical-briefing.ts 13, historical-stats.ts 14, awards.ts 3 (38 lines)
```

The colour and font-size counts are raw counts of distinct values, as CP01 took them. They rose because the new pass stylesheets add values of their own [Inference: not broken down file by file]; they do not show whether those values are tokens or one-off colours.
