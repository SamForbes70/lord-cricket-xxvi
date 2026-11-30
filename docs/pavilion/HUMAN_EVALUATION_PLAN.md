# Human evaluation plan

Written 30 November 2026 against `main` at `c0a40bb` (merge of pull request #202). Updated the same day: the study build is `main` at `6c0ef48`, after careers slice 2 (section 5.1). Supersedes [PLAYTEST_PROTOCOL.md](PLAYTEST_PROTOCOL.md), which is kept unchanged below a pointer as the record of the 24 November protocol.

> **This is a plan. Nothing in it has been run.** No participant has been recruited, observed, recorded or quoted, and no result exists. Every threshold below is a judgement made before any data, so that results can be read against it honestly afterwards. A handful of sessions gives direction (what to fix, what to look at next), not statistical proof.

It is written for the owner to run, with a few people, no budget and no lab, in person or over a video call, on Windows PCs and possibly a Mac. Results go in plain Markdown under `docs/pavilion/playtests/`, using [playtests/TEMPLATES.md](playtests/TEMPLATES.md), with no participant names.

## 1. If you have only one afternoon

About four hours, one Windows laptop, three people who have not seen the game, plus you.

| Order | What | Time | Who | Why first |
| --- | --- | --- | --- | --- |
| 1 | **Windows hardware check** (section 9), on the most modest laptop you have, from the downloaded zip to a saved and reloaded match | 45 min | you alone | Nobody has played this build on real Windows hardware ([HANDOVER.md](../HANDOVER.md), "Biggest risk"). It also rehearses the setup, so the first participant does not meet a broken install |
| 2 | **Core session** (section 6.2), three times: title to first Quick match, one scenario challenge, the aggression probe, sound on, debrief with SUS | 50 min each, 10 min reset between | three participants, one at a time | Covers the first-session, scenario label, aggression, likely total and first-impression sound questions in one sitting |
| 3 | Write one sheet per person and a five-line summary (section 11) the same evening | 30 min | you | Notes go stale within a day |

If one of the three people is a regular screen-reader user, give them the **screen-reader walkthrough** (section 8) instead of the core session: it is the gap with the least evidence and the clearest pass or fail (the CP13 live regions have never been heard by anyone).

What the afternoon can tell you: whether a new player gets to the first ball unaided, which screens stall people, whether the calibrated T20 feels like cricket, whether all-out attack reads as a fair mistake, and whether the game runs on modest Windows hardware. What it cannot: anything about careers (wait for slice 2, section 5.3), anything about how sound holds up over a whole match, and any number you could quote as a rate.

## 2. Why one plan, and why a new file

The repository already has four pieces of human-testing material, none of which has been run:

| Document | What it is | What happens to it |
| --- | --- | --- |
| [PLAYTEST_PROTOCOL.md](PLAYTEST_PROTOCOL.md) (24 November) | One 45-minute session: first contact, a match, a scenario, free time, debrief | **Superseded by this plan.** Its session becomes the core session (section 6.2) almost unchanged, so anything collected under it stays comparable. A pointer is added at its top; its text is kept |
| [PLAYTEST_SCRIPT_STAGE05.md](../PLAYTEST_SCRIPT_STAGE05.md) | Stage 5 tactical briefing scenarios, written when every match ran on `synthetic-alpha-01` | Superseded for planning; a pointer is added. Its "explain the trade-off you accepted" prompt is reused in strand 1 |
| [verification-close-finish/PLAYTEST.md](../verification-close-finish/PLAYTEST.md) | Automated before and after record plus three debrief questions for captain's highlights | Unchanged (it is an evidence record). Its questions are reused in the scenario task (section 6.4) |
| [M3_HUMAN_ACCEPTANCE.md](../M3_HUMAN_ACCEPTANCE.md) | The owner's 26 October match check | Unchanged (historical evidence) |

**Why a new file rather than rewriting the protocol in place.** The repository keeps dated records as history and adds new documents for new scope ([docs/README.md](../README.md), "Document authority": "Historical reports retain their original counts and limitations"). `PLAYTEST_PROTOCOL.md` is cited by name by [DIRECTIVE_05_2026-11-27.md](DIRECTIVE_05_2026-11-27.md) (working decision 4) and by the [creative production report](creative/CREATIVE_PRODUCTION_REPORT.md), so its path must keep resolving. The new scope (four strands, the calibrated model, listening, screen reader, hardware) is about four times larger than the original. A new file with a pointer in the old one keeps every existing link valid and keeps the 24 November protocol readable as it was given.

## 3. What a handful of sessions can and cannot show

- **Can:** find problems that several people hit; show whether a task is possible at all without help; collect people's own words about what they understood, enjoyed or disliked; show whether the game runs on one specific machine.
- **Cannot:** estimate a rate (a win rate, a share who enjoyed it, a mean SUS score worth comparing with anyone else's); confirm the model's calibration or the accuracy of the likely total or win chance (those were measured over thousands of simulated matches in [C8](stage-c/C8_CALIBRATED_PROJECTIONS.md)); accept a creative category; pass an owner gate.
- Small usability rounds of about five people are commonly used because most of the large problems show up early (Nielsen and Landauer, 1993). [Inference] That rule assumes problems that many people would hit; rarer problems, and anything about taste, need more people or a different method.
- Report counts with their denominator ("3 of 5"), never a bare percentage, and show every individual score.

## 4. What the study is for: the open items it feeds

| Open item | Where it is recorded | Strand and question |
| --- | --- | --- |
| Creative scorecard, ten categories, AI self-score 58 of 100, "Human evidence behind any score: None" | [CREATIVE_PRODUCTION_REPORT.md](creative/CREATIVE_PRODUCTION_REPORT.md), "Human evidence missing" | All four strands; the mapping is in section 4.1 |
| Calibrated model rollout: Quick match, Guided first match, custom T20 and the six T20 scenarios on `calibrated-t20-03`; careers next | [GAMEPLAY_MODEL_V2_2026-11-29.md](../GAMEPLAY_MODEL_V2_2026-11-29.md), [ADR 035](../decisions/ADR-035-GAMEPLAY-MODEL-EXHIBITIONS.md), [ADR 037](../decisions/ADR-037-GAMEPLAY-MODEL-CAREERS.md) | 1A, 1C: does a calibrated T20 feel believable to cricket followers, and does anything feel wrong (scoring level, dismissal mix)? |
| Slog and aggression balance: under `calibrated-t20-03` permanent aggression 4 loses to the computer captain in 54.3% (51.2 to 57.4) of decided simulated matches at 1,000 matches, a modest margin chosen so that "all-out attack is a clear mistake, not a hopeless one" [the record's own Inference] | [C7_AGGRESSION_BALANCE.md](stage-c/C7_AGGRESSION_BALANCE.md), sections 5 and 7 | 1D: does all-out attack feel punished but fair to a person? |
| Scenario difficulty labels set by measured win rate (ADR 036); measured with the autopilot on both sides, not a person against the computer captain; Tail-end chase's interval crosses the 20% boundary; Ten to defend's upper bound is 19.0% | [ADR 036](../decisions/ADR-036-SCENARIO-DIFFICULTY-BY-MEASUREMENT.md), [C8](stage-c/C8_CALIBRATED_PROJECTIONS.md) section 10a | 1B: do STANDARD and ELITE feel different and right to people? |
| Likely total and win chance on a calibrated match: measured Brier 0.105 for the win chance table; the likely total now reads a table from the computer captain's own innings | [C8](stage-c/C8_CALIBRATED_PROJECTIONS.md) sections 4d and 10 | 1A, 1B: do people notice, understand and trust them; do they read "experimental" and "likely" as hedges or as promises? (Not accuracy: see section 3) |
| CP13 keyboard and screen-reader work: focus after each pick, screen titles, moment announcements, settled legality verdict, quiet captions; "No screen-reader walkthrough" | [CP13_ACCESSIBILITY_PERFORMANCE.md](creative/CP13_ACCESSIBILITY_PERFORMANCE.md), "Remaining work" | Strand 3 |
| Per-ball spoken summary: keep the terse caption or announce a sentence. "Decide after a screen-reader walkthrough, not before" | Creative report, "Owner decisions outstanding" | Strand 3 |
| Sound: every cue and sting unheard; "The sounds are thin"; sting and cue tails overlap | [CP09_AUDIO.md](creative/CP09_AUDIO.md), self-critique and "Limitations" | Strand 2 |
| Music, CD-043: synthesised in code, an original recording with a recorded licence, or no music (owner's call) | Creative report, "Owner decisions outstanding" | Strand 2, the music question |
| Windows hardware: load, per-ball pacing, audio output, text over the paintings at real display scaling | Creative report, "Human evidence missing"; [HANDOVER.md](../HANDOVER.md) | Strand 4 |
| Commentary read by a cricket follower | [CP10](creative/CP10_COMMENTARY.md) limitations | 1A, an optional two-minute reading task |

### 4.1 Creative scorecard categories and the evidence each strand gives

The study gives observations and quotations, not a score. Re-scoring the categories is a separate step for the owner or an independent reviewer, citing the sheets.

| Category (marks) | Self-score now | Evidence this study collects |
| --- | --- | --- |
| Original visual identity (10) | 5.5 | 1A first impressions of the title and match screens (unprompted remarks only) |
| Interface design and consistency (15) | 9.5 | 1A and 1C stalls, wrong turns and help needed, by screen |
| Live match presentation (15) | 10 | 1A, 1B, 1D: whether moments, the result card and the situation strip are noticed and understood |
| Player and club identity (10) | 5.5 | 1C: whether clubs and players feel distinct (CP05 and CP06 are not started, so expect little) |
| Career experience and emotional rewards (10) | 5.5 | 1C, only after slice 2 merges |
| Sound and musical identity (10) | 3 | Strand 2, and the sound question in 1A |
| Commentary and narrative (10) | 6 | 1A reading task; strand 2 narration check |
| Statistical visualisation (10) | 6.5 | 1A: whether the full-time charts are opened and read correctly |
| Onboarding and accessibility (5) | 3.5 | 1A time to first ball; strand 3 |
| Performance and creative technical quality (5) | 3 | Strand 4 |

## 5. Build and setup (all strands)

### 5.1 Which build

- **The 19 November release is not suitable.** `alpha-2026-11-19` was built from `ff8284a`, before the calibrated model existed, so every match in it runs on `synthetic-alpha-01`. The GitHub API also lists no downloadable assets on that release (checked 30 November 2026 with `gh api repos/SamForbes70/lord-cricket-xxvi/releases`).
- **Use `main` at a stated commit, from the hosted CI artifact.** Every push to `main` runs the `verify` workflow, whose Windows job builds and smoke-tests `LordCricketXXVI.exe` and uploads the zip as the artifact **`windows-game`** (`lord-cricket-xxvi-windows-<commit>.zip`, kept 30 days).
  - **The study build (owner decision, 30 November 2026: "use the build after careers slice 2"):** `main` at `6c0ef48` (merge of pull request #206, which follows careers slice 2 in #204, the `VERSION.txt` fix in #205 and the break-glass controls in #206). Run [46441346594](https://github.com/SamForbes70/lord-cricket-xxvi/actions/runs/46441346594) (conclusion success), artifact `windows-game` (id 15392346000), which holds `lord-cricket-xxvi-windows-6c0ef48.zip`, 1,661,188 bytes, SHA-256 `0ec93c5d4795bb4e9899653f53bc26c04a30d06e74eb8514ea121a77cc0f616c`. The artifact expires on 30 December 2026. Its `VERSION.txt` reads "unreleased build from main, newer than release alpha-2026-11-19" and lists the engine for each mode. Record the commit from `VERSION.txt` in the unzipped folder on every sheet.
  - Earlier candidate, superseded: `c0a40bb`, run [46343557564](https://github.com/SamForbes70/lord-cricket-xxvi/actions/runs/46343557564), which has no careers slice 2.
  - **One build per round.** Do not change build between participants of the same round. If a fix lands mid-study, start a new round.
  - Downloading an artifact needs a signed-in GitHub account. For a remote participant, download it yourself and share the zip directly; record its SHA-256 (`certutil -hashfile <zip> SHA256` on Windows, `shasum -a 256 <zip>` on macOS) so everyone is known to have the same file.
  - Publishing a new GitHub release for testers is a public deployment and needs the owner's own decision (AGENTS.md, "Reserved decisions"); this plan does not assume one.
- **Fallback if the artifact has expired:** `npm ci`, `npm run build`, `npm run package:game` on a machine with Node.js 22.12 or later writes `release-packages/lord-cricket-xxvi-game-<commit>.zip` (no EXE; it builds one on first run with Windows' own compiler). Record that the fallback was used.

### 5.2 Installing it

- **Windows 10 or 11** ([HOW_TO_PLAY.md](../HOW_TO_PLAY.md)): extract the whole zip (not from the zip preview), then double-click `LordCricketXXVI.exe` or `Play-Lord-Cricket.bat`. The launcher is unsigned by owner decision, so SmartScreen may ask: "More info", then "Run anyway". It opens Edge (or Chrome) in an app window at `http://127.0.0.1:4180/#title`. Stop it with `Stop-Lord-Cricket.bat` or the tray icon's Quit Server. `Install-Lord-Cricket.bat` is the optional per-user install with Start menu and desktop shortcuts and an entry under Settings, Apps.
- **macOS** (optional, for VoiceOver): open Terminal in the extracted folder and run `bash start-game.sh`; it needs Node.js 18 or later or Python 3. [Inference] A Mac without developer tools may prompt to install them when `python3` is first called; allow ten minutes for that. **Nothing has been run on Safari or macOS** (HOW_TO_PLAY, "Known limits"), so record the browser and treat a Safari problem as a finding, not a setup error.
- **Remote sessions:** the participant installs on their own machine while sharing their screen (with consent, section 5.6). Budget an extra 15 minutes, and do the install as the first task, because it is itself evidence for strand 4.

### 5.3 Which engine each mode uses

Check the engine label before each session (the exhibition set-up screen, the scenario cards, the match diagnostic and the About panel name it, for example "calibrated 2026 (calibrated-t20-03)").

| Mode | Engine at `c0a40bb` | At `6c0ef48` (the study build, careers slice 2 merged) |
| --- | --- | --- |
| Quick match, Guided first match, custom T20 exhibition | `calibrated-t20-03` | same |
| The six T20 scenario challenges | `calibrated-t20-03` | same |
| A tied T20 exhibition's super overs | the match's own engine | same |
| **A new career** | `synthetic-alpha-01` (slice 1 has no entry point) | **`calibrated-t20-03`** for every fixture, played or computer-run; career screens name the engine |
| An existing career | `synthetic-alpha-01`, for ever | same (no opt-in at a season boundary, ADR 037) |
| Tournaments, tours, auctions, rain matches, imported rosters, one-day and five-day matches, the six one-day and red-ball scenarios | `synthetic-alpha-01` | same |
| Any match saved before its mode changed | the engine it started on | same |

This plan uses only the calibrated modes; the study build contains slice 2, so the career strand (section 6.5) can run on it. Tournaments, tours and auctions moved to `calibrated-t20-03` in pull request #207 (ADR 038), after the study build: in `6c0ef48` they still run on `synthetic-alpha-01`, and the plan does not use them.

### 5.4 Starting save state

Saves live in the browser profile, tied to the address and port. Every participant starts **clean**: no Continue button on the title, the "Play with sound?" question showing.

- Use a **separate Windows user account** for testing (for example "Playtest"), so your own saves are never at risk. The launcher opens the default Edge profile of whoever is signed in.
- Between participants, in that account: stop the game, open `edge://settings/content/all` (Edge: Settings, Cookies and site permissions, All sites), find `127.0.0.1:4180`, and delete its data. Restart the game and confirm the title shows the sound question and no Continue.
- Alternative with no deletion: give each participant their own port. In a Command Prompt in the game folder, `set PORT=4181` then `LordCricketXXVI.exe` (the next participant 4182, and so on); each port is a separate origin with empty storage. Record the port on the sheet.
- The save and reload task (strand 4, and 1A's optional step) needs storage to persist within the session, so do **not** use an InPrivate window.
- For the scenario task, the six calibrated T20 challenges start with no personal best on a clean profile, which is what you want.

### 5.5 Sound defaults

Sound is **muted by default** and nothing plays before the first click or key press (owner decision of 16 November 2026; CP09). Default volumes: effects 75, crowd 55, interface 50; speech narration off. For strands 1 and 2, let the participant answer "Play with sound?" themselves and record their answer before you say anything; if they choose off, ask once at the start of the match part whether they would turn it on for the session, and record that you asked.

### 5.6 Consent and privacy (all strands)

- Collect only what is needed: a participant code (P1, P2, and so on, per round), cricket familiarity, whether they play management or sports games, the machine and browser used, and for strand 3 their screen reader and how long they have used it. No names, emails, ages, employers or locations in the repository. Keep any contact list outside the repository and delete it when the study ends.
- Health information: strand 2 asks an optional yes, no or prefer not to say about hearing difficulty; strand 3 asks only which assistive technology they use. Record nothing more specific.
- **No audio, video or screen recording without explicit consent**, asked separately for each kind, before the session. The default is handwritten or typed notes only. If someone agrees to a recording, keep it outside the repository, use it only to check your notes, and delete it within 30 days. Never commit a recording, a screenshot showing a face, a name, a notification or a desktop with personal files.
- Read the consent script in [playtests/TEMPLATES.md](playtests/TEMPLATES.md) aloud and note "consent given" with the date. Tell them: the game is fictional and an alpha; it is the game being tested, not them; they can stop at any time without giving a reason; and what will be written down.
- Remove anything identifying from quotations (names of people, places, workplaces) before committing a sheet.
- Do not test with anyone who cannot easily say no to you (for example someone who reports to you at work) unless you are confident they can; if you do, note the relationship type ("friend", "family member") so the bias can be weighed.

## 6. Strand 1: playtests

### 6.1 Participants and recruitment

- **Number:** five to eight people per round for 1A and 1B; three to five for 1C; the 1D probe runs inside the core session, so it has the same people.
- **Profile:** about half who follow cricket closely, about half who know the basics, and at least two who play management or sports games (the 24 November mix, kept). Nobody involved in building the game, and nobody told what changed.
- **Recruiting fairly with no budget:** ask through more than one circle (a cricket club, a games group, workmates, family) so one group's taste does not dominate; aim for a spread of ages and genders without recording them; write down how each person was found ("cricket club", "friend of a friend"). Offer nothing that depends on what they say. A thank-you that every participant gets regardless (a coffee, a mention in the credits if they want one) is fine.
- **Returning players** (anyone who played an earlier build) are useful for 1C but must be marked as such: they have learnt the interface.

### 6.2 The core session (the one-afternoon session: 1A, a short 1B and 1D, about 50 minutes)

The observer does not help unless the participant is stuck for two minutes or asks to stop. Ask them to think aloud. Write what they do and say, not what you think they mean. Times are minutes from the start.

| Part | Time | Read to the participant as written | Observe |
| --- | --- | --- | --- |
| 0. Consent and background | 0 to 4 | Consent script; the two background questions | |
| A. First contact | 4 to 14 | "This is a cricket management game. Start playing however you like." | The sound question answer; which mode they pick; time to first ball |
| B. A quick match | 14 to 28 | If they are not already in a Quick match: "Please start a Quick match and play it as you like. Make the decisions you care about." Let it run; at 28 minutes say "Let's leave this match here." | Decisions taken; reactions; whether they read the likely total and the win chance; moments; stalls |
| C. A scenario | 28 to 36 | "Please open Scenarios and try [the challenge for this participant, section 6.4]. Try to win it from here." | Whether they read the label and briefing; plan; outcome; play again unprompted |
| D. The aggression probe | 36 to 42 | Section 6.6, short form | |
| E. Debrief | 42 to 50 | Questions in section 6.7, then the SUS form | |

Part D of the 24 November protocol (free time, the voluntary replay measure) is kept in the full session (section 6.3), not the afternoon one.

### 6.3 1A: first session, title to first Quick match on the calibrated model (full form, about 45 minutes)

- **Purpose:** can a new player get from the title to a finished calibrated T20 and want another?
- **Must answer:** time to first ball and where people stall (Onboarding, Interface); whether the toss, bat or bowl, batter and bowler picks and routine picks are understood (Live match); whether moments and the result card land (Live match, Career rewards); whether the calibrated scoring feels believable to cricket followers (rollout); whether "Likely total about N" and "Win chance (experimental)" are noticed and read as estimates (C8); first impressions of sound (strand 2 lead-in); voluntary replay.
- **Build and save state:** section 5, clean profile, Quick match on `calibrated-t20-03` (check the label).
- **Script:** the 24 November protocol's parts, with timings: A first contact 10 min; B a T20 to the end 15 min ("Play a T20 match through to the end. Make the decisions you care about"; Finish over and Next key moment are allowed); C one scenario 5 min; D free time up to 10 min ("That is everything we needed. You are welcome to stop now, or keep playing anything you like until the time is up." Do not prompt further); E debrief 5 min plus the SUS form.
- **Optional reading task** (2 minutes, cricket followers only, at the end of part B): ask them to read the last ten commentary lines aloud and say whether any line reads oddly. Record the line and the remark (CP10).
- **Observe** (sheet in TEMPLATES.md): time to first ball; stalls over 20 seconds (time, screen, what unblocked them); wrong turns; help given; comprehension errors (quote them, for example believing a routine pick was theirs, or reading the likely total as a promise); decisions taken by kind (toss, bat or bowl, picks, aggression, bowling plan, field, Next key moment, captain's highlights, routine picks off); reactions and the ball that caused them; whether they opened the full-time charts and read them correctly; part D: kept playing, for how long, doing what.
- **Success criteria (set now) [Inference: thresholds are judgement, chosen to separate "works" from "needs work" for a small round]:**
  - At least four of five (or the equivalent share of the round) reach the first ball with no help.
  - No screen stalls two or more participants for over 20 seconds without a recovery they find themselves.
  - Every participant who finishes the match can say who won and roughly why.
  - No participant states the likely total or win chance as a certainty after seeing the "experimental" label.
  - Believability: no cricket follower names the same scoring or dismissal oddity as another unprompted. If two do, it is a model finding, not a presentation one.
- **Decisions it drives:** a stall shared by two or more people goes into the creative defect register at P1 with the sheet cited; a likely total or win chance misread changes the wording, not the table; a shared believability complaint is filed against the model's known failing gates in C7 section 8 ("batter runs and batter boundary ratios too flat", "death catches and boundary mix", "powerplay dots and wickets") before any new model work.

### 6.4 1B: scenario challenge run (do the new labels feel right?)

- **Purpose:** check ADR 036's labels against how hard the challenges feel to people. The labels came from the autopilot playing both sides; a person against the computer captain may find them easier or harder (ADR 036, Consequences, [Inference]).
- **Must answer:** does a STANDARD challenge feel winnable and an ELITE one feel like a stretch; do people who lose an ELITE challenge think it was fair; do Tail-end chase (17.9%, interval crossing 20%) and Ten to defend (9.4%, upper bound 19.0%) feel like the same tier as Nineteen to defend (6.2%)? Note: **no calibrated T20 challenge is labelled HARD** after ADR 036 (three STANDARD, three ELITE), so the study cannot test the middle label on T20.
- **Participants:** the 1A participants (it follows their match) plus anyone from 1C.
- **Assignment** (counterbalanced, so that order does not decide which one feels harder):

| Participant | First | Second (full session only) |
| --- | --- | --- |
| P1, P5 | Death-overs chase (STANDARD, bat) | Nineteen to defend (ELITE, bowl) |
| P2, P6 | Nineteen to defend (ELITE, bowl) | Death-overs chase (STANDARD, bat) |
| P3, P7 | Level at the death (STANDARD, bat) | Tail-end chase (ELITE, bat) |
| P4, P8 | Ten to defend (ELITE, bowl) | Hold the line (STANDARD, bowl) |

- **Script:** up to 8 minutes a challenge, two attempts allowed. Before the first ball: "Before you start, how hard do you think this will be: easy, fair, hard or very hard?" After the result, before any other question: "How hard was that: easy, fair, hard or very hard?" Then the close-finish questions: "What was your plan? What did it cost you? What would you try differently?" Then: "The card called it [label]. Does that fit?" Leave the result screen open and note whether they press Play again before you speak.
- **Observe:** whether they read the label and briefing; win or loss; attempts; the plan; whether the loss is explained as their choice or as bad luck; Play again unprompted.
- **Success criteria [Inference]:** STANDARD challenges are rated "easy" or "fair" after play by most who try them; ELITE ones "hard" or "very hard" by most; nobody calls an ELITE loss "rigged" or "impossible" without being able to name a choice that might have changed it. Ignore win counts as evidence of the rate: with eight attempts a challenge, any count is consistent with a wide range of true rates [Inference].
- **Decisions it drives:** if people find a STANDARD challenge as hard as an ELITE one (or the reverse), measure that challenge again with the player's side under captain V6, as ADR 036 and C8 section 8 already suggest, before changing any label (a label change resets personal bests); if ELITE losses read as unfair, look at the briefing and captain's highlights wording first.

### 6.5 1C: a short career start (after slice 2 merges)

- **State plainly to yourself before running it:** in the study build (`6c0ef48`) a new career runs on `calibrated-t20-03` (careers slice 2, ADR 037). Check that the career screens name the calibrated engine. On an older build (for example `c0a40bb`) a new career runs on `synthetic-alpha-01`; if 1C is ever run on one, record the engine as `synthetic-alpha-01` and do not use it as evidence about the calibrated career.
- **Purpose:** whether a new player can start a career and play the first fixture, and whether the Clubhouse makes them want the second.
- **Must answer:** Career experience and emotional rewards; Player and club identity; Interface (Squad, Office); whether a calibrated career fixture feels like the quick match they just played (consistency of model across modes).
- **Participants:** three to five; one or two returning players if possible, marked as such.
- **Script, about 35 minutes:** consent 3; "Please start a career with any club, and get ready for and play your first match." 25 minutes, no further prompts (expect the selection room, then Play match or Play captain's highlights; Simulate match is allowed); debrief 7 with SUS.
- **Observe:** time to first fixture; which club and why (quote); whether they open Squad, Office, Season; stalls; whether they notice the engine label and what they think it means; reactions to the result card and the Clubhouse after the match.
- **Success criteria [Inference]:** at least three of four reach their first fixture's result unaided within 25 minutes; at least half say unprompted or in the debrief that they would play the next fixture.
- **Decisions it drives:** priority between CD-025 and CD-039 (champion reveal, new-season moment) and CP05 and CP06 (club and player identity); whether the engine label on career screens needs plainer words.

### 6.6 1D: the aggression question (does all-out attack feel punished but fair?)

- **Purpose:** C7 made permanent maximum aggression measurably lose in simulation, with a modest margin. The question for people is about feel: does going all out from ball one produce a visible, understandable cost, without feeling rigged?
- **What the model predicts (from the repository's records, not from this study):** under `calibrated-t20-03` the extra cost of aggression 4 is concentrated in the powerplay (overs 1 to 6), where a covered lofted shot becomes a catch chance far more often than at aggression 3 (C7 section 4a). A forced aggression 4 first innings averaged 153.7 runs and 9.17 wickets, all out in 66.5% of 200 simulated matches, against 164.3 runs and 7.01 wickets at aggression 3 (C7 section 4b). One person's one innings tells you almost nothing about these numbers [Inference: a single T20 innings varies by tens of runs].
- **Short form (core session, 6 minutes):** start a new Quick match, choose to bat if the toss allows (if not, bowl the first innings with Finish innings and bat the second), and say: "For this part, please have every batter attack as hard as the game allows from the first ball: Aggression 4, or Attack the boundary in captain's highlights. Play through the first six overs." The observer checks that each new batter is set to 4. Then ask the questions below.
- **Full form (about 30 minutes, within-person, counterbalanced):** two innings batting first in two new Quick matches: one all-out (aggression 4 throughout) and one "your own judgement". Half the participants do all-out first. Play each innings to its end with Finish over or Next key moment allowed. [Inference] Counterbalancing matters: people learn the interface in the first innings and will do better in the second either way.
- **Questions (open first, then rated):**
  1. "What happened when you attacked from the first ball?" (open; record words)
  2. "Did the game punish it? How?" (open)
  3. Three statements, each on a 5-point scale from strongly disagree to strongly agree [simple items, not a validated instrument]: "Attacking every ball cost me." "The way it cost me made cricket sense." "The result felt decided by luck rather than by my choices."
  4. Full form only: "Which innings would you rather have played, and why?"
- **Observe:** score and wickets at the end of over 6 (and at the end of the innings in the full form); how the wickets fell (caught in the deep, bowled, run out), from the scorecard; whether they connect the wickets to their choice.
- **Success criteria [Inference]:** most participants say, in their own words, that all-out attack cost wickets early; none of them says it felt rigged or random without being able to point to something specific; and at least one says it would be worth it late in an innings (which is the intended trade: dearest early, C7 section 2).
- **Decisions it drives:** if people do not perceive any cost, the question is presentation first (do moments and commentary make a skied catch visible?) before model; if they perceive it as unfair or random, review the C7 term size (2,300 bp) against the 1,200 bp candidate, which C7 measured as making the trade less steep; any model change is a new model version and needs its own measurement and the owner's approval.

### 6.7 Debrief questions (1A, 1C, core session; ask in this order, record their words)

1. "Tell me about one moment in the match you remember."
2. "Was there a decision you made that changed what happened? What was it?"
3. "Was there anything you did not understand, or that felt like the game decided for you?"
4. "What was the most tedious part?"
5. "Did the cricket feel believable? Anything that seemed off?"
6. "Did you notice the likely total or the win chance? What did you take them to mean?" (only if not already mentioned; do not point at them first)
7. "How much did you enjoy that, from 1 (not at all) to 5 (a lot)? Why that number?" (single simple item, as in the 24 November protocol, kept for continuity; the reason matters more than the number)
8. "If this were on your computer at home, would you play another match? Why or why not?" (compare with what they did in free time)
9. Then hand over the SUS form (section 10).

Owner decision, 30 November 2026: the round uses the single 1 to 5 enjoyment item (question 7) for every session. The Intrinsic Motivation Inventory subscale (section 10) is not used in this round; do not change instrument mid-round.

## 7. Strand 2: listening test

- **Purpose:** nobody has heard any cue or sting (CP09: "Listening test NOT RUN"). Find out whether each sound is identifiable, comfortable and wanted, whether the mix holds up over a whole match, and whether people want music (input to CD-043).
- **Must answer:** Is each ball cue identifiable without looking (dot, runs, four, six, wicket, over, milestone)? Do the moment stings read as broadcast graphics or as phone notifications (CP09 self-critique 1)? Do stings clash with cues (self-critique 5, overlapping tails)? Is anything too loud, too quiet or annoying at defaults, and after 20 minutes? Is the crowd murmur noticed and tolerated? Does Brief sound different enough from Full? Is speech narration usable? Does the person want music, where, and what kind?
- **Participants:** three to five, with no self-reported hearing difficulty for the main judgement; one person who uses hearing aids or captions is valuable if they want to take part (record only "self-reported hearing difficulty: yes"). At least two should follow cricket on television or radio, because the reference is broadcast sound.
- **Equipment:** each participant hears both **headphones** (any ordinary pair; record the type: in-ear, on-ear, over-ear) and **laptop speakers** (record the laptop). Room: quiet, but not silent (a normal room is the real use). Volume: set the operating system volume once, at a level the participant chooses as comfortable with the first sound, then leave it; record it. If possible, one pass in Edge and one in Firefox (CP09 asked for both); otherwise record the browser.
- **Build and setup:** section 5, clean profile, sound turned on by the participant at the title. Default in-game volumes (effects 75, crowd 55, interface 50).
- **Script (about 55 minutes):**

| Part | Time | What | Device |
| --- | --- | --- | --- |
| 0. Consent, background, device check | 0 to 5 | | |
| 1. Free play | 5 to 15 | Quick match ball by ball for at least three overs, Match moments on Full. "Tell me about any sound you notice." | headphones |
| 2. Ears only | 15 to 25 | The participant turns away or closes their eyes; the observer presses Next delivery. After each sound: "What do you think just happened?" Aim for at least 12 balls, including a four or six and a wicket if they come (they may not; record what occurred) | headphones |
| 3. Rate each sound | 25 to 32 | For each cue heard so far, on the listening sheet: identifiable (yes, unsure, no), loudness (too quiet, about right, too loud), pleasant (1 to 5), annoying after repeats (yes, no). Moments: switch Match moments to Brief for an over, then Off. | headphones |
| 4. A longer stretch | 32 to 45 | Continue the match to the end or for 13 minutes: Finish over and Next key moment allowed, as they would play. Note the crowd murmur. Speech narration on for two overs (Settings, sound), then off. | laptop speakers |
| 5. Questions | 45 to 55 | Below | |

- **Questions (in this order):**
  1. "How did the sound change the match for you, if at all?"
  2. "Was any sound annoying by the end? Which?"
  3. "Was anything missing?" (record unprompted mention of music before asking 4)
  4. "The game has no music at present. Would you want music? Where: the title, the menus, during play, none?" Then: "What kind?" (record words; do not offer examples)
  5. "Headphones or speakers: which sounded better, and what was different?"
  6. Narration: "Would you leave the spoken commentary on? Why?"
- **Observe:** identification answers against what happened (the observer writes the true event before the participant answers); any wince, volume change, or mute; how long until they mute, if they do.
- **Success criteria [Inference]:** in the ears-only part, fours, sixes and wickets are identified correctly in most attempts by most participants (dots and runs are expected to be confused more); no cue is rated "too loud" by two or more participants on either device; no participant mutes the game during part 4; stings are not described as notifications by two or more.
- **Music (CD-043):** the study cannot compare music options, because none exists to play. It can tell you whether people notice the absence unprompted and where they would want it. [Inference] An unprompted mention by several people supports giving music priority; the choice of approach (synthesised in code, an original recording with a recorded licence, or none) stays the owner's, and whichever is built needs its own listening round before it is scored.
- **Decisions it drives:** a cue misidentified or disliked by two or more gets a revised synthesis in a follow-up CP09 slice, citing the sheets; a loudness complaint changes the default gain for that cue only; repeated sting and notification comparisons change the sting design; the music answers go to the CD-043 decision; the sound category may be re-scored only with these sheets cited.

## 8. Strand 3: screen-reader and keyboard walkthrough

- **Purpose:** CP13 made a Quick match playable by keyboard alone and redesigned the live regions (a settled legality verdict, one announcement per moment, quiet captions during runs, focus kept after each pick, titled screens). All of it is "reasoned, not heard". This strand is the first time a screen reader is run over it.
- **Must answer:** Can a Quick match be played from the title to the result by keyboard only with NVDA (and VoiceOver if a Mac is available)? After each pick and each Next delivery, where is focus, and is it announced? Are moments announced once, and the result? Is the field legality verdict spoken when it changes, and not otherwise? Is the per-ball caption ("0.3 · 1", "FOUR!") enough, or would a sentence (bowler, batter, runs, score) be better (the outstanding design decision)? Do headings and landmarks let a user find the score, the decision and the commentary? Does the tab title name the screen? Is the Clubhouse usable (if time)?
- **Participants:** **at least one regular screen-reader user if at all possible**, on their own machine with their own settings, which is how they really play; two or three in total if you can. Recruit through more than one route (for example a local blindness or low-vision organisation, an online community of screen-reader users, or someone in your own circle), explain that it is a fictional alpha and a 60-minute session, and let them choose remote or in person. Be mindful that screen-reader users are asked to test things often; keep it short and do not ask for more than one session. Sighted keyboard-only testers (no screen reader) are a useful separate check of focus and visible focus, and can be anyone from strand 1.
- **If only sighted testers are available, say so plainly in the record.** A sighted person learning NVDA for the session can confirm that something is announced or not, and where focus lands. They cannot judge whether the game is efficient or pleasant to play by ear, they navigate differently from a daily user, and they tend to look at the screen to recover. Such a walkthrough is a **defect check, not an accessibility acceptance**, and the earlier screen-reader gate stays "owner declared with no measurement stored" until a regular user has played it.
- **Equipment and build:** Windows with the current NVDA release (record its version), in Edge, Chrome or Firefox (record which; Firefox and Chromium browsers both have a fair share of NVDA users [Inference]). macOS: VoiceOver (Command F5) in Safari or Chrome, recording that Safari is untested. Section 5 build, clean profile. Sound may stay off (the game is muted by default); NVDA speech is what matters. With consent, turn on NVDA's Speech Viewer (NVDA menu, Tools, Speech Viewer) so the spoken text is visible to the observer and can be copied into the sheet as text; it is not an audio recording. VoiceOver's caption panel does the same on a Mac.
- **Script (about 60 minutes; a regular user drives, the observer only reads the task):**

| Part | Time | Task, read as written | Observe |
| --- | --- | --- | --- |
| 0 | 0 to 5 | Consent; "Which screen reader and browser do you normally use, and for how long?" | |
| 1 | 5 to 12 | "This is the title screen of a cricket management game. Find out what is on it and start a Quick match." | Is the sound question met first; heading structure (H, 1); the tab title (NVDA+T) |
| 2 | 12 to 25 | "Play the toss, choose to bat or bowl, and pick your opening players." | After each pick: where focus lands and what is spoken; any silence; any repeated announcement |
| 3 | 25 to 38 | "Play a few balls one at a time, then use Finish over." | Per-ball caption heard?; moment announcements (four, six, wicket); anything announced during Finish over that should not be (CP13: quiet during runs) |
| 4 | 38 to 45 | "Find the current score, the batters and the bowler without moving off the decision." | Landmarks (D) and headings; how long it takes |
| 5 | 45 to 50 | When bowling: "Change the field to put one more fielder on the boundary." (Observer: in the powerplay this may make the field illegal) | Is the legality verdict spoken once when it settles, and not again? |
| 6 | 50 to 55 | "Finish the match." (Finish match stops at their own decisions) | Is the result announced; can they find the scorecard |
| 7 | 55 to 60 | Questions below; Clubhouse only if time remains (Career, pick a club, "What does this screen tell you?") | |

- **Questions:** "What was hardest?" "Was anything announced that you did not need, or too often?" "Was anything missing that you needed to know?" "After each ball, would you rather hear the short caption or a sentence with the bowler, batter, runs and score?" "Would you play this again?" A regular user may also complete SUS (section 10) if willing.
- **Sighted keyboard-only check (15 minutes, no screen reader):** title to the first ball and three Next deliveries with Tab, Shift+Tab, Enter and Space only. Count Tab presses before each action (CP13 measured at most 7 in its automated run); note any moment the focus indicator cannot be seen, for example over the ground painting.
- **Success criteria [Inference]:** a regular screen-reader user completes the match to the result with no observer help other than reading tasks; focus is announced after every pick; every wicket and the result are announced once; no false legality announcement; tab title names the screen. For sighted testers, the same items as a checklist, labelled "sighted tester".
- **Decisions it drives:** the per-ball caption or sentence choice (creative report: "Decide after a screen-reader walkthrough, not before"); any focus or announcement failure is a P1 defect with the Speech Viewer text as evidence; the Onboarding and accessibility category may be re-scored only with these sheets cited; the owner may then decide whether the screen-reader gate gets real evidence attached (it stays owner declared until the owner says otherwise).

## 9. Strand 4: Windows hardware check

- **Purpose:** every measurement so far is from a Linux container or hosted CI. Run the real download on real, modest Windows hardware, from the zip to a saved and reloaded match.
- **Must answer:** Does the zip download, extract, pass SmartScreen and start on a modest laptop? How long to the title, and to the first decision of a Quick match? Does a full match play without stalls? Does audio come out? Does text over the paintings stay readable at the laptop's own display scaling? Do save, reload, export and import work? Do Install, Stop and uninstall work?
- **Who:** the owner, plus any participant willing to run it on their own laptop (remote is fine). One machine is useful; two or three different ones are better.
- **Machine:** the most modest Windows 10 or 11 laptop available: for example two or four cores, 4 to 8 GB of memory, integrated graphics, on battery for one run if possible. Record from Settings, System, About and Task Manager: CPU model and cores, memory, storage type (SSD, eMMC or hard disk) if known, graphics, Windows edition and version (`winver`), display resolution and scaling (Settings, Display), browser and version, power mode, whether Node.js or Python is installed (it changes the launcher path).
- **Not the reference-hardware measurement.** [PERFORMANCE_BUDGETS.md](../PERFORMANCE_BUDGETS.md) defines eight budgets measured by an automated harness on a four-core, 8 GB host. A stopwatch check cannot pass or fail them; record stopwatch times as observations only. If the owner wants the budgets measured, that is a separate run of `npx playwright test --config playwright.acceptance.config.ts` on a qualifying host ([LOCAL_ACCEPTANCE_COLLECTOR.md](../LOCAL_ACCEPTANCE_COLLECTOR.md)).
- **Script (about 45 minutes; times by phone stopwatch, each to the nearest second):**

| Step | What | Record |
| --- | --- | --- |
| 1 | Download the zip (section 5.1); check its SHA-256 | size, hash, browser warnings |
| 2 | Extract all | time; any antivirus prompt |
| 3 | Double-click `LordCricketXXVI.exe` (first run) | SmartScreen steps; time from double-click to the title screen fully shown |
| 4 | Close and start again (second run) | time to title again |
| 5 | Title, Play with sound: on; Quick match | time from click to the toss decision |
| 6 | Play two overs ball by ball | does each ball feel immediate or laggy (immediate, slight delay, noticeable delay); sound plays on speakers |
| 7 | Finish match (answer your own decisions) to the result | time from the first Finish match to the result screen; any freeze over 2 seconds |
| 8 | Task Manager, Processes, the Edge app window group | memory shown, as an observation |
| 9 | Start a second Quick match, play to over 3, close the window, stop the game with `Stop-Lord-Cricket.bat`, start it again | Continue offered; the match resumes at the same ball |
| 10 | Settings, Export .lcxxvi; then import it | file saved; import succeeds |
| 11 | Look at the title and match screens at the laptop's own scaling, then at 150% if it is not already | any text over the painting that is hard to read (note where) |
| 12 | Optional: `Install-Lord-Cricket.bat`, start from the Start menu shortcut, uninstall from Settings, Apps | works; saves survive (they live in the browser) |

- **Success criteria [Inference: no budget exists for first load, so these are judgement]:** the game starts without help beyond the documented SmartScreen step; the title appears in under 30 seconds on first run; no freeze over 2 seconds during the match; sound plays; the saved match resumes at the same ball after a restart; export and import succeed. Any failure is a finding with the exact error text.
- **Decisions it drives:** a start-up failure blocks every other strand on that kind of machine and is fixed first; slow load on modest hardware supports setting the bundle and load budget the creative report lists as an owner decision (CD-051); unreadable text over the paintings at real scaling is a P1 against CD-054; results go in a dated record beside PERFORMANCE_BUDGETS.md, as the creative report asks, without changing the gate status.

## 10. Instruments

Only standard instruments or simple, plainly labelled questions are used. No statistic is computed beyond counts and individual scores.

| Instrument | Use | Reference | How to report |
| --- | --- | --- | --- |
| **System Usability Scale (SUS)**, ten items, 1 to 5 agreement | 1A, 1C, core session; optional in strand 3 | Brooke, J. (1996). SUS: a "quick and dirty" usability scale. In P. W. Jordan, B. Thomas, B. A. Weerdmeester and I. L. McClelland (eds), *Usability Evaluation in Industry*, pp. 189 to 194. London: Taylor and Francis. Interpretation: Bangor, A., Kortum, P. T. and Miller, J. T. (2008). An empirical evaluation of the System Usability Scale. *International Journal of Human-Computer Interaction*, 24(6), 574 to 594, doi:10.1080/10447310802205776 | Score each form the standard way (odd items: response minus 1; even items: 5 minus response; sum times 2.5, giving 0 to 100). Report every participant's score. No pass mark is set, because a mean of five scores cannot support one; compare rounds only with the same tasks |
| **Single enjoyment item**, 1 to 5, with "why" | 1A, 1C, core session | Not a validated instrument; kept from the 24 November protocol for continuity | Every score with its reason; never an average over fewer than ten people |
| **Intrinsic Motivation Inventory, interest and enjoyment subscale** (not used in this round: owner chose the single item on 30 November 2026) | 1A, 1C | Ryan, R. M. (1982). Control and information in the intrapersonal sphere: an extension of cognitive evaluation theory. *Journal of Personality and Social Psychology*, 43(3), 450 to 461. McAuley, E., Duncan, T. and Tammen, V. V. (1989). Psychometric properties of the Intrinsic Motivation Inventory in a competitive sport setting: a confirmatory factor analysis. *Research Quarterly for Exercise and Sport*, 60(1), 48 to 58, doi:10.1080/02701367.1989.10607413 | Copy the item wording from the published scale, record which version, adapt only "this activity" to "this game", and report each person's subscale score |
| Aggression statements, difficulty ratings, listening ratings | 1B, 1D, strand 2 | Simple questions written for this plan, **not validated** | Counts per answer, with quotations |

SUS uses "system" in its items; replacing it with "game" is a common adaptation. Record that the adapted wording was used. The items are in [playtests/TEMPLATES.md](playtests/TEMPLATES.md).

## 11. How to record results

- Make a folder per round: `docs/pavilion/playtests/<YYYY-MM-DD>-<round>/` (for example `2026-12-06-r1`).
- One sheet per participant per strand, from [playtests/TEMPLATES.md](playtests/TEMPLATES.md): `P<n>-1.md` (playtest), `P<n>-2.md` (listening), `P<n>-3.md` (screen reader), `H<n>-4.md` (hardware, one per machine). Participant codes restart each round. **No names.**
- One `SUMMARY.md` per round, from the template: build commit, dates, who was recruited and how (as categories), counts with denominators, quotations behind each finding, a ranked problem list (how many hit it, how badly), results against each success criterion in section 6 to 9 as **MET, NOT MET or NOT RUN**, and the decisions proposed.
- Commit sheets through a pull request like any other change. Each defect raised cites the sheet and quotation it came from (as the 24 November protocol required).
- Never edit a committed sheet to change what was observed; add a dated correction underneath.
- No result moves a ledger row to HUMAN TESTED or ACCEPTED, and no owner gate is marked passed, without the owner's own words.

## 12. Timeline (realistic, with a handful of people)

| When | What |
| --- | --- |
| Week 0 | Owner decisions in section 15. Download the build and check it. Run strand 4 yourself (also the pilot). Try the core session on one friendly person who will not be a participant, and fix the script, not the game. |
| Week 1 | The one-afternoon core sessions (three people). Write sheets that evening and a summary within two days. |
| Week 2 | Listening sessions (three to five, about an hour each, can be one evening). Screen-reader walkthroughs as people are available; the recruiting may take two or three weeks. |
| Week 3 | Career sessions (1C) if slice 2 has merged; otherwise defer. Further 1A and 1B sessions to reach five to eight. Hardware check on one or two participants' laptops. |
| Week 4 | Round summary; defects filed with citations; owner decides what to change. A second round only after changes, on a new build, with new participants for 1A. |

[Inference] Expect about one in five scheduled sessions to be cancelled or cut short; plan one spare person per strand.

## 13. Facilitator checklist

Before the day:
- [ ] Build downloaded; `VERSION.txt` commit and zip SHA-256 written down; one build for the whole round
- [ ] Testing Windows account set up; site data for `127.0.0.1:4180` empty (or a fresh `PORT`)
- [ ] Engine labels checked: Quick match and the T20 scenarios show calibrated-t20-03; career shows the engine you expect (section 5.3)
- [ ] Headphones and speakers tested; NVDA installed and Speech Viewer working (strand 3)
- [ ] Sheets printed or open from TEMPLATES.md; SUS forms ready; stopwatch
- [ ] Scenario assignment for each participant code (section 6.4); 1D order (full form)
- [ ] Consent script ready; recording off unless agreed

At the start of each session:
- [ ] Consent read and noted, including each kind of recording separately
- [ ] Participant code written; background questions asked; nothing else personal written
- [ ] Clean start confirmed: the sound question shows and there is no Continue

During:
- [ ] Read instructions as written; do not demonstrate; do not say "good" or "right"
- [ ] Help only after two minutes stuck or when asked to stop; write down exactly what you said
- [ ] Note the time of each stall, reaction and comprehension error, with quotations

After:
- [ ] Debrief questions in order, open before rated; SUS last
- [ ] Thank them; delete any recording within 30 days; keep contact details out of the repository
- [ ] Reset the save state; write the sheet the same day

## 14. Risks and how this plan limits them

| Risk | Effect | Mitigation |
| --- | --- | --- |
| **Small sample** | Any count can be chance; one person's taste looks like a pattern | Counts with denominators; act on problems several people hit; treat single remarks as leads; no averages of fewer than ten scores; no percentages without counts |
| **Leading questions** | People agree with the observer | Open questions before rated ones; no mention of music before asking what was missing; no pointing at the likely total before asking if it was noticed; instructions read as written |
| **Learning effects** | The second task always goes better | Counterbalance the scenario pair and the 1D innings order; mark returning players; new people for 1A in each round |
| **Observer effect and friendliness** | Friends and family are kind; people try harder when watched | Recruit across several circles; record the relationship type; voluntary replay judged by behaviour in free time, not by the answer |
| **The owner as observer** | The builder sees what they hope to see | Write what happened, not what it meant; quote; if possible, have a second person observe one session and compare notes |
| **Build drift** | Results from two builds mixed | One build per round, commit on every sheet |
| **Model change between sessions** | 1C on the wrong engine | Check the engine label before each session; 1C only after slice 2 |
| **Setup failure** | A session spent installing | Strand 4 run first as a pilot; spare clean port; extra 15 minutes for remote installs |
| **Sighted screen-reader testers** | Overconfident accessibility conclusions | Labelled "sighted tester"; treated as a defect check, not acceptance (section 8) |
| **Privacy slip** | A name or face committed | Codes only; recordings outside the repository; check every sheet before committing |
| **Over-reading** | Treating direction as proof, or as acceptance | Section 3; the plan's own success criteria are judgement, labelled [Inference]; nothing here passes a gate |

## 15. What the owner must decide or provide before running it

1. **Which build:** decided 30 November 2026: `main` at `6c0ef48`, the first build after careers slice 2 (section 5.1). Its artifact expires on 30 December 2026; keep a copy of the zip and its SHA-256.
2. **How remote testers get the zip:** share the CI artifact yourself, or publish a pre-release (a public deployment, which is your decision).
3. **A testing Windows account** on the laptop, and the most modest laptop you can borrow.
4. **People:** three for the afternoon; five to eight for the full playtest round; three to five for listening; at least one regular screen-reader user if you can find one, and whether you are content to run strand 3 with sighted testers only if you cannot.
5. **Enjoyment measure: decided.** The owner chose the single 1 to 5 enjoyment item for the whole round (30 November 2026).
6. **Whether any session may be recorded at all**, and where such recordings would be kept outside the repository.
7. **Whether a second observer** is available for at least one session.
8. **A Mac** with VoiceOver, if VoiceOver is to be covered; otherwise strand 3 is Windows and NVDA only, and the record says so.

## Sources

- Repository: [PLAYTEST_PROTOCOL.md](PLAYTEST_PROTOCOL.md), [PLAYTEST_SCRIPT_STAGE05.md](../PLAYTEST_SCRIPT_STAGE05.md), [M3_HUMAN_ACCEPTANCE.md](../M3_HUMAN_ACCEPTANCE.md), [verification-close-finish/PLAYTEST.md](../verification-close-finish/PLAYTEST.md), [CREATIVE_PRODUCTION_REPORT.md](creative/CREATIVE_PRODUCTION_REPORT.md), [CP09_AUDIO.md](creative/CP09_AUDIO.md), [CP13_ACCESSIBILITY_PERFORMANCE.md](creative/CP13_ACCESSIBILITY_PERFORMANCE.md), [GAMEPLAY_MODEL_V2_2026-11-29.md](../GAMEPLAY_MODEL_V2_2026-11-29.md), [ADR 035](../decisions/ADR-035-GAMEPLAY-MODEL-EXHIBITIONS.md), [ADR 036](../decisions/ADR-036-SCENARIO-DIFFICULTY-BY-MEASUREMENT.md), [ADR 037](../decisions/ADR-037-GAMEPLAY-MODEL-CAREERS.md), [C7_AGGRESSION_BALANCE.md](stage-c/C7_AGGRESSION_BALANCE.md), [C8_CALIBRATED_PROJECTIONS.md](stage-c/C8_CALIBRATED_PROJECTIONS.md), [HOW_TO_PLAY.md](../HOW_TO_PLAY.md), [PERFORMANCE_BUDGETS.md](../PERFORMANCE_BUDGETS.md), [HANDOVER.md](../HANDOVER.md).
- Nielsen, J. and Landauer, T. K. (1993). A mathematical model of the finding of usability problems. *Proceedings of INTERCHI '93*, pp. 206 to 213, doi:10.1145/169059.169166.
- Brooke (1996), Bangor, Kortum and Miller (2008), Ryan (1982), McAuley, Duncan and Tammen (1989): section 10.
