# Plan step 11: a desktop wrapper for the game. Options for the owner

Research paper only, read from `main` at `ef1f669` (18 December 2026). Nothing is built, decided or changed, and no build, test or simulation was run for this paper. The owner decides; this paper brings evidence and recommendations. Anything not checked in code or in a cited source is marked [Inference] or [Unverified].

## 1. What step 11 covers and what exists now

### 1.1 What the directive says

- The repository does not hold the step list of the directive "Path to 85%+". The 1 December record lists the owner's decisions on it, not its steps (`docs/decisions/OWNER_DECISIONS_2026-12-01.md:1-41`). The name "desktop wrapper" for step 11 comes from this brief and is [Unverified] against a written source. The only written mention of step 11 is the Player Editor brief asking whether that editor comes "after step 11" (`docs/pavilion/editor/PLAYER_EDITOR_BRIEF.md:75`).
- Earlier owner decisions that bind this step:
  - "EXE signing, answer 8a. The Windows executable stays unsigned for now" (17 November, `docs/OWNER_DECISIONS_2026-11-13.md:128`).
  - "Everything stays free. No paid image credits, no commissioned art, no paid audio and no code-signing certificate" and "The installer is unsigned. It is for the owner's own machine; Windows may warn on first run" (20 November, `:214`, `:216`). The same direction put "an installer, then a playtest" sixth in the order of work (`:212`); the per-user installer that resulted is described in 1.2.
  - Purchases and public deployment keep separate owner approval (`AGENTS.md:16`; `docs/AI_CONTINUATION.md:65`).
  - Preserve backward-compatible IndexedDB careers and `.lcxxvi` import and export; never migrate a save silently (`AGENTS.md:30`). Do not widen a persisted format without a new version (`docs/AI_CONTINUATION.md:26`).
  - Import memory: reduce, do not raise the 768 MiB budget (item 44, `docs/decisions/OWNER_DECISIONS_2026-12-07.md:201`).
  - A pull request that changes the Windows packaging needs a green full suite on its branch (`docs/decisions/OWNER_DECISIONS_2026-12-01.md:39`).

### 1.2 How the game ships today

| Part | What is there | Where |
| --- | --- | --- |
| Build of the package | The `windows-acceptance (core)` leg runs `npm run build`, compiles `LordCricketXXVI.exe` from C# with Windows' own .NET Framework compiler, starts it, checks health, refuses a bare and a foreign-origin shutdown, stops it, then runs `node scripts/package-game.mjs windows-package` with the tested EXE | `.github/workflows/verify.yml:359-395` (step limit 10 minutes, `:361`) |
| Artifact | `windows-game`, file `windows-package/lord-cricket-xxvi-windows-*.zip`, kept 30 days | `verify.yml:396-403` |
| Size | The `windows-game` artifact on run 50187600630 (`main` at `eea1030`, 17 December) was 2,049,084 bytes. The web build is about 5.3 MB raw in 30 precached files at the 2 December baseline (budget 7.54 MB, 40 files) | GitHub API, run 50187600630; `docs/BUNDLE_BUDGETS.json:96-98`, `:189-191` |
| Zip contents | The built game under `lord-cricket-xxvi-game/`, a Node static server, `Play-Lord-Cricket.bat`, `start-windows.ps1`, `Install-Lord-Cricket.bat` with `install-windows.ps1`, `Build-Exe.bat` with the C# source, `Stop-Lord-Cricket.bat`, `start-game.sh`, `README.txt`, `VERSION.txt`, `HOW-TO-PLAY.md`, the icon and, from CI, the EXE | `scripts/package-game.mjs:276-310` |
| How the player starts it | `Play-Lord-Cricket.bat` runs `start-windows.ps1`: Node 18 or later if installed, else a real Python 3, else it compiles and starts the EXE. Each serves the game on a local port and opens an Edge or Chrome `--app` window | `tools/windows/start-windows.ps1:8`, `:70-139`; `scripts/package-game.mjs:254-261` |
| The EXE | A WinForms tray program: serves `apps/web/dist` with `HttpListener` on `http://127.0.0.1:4180`, falling back to `http://localhost:4180` when the user may not register 127.0.0.1; opens Edge, then Chrome, with `--app=`, else the default browser; a tray icon with Quit Server; a local-only shutdown endpoint | `tools/windows/LordCricketLauncher.cs:62-104`, `:191-223`, `:248-271` |
| Installer | Per user, no administrator rights: copies to `%LOCALAPPDATA%\Programs\LordCricketXXVI`, adds Start menu and desktop shortcuts (to the EXE when present), and an Apps entry with uninstall; uninstalling leaves saves alone | `tools/windows/install-windows.ps1:11-13`, `:71-85`, `:110`; `docs/HOW_TO_PLAY.md:20` |
| Signing | Unsigned. The player's guide tells them SmartScreen may ask ("More info", then "Run anyway") | `docs/HOW_TO_PLAY.md:10`; `docs/CAPABILITY_MATRIX.md:41` |
| Offline and updates | A generated service worker precaches every built file under a cache named by the build hash, keeps two builds, never calls `skipWaiting()` by itself, and serves this build's own copy first. A new build is offered as a banner and applied only when no save is in progress | `apps/web/vite.config.ts:17-120` (two caches, `:57`); `apps/web/src/offline-update.ts:25-36`, `:103-116`, `:119-152` |
| Web app manifest | None: no manifest file or link was found, so the browser does not offer "Install as app" today | grep over `apps/web/index.html` and `apps/web/vite.config.ts` |
| Saves | One IndexedDB database `lord-cricket-xxvi`, version 1, shared by every repository class; settings and smaller state in `localStorage` (68 uses in `apps/web/src`, outside tests). No OPFS (`navigator.storage.getDirectory`) and no `navigator.storage.persist()` call were found | `packages/persistence/src/index.ts:58-59`; `binding.ts:16`; `season.ts:138`; `tiered-world.ts:749`; grep |
| Backups | Per-save `.lcxxvi` export and import for the eight-team career, the three-tier career, roster careers and exhibitions. No "back up every save" action was found; whether tournaments, scenarios and rain matches export is [Unverified] | `apps/web/src/career/CareerApp.tsx:2000`, `:2016`; `apps/web/src/tiered/TieredCareerApp.tsx:425-426`; `apps/web/src/career/RosterCareerApp.tsx:172`; `apps/web/src/main.tsx:2656` |

### 1.3 Findings that matter for any wrapper

1. **Saves live in the browser profile, tied to an address.** The guide says so plainly: "Saves live in that browser, tied to that address. Clearing browser data deletes them" (`docs/HOW_TO_PLAY.md:16`; `scripts/package-game.mjs:273`). An Edge `--app` window uses the player's normal Edge profile [Inference: no `--user-data-dir` is passed, `LordCricketLauncher.cs:203`], so "Clear browsing data" in Edge, or the browser evicting best-effort storage under disk pressure [Inference], can delete careers.
2. **There may already be two save sets.** The Node and Python paths serve `http://127.0.0.1:4180` (`start-windows.ps1:8`, `:110-111`). The EXE serves `http://localhost:4180` when registering 127.0.0.1 fails, which its own comment says happens for a standard user (`LordCricketLauncher.cs:77-87`). Those are different origins, so IndexedDB is separate. CI runs as administrator, so the localhost path is not covered (`verify.yml:364-365`). [Inference] On the owner's PC the EXE (which the installer's shortcuts prefer, `install-windows.ps1:73`) may show `localhost:4180` while a Node launch shows `127.0.0.1:4180`, each with its own careers. Any migration must look at both addresses. Only the owner's PC can show which address holds their careers.
3. **Every wrapper except a PWA gets a new, empty storage.** WebView2, Tauri (WebView2 on Windows) and Electron all keep their own user data folder, separate from Edge's profile. Microsoft's documentation: the user data folder stores "DOM storage data ... inclusive of `FileSystems`, `IndexedDb`, `WebSql`, `CacheStorage`", and for a Win32 app defaults to the EXE's path plus `.WebView2` ([Manage user data folders](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/user-data-folder)). So careers do not follow the player into a wrapper by themselves: they need export and import.
4. **Import memory limits a bulk move.** The worst measured import peak is 658 MiB for a 21-season export against 768 MiB (`docs/decisions/OWNER_DECISIONS_2026-12-07.md:388`). A migration must import one save at a time, never several in one pass [Inference].
5. **The memory probe would not see a wrapper.** On Windows it sums processes whose name matches `chrom` or `firefox` (`tests/acceptance/memory-probe.ts:83-84`). WebView2 runs as `msedgewebview2.exe` and an Electron app under its own name, so Budget 8 (`docs/PERFORMANCE_BUDGETS.md:22`, `:26`) would read zero until the filter changes.

### 1.4 CI time

- The Windows legs have a 200-minute job limit (`verify.yml:144`), which this step must not raise. On the two latest green `main` runs (17 December) the legs took: core 3.6 and 4.7 minutes, unit shards 9 to 15 minutes, Chromium 99 and 99 minutes, Firefox 87 and 137 minutes (GitHub API, runs 50187600630 and 50151163953).
- The core leg, which builds the package, has about 195 minutes of headroom. A wrapper build and smoke test belong there or in a new job, each step with its own small limit; the browser legs should not grow [Inference].
- Pull requests run only `pr-gate`; a packaging pull request also needs the full suite on its branch (`docs/decisions/OWNER_DECISIONS_2026-12-01.md:39`).

## 2. The options

Sizes are for the wrapper's own runtime; the game adds about 5 to 8 MB raw (1.2). Figures from blog posts are [Unverified] and directional.

| | A. Keep the zip | B. PWA install | C. WebView2 launcher | D. Tauri | E. Electron |
| --- | --- | --- | --- | --- | --- |
| What it is | Today's package, polished | Add a web app manifest so Edge offers "Install this site as an app" from the local address | Grow `LordCricketXXVI.exe` to host the game in a WebView2 window of its own, still served by its `HttpListener` | Rust shell over the system WebView2 | Bundled Chromium and Node |
| Download added | 0 | A manifest and icons, a few KB [Inference] | WebView2 SDK DLLs, under 1 MB [Unverified]; runtime already on Windows 11 and "the vast majority of Windows 10 devices" ([distribution](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution)) | Installers of about 1 to 10 MB reported ([1](https://dev.to/gethopp/tauri-vs-electron-performance-bundle-size-and-the-real-trade-offs-1el4), [2](https://dev.to/levminer/tauri-vs-electron-real-world-application-eah)) [Unverified]; Tauri adds 0 MB for WebView2 with its default download bootstrapper, 127 MB offline, 180 MB fixed version ([Tauri](https://v2.tauri.app/distribute/windows-installer/)) | Installers of about 80 to 150 MB reported for a hello-world (same sources) [Unverified]; must track an 8-week major cadence, three majors supported ([Electron timelines](https://www.electronjs.org/docs/latest/tutorial/electron-timelines)) |
| Memory against 768 MiB | As today | As today | About as today: the same Edge engine, `msedgewebview2.exe` [Inference] | About as C [Inference] | Its own Chromium plus a Node main process; likely higher than C [Inference] |
| Saves | Unchanged | Same origin and Edge profile, so careers stay where they are, with no move [Inference] | New storage under the app: needs a move (section 3) | New storage: needs a move | New storage: needs a move |
| Survives "Clear browsing data" | No | No [Inference] | Yes: its own folder | Yes | Yes |
| Signing and SmartScreen | Unsigned, as decided | No new binary | Unsigned, as decided: same SmartScreen prompt as today's EXE | Unsigned; Tauri says signing is "not required to execute your application" but Smart App Control "blocks unknown unsigned apps" ([Tauri signing](https://v2.tauri.app/distribute/sign/windows/)) | Same as D ([Electron signing](https://www.electronjs.org/docs/latest/tutorial/code-signing)) |
| Auto-update | None; the installer updates in place | The service worker banner, once the new build is served | None built in; installer in place, as today | Built-in updater with its own key pair (free, "cannot be disabled"), can read a static `latest.json` on GitHub Releases ([updater](https://v2.tauri.app/plugin/updater/)) | electron-updater [Unverified detail] |
| Offline | Yes | Yes: the service worker serves the cached build first (`vite.config.ts:86-115`); whether the installed app opens with no server running is [Inference] and must be tested | Yes, served locally | Yes, files in the app | Yes |
| New toolchain | None | None | NuGet package `Microsoft.Web.WebView2` (Microsoft licence, redistribution terms [Unverified]); the existing `csc.exe` build (`package-game.mjs:182-194`) | Rust and Cargo, a new dependency tree | Electron and a builder in npm, about 100 MB per CI download [Inference] |
| CI cost | 0 | A spec that checks the manifest | Seconds to compile; a smoke test through Playwright's WebView2 support (`connectOverCDP`, [Playwright](https://playwright.dev/docs/webview2)), about 5 minutes [Inference] | A cold Rust build of several minutes plus a WebDriver test ([Tauri WebDriver](https://v2.tauri.app/develop/tests/webdriver/)) [Inference on time] | Download and package, several minutes; Playwright's Electron support is experimental [Unverified] |
| Test impact | None | Small | New smoke spec; memory probe filter (1.3 item 5); existing browser suites unchanged | As C, plus Rust code with no tests today | As C, plus a second Chromium version to track |
| Rough size of work [Inference] | Nil | 100 to 200 lines | 400 to 700 lines of C# and PowerShell, 200 to 300 lines of tests and workflow | 600 to 1,000 lines plus Rust setup | 500 to 900 lines plus builder setup |

**Signing in more detail.** Signing would remove neither cost nor warning on its own:
- Since 2024 "an EV Certificate no longer gives your app an immediate reputation with Microsoft SmartScreen", and "a newly signed release can show a warning" until it builds reputation ([Tauri signing](https://v2.tauri.app/distribute/sign/windows/)).
- Microsoft's cloud signing service (Artifact Signing, formerly Trusted Signing) needs a paid Azure subscription; "Artifact Signing doesn't support free, trial, or sponsored Azure subscriptions" ([Artifact Signing FAQ](https://learn.microsoft.com/en-us/azure/artifact-signing/faq)). Its price page shows quotas (Basic 5,000, Premium 100,000 signatures a month) but no prices without the calculator ([pricing](https://azure.microsoft.com/en-us/pricing/details/artifact-signing/)). Community answers report that individual onboarding is limited to the United States and Canada and that Australia is not supported ([Q&A](https://learn.microsoft.com/en-us/answers/questions/5834570/when-will-azure-artifact-signing-support-australia)) [Unverified: forum posts, check the quickstart's country list before relying on it].
- A bought OV or EV certificate is a purchase, which the 20 November decision rules out (`docs/OWNER_DECISIONS_2026-11-13.md:214`).
- Smart App Control on Windows 11, when on, blocks unsigned code it cannot predict is safe, with no per-app exception; in evaluation mode it blocks nothing ([Windows Security](https://support.microsoft.com/en-us/windows/security/windows-security/app-browser-control-in-the-windows-security-app); [App Control](https://learn.microsoft.com/en-us/windows/security/application-security/application-control/app-control-for-business/appcontrol)) [Unverified for the owner's PC]. This applies to today's EXE as much as to any wrapper.

**Assessment [Inference].**
- **A** costs nothing but leaves the two weak points: careers that a browser clean-up can delete, and a possible save split between two addresses.
- **B** is the cheapest real improvement and moves no saves, but saves still live in Edge's profile, so it does not protect careers, and an installed site app still needs the local server for updates.
- **C** gives the player one program with its own window and its own save folder, reuses the launcher, installer, health check and shutdown guard that CI already tests, adds no new language, and keeps the zip small. It needs a careful save move.
- **D** suits a cross-platform product with an updater, but the owner plays on Windows only ("for me only", `docs/OWNER_DECISIONS_2026-11-13.md:208`), and it brings a Rust toolchain and dependency tree that nothing else in the project uses.
- **E** adds about 100 MB and a fast-moving Chromium to track, for nothing C lacks here.

**Recommendation: C, the WebView2 launcher, staged so that saves are made safe before anything moves.**

## 3. Moving careers without loss

Rules: nothing is deleted from Edge; nothing is migrated silently (`AGENTS.md:30`); one save is imported at a time (1.3 item 4); every save format stays as it is, and any new bundle gets its own version.

| Way | How | Trade-off |
| --- | --- | --- |
| (a) Manual, per save | The player exports each career from Edge with the existing buttons and imports each into the new window | No new code. Error-prone with several careers; tournaments, scenarios and rain matches may have no export [Unverified] |
| (b) Back up all, restore all | A new "Back up all saves" action writes one versioned bundle (`LC_SAVE_BUNDLE_V1` [Inference: name]) holding every save's existing export plus the `localStorage` keys; "Restore" in the new window imports them one by one and reports each | One new format and two screens. Also useful without any wrapper, as a whole-game backup |
| (c) One-click transfer | On first run the launcher opens Edge at each old address (`127.0.0.1:4180` and `localhost:4180`) on a transfer page that builds the bundle of (b) and posts it to the launcher's local-only endpoint, which hands it to the new window to restore | Best for the player. More moving parts: a new endpoint beside the existing guard (`LordCricketLauncher.cs:248-271`), and two origins to read |

Recommended: (b) first, in its own stage, because it protects careers today and is the base of (c); (c) as an optional later stage if the owner finds (b) fiddly. Reading Edge's IndexedDB files on disk directly is not recommended: it is unsupported and fragile [Inference].

**Address of the new window [Inference].** If the wrapper kept serving `127.0.0.1:4180`, the same address would show different careers in Edge and in the app. A separate port (for example 4181) for the wrapper makes the two easy to tell apart and lets the old launch paths keep working alongside it during the change. Mapping a virtual host name to the folder instead of using `HttpListener` is possible in WebView2, but whether the service worker works there is [Unverified], so keeping the local server is the safer start.

## 4. Suggested stages

| Stage | Content | Order | Rough size [Inference] |
| --- | --- | --- | --- |
| 11A Save safety | "Back up all saves" and "Restore" (3b) with a new bundle version; ask the browser for persistent storage (`navigator.storage.persist()`) and show the answer in Settings; show the current address in Settings so the owner can see which address holds their careers (1.3 item 2) | First: protects careers in the browser today, whatever the owner chooses next | 600 to 1,000 lines with tests; a lazy chunk and probably a measured bundle budget raise for the owner |
| 11B WebView2 window | `LordCricketXXVI.exe` opens the game in its own WebView2 window with its user data folder under `%LOCALAPPDATA%\LordCricketXXVI` on its own port; falls back to today's Edge `--app` path when the WebView2 runtime is missing; first-run screen that explains the move and offers Restore; installer and uninstaller keep the save folder unless the player ticks "also delete saves" | Second | 400 to 700 lines of C# and PowerShell plus documentation |
| 11C CI and tests | A step in the core leg (its own limit, about 15 minutes, no existing limit raised) that builds the wrapper, starts it with a debugging port, and runs a Playwright `connectOverCDP` smoke: title loads, workers start, a save is created, backed up, restored, and survives a restart; the memory probe learns `msedgewebview2`; `windows-game` zip carries the wrapper | With 11B, same pull request or the next | 200 to 300 lines |
| 11D Owner check on the owner's PC | The owner installs from the zip, moves their careers, plays a match, restarts, and confirms the careers are there. An agent cannot mark this passed (`AGENTS.md:53`) | Last | Owner time, about 30 to 60 minutes [Inference] |
| 11E (optional) One-click transfer | Way (c) of section 3 | Only if the owner asks after 11D | 300 to 500 lines |

Each stage goes through its own draft pull request; 11B and 11C change the Windows packaging, so they need a green full suite on the branch before merging (`docs/decisions/OWNER_DECISIONS_2026-12-01.md:39`). 11A adds a persisted format, so it brings its schema to the owner first, as earlier stages did.

**Owner-only tasks under the recommended set.** Answer the questions below; run 11D on their PC; check whether Smart App Control is on there (Windows Security, App and browser control); confirm which address their current careers are on. No purchase, certificate or Azure account is needed.

## 5. Owner questions

**Q1. Which wrapper?**
- (a) Keep the zip as it is. Trade-off: no work; careers stay exposed to browser clean-ups.
- (b) PWA install from the local address. Trade-off: very small and moves no saves, but saves stay in Edge's profile.
- (c) WebView2 launcher grown from today's EXE. **(Recommended)** Own window and own save folder, no new language, small download, reuses the tested launcher. Trade-off: careers must be moved once.
- (d) Tauri. Trade-off: a good updater and installers, but a Rust toolchain for a Windows-only game.
- (e) Electron. Trade-off: about 100 MB more and a Chromium to keep current.

**Q2. How are careers moved?**
- (a) Per-save export and import by hand. Trade-off: no code; easy to miss a save.
- (b) "Back up all saves" and "Restore", one save at a time, with a new versioned bundle. **(Recommended)** Protects careers in the browser too and is the base for (c). Trade-off: one new format.
- (c) One-click transfer on first run. Trade-off: best experience, most code; can follow (b) as 11E.

**Q3. Where do the wrapper's saves live?**
- (a) Its own folder under `%LOCALAPPDATA%\LordCricketXXVI`, on its own port, kept on uninstall unless the player asks. **(Recommended)** Survives browser clean-ups; clearly separate from Edge.
- (b) Inside the program folder. Trade-off: an update or uninstall could remove it [Inference].

**Q4. Signing?**
- (a) Stay unsigned, as decided on 17 and 20 November. **(Recommended)** Free; the SmartScreen step stays in the guide.
- (b) Microsoft Artifact Signing. Trade-off: a paid Azure subscription, and individual onboarding reportedly excludes Australia [Unverified]; a new signature still builds reputation slowly.
- (c) Buy an OV or EV certificate. Trade-off: a purchase, against the "everything stays free" decision.

**Q5. Updates?**
- (a) None automatic: a new zip and `Install-Lord-Cricket.bat` update in place, as today. **(Recommended)** No network calls, no public release decision needed.
- (b) A "newer version available" note read from GitHub Releases. Trade-off: the game would contact GitHub, and it depends on releases being published, a separate owner decision.
- (c) A full self-updater. Trade-off: more code, and an update path that must be signed by its own key.

**Q6. Keep the old launch paths during the change?**
- (a) Yes: `Play-Lord-Cricket.bat`, Node, Python and Edge `--app` stay in the zip, and the wrapper falls back to Edge when WebView2 is missing. **(Recommended)** The owner's current careers stay reachable at their old address.
- (b) Remove them once the wrapper ships. Trade-off: a simpler zip, but a missing runtime would leave no way in.

**Q7. Save safety before the wrapper?**
- (a) Yes: 11A (back up all, persistent storage request, address shown in Settings) ships first, on its own. **(Recommended)** Useful whatever Q1 says.
- (b) Do it inside 11B. Trade-off: one pull request fewer; the browser game waits for the wrapper.

**Q8. Where do the wrapper's CI checks run?**
- (a) New steps in the `windows-acceptance (core)` leg, each with its own limit of about 15 minutes; no existing limit changes. **(Recommended)** The core leg has about 195 minutes spare and already builds the `windows-game` zip.
- (b) A new separate Windows job. Trade-off: a fresh Windows runner and a second build of the game, about 5 to 10 more runner minutes per run [Inference].

**Q9. Who confirms it works on the owner's PC?**
- (a) The owner runs the 11D checklist; until then 11D stays NOT RUN. **(Recommended)** Matches decision 4 of 1 December, "Human testing stays with the owner" (`docs/decisions/OWNER_DECISIONS_2026-12-01.md:23-25`).
- (b) Treat hosted CI as enough. Trade-off: nobody has played the build on the owner's PC (`docs/HANDOVER.md:40`); the save move is exactly the risk CI cannot see.

## 6. Risks

- **Two save sets already** (1.3 item 2). If the owner's careers are on `localhost:4180` and the move reads only `127.0.0.1:4180`, the wrapper would start empty. Mitigation: 11A shows the address; the move checks both.
- **A long career's restore** must stay under 768 MiB; restoring one save at a time keeps today's measured peak of 658 MiB (1.3 item 4) [Inference].
- **WebView2 runtime missing** on a few Windows 10 machines (Microsoft's own wording, 2). Mitigation: fall back to the Edge path (Q6a) and link to Microsoft's runtime page.
- **SmartScreen and Smart App Control** treat the new EXE as new and unsigned, as today. A changed EXE may restart any reputation the old one had [Inference].
- **Licence of the WebView2 SDK DLLs** in the zip needs reading before 11B ships [Unverified].
- **The browser test suites stay as they are**; the wrapper adds a smoke test, not a second full browser run, so the Chromium and Firefox legs (99 and 87 to 137 minutes) do not grow [Inference].

## Sources outside the repository

- Microsoft, [Manage user data folders (WebView2)](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/user-data-folder) and [Distribute your app and the WebView2 Runtime](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution).
- Microsoft, [Artifact Signing FAQ](https://learn.microsoft.com/en-us/azure/artifact-signing/faq) and [pricing](https://azure.microsoft.com/en-us/pricing/details/artifact-signing/); community answer on [Australian support](https://learn.microsoft.com/en-us/answers/questions/5834570/when-will-azure-artifact-signing-support-australia) [Unverified].
- Microsoft, [App and browser control (Smart App Control)](https://support.microsoft.com/en-us/windows/security/windows-security/app-browser-control-in-the-windows-security-app).
- Tauri, [Windows installer](https://v2.tauri.app/distribute/windows-installer/), [Windows code signing](https://v2.tauri.app/distribute/sign/windows/), [updater](https://v2.tauri.app/plugin/updater/), [WebDriver testing](https://v2.tauri.app/develop/tests/webdriver/).
- Electron, [code signing](https://www.electronjs.org/docs/latest/tutorial/code-signing), [release timelines](https://www.electronjs.org/docs/latest/tutorial/electron-timelines).
- Playwright, [WebView2](https://playwright.dev/docs/webview2).
- Size comparisons (blog posts, [Unverified]): [gethopp on DEV](https://dev.to/gethopp/tauri-vs-electron-performance-bundle-size-and-the-real-trade-offs-1el4), [levminer on DEV](https://dev.to/levminer/tauri-vs-electron-real-world-application-eah).
