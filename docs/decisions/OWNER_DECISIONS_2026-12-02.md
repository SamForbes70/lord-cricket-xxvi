# Owner decisions, 2 December 2026

The reviewing AI session recorded these decisions. On 2 December 2026 it listed eleven open questions, each with a recommendation. The owner answered ten of them in a single message, which is quoted below. The record sets out each question in full, so it does not depend on the conversation.

Owner's answer, verbatim:

> A1: Recommended: compressed bytes everywhere. This matches the design note and lasts about 38 seasons. Any save that works today keeps working. The catch is that an older build would refuse long-career exports made by the new build. b1 Yes. b2 yes b3 as widely as among real full members. B4 Recommended: once, at release, as your 1 December rule already says. 2. c1 yes.  c3 Yes. c4 yes c% yes C6 yes

## A. Match archive size limit (Stage 16 soak defect)

Background:
- The long-career soak recorded a defect ([report](../verification-stage16/LONG_CAREER_SOAK.md)): from season 9 onward, a career can no longer be exported.
- The cause is that the 128 MB match archive limit is measured two ways. Saving counts compressed (stored) bytes. Reading, exporting and importing count uncompressed bytes.

**A1. Decided: count compressed (stored) bytes everywhere**, as `MATCH_ARCHIVE_STORAGE_V2.md` intends. That design gives about 38 seasons.
- Any save that works today keeps working.
- The owner accepts the trade-off: an older build will refuse long-career exports made by the new build.
- In the same fix, reading the archive list reports an error instead of silently returning an empty list.

## B. ODI calibration (D1, `docs/pavilion/stage-d/D1_ODI_CALIBRATION.md` section 10)

- **B1. Decided: yes.** The reference cohort is men's ODIs between the 12 full members, from 5 July 2015.
- **B2. Decided: yes.** A pre-registered third fitting round may go ahead:
  - the bowled and lbw term for overs 1 to 10, fitted by bisection;
  - one-day run values;
  - a legality component for extras.
- **B3. Decided: the spread of team strength should be as wide as among real full members.**
- **B4. Decided: the holdout is read once, at release.** This is the rule of 1 December, section 2.

## C. Tactical directives (`docs/design/TACTICAL_DIRECTIVES.md`)

- **C1. Decided: yes.** Stage 1 ships with no model change:
  - standing orders are compiled into ordinary commands;
  - a new captain version, `LC_T20_TACTICAL_CAPTAIN_V7`, uses the same directive set;
  - a new optional directive journal and a new export version are added;
  - existing saves are unchanged.
- **C2. Not answered.** The question was whether the line and death-yorker directives should wait for `calibrated-t20-04`. It stays open. Stage 1 does not include those directives, so stage 1 is not blocked.
- **C3. Decided: yes.** `calibrated-t20-04` fixes the field orientation (ADR-041) with `LC_FIELD_CONTRACT_02`.
- **C4. Decided: yes.** The predictability and line terms use bounded design-choice sizes, at most 0.7 logit, because the real data has no line, length or field information.
- **C5. Recorded as yes.** The owner wrote "c%", taken to mean C5 because % is shift-5 on a standard keyboard. The one-bouncer-an-over rule is enforced in the directive compiler only, not in a new rules version.
- **C6. Decided: yes.** One-day directives wait for a calibrated one-day model.

## Still with the owner

- C2, above.
- Music (CD-043).
- A listening review of the new match audio.
- Stage 16 parts 1 to 3: the observed playtest, owner-PC measurements and the screen-reader walkthrough.
