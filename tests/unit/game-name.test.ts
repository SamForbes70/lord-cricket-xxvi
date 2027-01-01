import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ALLOWED, GAME_NAME, findOldName } from "../support/game-name.js";

const root = resolve(__dirname, "../..");
const TEXT = /\.(?:tsx?|mjs|js|css|html|json|svg|webmanifest|ps1|bat|cmd|sh|cs|md|txt|yml)$/;
/** Not shown to a player and not in a package: the launcher scripts' own test, and the October 2026 script that made the repository. */
const NOT_READ = new Set(["tools/windows/test-launcher-scripts.ps1", "tools/windows/publish-private-github.ps1"]);

function filesUnder(path: string): string[] {
  return readdirSync(join(root, path), { withFileTypes: true }).flatMap((entry) => {
    const at = path ? `${path}/${entry.name}` : entry.name;
    if (entry.isDirectory()) return ["node_modules", "dist"].includes(entry.name) ? [] : filesUnder(at);
    return TEXT.test(entry.name) && !NOT_READ.has(at) ? [at] : [];
  });
}

describe("the game's name", () => {
  it("is Lord Penwright KC Cricket 2027 in everything a player reads", () => {
    const files = [
      ...filesUnder("apps/web"),
      ...readdirSync(join(root, "packages")).flatMap((name) => filesUnder(`packages/${name}/src`)),
      ...filesUnder("tools/windows"),
      // The start files at the top of the repository.
      ...readdirSync(root).filter((name) => /\.(?:bat|cmd|sh)$/.test(name) || name === "start.mjs"),
      "scripts/package-game.mjs",
      "README.md",
      "docs/HOW_TO_PLAY.md",
      ".github/workflows/captain-playtest.yml",
    ];
    expect(files.length).toBeGreaterThan(200);
    const old = files.flatMap((file) => findOldName(file, readFileSync(join(root, file), "utf8")));
    expect(old, `The game is called ${GAME_NAME}. Change these, or see docs/pavilion/step13/RENAME_LORD_PENWRIGHT.md:\n${old.join("\n")}\n`).toEqual([]);
    // File names a player sees.
    expect(files.filter((file) => /lord-?(?:penwright-?)?cricket/i.test(file))).toEqual([]);
  });

  it("the check names the file and line, and lets the listed internal uses through", () => {
    expect(findOldName("a.tsx", "one\n<h1>Lord Cricket <span>XXVI</span></h1>")).toEqual([
      expect.stringMatching(/^a\.tsx:2: /), expect.stringMatching(/^a\.tsx:2: /),
    ]);
    for (const text of ["Lord Penwright Cricket 2027", "lord-penwright-cricket-scorecard.csv", "LordPenwrightCricket2027.exe", "LORD CRICKET", "Lord\n  Cricket", "Lord&nbsp;Cricket", "Lord <b>Cricket</b>", "`lord-cricket-${day}.lcxxvi`", "LordCricketXXVI.exe", '"Play-Lord-Cricket.bat"', 'screen: ["XXVI"]'])
      expect(findOldName("a.tsx", text), text).toHaveLength(1);
    for (const text of [GAME_NAME, 'indexedDB.open("lord-cricket-xxvi", 1)', '"{\\"app\\":\\"lord-cricket-xxvi\\"', "%LOCALAPPDATA%\\LordCricketXXVI,", "@lcxxvi/domain", "career.lcxxvi", "LCXXVI_TEST_HOOKS"])
      expect(findOldName("a.tsx", text), text).toEqual([]);
    // The installer's old names are for the installer only.
    const shortcut = "$OldShortcutName = 'Lord Cricket XXVI.lnk'";
    expect(findOldName("tools/windows/install-windows.ps1", shortcut)).toEqual([]);
    expect(findOldName("tools/windows/start-windows.ps1", shortcut)).not.toEqual([]);
    expect(ALLOWED.every(({ why }) => why.length > 0)).toBe(true);
  });
});
