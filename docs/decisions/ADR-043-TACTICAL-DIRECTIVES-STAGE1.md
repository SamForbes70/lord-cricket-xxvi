# ADR 043: Tactical directives stage 1: compiled standing orders, captain V7, directive journal V1, match archive V8

## Status

Adopted 2 December 2026 under the owner's decisions C1, C5 and C6 of that day ([record](OWNER_DECISIONS_2026-12-02.md), section C): stage 1 ships with no model change, the one-short-ball-an-over rule lives in the directive compiler only, and one-day directives wait. C2 (line and death-yorker directives) is unanswered, so neither is in stage 1. Implemented on branch `p1/directives-stage1` ([design](../design/TACTICAL_DIRECTIVES.md), section 9). Draft pull request; no owner gate is marked passed.

## Context

The design ([TACTICAL_DIRECTIVES.md](../design/TACTICAL_DIRECTIVES.md)) found that the stage 1 directives (tempo by phase, rotate and farm the strike, target and see off a bowler, a spell plan, a short-ball quota) can be expressed in inputs the engine already reads. What was missing was a standing order, a computer captain that uses the same orders, and a record that explains them. Captain versions were never recorded in a match's set-up: V4 to V6 replaced `adviseT20Captain` in place, and a saved match replays from its commands, not from captain code.

## Decision

1. **Compiler.** `packages/ai/src/directives.ts` (`LC_T20_DIRECTIVE_COMPILER_V1`) is pure. It turns a side's directive sheet into the aggression, intent, length and effort of the next ball from public facts only (`T20DirectiveContext`). The caller sends them as the ordinary `SET_BATTING_PLAN` and `SET_BOWLING_PLAN` commands. No engine, generator, model, probability pack, `EXP_LUT`, random stream or `DELIVERY_DRAW_REGISTRY` change; no new or reordered draw. The cap of one short ball an over in T20 is enforced here, for every plan the compiler compiles (decision C5), counted from the recorded plan and deliveries of the over.
2. **Captain V7.** `LC_T20_TACTICAL_CAPTAIN_V7` is V6 (`adviseT20Captain`, unchanged) followed by V7's own sheet through the same compiler: batters 5 to 7 of the named eleven are Finishers (aggression 2, 3, 4 by phase; added after the first measurement round found that order beat V7's first rules at 95%, [design 9c](../design/TACTICAL_DIRECTIVES.md#9c-measurement-v7-against-v6-and-every-stage-1-directive-against-v7)); any other power hitter plays aggression 4 in overs 16 to 20 while setting a total with three or more wickets in hand; target the fifth bowler (+1) in a chase at 9 an over or more; one short ball an over on ball 4 for pace in overs 16 to 20 (V5's plan, now capped). `T20_TACTICAL_CAPTAIN_ID` stays V6 for every other caller (batch, careers, tournaments, post-match analysis, the corpus).
3. **Which matches use V7.** A match records its captain in its directive journal (`captain`: V7 or V6). A journal naming V7 is created only when the page starts a standalone T20 exhibition (quick, guided or custom match; not a career fixture, an imported roster, a scenario or a tournament). An import of a standalone T20 archive without a journal (any pre-V8 export, including a new match exported before any order was set) starts an empty journal naming V6: the computer side keeps captain V6, and the player may give standing orders from then on. A match without a journal, which is every match saved, exported or in progress from an older build, keeps captain V6 and exactly the seats it had (unit test: V6's proposal, command for command). The set-up contract is not touched, so no set-up version is needed.
4. **`LC_DIRECTIVE_JOURNAL_V1`** (`packages/contracts/src/directive-journal.ts`). Append-only. `SHEET` entries hold a side's whole sheet at a match revision; `APPLIED` entries name a committed command (by id) the compiler produced and which directive set which value, so the delivery inspector can name it. Not needed to replay: a match replays from its commands alone (unit test). Stored beside the save under its own IndexedDB settings key (`directives:<saveId>`), written in the same transaction as the command it explains; it may only grow. The save schema (`LC_SAVE_V*`) is unchanged, so an older build still loads the save and ignores the journal.
5. **`LC_ARCHIVE_V8_DIRECTIVES`** (`packages/persistence/src/archive.ts`). A standalone T20 match archive that also carries `directive-journal.json`; otherwise V6's layout (V1's for a synthetic-alpha-01 match), delegation and super-over files optional, never a roster pack, pins naming the match's own model. V1 to V7 keep their meaning and are still read (fixture test). Older readers refuse V8, as they refused every earlier new version. **Export rule:** an export is V8 only when the journal holds a `SHEET` entry, that is once the player has set standing orders (`directiveJournalNeedsExport`, applied in `createPortableArchive` itself). A match with an empty journal, or one holding only the computer captain's applications, exports exactly as before this change: for the same match it is byte-identical to `main` `790cded`'s export (fixture test, `tests/fixtures/directives/`). So new formats break older builds only where the player used the feature (the owner's rule). Such a match imports with no journal, as captain V6 (decision 3).
6. **Delivery inspector.** `LC_DELIVERY_INSPECTOR_V1` is unchanged; the worker adds `deliveryDirectives` beside it from the journal (read only), and the dialog shows a "Standing orders" section.
7. **Not in stage 1:** line, death-yorker focus and field directives (C2 open; stage 2 needs `calibrated-t20-04` and `LC_FIELD_CONTRACT_02`), one-day directives (C6), career fixtures, tournaments and scenarios.

## Versions added

| Identifier | Kind |
| --- | --- |
| `LC_T20_TACTICAL_CAPTAIN_V7` | captain (V4 to V6 kept) |
| `LC_T20_DIRECTIVE_COMPILER_V1` | compiler id (code constant) |
| `LC_DIRECTIVE_JOURNAL_V1` | persisted record, 20 new JSON schemas |
| `LC_ARCHIVE_V8_DIRECTIVES` | match export version |

## Consequences

- Measured (1,000 matches an arm, `calibrated-t20-03`): V7 against V6, 52.3% of decided matches, +0.022 match points (+0.006 to +0.039); no stage 1 directive against V7 has a match-point interval above zero.

- The pinned schema counts move: 433 to 453 files, 429 to 449 exported schemas.
- A match whose player set standing orders exports as V8, which older builds refuse. Every other export is unchanged.
- A new match exported before any order was set comes back from import on captain V6, not V7: its export carries nothing that tells it from an older match.
- On a save, an empty journal is only a settings row (`directives:<saveId>`) that older builds never read; the game record and save schema are unchanged. An older build that deletes such a save leaves that row behind, harmlessly (save ids are never reused).
- When an order's value equals the plan already in force, no command is sent and no `APPLIED` entry is written, so the inspector says no order changed that ball's plan.
- The journal is not checkpointed per generation like the delegation journal; a save recovered from an older checkpoint keeps the entries up to that checkpoint's revision.
