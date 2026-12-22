# Completion review, 22 December 2026

**The game is playable from end to end, but it is not finished.** The three-tier career is built and merged through stage 8C and has the pitch report. What remains is Player Editor careers, wash-outs, the world editor, import and export, a set of smaller accepted items, and every human check.

Read from the code on `main` at `10896e9` and from GitHub. No tests were run for this review. "Built" means merged, with the code found; it does not mean accepted by the owner. The directive "Path to 85%+" is not in the repository, so its own step list, and whether it has steps after 11, are [Unverified].

## Where every step stands

| Step or stage | State | Evidence |
| --- | --- | --- |
| Roadmap stages 2 to 12, 14 (rules), 15 | Built | [Archived handover](HANDOVER_ARCHIVE_2026-12-05.md) |
| Roadmap 13, historical scenarios | Parked by the owner | No approved data source |
| Roadmap 16, human acceptance | Needs the owner: passed by direction, parts 1 to 3 NOT RUN | [Record](verification-stage16/OWNER_DIRECTION_2026-11-18.md) |
| Roadmap 17, release | `alpha-2026-11-19` published; no December work in it | GitHub Releases |
| T20 and one-day models | Built; the holdout checks of `calibrated-t20-04` and `calibrated-odi-01` FAILED, published | #252, #239, #242, #248 |
| Red-ball model | Stopped by its registered rule; five-day play stays synthetic | #265 |
| 5, three-tier world | Built. The first proof run FAILED in season 2; the 20-season rerun then FAILED only on import memory; both were fixed | #266 to #286 |
| 6, auction room | Built, with the 20-season cash rerun | #292, #293 |
| 7A to 7F, scouting, targets, drop-out, renewals | Built | #289, #291, #295, #297, #299, #303, #305 |
| 8A morale, 8B traits | Built, soaks finished | #311, #318 |
| 8C press | Built; full soak being run | #346, `step8/press-soak` |
| Step 8 for the eight-team career | Not started | Items 126 and 127 |
| Australian domestic names | Built | #314 |
| 9A pitch report | Built | #329 |
| 9B wash-outs | Planned, all questions answered | #349 |
| 9C pitch-aware computer clubs; 9D weather and pitch research | Not started (no 9D report found); 9C is optional, after 9B's soak | Item 171 |
| 10A world edit format | Design merged; its code is on the E2b branch | #340 |
| 10B balance report, 10C exhibitions, 10D careers, 10E import and export, 10F preset | Not started | [Options](pavilion/step10/STEP10_WORLD_PACK_EDITOR_OPTIONS.md), section 7 |
| 11A save safety; 11B and 11C Windows window | Built | #330, #338 |
| 11D check on the owner's PC | Needs the owner, NOT RUN | [Checklist](pavilion/step11/STAGE11B_WEBVIEW2_WINDOW.md) |
| 11E one-click transfer | Not started; only if the owner asks | Item 169 |
| Editor E1 design, E2a exhibitions | Built | #326, #331, #337 |
| Editor E2b careers | Being built; new formats need the owner's approval | `editor/e2b-careers` |
| Editor E3 import and export; E4 new attributes in the engine | Not started; each E4 attribute needs its own calibrated model | Item 175 |

## Remaining work, in the recommended order

Stages that add a world state version (marked **V**) must be merged one at a time, because each takes the next number and extends the last.

1. **Clear the faults on `main`.** Merge #350 when its full suite is green: a match with player reviews can stop for good on a run-out. Then settle the Firefox failure in `player-lifecycle-stage3.spec.ts`.
2. **Finish the 8C soak** and its import memory measurement. Retune press only if the morale drift holds across seeds (item 203); a retune would be a **V** stage.
3. **E2b, V19 (V).** Needs the owner's approval of its formats.
4. **9B wash-outs, V20 (V).** After E2b, with its full soak before merging (item 206).
5. **Three-tier gaps:** a list of saved careers, Continue on the title screen, and plain error messages. No new save format is expected [Inference], so these can run beside 3 and 4.
6. **10B balance report.** No save format; can also run in parallel.
7. **10C, then 10D.** 10D needs E2b. It should reuse V19 rather than add a version [Inference].
8. **E3, then 10E.** 10E needs E3 and 10C.
9. **10F, the shipped preset.** Needs 10B, 10D and a six-seed, 20-season soak.
10. **Older three-tier saves; batting order, keeper and captain.** Probably new versions **(V)** [Inference].
11. **Step 8 for the eight-team career (V).** The largest remaining block [Inference]. Its rules for existing careers are not decided.
12. **Optional or research:** 9C, 9D, E4.
13. **A new release,** after 11D and a playtest.

## Accepted by the owner, not yet built

| Item | What is missing | What the code shows |
| --- | --- | --- |
| 39 | Moving a V8 career to V9 so its user can play matches | Upgrades start at V10 (`tiered-world-state.ts`) |
| 40 | Setting batting order, keeper and captain for a tier match | The page sends 11 names; policy sets the rest (`tiered-match.ts:116`) |
| 90 | An information-only import memory run in a persistent browser profile | No such run in `scripts/step5` |
| 126, 127 | Morale, traits and press in the eight-team career | No morale code in the eight-team career |
| 170 (Q4 of item 139) | Plain error messages; accepted as "a separate item for later" | The worker passes the raw error to the page (`tiered-career.worker.ts:149`) |
| 171, 206, 207 | 9B wash-outs and forecast; 9D research | No three-tier weather code |
| 174, 175, 188 to 197 | E2b careers and E3 JSON and CSV files | E2b on its branch only; no edit set import or export |
| 190, 192 | The preset world, the balance flags and the world editor | None in `packages` or `apps` |
| 2 December, C6 | One-day standing orders, which waited for a calibrated one-day model | That model is released; orders are still T20 only (`directives.ts:18`) |
| 1 December, section 3 | A committed comparison of the tournament autopilot on the new model | No report found [Unverified] |

Also proposed in stage reports, with no recorded answer: 5E's move of V9 careers to V10 and faster loading, and 5A's replays of internationals. None is built.

## What the documents said that the code does not support

- `CURRENT_STATUS.md` listed ten merged pull requests as "not merged". `CAPABILITY_MATRIX.md` still gave the synthetic model as the only one. Both are corrected.
- The three-tier page offers "Start another three-tier career", but no screen lists or reopens the earlier one; the title screen's Continue ignores three-tier careers. The earlier save stays stored. Read from the code, not tried in a browser.
- `README.md`, `NEXT_PASS.md`, `AI_CONTINUATION.md` and ADR 050 (still "Proposed", "nothing is built") remain out of date.

## Risks

- **No human evidence.** Whether the game is fun, clear or sounds right is unknown. All testing is automated.
- **`main` was red twice at `1e957d7`:** the push run (Chromium, the #350 fault) and the 21 December nightly run (Firefox). Two nightly runs between them passed on the same code, so both faults are intermittent.
- **Press may lift morale too far.** One seed over 10 seasons showed about 5 points; 8C merged before its full soak, by the owner's choice.
- **Long version chain.** Every **V** stage adds an upgrade path, soak and import check. Careers on V8 and V9 are already cut off from later features.
- **Little bundle headroom.** Most stages will need an approved raise, because limits are set at the measured size rounded up to 100.
- **The Australian layer** uses altered names of real people and clubs in a public repository. The owner was told of possible complaints (item 145). This is not legal advice.

## What only the owner can do

- Play the game, run stage 11D and the owner-PC measurements, do or arrange the screen-reader walkthrough, and listen to the audio.
- Approve E2b's saved formats and bundle sizes, and each later one.
- Turn on the required check `pr-gate` and "do not allow bypassing". Both were off on 22 December ([how](BRANCH_PROTECTION.md)).
- Decide on music (CD-043) and on any new release.

## Questions for the owner

| # | Question | Recommendation |
| --- | --- | --- |
| 1 | What counts as finished? | Steps 1 to 9 above plus 11D and one playtest; leave 9C, 9D, 11E and E4 for after release |
| 2 | Does the directive have steps after 11? | Add its step list to the repository |
| 3 | Is step 8 still wanted in the eight-team career? | Decide after playing it in the three-tier career |
| 4 | Fix the saved-career list and Continue now? | Yes, before more people start careers |
| 5 | Give V8 and V9 careers a way forward? | Yes, one upgrade into the existing chain, if you hold such a save; otherwise drop it |
| 6 | Should the three-tier career gain practice, manual youth promotion, awards and stories? | Not before release; choose after a playtest |
| 7 | Are one-day standing orders still wanted? | Yes, after the version stages |
| 8 | The 4 December decision to change the red-ball captain's follow-on and declaration rule was overtaken when calibration stopped. Close it? | Yes, close it |
