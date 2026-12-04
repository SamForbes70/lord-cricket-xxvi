# Owner decisions, 4 December 2026

Recorded by the reviewing AI session. The owner's words were "b, and yes to the new challenges", answering two questions put to them on 4 December 2026: section 13 of `docs/pavilion/stage-c/C6_CALIBRATED_T20_04_ROUND4.md` (pull request #249), and the new one-day scenario checkpoints in pull request #248 (ADR 047).

## 1. `calibrated-t20-04`: accept the field fix's realism cost (option b)

Round 4 (pull request #249) refitted with rotation on a dot as decision 11 of 3 December asked; the refit chose c0 again, and the final candidate `calibrated-t20-04-c4` (identical in every measured match to round 3's `-04-c3`) passes 7 of the 10 pre-registered tests and fails A1, A2 and A3 on train:

- A1 (train): 6 of 32 metrics within ±5%, against 9 for `calibrated-t20-03`;
- A2 (validation): 7 of 32, against 6 for `-03`;
- A3 (train): 6 of 8 adjusted ratios inside their ranges (bowler runs and bowler non-dot below), against 8 for `-03`; validation 7 of 8, against 5.

**Decided: option (b).** The owner accepts these three failures as the cost of the corrected field (field contract 02), so that `-04`, with the field fix, the spell predictability term (k = 1,400) and the off-stump line (s = 3,000, b = 2,000, run cost 1,500), can move towards release. Option (d), a further refit fitting `runs["0"].CONTROL`, is not taken; option (c), a looser choice rule, stays declined.

What this does not change:

- the release rules of 1 December 2026 ([record](OWNER_DECISIONS_2026-12-01.md), sections 1 and 2): `-04` is released in its own pull request, for new matches only; every miss is listed in that pull request, including A1 to A3; the holdout is read once, immediately before release, and its result is published whether it passes or fails;
- no criterion is described as passed that did not pass;
- every saved match, career or tournament stays on the model it started with.

## 2. One-day scenario challenges: the new checkpoints are accepted

Pull request #248 (ADR 047) puts the four one-day scenario challenges on `calibrated-odi-01` with the one-day autopilot V2. The old checkpoints do not occur on the new model, so each challenge has a new seed and a new checkpoint, late in the chase, as listed in ADR 047 (including the retitled "Cup final: two wickets"). **Decided: yes.** The new checkpoints are accepted as they are. Their difficulty labels remain set by hand and unmeasured, as ADR 047 says.

## Second answer, 4 December

The owner's words were "B, yes to directives; red-ball: 1 yes, 2 second round". They answered the questions put to them on pull request #252 and in section 6 of `docs/pavilion/stage-e/E1_RED_BALL_CALIBRATION.md` (pull request #253).

### 3. `calibrated-t20-04` release: projection tables first (option B)

Pull request #252 is not merged as it stands. First, `-04` gets its own likely-total and win-chance projection tables. These are built and measured the same way as those for `calibrated-t20-03`, and every miss is listed. Without them, `-04` exhibitions would show no likely total or win chance. The holdout is not read again. It was read once, for this release, at c1473aa. Option A (merge now) and option C (no release) are not taken.

### 4. Bowling-line and death-yorker directives: switch on

**Decided: yes.** The bowling-line and death-yorker standing orders are switched on in a separate pull request after #252 merges.

### 5. Red-ball (E1, section 6)

1. **Exhibition AI opponent bowling plan: fix it.** It is first confirmed with a failing test. It is then fixed in its own game pull request, with no change to any persisted format, model or AI decision.
2. **No release of `calibrated-red-ball-01` (e4) yet: run a second registered round first.** The round adds a term for twos and threes, and separate bowled and lbw terms. It uses the same splits as E1, and the holdout stays unread.

Not yet decided, so these stay with the owner: whether to change the captain's follow-on and declaration rule; whether exhibitions use weather by default; and whether to run the A11 team-spread experiment. Round 2 keeps the current captain and does not run A11.

## Third answer, 4 December

The owner answered "yes, yes, yes, no, yes", then confirmed which question each answer belonged to. The questions were put to them after the projection tables for `calibrated-t20-04` were measured (pull request #252) and after the bowling-plan fix (pull request #255).

### 6. `calibrated-t20-04`: merge #252 once its full suite is green

**Decided: yes.** #252 releases `-04` for new standalone T20 exhibitions, with its own likely-total and win-chance tables. It merges once its full suite (`verify.yml`) is green. Every miss is listed in `docs/pavilion/stage-c/C6_CALIBRATED_T20_04_RELEASE.md`, as the rules of 1 December require.

### 7. Batch tools: the same bowling-plan fix

**Decided: yes.** The copies of the stored bowling plan in `apps/batch` (`tactical-match.ts`, `exploitation-gates.ts`) are fixed in their own tooling pull request.

### 8. Red-ball captain: change the follow-on and declaration rule

**Decided: yes.** Red-ball round 2 (E2) designs and measures a new, versioned captain rule as a pre-registered research arm. The game's captain then changes in a separate pull request, for new matches only.

### 9. Weather in exhibitions: not on by default

**Decided: no.** Exhibitions keep weather off by default. The weather arm stays a measurement only.

### 10. A11 team-spread experiment: run it

**Decided: yes.** A11 runs inside E2 as a pre-registered experiment. Its result is a proposal only, and the world does not change.

Not yet answered: a tooling pull request for the recurring vitest "Timeout calling onTaskUpdate" error on Windows core.

## Still with the owner

These are unchanged and cannot be done by an agent:

- a listening review of the new match audio;
- the Stage 16 playtest, measurements on the owner's PC and the screen-reader walkthrough;
- the music decision (CD-043);
- repository settings.
