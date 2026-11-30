# Human evaluation templates

Templates for [HUMAN_EVALUATION_PLAN.md](../HUMAN_EVALUATION_PLAN.md). Copy a block into a new file in `docs/pavilion/playtests/<YYYY-MM-DD>-<round>/`. **No names, contact details, faces or recordings in the repository.** Participant codes (P1, P2, and so on; H1, H2 for hardware runs) restart each round. No sheet exists yet: nothing has been run.

## Consent script (read aloud, then note "consent given" and the date)

> Thank you for helping. This is a cricket management game that is still being made; everything in it is fictional, and it is an early test version. I am testing the game, not you: if something is confusing, that is the game's fault and exactly what I need to know. Please think aloud as you play. I will not help unless you ask or are stuck for a while, because I want to see where the game fails to explain itself. I will write notes, with times, using a code instead of your name. [Only if asked for and agreed separately: May I also record the screen? The audio? Either recording stays off the project's files and is deleted within 30 days.] You can stop at any time without giving a reason. It will take about [N] minutes. Is that all right?

## Common header (every sheet)

```markdown
- Round and code: <round> P<n>
- Date:
- Strand: 1 playtest / 2 listening / 3 screen reader / 4 hardware
- Build commit (VERSION.txt):
- Zip SHA-256:
- Engine label checked (mode: label seen):
- Machine and browser (name and version):
- In person or remote:
- Observer:
- Consent given (notes / screen recording / audio recording):
- How recruited (category only, for example "cricket club", "friend of a friend"):
- Relationship to observer (none / acquaintance / friend / family / colleague):
```

## Strand 1: playtest sheet (`P<n>-1.md`)

```markdown
# Playtest <round> P<n>

<common header>

- Cricket familiarity: close follower / knows basics / new
- Plays management or sports games: yes / no
- Returning player (played an earlier build): yes / no
- Session form: core (50 min) / 1A full / 1C career
- Scenario assignment (section 6.4):
- 1D form and order: short / full, all-out first / own judgement first

## Timeline
| Time | Screen | What happened | Quote |
| --- | --- | --- | --- |

## 1A measures
- Sound question answer (before any prompt):
- Mode chosen first:
- Time to first ball (mm:ss from first sight of the title):
- Stalls over 20 s (count; each with time, screen, cause, what unblocked it):
- Wrong turns:
- Help given (count; exact words):
- Comprehension errors (quotes):
- Decisions taken (counts: toss, bat or bowl, picks, aggression, bowling plan, field, Next key moment, captain's highlights, routine picks off):
- Reactions (ball or moment, reaction):
- Likely total and win chance: noticed unprompted? quote of how read:
- Full-time charts opened? read correctly?
- Commentary reading task (line and remark), if done:
- Free time: kept playing? how long? doing what? quote:

## 1B scenario
| Challenge | Label | Before: easy/fair/hard/very hard | Attempts | Result | After: easy/fair/hard/very hard | Plan (quote) | Cost (quote) | Would try differently (quote) | Label fits? (quote) | Play again unprompted |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |

## 1C career (only on a build with careers slice 2; engine label seen:)
- Club chosen and why (quote):
- Time to first fixture result:
- Screens opened (Squad, Office, Season, Settings):
- Engine label noticed? what they thought it meant:
- Would play the next fixture (quote):

## 1D aggression
- Innings (all-out): score and wickets after over 6: ; at end: ; how wickets fell:
- Innings (own judgement, full form only): after over 6: ; at end: ; how wickets fell:
- Q1 What happened when you attacked from the first ball? 
- Q2 Did the game punish it? How?
- Q3 (1 strongly disagree to 5 strongly agree) "Attacking every ball cost me": ; "The way it cost me made cricket sense": ; "The result felt decided by luck rather than by my choices":
- Q4 (full form) Which innings would you rather have played, and why?

## Debrief (in order, their words)
1. Memorable moment:
2. Decision that changed what happened:
3. Not understood, or game decided for you:
4. Most tedious part:
5. Believable? Anything off:
6. Likely total or win chance (only if not mentioned):
7. Enjoyment 1 to 5: , why: (or IMI interest and enjoyment subscale score, version:)
8. Play another at home? why:

## SUS (see the form below): item responses 1 to 10: ; score:

## Problems seen
| Screen | What | Severity (blocker / major / minor) | Quote or note |
| --- | --- | --- | --- |
```

## SUS form (hand to the participant; "game" replaces "system")

Each item: 1 strongly disagree, 2, 3, 4, 5 strongly agree. Ask for an answer to every item; if unsure, the middle.

1. I think that I would like to use this game frequently.
2. I found the game unnecessarily complex.
3. I thought the game was easy to use.
4. I think that I would need the support of a technical person to be able to use this game.
5. I found the various functions in this game were well integrated.
6. I thought there was too much inconsistency in this game.
7. I would imagine that most people would learn to use this game very quickly.
8. I found the game very cumbersome to use.
9. I felt very confident using the game.
10. I needed to learn a lot of things before I could get going with this game.

Scoring: for items 1, 3, 5, 7, 9 take the response minus 1; for items 2, 4, 6, 8, 10 take 5 minus the response; add the ten values and multiply by 2.5 (0 to 100). Brooke (1996); see the plan, section 10.

## Strand 2: listening sheet (`P<n>-2.md`)

```markdown
# Listening <round> P<n>

<common header>

- Self-reported hearing difficulty: yes / no / prefer not to say
- Follows cricket on television or radio: yes / no
- Headphones (type: in-ear / on-ear / over-ear):
- Laptop speakers (laptop):
- Operating system volume chosen:
- In-game volumes (effects / crowd / interface / commentary):
- Browser(s):

## Part 2: ears only (observer writes the true event first)
| Ball | True event | Participant said | Correct? |
| --- | --- | --- | --- |

## Part 3: rating each sound
| Sound | Heard? | Identifiable (yes/unsure/no) | Loudness (too quiet/about right/too loud) | Pleasant 1 to 5 | Annoying after repeats (yes/no) | Device | Quote |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Dot (BAT_BALL_DOT) | | | | | | | |
| Runs (BAT_BALL_SINGLE) | | | | | | | |
| Four (BOUNDARY_FOUR) | | | | | | | |
| Six (BOUNDARY_SIX) | | | | | | | |
| Wicket (WICKET_FALL) | | | | | | | |
| Milestone (MILESTONE_CHIME) | | | | | | | |
| Over (OVER_BELL) | | | | | | | |
| Innings change | | | | | | | |
| Result (MATCH_COMPLETE) | | | | | | | |
| Crowd murmur | | | | | | | |
| Moment sting, Full | | | | | | | |
| Moment sting, Brief | | | | | | | |
| Menu and interface clicks | | | | | | | |
| Speech narration | | | | | | | |

- Sting and ball cue overlap noticed? quote:
- Muted or turned down during the session? when and why:

## Questions (their words)
1. How sound changed the match:
2. Annoying by the end (which):
3. Anything missing (record unprompted mention of music):
4. Music wanted? where (title / menus / during play / none)? what kind?
5. Headphones or speakers, which better, what differed:
6. Narration, leave on? why:
```

## Strand 3: screen-reader and keyboard sheet (`P<n>-3.md`)

```markdown
# Screen reader <round> P<n>

<common header>

- Tester: regular screen-reader user / sighted tester (state plainly; a sighted tester's walkthrough is a defect check, not acceptance)
- Screen reader and version: NVDA / VoiceOver / other:
- Years using it (regular users only, optional):
- Browser and version:
- Own machine and settings: yes / no
- Speech Viewer or caption panel text kept (with consent): yes / no

## Tasks
| Part | Task | Completed unaided? | Where focus landed / what was spoken (paste Speech Viewer text) | Problems |
| --- | --- | --- | --- | --- |
| 1 | Title, start Quick match | | | |
| 2 | Toss, bat or bowl, openers | | | |
| 3 | Balls one at a time, then Finish over | | | |
| 4 | Find score, batters, bowler | | | |
| 5 | Field change, legality verdict | | | |
| 6 | Finish match, result, scorecard | | | |
| 7 | Clubhouse (if time) | | | |

## Checklist
- Tab title names the screen: yes / no
- One h1 per screen, headings usable: yes / no / notes
- Focus announced after every pick: yes / no (which not)
- Focus after Next delivery: stays on Next delivery / heading / lost
- Moments announced once (four, six, wicket, result): yes / no
- Nothing announced during Finish over that should not be: yes / no
- Legality verdict spoken once on change, not otherwise: yes / no / not reached
- Per-ball: prefers short caption / sentence / no preference; quote:

## Sighted keyboard-only check (if done)
| Action | Tab presses before it | Focus visible? | Notes |
| --- | --- | --- | --- |

## Questions (their words)
- Hardest:
- Announced but not needed, or too often:
- Missing:
- Play again:
- SUS (optional): score:
```

## Strand 4: hardware sheet (`H<n>-4.md`)

```markdown
# Hardware <round> H<n>

<common header>

- CPU model and cores:
- Memory:
- Storage type (SSD / eMMC / hard disk / unknown):
- Graphics:
- Windows edition, version and build (winver):
- Display resolution and scaling:
- Power: mains / battery; power mode:
- Node.js or Python installed: yes / no / unknown
- Launch used: LordCricketXXVI.exe / Play-Lord-Cricket.bat / installed shortcut

| Step | Observation | Time (s) | Result (OK / problem) |
| --- | --- | --- | --- |
| 1 Download, hash checked | | | |
| 2 Extract | | | |
| 3 First start to title (SmartScreen steps) | | | |
| 4 Second start to title | | | |
| 5 Quick match click to toss decision | | | |
| 6 Two overs ball by ball (immediate / slight delay / noticeable delay); sound plays | | | |
| 7 Finish match to result; freezes over 2 s | | | |
| 8 Task Manager memory (observation only) | | | |
| 9 Close, stop, restart; Continue resumes same ball | | | |
| 10 Export and import .lcxxvi | | | |
| 11 Text over paintings at own scaling and 150% | | | |
| 12 Install, Start menu start, uninstall (optional) | | | |

- Exact error text of any failure:
- Not a reference-hardware budget measurement (PERFORMANCE_BUDGETS.md); stopwatch observations only.
```

## Round summary (`SUMMARY.md`)

```markdown
# Round <round> summary

- Dates:
- Build commit and zip SHA-256:
- Strands run, and sessions per strand (planned / held / cut short):
- Participants (counts by category only): cricket familiarity; game players; returning players; regular screen-reader users / sighted testers; how recruited
- Deviations from the plan:

## Success criteria (from the plan, set before the round)
| Strand | Criterion | MET / NOT MET / NOT RUN | Counts (n of N) | Sheets |
| --- | --- | --- | --- | --- |

## Findings, ranked (how many hit it, how badly)
| Rank | Finding | n of N | Severity | Quotes (sheet and time) | Open item it bears on |
| --- | --- | --- | --- | --- | --- |

## Scores (every individual value; no averages of fewer than ten)
- SUS by participant:
- Enjoyment by participant, with reasons:

## Decisions proposed (for the owner)
-

## Limits of this round
- Sample size and mix; who was missing (for example: no regular screen-reader user); learning effects; observer.
```
