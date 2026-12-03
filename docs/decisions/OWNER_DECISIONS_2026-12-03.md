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

## Still with the owner

These are unchanged and cannot be done by an agent:

- a listening review of the new match audio;
- the Stage 16 playtest, measurements on the owner's PC and the screen-reader walkthrough;
- the music decision (CD-043);
- repository settings.
