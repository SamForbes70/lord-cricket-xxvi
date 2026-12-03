# Owner decisions, 3 December 2026

The reviewing AI session recorded these decisions on 3 December 2026. The owner answered the open questions with one sentence, quoted exactly below. Each question and the recommendation it accepts are written out here, so the record does not depend on the conversation.

> go with your recommendations on the open questions

## 1. "c%" in the 2 December answer means C5

The record of 2 December ([OWNER_DECISIONS_2026-12-02.md](OWNER_DECISIONS_2026-12-02.md), section C) took the owner's "c%" to mean C5. That reading is now confirmed. Decision C5 stands: the one-bouncer-an-over rule is enforced only in the directive compiler.

## 2. C2: line and death-yorker directives wait for `calibrated-t20-04`

**Decided: yes.** Bowling-line directives and death-yorker directives are not added until `calibrated-t20-04` exists. The reason is in `docs/design/TACTICAL_DIRECTIVES.md`, which found:

- on the current models the stumps line beats every other line;
- a yorker on every death ball beats any varied death plan, because nothing penalises being predictable.

C3 and C4, decided on 2 December, already set out what `-04` must contain: the field-orientation fix, a predictability term and a line term.

## 3. ODI release: accept the captain's remaining misses

**Decided: yes.** For the tactical captain, the candidate `s4b-3` is within ±5% of real ODIs on 25 of 41 metrics against train and 20 of 41 against validation. Its remaining misses are listed in Part B3 of `docs/pavilion/stage-d/D1_STAGE4_ODI_CALIBRATION.md`.

The owner accepts these misses for release. Accepting them changes three things only:

- every miss is still listed in the release pull request;
- the rule of 1 December still applies, so the holdout is read once, at release;
- no criterion is marked passed.

## 4. ODI release: one-day autopilot fixed first, in its own pull request

**Decided: yes.** Before `calibrated-odi-01` is released, the one-day autopilot gets its own pull request as a new, versioned autopilot change. That autopilot runs computer one-day matches.

The change is needed because the current autopilot holds aggression at 2 for the whole innings. With s4b-3 that gives:

- first-innings totals 7.3% above real;
- far too few all-outs: 22% of innings, against 33% in real ODIs.

The existing autopilot version stays unchanged for every saved match.

## 5. Streaming career export: yes

**Decided: yes.** Career export and import become streaming, so a whole career's match archives are not held in memory at once. This follows the 2 December soak addendum, `docs/verification-stage16/LONG_CAREER_SOAK_ADDENDUM_2026-12-02.md`: the soak ran out of its 4 GiB memory limit in season 16.

The rule for this work is:

- the export file format stays byte-identical unless the change needs a new version;
- any new version must keep the old one readable.

## Second answer, 3 December

Later on 3 December the owner answered two more questions. The answer is quoted exactly:

> 1 yes, 2, yes to all 5.

### 6. Release `calibrated-odi-01` although its holdout failed

**Decided: yes.** Pull request #239 releases `calibrated-odi-01` (the research candidate `s4b-3`) for new one-day exhibitions. Its single holdout read, made after the model was frozen, failed the ±5% band:

| Arm | Train | Validation | Holdout |
| --- | --- | --- | --- |
| Tactical captain | 25 of 41 | 20 of 41 | 17 of 41 |
| One-day autopilot V2 | 24 of 41 | 18 of 41 | 15 of 41 |

Sections 3 above and 2 of the 1 December record did not say what happens when the holdout itself fails. The owner decided to release with these conditions:

- the holdout result is published as a fail, in the pull request and in `docs/pavilion/stage-d/`;
- every miss on train, validation and holdout is listed;
- no acceptance criterion is marked passed;
- the holdout has now been read for this model, so any recalibrated one-day model needs its own new holdout read at its release.

### 7. The five `calibrated-t20-04` follow-ups: yes to all

These come from section 12 of `docs/pavilion/stage-c/C6_CALIBRATED_T20_04.md` (pull request #237). The owner accepted each as it was put to them:

1. **Refit under the corrected field.** Refit the `-03` coverage and run-value terms under field contract 02, with a written plan made before fitting (train for fitting, validation for selection), before any other term is judged on realism.
2. **Predictability over the spell.** The predictability cost counts the bowler's whole spell, not only the over, still within the 0.7-logit cap.
3. **Off-stump line.** The off-stump line gets part of the bowled and lbw chance (inside edges, the ball that comes back), bounded at 0.7 logit, together with a larger edge term.
4. **Leg stump stays off.** The leg-line directive stays off until per-batter field directives exist on contract 02.
5. **No slower ball in `-04`.** Slower balls are left out, so `LC_T20_MATCH_V2` and `LC_T20_EVENT_CHAIN_V2` are not needed.

The holdout rule is unchanged: `-04`'s holdout is read once, at its release.

## Third answer, 3 December

The owner answered the three questions from round 2 of the `calibrated-t20-04` research (pull request #241, `docs/pavilion/stage-c/C6_CALIBRATED_T20_04_ROUND2.md`, "Decisions for the owner"). The owner's words were "1 yes, 2a, 3 yes".

### 8. Joint refit: yes

Round 3 refits the `-03` coverage and run-value terms together with the skill pack's timing and power terms on fours and sixes, with the batter ratios (batter runs and boundary) as targets in the fitting rule, as C6 did for `-02`. The plan is written and pushed before any fit, train is used for fitting and validation for selection, and the holdout is not read.

### 9. Off-stump line: option (a)

The off-stump line's four run cost goes back to half the edge term or more, at edge term 3,000 and bowled term 2,000 (lbw half the bowled term). The A6 test is unchanged, so "runs up" is still required; in round 2 that cell was level and took more wickets but conceded 0.28 fewer runs, so it may still fail A6, and that is reported if it does. The off-line directive is neither loosened (option b) nor left out of `-04` (option c).

### 10. Death yorkers: the narrow A4 pass is enough

Round 2's A4 pass (-0.001 match points, interval -0.011 to +0.009, predictability cost k = 1,400 over the spell) is accepted. Round 3 keeps k = 1,400 and does not apply the term to run values after a premeditated yorker (round 1 option 2(b)). A4 is still measured in round 3 and every miss is listed.

## Fourth answer, 3 December

The owner answered the two questions from round 3 of the `calibrated-t20-04` research (pull request #245, `docs/pavilion/stage-c/C6_CALIBRATED_T20_04_ROUND3.md`, section 13). The owner's words were "1a, keep 1,500".

### 11. Realism: option (a), one more pre-registered refit

Round 4 runs a further pre-registered joint refit that also fits rotation on a dot (`runs["0"].ROTATION`, as C6 did for `-02`) against the batter non-dot ratio, alongside round 3's terms, and may use more fitting steps than round 3's six. The plan is written and pushed before any fit; train is used for fitting and validation for selection; the holdout is not read. The choice rule is not loosened (option c is not taken). If round 4 also fails A1 to A3, option (b), accepting the field fix's realism cost, comes back to the owner as a question; it is not assumed.

### 12. Off line: keep run cost 1,500

The off-stump line stays at edge term 3,000, bowled term 2,000 (lbw 1,000) and four run cost 1,500 (s/2), the values that passed A6 in round 3. No finer grid of run costs is measured. A6 is still measured in round 4 and every miss is listed.

## Still with the owner

These are unchanged and cannot be done by an agent:

- a listening review of the new match audio;
- the Stage 16 playtest, measurements on the owner's PC and the screen-reader walkthrough;
- the music decision (CD-043);
- repository settings.
