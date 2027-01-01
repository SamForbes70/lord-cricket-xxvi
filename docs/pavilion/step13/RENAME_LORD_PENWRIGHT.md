# The game is now Lord Penwright KC Cricket 2027

**Update, 1 January 2027 (owner request 24).** The owner's words: "Did I mention that we are renaming the whole game 'Lord Penwright KC Cricket 2027'. Do the necessary for all appropriate changes that go with that."

KC is added everywhere the table below gives the new name: screens, page titles, ground boards, downloads, zips, shortcuts and the Apps entry. In file names it is `lord-penwright-kc-cricket`, `Lord-Penwright-KC-Cricket` and `LordPenwrightKCCricket2027.exe`; the statistics label is Lord Penwright KC T20 League. Everything in "What stays, and why" still stays, so saves are found as before. No zip was sent to the owner under the name without KC, but it was on `main` for a day, so the installer also removes that name's shortcuts and program files. The rest of this page is the record of the first rename, as written on 31 December 2026.

## The first rename: Lord Penwright Cricket 2027

Plan and record for the rename (owner item 424, 31 December 2026). The owner's words: "Now a big Change than is cosmetic but important, The is changing its name to Lord Penwright Cricket 2027. With this you will need to do some planning and do the necessary edits throughout the game."

The game was called Lord Cricket XXVI before this change.

**The rule:** if a player reads it, it gets the new name. If a save, a proof or a running copy depends on it, it stays exactly as it is.

## What changes

| Kind of use | Where | Old | New | Why |
| --- | --- | --- | --- | --- |
| Title screen | `TitleScreen.tsx`, `broadcast.css` | Lord Cricket, styled XXVI | Lord Penwright, Cricket, 2027 as three styled parts | It is the front door |
| Page titles | `index.html`, `engineering.html`, `route-focus.ts` | Lord Cricket XXVI | Lord Penwright Cricket 2027 | Shown on browser tabs and in the Windows window's title bar |
| Mastheads | `ModeMasthead.tsx`, the three career apps | Lord Cricket XXVI | Lord Penwright Cricket 2027 | Shown on every screen |
| Loading, reset and restore text | `CareerBootStatus.tsx`, `reset-game-data.ts`, `SaveSafety.tsx`, `season.ts` (advice for a file that fails its checks) | Lord Cricket XXVI | Lord Penwright Cricket 2027 | Advice only: none of it is stored in a save |
| Ground pictures | `GroundPicture.tsx`, `StadiumView.tsx` | Boards round the ground, and the title's big screen | The same boards and screen with the new name | Drawn on the canvas each time. The one stored picture (`aster-quay.webp`) has no words in it, and the filmed scenes' boards carry the clubs' names only |
| About page and sound credits | `AboutPage.tsx`, `audio-cues.ts` | Author and notice | Author and notice | Neither is in the sounds' SHA-256, which covers the licence literal and the synthesis settings |
| Statistics label | `historical-stats.ts` | Lord Cricket T20 League | Lord Penwright T20 League | A label worked out for the screen, not saved. The competition's id stays |
| Printed scorecard | `ScorecardExport.tsx` | Heading | Heading | The player prints it |
| Download names | scorecard, diagnostic, match, career, world, roster, backup and reset files | `lord-cricket-...` | `lord-penwright-cricket-...` | The player sees them in Downloads. The game reads the contents, never the name, so an old file still imports |
| Offline worker | `vite.config.ts` | A comment | A comment | Downloaded with the game. Its cache names stay |
| Windows program | `LordPenwrightCricketLauncher.cs` | Window title, message boxes, tray icon | The same, with the new name | |
| EXE | build, package and start scripts | `LordCricketXXVI.exe` | `LordPenwrightCricket2027.exe` | |
| Batch and shell files | the repository and the zip | `Play-`, `Stop-`, `Install-Lord-Cricket.bat`, `Start-Lord-Cricket-Windows.cmd`, `start-lord-cricket.sh` | `Play-`, `Stop-`, `Install-Lord-Penwright-Cricket.bat`, `Start-Lord-Penwright-Cricket-Windows.cmd`, `start-lord-penwright-cricket.sh` | |
| Icon file | the zip | `lord-cricket.ico` | `lord-penwright-cricket.ico` | The picture has no letters or numerals (a shield and a ball), so it is not redrawn |
| Zips and the folder inside | `package-game.mjs`, workflows | `lord-cricket-xxvi-game-...` and the like | `lord-penwright-cricket-2027-game-...` and the like | |
| Shortcuts and the Settings > Apps entry | `install-windows.ps1`, `Create-Desktop-Shortcut.ps1` | Lord Cricket XXVI | Lord Penwright Cricket 2027 | The registry key behind the entry stays, so there is one entry |
| Text in the package | `README.txt`, `VERSION.txt`, `HOW-TO-PLAY.md` | Lord Cricket XXVI | Lord Penwright Cricket 2027 | One line says what the game was called before |
| Project front pages | `README.md`, `AGENTS.md`, `docs/HANDOVER.md`, `docs/README.md`, `docs/AI_CONTINUATION.md`, `package.json` description | Lord Cricket XXVI | Lord Penwright Cricket 2027 | One line says what the game was called before |

## What stays, and why

| Kind of use | Example | Why it stays |
| --- | --- | --- |
| The Windows saves folder | `%LOCALAPPDATA%\LordCricketXXVI` | The game's window keeps its saves here. A new name would show an empty game |
| The Windows program folder and Apps key | `Programs\LordCricketXXVI`, `...\Uninstall\LordCricketXXVI` | How the installer finds the copy it updates. New ones would leave two games and two entries |
| Browser database, storage, cache and lock names | `lord-cricket-xxvi`, `lcxxvi-...` | They hold every save and setting made in a browser |
| Random seeds and ids | `lcxxvi-...` seeds, `LC_...` ids, schema versions | A change would alter results or make saves unreadable |
| File extensions and markers | `.lcxxvi`, `.lcxxvi-saves`, `.lcxxvi-world`, `LCXXVI-SAVE-BUNDLE` | Old files must import, and older builds must know the file |
| Package names | `@lcxxvi/...`, and `lord-cricket-xxvi` in `package.json` | Never shown to a player |
| How copies recognise each other | `/__lcxxvi-health`, app id `lord-cricket-xxvi`, `X-LCXXVI-...` headers | An old copy that is running must be found and closed by the new installer, and the reverse |
| Addresses | `127.0.0.1:4180`, `localhost:4181` | A browser ties saves to the address |
| Licence and authority literals | `MIT_ORIGINAL_LORD_CRICKET_XXVI`, `Lord_Cricket_XXVI_Technical_Design_V0_1(1).docx` | Fixed values in schemas and hashes |
| Environment variables | `LCXXVI_...` | Used by builds and tests only |
| Fixtures, goldens, frozen worlds and hashes | `tests/fixtures`, `packages/data` | Proof that nothing in the cricket moved |
| Repository name and links | `SamForbes70/lord-cricket-xxvi` | The owner's to change. The GitHub links in the package must work |
| Research scripts | `LordCricketXXVI-Research` in downloads made in October | History |
| Dated reports, old plans and decisions | `PASS_*.md`, most of `docs/` | History, left as written |

## Updating an existing install

The new installer uses the same program folder, Apps key and saves folder as the old one. In order, it:

1. asks a running copy to close, as before (`/__lcxxvi-shutdown` on ports 4180 and 4181);
2. replaces the program folder, which takes the old EXE and batch files with it;
3. deletes any file with an old program name that is still in the folder, for a new zip extracted over an old one;
4. makes the new shortcuts, then deletes the old ones;
5. rewrites the same Apps entry with the new name.

The saves folder is not touched. Uninstalling removes shortcuts under either name.

A game run from an unzipped folder keeps its saves too, because the browser's are tied to the address and the window's are in the saves folder, and neither moved.

**One limit:** Windows does not let a program change what a player has pinned to the taskbar. An old pin stops working, because the old EXE has gone, and has to be pinned again.

## How it is tested

- `tests/unit/windows-launcher.test.ts`: the package's names, and the new installer against the old one (`tests/fixtures/windows/install-windows-lord-cricket-xxvi.ps1`, the script as it was on `main` at `ece1b05`): same folders, key, addresses and headers.
- `tools/windows/test-launcher-scripts.ps1` (Windows CI): installs with the old script, then updates with the new one, and checks the saves, the Apps entry, the shortcuts and the leftovers.
- `.github/workflows/verify.yml` (Windows CI): the same update with the packaged zip and the built EXE.
- `tests/unit/game-name.test.ts`: fails with the file and line if the old name comes back in anything a player reads. Its short list of allowed uses is the second table above.
- `tests/ui/title-front-door-cp12.spec.ts`: the name fits at five screen sizes, with the first two buttons still on the first screen.
- `tests/ui/save-safety.spec.ts`: a backup with an old file name still restores.
