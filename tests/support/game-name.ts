/**
 * Finds the game's earlier names (Lord Cricket XXVI, and Lord Penwright Cricket 2027 without the KC) in text a player can
 * read. The game became Lord Penwright KC Cricket 2027 on 1 January 2027 (docs/pavilion/step13/RENAME_LORD_PENWRIGHT.md). Used by tests/unit/game-name.test.ts on the source and
 * by tests/unit/windows-launcher.test.ts on the packaged zip.
 */
export const GAME_NAME = "Lord Penwright KC Cricket 2027";

/** "Lord Cricket", "LORD_CRICKET", "lord-cricket", "LordCricket" (also split by a tag, entity or line end), the same with
 *  Penwright and no KC, or XXVI alone. */
const OLD_NAME = /lord(?:\s|[_-]|&nbsp;|<[^>]*>)*(?:penwright(?:\s|[_-]|&nbsp;|<[^>]*>)*)?(?:cricket|T20 League)|\bXXVI\b/gi;

/** The only uses that stay. Each is something a save, a proof or a running copy depends on, or says what the name was. */
export const ALLOWED: readonly { use: RegExp; why: string }[] = [
  { use: /(?<=["'`])lord-cricket-xxvi(?=\\?["'`])/g, why: "browser database name and the health address's app id" },
  { use: /SamForbes70\/lord-cricket-xxvi/g, why: "the repository's address, the owner's to change" },
  { use: /(?<=[\\'"])LordCricketXXVI(?!\.exe|\w)/g, why: "the Windows saves folder, program folder and Apps key of every existing install" },
  { use: /MIT_ORIGINAL_LORD_CRICKET_XXVI/g, why: "licence literal, in a schema and in the sounds' hashes" },
  { use: /Lord_Cricket_XXVI_Technical_Design_V0_1\(1\)\.docx/g, why: "authority literal, in a schema and in fixtures" },
  { use: /called Lord Cricket XXVI until December 2026/g, why: "the one line that says what the game was called" },
];

/** Uses allowed in one file only: the names an update has to find and delete. */
const ALLOWED_IN_FILE: Readonly<Record<string, readonly string[]>> = {
  "install-windows.ps1": [
    "$OldShortcutName = 'Lord Cricket XXVI.lnk'",
    "$OldProgramFiles = @('LordCricketXXVI.exe', 'Play-Lord-Cricket.bat', 'Stop-Lord-Cricket.bat', 'Install-Lord-Cricket.bat', 'LordCricketLauncher.cs', 'lord-cricket.ico', 'LordPenwrightCricket2027.exe', 'Play-Lord-Penwright-Cricket.bat', 'Stop-Lord-Penwright-Cricket.bat', 'Install-Lord-Penwright-Cricket.bat', 'LordPenwrightCricketLauncher.cs', 'lord-penwright-cricket.ico')",
    "$InterimShortcutName = 'Lord Penwright Cricket 2027.lnk'",
  ],
  "Create-Desktop-Shortcut.ps1": ["$OldNames = @('Lord Cricket XXVI.lnk', 'Lord Penwright Cricket 2027.lnk')"],
};

/** Every place `text` uses the old name where it may not, as "file:line: the text there". */
export function findOldName(file: string, text: string): string[] {
  const blank = (found: string) => found.replace(/[^\n]/g, " ");
  let rest = text;
  for (const { use } of ALLOWED) rest = rest.replace(use, blank);
  for (const use of ALLOWED_IN_FILE[file.split("/").at(-1)!] ?? []) rest = rest.replaceAll(use, blank);
  return [...rest.matchAll(OLD_NAME)].map((m) => {
    const line = rest.slice(0, m.index).split("\n").length;
    return `${file}:${line}: ${text.slice(Math.max(0, m.index - 40), m.index + m[0].length + 40).replace(/\s+/g, " ").trim()}`;
  });
}
