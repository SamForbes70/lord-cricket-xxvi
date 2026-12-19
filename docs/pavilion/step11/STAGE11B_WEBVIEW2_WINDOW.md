# Stages 11B and 11C: the game's own WebView2 window and its CI smoke test. Build note

Branch `step11/webview2-window`, from `step11/save-safety` (stage 11A, pull request #330, since merged into `main`). Design: [STEP11_DESKTOP_WRAPPER_OPTIONS.md](STEP11_DESKTOP_WRAPPER_OPTIONS.md) sections 1, 3, 4 (stages 11B and 11C) and 6. Owner decision: item 169 of 7 December 2026 ([record](../../decisions/OWNER_DECISIONS_2026-12-07.md)), "Accept all": Q1 a WebView2 window grown from the existing C# launcher; Q3 its own folder under `%LOCALAPPDATA%\LordCricketXXVI` on its own port, kept on uninstall; Q4 unsigned; Q5 no automatic updates; Q6 keep the old launch paths with Edge as the fallback; Q8 the CI steps in the core leg with their own limits, no timeout raised; Q9 the owner runs 11D.

Nothing here is accepted or passed by the owner. Stage 11D (the owner's PC) is NOT RUN and only the owner can run it.

## What was built (11B)

`tools/windows/LordCricketLauncher.cs`, the same WinForms launcher, now has two modes:

| Start | What happens |
| --- | --- |
| `LordCricketXXVI.exe` (the installer's shortcuts) | **Window mode.** Serves the game on `http://localhost:4181` and shows it in the program's own WebView2 window. User data folder `%LOCALAPPDATA%\LordCricketXXVI\WebView2` (`LCXXVI_DATA_DIR` overrides the parent for tests). Closing the window stops the server. A second start brings the running window forward (`POST /__lcxxvi-focus` with its own header, refused without it like the shutdown). |
| `LordCricketXXVI.exe --browser` | **Browser mode**, exactly the launch path before 11B: `http://127.0.0.1:4180` (or `localhost:4180` for a standard user), Edge or Chrome `--app`, tray icon. `start-windows.ps1` (`Play-Lord-Cricket.bat` in the zip) starts the EXE this way. |
| Window mode without the runtime | Falls back to browser mode on port 4180, with a tray message naming the WebView2 Runtime (Q6). The same happens if the SDK files are missing beside the EXE, if it was built without them, or if the window cannot start (it then starts a browser-mode copy of itself). |

`--port=N` (or `PORT`) changes the port in either mode; `--open=<route>` opens a route.

**Why `localhost` and not `127.0.0.1`.** Origins decide which saves a page sees (design 1.3, item 2). http.sys lets every user register `localhost`, while `127.0.0.1` needs administrator rights, so the browser mode's address already depends on how it was started. The window always uses `localhost:4181`, so its saves do not split by rights [Inference from the launcher's existing comment; CI runs as administrator and does not show the standard-user case].

**First-run notice.** A bar above the game (native WinForms, not part of the web bundle, so no bundle budget moves) explains that the window keeps its own saves in that folder, that careers played in Edge or Chrome are not there yet and nothing was deleted from the browser, and how to bring them across. Three buttons:

- **Restore from a backup...** sets the page's address to `#settings`, scrolls to stage 11A's "Save safety" section (`data-testid="save-safety"`) and focuses its file input. No 11A code changed.
- **Open the old game in Edge** starts a browser-mode copy of the EXE on port 4180 at `#settings`, where "Back up all saves" is.
- **Hide this message** writes `first-run-notice-hidden.txt` in the data folder; until then the bar shows at every start.

**Other window behaviour.** Links to other sites open in the default browser; the window title follows the page; downloads (the backup file) go to the player's Downloads folder (`LCXXVI_DOWNLOAD_DIR` redirects them). The window lets its own `blob:` addresses through, which is how a page download starts; a first build cancelled them as "another site", so no backup file was ever written. The EXE writes a short `launcher.log` in the data folder (runtime version, window start, page loads, a failed start) and the health reply adds `mode` (`webview2` or `browser`), the runtime version and `window` (`starting`, `ready` or `failed: ...`). `LCXXVI_REMOTE_DEBUGGING_PORT` opens a remote debugging port for CI; a player never sets it. Default WebView2 settings otherwise.

**Saves and the installer.** `install-windows.ps1` gains `-SavesFolder` (default `%LOCALAPPDATA%\LordCricketXXVI`) and `-DeleteSaves`. It refuses a program folder and saves folder that overlap. Installing or updating never touches the saves folder. Uninstalling from Settings > Apps shows a small dialog: "Also delete my saves" is unticked by default; Cancel changes nothing. `-Quiet` shows no dialog and deletes saves only with `-DeleteSaves`. It also stops a running window (`localhost:4181`) before removing files. Saves in a browser are never touched.

**WebView2 SDK.** The launcher had no dependencies before: it compiles with Windows' own .NET Framework 4.x `csc.exe` (C# 5). The WebView2 managed wrappers and native loader are not part of Windows, so they come from NuGet:

- Package `Microsoft.Web.WebView2` **1.0.4370.26** (published 21 November 2026; the newer 1.0.4402.50 of 7 December was passed over as less than two weeks old). Pinned in `tools/windows/webview2-sdk.json` with its SHA-512, which equals the `packageHash` NuGet publishes in the catalog entry and a download made for this build. `tools/windows/fetch-webview2-sdk.ps1` downloads it, refuses it on any hash or size difference, and extracts only seven files: `Microsoft.Web.WebView2.Core.dll`, `Microsoft.Web.WebView2.WinForms.dll` (both `lib/net462`), `WebView2Loader.dll` for x64, x86 and arm64 (into `webview2\<arch>\`), and the package's `LICENSE.txt` and `NOTICE.txt` (into `webview2\`).
- The launcher picks the loader for the process's architecture with `CoreWebView2Environment.SetLoaderDllFolderPath`.
- Licence: the package's `LICENSE.txt` is a BSD-style Microsoft licence that allows redistribution in binary form with the notice reproduced; the zip carries `webview2\LICENSE.txt` and `webview2\NOTICE.txt` (design section 6 asked for this to be read).
- Nothing already on the hosted Windows image provides these files: its readme lists NuGet and Edge but no WebView2 SDK or runtime ([runner image readme](https://github.com/actions/runner-images/blob/main/images/windows/Windows2025-Readme.md)) [Unverified beyond that readme].
- The WebView2 code sits under `#if WEBVIEW2`. `build-exe.ps1 -WebView2Sdk <folder>`, `Build-Exe.bat` and `start-windows.ps1` define it only when the SDK files are present, so a folder without them still builds a working browser-mode EXE.

**Package.** `scripts/package-game.mjs` puts the seven SDK files beside the EXE in the `windows-game` zip when they are beside the EXE it is given, and refuses a partial set. The zip's README and [HOW_TO_PLAY.md](../../HOW_TO_PLAY.md) describe the window, the move and the uninstall choice. The game zip without an EXE is unchanged apart from its README text and `Build-Exe.bat`.

Size [Inference from the file sizes in the package]: the seven files are about 1.2 MB uncompressed (703 KB and 39 KB managed, 195, 155 and 180 KB loaders, licence texts).

## The CI smoke test (11C)

In the `windows-acceptance (core)` leg of `verify.yml`, after the existing acceptance run:

1. **Build and smoke-test the Windows EXE launcher** (its existing 10-minute limit, unchanged). Fetches the pinned SDK, builds the EXE once without it (the `Build-Exe.bat` case) and once with it, then runs the existing checks on `--browser` (health reports `mode: browser`, index served, bare and foreign-origin shutdown refused, the new focus endpoint refused without its header, stopped by the launcher's own request). The packaging moved to step 3.
2. **Smoke-test the WebView2 window (stage 11C)**, new, **15 minutes**. `tools/windows/ensure-webview2-runtime.ps1` reports the runtime, or installs Microsoft's Evergreen runtime when the runner has none, refusing the bootstrapper unless its Authenticode signature is valid and from Microsoft. The hosted runner already had the runtime (158.0.4370.61 on the run of 18 December), so nothing was installed there. Then `npx playwright test --config playwright.webview2.config.ts` runs `tests/webview2/webview2-window.spec.ts`, which starts the EXE with `LCXXVI_REMOTE_DEBUGGING_PORT=9333`, waits for health to report the window `ready`, connects with `chromium.connectOverCDP`, and checks:
   - health reports `mode: webview2` and a runtime version (not the Edge fallback); the title loads; the user data folder is `%LOCALAPPDATA%\LordCricketXXVI\WebView2`;
   - the offline service worker becomes active;
   - an exhibition is started and saved, and the browser's target list (`Target.getTargets`) then holds a dedicated worker and the service worker (Playwright's `page.workers()` lists none for a page it attached to over CDP);
   - the first-run notice shows (health `notice: true`), and its **Restore from a backup...** opens Settings at Save safety, which shows `http://localhost:4181`. The button is pressed through Windows UI Automation (`tools/windows/click-window-button.ps1`) when the runner's desktop allows it; on the runs of 18 December UI Automation listed only the page's own buttons, not the native bar's, although the window picture the script saves shows the bar and its three buttons drawn above the game (the reason is not known [Unverified]), so the test then uses a CI-only hook in the EXE (`POST /__lcxxvi-test-press`, active only when started with `LCXXVI_TEST_HOOKS=1` and behind its own header, refused otherwise) that clicks the same button. The test records which way was used;
   - **Back up all saves** writes the backup file. Over CDP, Playwright sets the browser's download behaviour when it connects, so the file arrives as a Playwright download event and the test saves it (the EXE's own download folder is then not used);
   - the memory probe with browser name `webview2` finds `msedgewebview2` processes (the figure is logged, not gated; on the passing run it counted 8 processes, 702,746,624 bytes of working set, inside the confirmed 768 MiB threshold);
   - the EXE is closed and started on a second, empty data folder (as after the move): it has no saves, the backup restores there one save at a time, and every stored row equals the original;
   - closed and started again on that folder, the rows are unchanged and the title screen offers to continue the match at the toss.
3. **Package the Windows game zip and check its installer** (10 minutes): packages the tested EXE with its SDK files, checks the zip holds them, then installs into temporary folders, uninstalls with `-Quiet` (saves folder kept), reinstalls, and uninstalls with `-DeleteSaves` (saves folder removed).

The job limit (200 minutes) and every other limit are unchanged. The step prints each `launcher.log`; the smoke test's results and logs are in the `windows-browser-acceptance-core` artefact under `test-results/webview2/`.

`tests/acceptance/memory-probe.ts` gains `browserProcessToken`: `webview2` counts `msedgewebview2`, so Budget 8 no longer reads zero for the window (design 1.3, item 5).

## Checks

Local runs in the worktree, Linux container, Node 22. The C# and PowerShell cannot run here; Windows checks are on hosted CI.

| Check | Command | Revision | Result |
| --- | --- | --- | --- |
| Typecheck (build) | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | `3c19384` | PASS (exit 0) |
| Typecheck (tools and tests) | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -p tsconfig.tools.json --noEmit` | `3c19384` | PASS (exit 0) |
| Lint (changed files) | `npx eslint tests/webview2 tests/acceptance/memory-probe.ts playwright.webview2.config.ts scripts/package-game.mjs` | `3c19384` | PASS (exit 0) |
| Build | `npm run build` | `3c19384` | PASS (exit 0) |
| Unit tests | `npx vitest run tests/unit/windows-launcher.test.ts tests/unit/release-record.test.ts tests/unit/ci-pr-gate.test.ts tests/unit/acceptance-scope.test.ts --maxWorkers=1` | `3c19384` | PASS (4 files) |
| C# compiles as C# 5, without and with the SDK | `mcs -langversion:5 -target:winexe ... tools/windows/LordCricketLauncher.cs`, then the same with `-define:WEBVIEW2` and the two SDK DLLs (Mono's compiler, standing in for Windows' `csc.exe`) | `3c19384` | PASS (both "Compilation succeeded"; warnings only, for fields the build without the SDK does not use) |
| SDK hash | SHA-512 of the downloaded package compared with the NuGet catalog's `packageHash` | 1.0.4370.26 | PASS (equal) |
| Windows: build, browser-mode smoke, WebView2 window smoke (1 test, 34.3 s), package and installer | `gh workflow run verify.yml --ref step11/webview2-window`, job `windows-acceptance (core)` of [run 50306828524](https://github.com/SamForbes70/lord-cricket-xxvi/actions/runs/50306828524) | `3c19384` | PASS (all three steps success) |
| The rest of that run | same run | `3c19384` | see the pull request |
| 11D on the owner's PC | | | NOT RUN (owner only) |

## Owner answers (decision 200)

The owner accepted all six recommendations of the pull request: item 200 of 7 December 2026 ([record](../../decisions/OWNER_DECISIONS_2026-12-07.md)), "Accept all".

1. The draft first-run wording in `FirstRunNotice` stays.
2. The notice shows at every start until **Hide this message** is pressed; a restore does not hide it.
3. The EXE stays unsigned. [HOW_TO_PLAY.md](../../HOW_TO_PLAY.md) says that with Smart App Control on, `Play-Lord-Cricket.bat` (Node.js or Python) still works.
4. CI installs Microsoft's signed Evergreen WebView2 runtime when the runner lacks it (`tools/windows/ensure-webview2-runtime.ps1`).
5. The CI-only test hook stays in the EXE, answering only when started with `LCXXVI_TEST_HOOKS=1`, from this machine and with its own header.
6. The 11D check below includes the Tab check.

## Owner check (11D)

Only the owner can run this, on their own PC; an agent cannot mark it passed. Design: [STEP11_DESKTOP_WRAPPER_OPTIONS.md](STEP11_DESKTOP_WRAPPER_OPTIONS.md) section 4.

1. Note whether Smart App Control is on (Windows Security, App and browser control) and which address the current careers are on.
2. Install from the `windows-game` zip with `Install-Lord-Cricket.bat` and start the game from its shortcut: it opens in its own window with the first-run notice above the game.
3. Press Tab until each of the notice's three buttons (**Restore from a backup...**, **Open the old game in Edge**, **Hide this message**) has the focus in turn, and check each can be pressed from the keyboard. If you use a screen reader, check that it reads the three buttons.
4. Move the careers: **Open the old game in Edge**, then Settings, Save safety, **Back up all saves**; then in the window **Restore from a backup...** and pick that file.
5. Play a match in the window, close it, start it again, and confirm the careers and the match are there.
6. Press **Hide this message** and confirm the notice does not show at the next start.
