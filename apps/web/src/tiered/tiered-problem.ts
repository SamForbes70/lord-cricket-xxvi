/**
 * Owner item 139, question 4 (accepted under item 170): the three-tier career's errors in plain words, with the code
 * kept so it can be reported. A sentence says a save is unchanged only where the code path guarantees it: a career is
 * written in one storage transaction, after every check, so an error raised by a check or by that transaction leaves
 * the last save as it was. An error that could come after the write (any code not listed here) is not called safe.
 */
export type TieredProblem = { message: string; code: string | null };
/** The worker command that failed (`TieredWorkerRequest["type"]`; not imported, so unit tests need no worker types). */
type Step = string | null;

/** What the worker sends for an error: its message, with the kind of error first when it is not the game's own. */
export function errorText(error: unknown): string {
  if (!(error instanceof Error)) return "The three-tier career could not continue.";
  return error.name === "Error" ? error.message : `${error.name}: ${error.message}`;
}

export const CORRUPT_SAVE = "SEASON_SAVE_CORRUPT_NO_VALID_CHECKPOINT";
/** Steps that only read the career. */
const READS: readonly Step[] = ["OPEN", "OPEN_SAVE", "LAYER_CLUBS", "PLAYER", "HISTORY", "HALL", "REPLAY", "WHY", "PREPARE", "ORDER", "EXPORT"];
const KEPT = "This step was not saved, and the career is unchanged since its last save.";

const DAMAGED_FILE = "This file is damaged or incomplete. Nothing was imported, and your saved careers are unchanged. Export or copy the career again, then import the new file.";

const RULES: readonly [RegExp, string | ((step: Step) => string)][] = [
  [new RegExp(CORRUPT_SAVE), "This career could not be read. Its save is damaged, or was made by a newer version of the game. The game has not changed or deleted it. Open another saved career, start a new one, or import an exported copy of this one."],
  [/_SAVE_READ_ONLY|_IMPORT_LEASE/, `This career is in use in another tab or window. ${KEPT} Close the other one, then reload this page.`],
  [/_SAVE_STALE_REVISION/, `The stored career is not the one this page was showing, usually because another tab saved it. ${KEPT} Reload this page and try again. If the newest save is damaged, the page then offers to continue from an earlier one.`],
  [/BINDING_(ALREADY_APPLIED|CONFLICT)/, "This fixture's match belongs to another of your saved careers, so it cannot be played by hand here. Neither career was changed. Press Let the computer play your match to leave this fixture to the computer."],
  [/_EXPORT_REQUIRES_CURRENT_CHECKPOINT/, "The newest save of this career is damaged and the page is showing an earlier one, so it cannot be exported. Nothing was changed. Continue from the earlier save in a new copy, then export the copy."],
  [/_RECOVERY_SOURCE_ROW/, "The copy was not made, because part of the match or season records it needs is missing or damaged. Nothing was written, and the original career is unchanged. Import an exported copy or restore a backup if you have one."],
  [/_RECOVERY_NOT_NEEDED/, "The newest save of this career can be read, so no copy was made. Reload this page to open it."],
  [/_ARCHIVE_TOTAL_SIZE_EXCEEDED/, `This career has reached the limit on stored match records. ${KEPT} Export it to keep a copy, then start another career.`],
  [/_IMPORT_(ARCHIVE_VERSION|STATE_VERSION|MANIFEST|FILE_SET)|^ARCHIVE_EMPTY/, "This file is not a three-tier career that this version of the game can read. Nothing was imported, and your saved careers are unchanged. An eight-team career is imported on the Career screen, and a backup of all saves is restored in Settings, under Save safety."],
  [/^(LC_TIERED_WORLD_IMPORT_|ARCHIVE_|COMPRESSED_)/, DAMAGED_FILE],
  [/_(RECORD|DIGEST|ARCHIVE|ROSTER_PACK|SEASON_HISTORY)_ROW|_ROSTER_PACK_MISSING|_ARCHIVE_MISSING|_RESUME_WASHOUT_MISMATCH/, "Part of this career's stored records is missing or damaged, so this could not be done. This attempt changed nothing. Import an exported copy if you have one."],
  // Stage E2b: a career started from an edit set keeps a copy of the set, checked on every opening and import.
  [/WORLD_EDIT_|PLAYER_EDIT_SET_(SEAL|KEY)_MISMATCH/, (step) => step === "IMPORT"
    ? "This file holds a career started from an edit set, and the set in the file is missing, damaged or does not match the career. Nothing was imported, and your saved careers are unchanged. Export the career again, then import the new file."
    : step === "CREATE"
      ? "That edit set is damaged or cannot be used by this version of the game, so no career was started. Choose another world, or open the set in the player editor and save it again."
      : "This career was started from an edit set, and the copy saved with it is missing, damaged or does not match the career, so it cannot be opened. The game has not changed or deleted it. Open another saved career, start a new one, or import an exported copy of this one."],
  [/fetch|NetworkError|Load failed|importing a module|dynamically imported/i, "A part of the game could not be loaded. Check that the game is still running, then reload this page. Loading does not change a saved career."],
  [/QuotaExceededError|IndexedDB transaction/, (step) => `The browser could not store the save. Its storage is probably full. ${step === "IMPORT" ? "The file was not imported, and your saved careers are unchanged." : step === "AUCTION" ? "Reload this page to see the career as last saved." : KEPT} Free some space on this device, then try again.`],
  [/IndexedDB|^(InvalidState|Security|Unknown|Abort|Version|TransactionInactive)Error/, "The browser's storage could not be used. The game cannot tell whether this step was saved. Reload this page to see the career as last saved. Private windows and blocked site data can cause this."],
];

/** The player's words for an error. The game's own sentences pass through; anything else keeps its code. */
export function describeTieredProblem(raw: string, step: Step): TieredProblem {
  if (/^[A-Z][a-z']* .*\.$/s.test(raw)) return { message: raw, code: null };
  const code = raw.length > 300 ? `${raw.slice(0, 300)}...` : raw;
  // A file's own text or compressed data that cannot be read stops an import while it is still being checked.
  const rule = step === "IMPORT" && /^(SyntaxError|ZodError)|compressed data|input data/i.test(raw) ? DAMAGED_FILE : RULES.find(([pattern]) => pattern.test(raw))?.[1];
  if (rule) return { message: typeof rule === "string" ? rule : rule(step), code };
  return {
    message: READS.includes(step)
      ? "Something went wrong and this could not be shown. This step only reads the career, so it changed nothing. Reload this page and try again. If it happens again, report the code below."
      : "Something went wrong. The game cannot tell whether this step was saved. Reload this page to see the career as last saved. If it happens again, report the code below.",
    code,
  };
}
