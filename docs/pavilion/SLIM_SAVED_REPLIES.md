# Slim saved match replies (owner decision 198)

Written 18 December 2026. Branch `fix/slim-saved-replies`, from `main` at `704d962`.

## The decision

`docs/pavilion/RED_BALL_FINISH_OVER_FIREFOX.md` (PR 341) found that every saved match command record keeps the whole reply in `responseJson`, match view and catalogue included, and that nothing reads it back. The owner chose "Slim new saves": new commands store the reply without the match view and catalogue, under a new version identifier; existing saves are untouched and still load.

## Nothing reads the stored reply

Checked on `704d962` by searching `apps/web/src`, `packages/persistence` and `packages/contracts` for `responseJson`, `historyCommands`, `repository.command(` and every reader of the `commands` store:

| Reader | What it does with `responseJson` |
| --- | --- |
| Duplicate checks in `match.worker.ts` (COMMAND, AI_STEP, CHECK_SEEDED_WEATHER, ADVANCE_WITH_CAPTAINS) | Tests whether a record exists, and compares `requestCanonical` only. |
| `IndexedDbSaveRepository.commit` duplicate check | Compares `requestCanonical` only. |
| Recovery into a new slot (`restoreSave`) and Save copy (`duplicate`) | `historyCommands` copies the records unread into the new slot. |
| Import (`durableHistoryFromSession`) | Rebuilds the records from the session with `responseJson: ""`. |
| Match export (`.lcxxvi`, `createPortableArchive`) and the diagnostic export | Carry the session, not the command records. |
| Career and three-tier exports, season stores | Use their own season command records (`SeasonDurableCommandSchema`), not match records; unchanged here. |
| Browser data backup (`LC_BROWSER_DATA_BACKUP_V1`, `reset-game-data.ts`) | Copies every row of every store as it is; there is no restore that reads it. |

## What changed

- **New format, its own version.** `LC_MATCH_SAVED_REPLY_SLIM_V1`, with the Zod schema `MatchSavedReplySlimV1Schema` (`packages/contracts/src/match-saved-reply.ts`) and the generated AJV 2020-12 schema `packages/contracts/schemas/MatchSavedReplySlimV1Schema.json`. It holds `savedReplyVersion`, `version`, `requestId`, `revision`, `pins`, `error` and `verification`, and nothing else. It is on its own package entry, `@lcxxvi/contracts/match-saved-reply`, so only the match worker carries it (on the package entry it pushed the three-tier career worker 425 bytes over its budget).
- **The match worker writes it.** `apps/web/src/match/saved-reply.ts` builds the slim reply from the controller's reply and validates it; `match.worker.ts` uses it for the two places that commit an engine command (a command or start, and each command of an advance with captains).
- **The command record is unchanged.** It still holds `commandId`, `requestCanonical`, `responseJson` and `committedRevision`; only the content of the `responseJson` string is new, and it names its own version. A reader tells the kinds apart with `savedMatchReplyKind`: `SLIM_V1`, `FULL` (every record written before this change), `EMPTY` (an imported history) or `INVALID` (names the slim version but does not match its schema).
- **Old saves are untouched.** Nothing migrates or rewrites an existing record. A save with whole replies loads, plays on, and adds slim records after its whole ones; a copy or recovered slot keeps every record exactly as it was.
- **No export format changes.** No archive or export carries match command records, so no archive needs a new version.
- **Schema counts.** The generated schema files go from 661 to 662 (`tests/unit/contracts.test.ts`); the package entry stays at 468 and the new entry holds 1 (`tests/unit/scoring-fixtures.test.ts`).
- The controller still builds the whole reply for the page; only what is saved changes.

## Measured

A full five-day exhibition played through the red-ball match controller in Node, as `tests/unit/red-ball-finish-over-growth.test.ts` plays it (one over when the match is ready, otherwise the autopilot's choice), every command to the end of the match. Bytes are UTF-8 bytes of each command record as canonical JSON (`saveId`, `commandId`, `requestCanonical`, `responseJson`, `committedRevision`); IndexedDB's own storage of the same strings differs [Unverified: not measured in a browser for a full match].

| Seed | Commands | Stored command bytes before | After | Before / after |
| --- | --- | --- | --- | --- |
| `slim-measure-1` | 389 | 414,977,019 | 383,142 | 1,083 |
| `slim-measure-2` | 389 | 399,671,713 | 382,967 | 1,044 |

| `slim-measure-1`, commands up to revision | Before | After |
| --- | --- | --- |
| 100 | 31,615,251 | 98,105 |
| 200 | 118,526,145 | 196,725 |
| 262 | 197,307,325 | 257,931 |
| 300 | 253,889,355 | 295,380 |

The largest single reply went from 1,922,710 bytes to 539; every slim reply is 535 to 539 bytes, so the commands store now grows with the match length rather than its square. The throwaway measurement script was kept outside the repository.

[Inference] In Firefox, a value this small should be stored inside the database rather than as a file of its own per commit, which PR 341 saw for the whole replies; that was not measured here.

## Tests

- `tests/unit/slim-saved-replies.test.ts`: the slim reply's fields and both validators (Zod and the generated AJV 2020-12 schema), refusing a view, a catalogue or an unknown version; the four kinds told apart; 90 commands of a five-day match, with every slim reply under 1,000 bytes and not growing while the whole reply grows several times over; a match restored from its snapshot replays its events to the same state and plays on with the same state and slim reply.
- `tests/m4/slim-saved-replies.spec.ts` (Chromium): a new save stores slim records; the same save rewritten as an older build left it (whole replies, about 200 KB each, a stand-in view) reloads with the same revision, phase and score, plays on, keeps its whole records byte for byte and adds slim ones; Save copy keeps every record as it is; export and import round-trip, and the imported match plays on with slim records.

## Owner question

**Q1. Approve the new format as built?** New match command records store `LC_MATCH_SAVED_REPLY_SLIM_V1` in `responseJson`: `savedReplyVersion`, `version`, `requestId`, `revision`, `pins`, `error` and `verification`. Besides the view and catalogue, the slim reply also leaves out the other fields a reply can carry for the page (`careerResult` and `rosterCareerSession`, set only on the reply that completes a career match); both are rebuilt from the saved match and nothing read them from the record. Existing saves are untouched. Options: **approve as built (recommended)**, or ask for a change before merge.
