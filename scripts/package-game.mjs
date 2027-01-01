#!/usr/bin/env node
/**
 * Packages the built game into a zip that can be unpacked and run on a laptop.
 *
 *   npm run build
 *   node scripts/package-game.mjs [outputDirectory]
 *
 * Output (default: release-packages/):
 *   lord-penwright-kc-cricket-2027-game-<commit>.zip     the built game, local servers, and double-click Windows/POSIX launchers
 *   lord-penwright-kc-cricket-2027-source-<commit>.zip   git archive of the tested commit (needs a git checkout)
 *
 * With LCXXVI_PACKAGE_EXE set to a compiled LordPenwrightKCCricket2027.exe (the Windows CI job builds one), the game zip also
 * holds that EXE and is named lord-penwright-kc-cricket-2027-windows-<commit>.zip, so it runs on Windows with a double-click.
 * Stage 11B: the WebView2 SDK files that tools/windows/build-exe.ps1 copies beside a WebView2 build of the EXE
 * (WEBVIEW2_SDK_FILES below) go into the zip beside it, so the EXE opens the game in its own window.
 */
import { iconIco } from "./make-icon.mjs";
import { Buffer } from "node:buffer";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { deflateRawSync } from "node:zlib";

const root = resolve(
  dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")),
  "..",
);
const dist = join(root, "apps", "web", "dist");
const outDir = resolve(process.argv[2] ?? join(root, "release-packages"));

if (!existsSync(join(dist, "index.html"))) {
  console.error("The built game is missing. Run `npm run build` first.");
  process.exit(1);
}

const git = (args) => spawnSync("git", args, { cwd: root, encoding: "utf8" });
const commit = git(["rev-parse", "HEAD"]).stdout?.trim() || "unknown";
const short = commit.slice(0, 7);
const dirty = (git(["status", "--porcelain"]).stdout ?? "").trim() !== "";

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function zip(entries) {
  const chunks = [];
  const central = [];
  let offset = 0;
  for (const { name, data, mode } of entries) {
    const nameBytes = Buffer.from(name, "utf8");
    const crc = crc32(data);
    const body = deflateRawSync(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0x21, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    chunks.push(local, nameBytes, body);
    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(0x031e, 4);
    cd.writeUInt16LE(20, 6);
    cd.writeUInt16LE(0x0800, 8);
    cd.writeUInt16LE(8, 10);
    cd.writeUInt16LE(0, 12);
    cd.writeUInt16LE(0x21, 14);
    cd.writeUInt32LE(crc, 16);
    cd.writeUInt32LE(body.length, 20);
    cd.writeUInt32LE(data.length, 24);
    cd.writeUInt16LE(nameBytes.length, 28);
    cd.writeUInt32LE(((mode ?? 0o644) << 16) >>> 0, 38);
    cd.writeUInt32LE(offset, 42);
    central.push(cd, nameBytes);
    offset += local.length + nameBytes.length + body.length;
  }
  const cdBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cdBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...chunks, cdBuf, end]);
}
function walk(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const folder = "lord-penwright-kc-cricket-2027-game";
// Stage 11B: the files tools/windows/fetch-webview2-sdk.ps1 lays out and build-exe.ps1 copies beside the EXE
// (tools/windows/webview2-sdk.json, "files").
const WEBVIEW2_SDK_FILES = [
  "Microsoft.Web.WebView2.Core.dll",
  "Microsoft.Web.WebView2.WinForms.dll",
  "webview2/x64/WebView2Loader.dll",
  "webview2/x86/WebView2Loader.dll",
  "webview2/arm64/WebView2Loader.dll",
  "webview2/LICENSE.txt",
  "webview2/NOTICE.txt",
];
const files = walk(dist)
  .sort()
  .map((p) => ({
    name: `${folder}/${relative(dist, p).split(sep).join("/")}`,
    data: readFileSync(p),
  }));

const serve = readFileSync(
  join(root, "tools", "windows", "serve-portable.mjs"),
  "utf8",
);
const staticServer = readFileSync(
  join(root, "tools", "windows", "static-server.mjs"),
  "utf8",
);
const startWindowsPs1 = readFileSync(
  join(root, "tools", "windows", "start-windows.ps1"),
  "utf8",
).replace(/\r?\n/g, "\r\n");
const installPs1 = readFileSync(
  join(root, "tools", "windows", "install-windows.ps1"),
  "utf8",
).replace(/\r?\n/g, "\r\n");
const installBat = [
  "@echo off",
  "rem Installs Lord Penwright KC Cricket 2027 for this Windows user: Start menu and desktop shortcuts, and an entry in Settings > Apps.",
  'powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0install-windows.ps1" %*',
  "pause",
  "",
].join("\r\n");
const launcherCs = readFileSync(
  join(root, "tools", "windows", "LordPenwrightKCCricketLauncher.cs"),
  "utf8",
).replace(/\r?\n/g, "\r\n");

const startSh = `#!/usr/bin/env bash
# Starts Lord Penwright KC Cricket 2027 on http://127.0.0.1:4180/ and opens it in your browser if it can.
cd "$(dirname "$0")" || exit 1
PORT="\${PORT:-4180}"
URL="http://127.0.0.1:\${PORT}/#title"
(sleep 1; (command -v open >/dev/null && open "$URL") || (command -v xdg-open >/dev/null && xdg-open "$URL") || true) &
if command -v node >/dev/null 2>&1; then exec node serve.mjs "$PORT"
elif command -v python3 >/dev/null 2>&1; then echo "Serving $URL (Ctrl+C to stop)"; exec python3 -m http.server "$PORT" --bind 127.0.0.1
else echo "Install Node.js 18 or later (https://nodejs.org) or Python 3, then run this again."; exit 1; fi
`;

const playBat = [
  "@echo off",
  "setlocal EnableExtensions",
  'cd /d "%~dp0"',
  "title Lord Penwright KC Cricket 2027",
  'powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-windows.ps1" %*',
  "if errorlevel 1 (",
  "  echo.",
  "  echo Launch failed. Review the message above before closing.",
  "  pause",
  "  exit /b 1",
  ")",
  "exit /b 0",
  "",
].join("\r\n");

const startBat = ["@echo off", 'call "%~dp0Play-Lord-Penwright-KC-Cricket.bat" %*', ""].join(
  "\r\n",
);

const stopBat = [
  "@echo off",
  'powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-windows.ps1" -Stop',
  "",
].join("\r\n");

const buildExeBat = [
  "@echo off",
  "setlocal EnableExtensions",
  'cd /d "%~dp0"',
  'set "CSC=%WINDIR%\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe"',
  'if not exist "%CSC%" set "CSC=%WINDIR%\\Microsoft.NET\\Framework\\v4.0.30319\\csc.exe"',
  'if not exist "%CSC%" ( echo .NET Framework 4.x csc.exe not found. & pause & exit /b 1 )',
  'set "ICON="',
  'if exist "%~dp0lord-penwright-kc-cricket.ico" set "ICON=/win32icon:%~dp0lord-penwright-kc-cricket.ico"',
  "rem Stage 11B: with the WebView2 SDK files beside it, the EXE opens the game in its own window; without them, in Edge.",
  "set WV2=",
  'if exist "%~dp0Microsoft.Web.WebView2.Core.dll" if exist "%~dp0Microsoft.Web.WebView2.WinForms.dll" set WV2=/define:WEBVIEW2 "/r:%~dp0Microsoft.Web.WebView2.Core.dll" "/r:%~dp0Microsoft.Web.WebView2.WinForms.dll"',
  '"%CSC%" /nologo /optimize+ /target:winexe /out:"%~dp0LordPenwrightKCCricket2027.exe" %ICON% %WV2% /r:System.Windows.Forms.dll /r:System.Drawing.dll "%~dp0LordPenwrightKCCricketLauncher.cs"',
  "if errorlevel 1 ( pause & exit /b 1 )",
  "echo Built LordPenwrightKCCricket2027.exe successfully. Double-click LordPenwrightKCCricket2027.exe to play.",
  "",
].join("\r\n");

// The newest release record wins: the Stage 17 record (V2), then the V0.1 record.
let record = null;
let recordPath = null;
for (const candidate of [["docs", "release-2026-11-18"], ["docs", "release-v01"]]) {
  try {
    record = JSON.parse(readFileSync(join(root, ...candidate, "RELEASE_RECORD.json"), "utf8"));
    recordPath = [...candidate, "RELEASE_RECORD.json"].join("/");
    break;
  } catch {
    // optional
  }
}
const list = (items) => (items ?? []).map((t) => `  - ${t}`).join("\n");
// A build is the recorded release only when it is the release's own commit: the tested revision, or the commit the
// release tag points at. Every other build (any later commit on main) is an unreleased build newer than that release,
// so it must not repeat the release's model line or its authorisation.
const releaseTagCommit = record?.releaseTag ? (git(["rev-parse", "--verify", "--quiet", `${record.releaseTag}^{commit}`]).stdout ?? "").trim() : "";
const isRecordedRelease = record !== null && (commit === record?.testedRevision?.commit || (releaseTagCommit !== "" && commit === releaseTagCommit));
// Which probability model each mode uses in this build (docs/GAMEPLAY_MODEL_V2_2026-11-29.md keeps the current list;
// keep these lines in step with it when a mode moves).
const engines = [
  "calibrated-t20-06: three-tier careers with umpires who can be wrong and player reviews (match engine LC_T20_MATCH_ROSTER_V4, ADR 054), every match, played or computer run; calibrated-t20-05 with the three-tier world's own named fast bowler.",
  "calibrated-t20-05: Quick match, Guided first match and custom T20 exhibitions with the world's clubs (with their super overs); calibrated-t20-04 with bowling speeds, stamina and bowlers who choose each ball (ADR 051). Its speeds and its swing, seam and spin are design choices, not measured from real cricket. New matches of this kind have umpires who can be wrong and player reviews (match engine LC_T20_MATCH_V6, ADR 053); how often each umpire is wrong is a design choice. Super overs have no reviews. Likely total and win chance measured on it; post-match notes not yet.",
  "calibrated-t20-04: the same matches started before calibrated-t20-05; fields set for the batter on strike, spell predictability for repeated yorkers and short balls, and an off-stump line channel (ADR 048). Not passing every calibration check: its one holdout check failed (published). Likely total and win chance measured on it; post-match notes not yet.",
  "calibrated-t20-03: custom T20 exhibitions with an imported roster, the six T20 scenario challenges, management careers without player reviews (every T20 fixture, played or computer run), new T20 tournaments, tours and auctions (every match, played or simulated), and new T20 rain-shortened and player-review matches.",
  "calibrated-odi-01: new one-day exhibitions (with the world's clubs or an imported roster, with their super overs), the four one-day scenario challenges, new one-day rain-shortened and player-review matches, and new one-day tournaments, tours and auctions (every match, played or simulated; computer-run matches use the one-day autopilot V2).",
  "synthetic-alpha-01: careers, tournaments, rain matches and imported-roster matches started before the calibrated models, one-day matches, one-day tournaments and one-day scenario attempts started before the calibrated one-day model, and five-day red-ball matches (with or without an imported roster).",
  "A saved match, career or tournament always continues on the model it started with.",
];
const version = `Lord Penwright KC Cricket 2027 playable build
Before     : called Lord Cricket XXVI until December 2026
Repository : https://github.com/SamForbes70/lord-cricket-xxvi
Commit     : ${commit}${dirty ? " (working tree had uncommitted changes when packaged)" : ""}
${isRecordedRelease
  ? `Model      : ${record?.modelStatus ?? "SYNTHETIC_ALPHA"} (not empirically calibrated)`
  : `Build      : unreleased build from main${record?.releaseTag ? `, newer than release ${record.releaseTag}` : ""}`}
Packaged by: node scripts/package-game.mjs
${isRecordedRelease ? "" : `
Match engine by mode (docs/GAMEPLAY_MODEL_V2_2026-11-29.md)
${list(engines)}
`}
Known limits (from ${recordPath ?? "no release record"}${isRecordedRelease || !record ? "" : `, written for release ${record.releaseTag}; some may no longer apply to this newer build`})
${list(record?.knownLimits)}

Recovery instructions
${list(record?.recoveryInstructions)}

${isRecordedRelease && record?.publicDeploymentAuthorised === true
  ? `Release ${record.releaseTag}, authorised by the owner on ${record.publicDeploymentAuthorisation?.date}.`
  : "Public deployment is not authorised by this package."}
`;
const readme = `LORD PENWRIGHT KC CRICKET 2027 - playable build
============================================

This game was called Lord Cricket XXVI until December 2026. It is the same game, and it finds the saves you already have.

Offline cricket management game: persistent multi-season 8-club T20 career world (player lifecycle, youth academy,
contracts & budgets, tactical briefings, 2D live field, contextual commentary, optional procedural audio/narration,
historical statistics & leaderboards, match/season awards and career stories), scenario challenges, fictional
tournaments (user-made competitions, tours and auctions), and T20, ODI and five-day red-ball exhibitions with optional
super overs, rain-shortened matches and player reviews.

The game's own window (Windows 10/11, this zip from the Windows build)
  Double-click LordPenwrightKCCricket2027.exe (or use the shortcut Install-Lord-Penwright-KC-Cricket.bat makes). The game
  opens in its own window at http://localhost:4181 and keeps its saves in %LOCALAPPDATA%\\LordCricketXXVI (the folder
  keeps the old name so your saves stay found), so clearing your browser's data does not delete them. It needs the Microsoft Edge WebView2 Runtime (already on Windows 11 and most Windows 10
  PCs); without it the EXE opens the game in Edge as before. Careers played in Edge or Chrome do not move by
  themselves: in the old game choose Settings, Save safety, Back up all saves, then in the window choose Restore from
  a backup. The EXE is not signed, so Windows may ask you to confirm ("More info", then "Run anyway").

The browser way (as before; ZERO extra installs required on Windows 10/11)
  1. Extract this entire ZIP to a folder on your laptop (do not double-click inside the unextracted ZIP preview).
  2. Double-click Play-Lord-Penwright-KC-Cricket.bat (or start-game.bat).
     - Uses Node.js 18+ if installed, real Python 3 if installed, or automatically compiles and launches
       LordPenwrightKCCricket2027.exe using Windows' built-in .NET Framework 4.x compiler (no downloads needed).
     - Opens the title screen (http://127.0.0.1:4180/#title) in a standalone Edge/Chrome app window.
     - To stop a background server later, double-click Stop-Lord-Penwright-KC-Cricket.bat (or right-click the tray icon ->
       Quit Server).
     - Optional: double-click Build-Exe.bat to create LordPenwrightKCCricket2027.exe directly.

Install it like a normal program (optional, Windows, no administrator rights)
  Double-click Install-Lord-Penwright-KC-Cricket.bat. It copies the game to your user folder, adds Start menu and desktop
  shortcuts with the game's icon, and lists it under Settings > Apps, where you can uninstall it. Uninstalling keeps
  your saves (the window's in %LOCALAPPDATA%\\LordCricketXXVI, and the browser's in your browser) unless you tick
  "Also delete my saves". The installer is not signed, so Windows may ask you to confirm.
  If you installed the game under its old name, run this installer over it: it keeps your saves and replaces the old
  program, its shortcuts and its Settings > Apps entry. If you had pinned the old game to the taskbar, unpin it and pin
  the new one, because Windows does not let an installer do that.

How to play on Mac/Linux (needs Node.js 18+ or Python 3)
  Run ./start-game.sh (or: bash start-game.sh)

Where everything is, and a 30-minute test session: HOW-TO-PLAY.md in this folder.

In the browser, your saves live in that browser (IndexedDB), tied to http://127.0.0.1:4180. In the game's own window
they live in %LOCALAPPDATA%\\LordCricketXXVI. Use Settings, Save safety, Back up all saves to keep a backup of every save.
`;

for (const [name, text, mode] of [
  ["serve.mjs", serve, 0o644],
  ["static-server.mjs", staticServer, 0o644],
  ["start-game.sh", startSh, 0o755],
  ["Play-Lord-Penwright-KC-Cricket.bat", playBat, 0o644],
  ["start-game.bat", startBat, 0o644],
  ["Stop-Lord-Penwright-KC-Cricket.bat", stopBat, 0o644],
  ["Build-Exe.bat", buildExeBat, 0o644],
  ["start-windows.ps1", startWindowsPs1, 0o644],
  ["install-windows.ps1", installPs1, 0o644],
  ["Install-Lord-Penwright-KC-Cricket.bat", installBat, 0o644],
  ["LordPenwrightKCCricketLauncher.cs", launcherCs, 0o644],
  ["README.txt", readme, 0o644],
  ["VERSION.txt", version, 0o644],
  // The player's guide to every feature, when the checkout has it.
  ...(existsSync(join(root, "docs", "HOW_TO_PLAY.md"))
    ? [["HOW-TO-PLAY.md", readFileSync(join(root, "docs", "HOW_TO_PLAY.md"), "utf8"), 0o644]]
    : []),
]) {
  files.push({ name: `${folder}/${name}`, data: Buffer.from(text, "utf8"), mode });
}

// The game's icon, drawn in code (scripts/make-icon.mjs), for the installer's shortcuts and Apps entry.
files.push({ name: `${folder}/lord-penwright-kc-cricket.ico`, data: iconIco(), mode: 0o644 });

// A compiled launcher, when the caller supplies one (Windows CI). The installer's shortcuts prefer it.
const exePath = process.env.LCXXVI_PACKAGE_EXE;
if (exePath) {
  if (!existsSync(exePath)) {
    console.error(`LCXXVI_PACKAGE_EXE points at a missing file: ${exePath}`);
    process.exit(1);
  }
  files.push({ name: `${folder}/LordPenwrightKCCricket2027.exe`, data: readFileSync(exePath), mode: 0o755 });
  // Stage 11B: the WebView2 SDK files beside a WebView2 build. All or none: a partial set would leave an EXE that
  // falls back to Edge for a reason the player cannot see.
  const exeDir = dirname(resolve(exePath));
  const present = WEBVIEW2_SDK_FILES.filter((f) => existsSync(join(exeDir, ...f.split("/"))));
  if (present.length > 0 && present.length !== WEBVIEW2_SDK_FILES.length) {
    const missing = WEBVIEW2_SDK_FILES.filter((f) => !present.includes(f));
    console.error(`The EXE folder has only some WebView2 SDK files; missing: ${missing.join(", ")}`);
    process.exit(1);
  }
  for (const f of present) {
    files.push({ name: `${folder}/${f}`, data: readFileSync(join(exeDir, ...f.split("/"))), mode: 0o644 });
  }
  if (present.length > 0) console.log(`Packaged the WebView2 window: ${present.length} SDK files beside the EXE.`);
}

mkdirSync(outDir, { recursive: true });
const gameZip = join(outDir, `lord-penwright-kc-cricket-2027-${exePath ? "windows" : "game"}-${short}.zip`);
writeFileSync(gameZip, zip(files));
console.log(`Wrote ${gameZip}`);

const sourceZip = join(outDir, `lord-penwright-kc-cricket-2027-source-${short}.zip`);
const archive = git([
  "archive",
  "--format=zip",
  "--prefix=lord-penwright-kc-cricket-2027-source/",
  "-o",
  sourceZip,
  "HEAD",
]);
if (archive.status === 0) console.log(`Wrote ${sourceZip}`);
else console.warn("Skipped the source zip (git archive failed; is this a git checkout?)");
if (dirty)
  console.warn(
    "Warning: the working tree has uncommitted changes; the packages do not record a clean tested commit.",
  );
