import { spawn, spawnSync } from "node:child_process";
import { request } from "node:http";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { browserProcessToken } from "../acceptance/memory-probe.js";

const repoRoot = resolve(__dirname, "../..");

/** Raw HTTP so the test can send any Host and Origin, which fetch forbids. */
function rawRequest(port: number, method: string, path: string, headers: Record<string, string>): Promise<number> {
  return new Promise((resolveStatus, rejectStatus) => {
    const req = request({ host: "127.0.0.1", port, method, path, headers }, (res) => {
      res.resume();
      resolveStatus(res.statusCode ?? 0);
    });
    req.on("error", rejectStatus);
    req.end();
  });
}

/** Audit 16 Nov 2026, Phase 2: only the launcher itself may stop the server. */
async function expectShutdownGuarded(port: number): Promise<void> {
  const local = { Host: `127.0.0.1:${port}` };
  // A bare POST is what any web page can send cross-site ("no-cors").
  expect(await rawRequest(port, "POST", "/__lcxxvi-shutdown", local)).toBe(403);
  // A foreign Origin is refused even with the header.
  expect(await rawRequest(port, "POST", "/__lcxxvi-shutdown", { ...local, Origin: "https://example.com", "X-LCXXVI-Shutdown": "1" })).toBe(403);
  // A DNS-rebinding page arrives with its own Host name.
  expect(await rawRequest(port, "GET", "/__lcxxvi-health", { Host: `attacker.example:${port}` })).toBe(403);
  expect(await rawRequest(port, "POST", "/__lcxxvi-shutdown", { Host: `attacker.example:${port}`, "X-LCXXVI-Shutdown": "1" })).toBe(403);
  // Only GET and HEAD are served, and nothing outside the served folder.
  expect(await rawRequest(port, "POST", "/index.html", local)).toBe(405);
  expect(await rawRequest(port, "GET", "/%2e%2e/%2e%2e/package.json", local)).not.toBe(200);
  // The server is still up after every refused attempt.
  expect(await rawRequest(port, "GET", "/__lcxxvi-health", local)).toBe(200);
  // The launcher's own request, with the header, stops it.
  expect(await rawRequest(port, "POST", "/__lcxxvi-shutdown", { ...local, "X-LCXXVI-Shutdown": "1" })).toBe(200);
}

describe("Windows double-click launcher and portable game package", () => {
  it("ships CRLF batch launchers and standalone C#/.NET + PowerShell launcher assets", () => {
    const playBat = readFileSync(join(repoRoot, "Play-Lord-Cricket.bat"), "utf8");
    expect(playBat).toContain("\r\n");
    expect(playBat).toContain("tools\\windows\\launch-repo.ps1");

    const stopBat = readFileSync(
      join(repoRoot, "tools", "windows", "Stop-Lord-Cricket.bat"),
      "utf8",
    );
    expect(stopBat).toContain("\r\n");
    expect(stopBat).toContain("-Stop");

    const launchPs1 = readFileSync(
      join(repoRoot, "tools", "windows", "launch-repo.ps1"),
      "utf8",
    );
    expect(launchPs1).toContain("/__lcxxvi-health");
    expect(launchPs1).toContain("/__lcxxvi-shutdown");
    expect(launchPs1).toContain("--app=");

    const startWinPs1 = readFileSync(
      join(repoRoot, "tools", "windows", "start-windows.ps1"),
      "utf8",
    );
    expect(startWinPs1).toContain("WindowsApps");
    expect(startWinPs1).toContain("LordCricketLauncher.cs");

    const csSource = readFileSync(
      join(repoRoot, "tools", "windows", "LordCricketLauncher.cs"),
      "utf8",
    );
    expect(csSource).toContain("HttpListener");
    expect(csSource).toContain("/__lcxxvi-health");
    expect(csSource).toContain("/__lcxxvi-shutdown");
    expect(csSource).toContain("Application.Exit()");
    // The C# server is not compiled in CI yet; at least pin that the guard and localhost fallback exist.
    expect(csSource).toContain("IsLocalRequest(req, pathname == \"/__lcxxvi-shutdown\")");
    expect(csSource).toContain("X-LCXXVI-Shutdown");
    expect(csSource).toContain("\"http://localhost:\" + _port");
    expect(launchPs1).toContain('"X-LCXXVI-Shutdown" = "1"');
    expect(startWinPs1).toContain('"X-LCXXVI-Shutdown" = "1"');
  });

  it("serves /__lcxxvi-health, static index.html, and shuts down only on the launcher's own request", async () => {
    const testPort = 44180 + Math.floor(process.pid % 1000);
    const child = spawn(process.execPath, ["start.mjs"], {
      cwd: repoRoot,
      env: { ...process.env, PORT: String(testPort) },
      stdio: ["ignore", "pipe", "pipe"],
    });

    try {
      await new Promise<void>((resolveReady, rejectReady) => {
        const timer = setTimeout(
          () => rejectReady(new Error("Timed out waiting for start.mjs")),
          8000,
        );
        child.stdout.on("data", (chunk: Buffer) => {
          if (chunk.toString("utf8").includes(`http://127.0.0.1:${testPort}`)) {
            clearTimeout(timer);
            resolveReady();
          }
        });
        child.once("exit", (code) => {
          clearTimeout(timer);
          rejectReady(new Error(`start.mjs exited early with code ${code}`));
        });
      });

      const healthRes = await fetch(`http://127.0.0.1:${testPort}/__lcxxvi-health`);
      expect(healthRes.status).toBe(200);
      const healthJson = (await healthRes.json()) as {
        app: string;
        status: string;
        port: number;
      };
      expect(healthJson.app).toBe("lord-cricket-xxvi");
      expect(healthJson.status).toBe("ok");
      expect(healthJson.port).toBe(testPort);

      const indexRes = await fetch(`http://127.0.0.1:${testPort}/`);
      expect(indexRes.status).toBe(200);
      const html = await indexRes.text();
      expect(html).toContain("Lord Cricket XXVI");

      await expectShutdownGuarded(testPort);
    } finally {
      child.kill("SIGTERM");
    }
  });

  it("the portable server applies the same local-only shutdown guard", async () => {
    const testPort = 45180 + Math.floor(process.pid % 1000);
    const child = spawn(process.execPath, [join("tools", "windows", "serve-portable.mjs"), String(testPort)], {
      cwd: repoRoot,
      stdio: ["ignore", "pipe", "pipe"],
    });
    try {
      await new Promise<void>((resolveReady, rejectReady) => {
        const timer = setTimeout(() => rejectReady(new Error("Timed out waiting for serve-portable.mjs")), 8000);
        child.stdout.on("data", (chunk: Buffer) => {
          if (chunk.toString("utf8").includes(`http://127.0.0.1:${testPort}`)) {
            clearTimeout(timer);
            resolveReady();
          }
        });
        child.once("exit", (code) => {
          clearTimeout(timer);
          rejectReady(new Error(`serve-portable.mjs exited early with code ${code}`));
        });
      });
      await expectShutdownGuarded(testPort);
    } finally {
      child.kill("SIGTERM");
    }
  });

  it("packages the built game zip with Windows double-click launchers and C# source", () => {
    const tempOut = mkdtempSync(join(tmpdir(), "lcxxvi-pkg-"));
    try {
      const res = spawnSync(process.execPath, ["scripts/package-game.mjs", tempOut], {
        cwd: repoRoot,
        encoding: "utf8",
      });
      expect(res.status).toBe(0);

      const match = res.stdout.match(/Wrote (.+lord-cricket-xxvi-game-[a-f0-9]+\.zip)/);
      expect(match).not.toBeNull();
      const zipPath = match![1]!.trim();
      expect(existsSync(zipPath)).toBe(true);

      const zipText = readFileSync(zipPath).toString("latin1");
      for (const expectedEntry of [
        "lord-cricket-xxvi-game/Play-Lord-Cricket.bat",
        "lord-cricket-xxvi-game/start-game.bat",
        "lord-cricket-xxvi-game/Stop-Lord-Cricket.bat",
        "lord-cricket-xxvi-game/Build-Exe.bat",
        "lord-cricket-xxvi-game/start-windows.ps1",
        "lord-cricket-xxvi-game/LordCricketLauncher.cs",
        "lord-cricket-xxvi-game/serve.mjs",
        "lord-cricket-xxvi-game/static-server.mjs",
        "lord-cricket-xxvi-game/index.html",
        "lord-cricket-xxvi-game/README.txt",
        "lord-cricket-xxvi-game/VERSION.txt",
      ]) {
        expect(zipText).toContain(expectedEntry);
      }
    } finally {
      rmSync(tempOut, { recursive: true, force: true });
    }
  });
  it("stage 11B: the EXE opens its own WebView2 window on its own port and save folder, and keeps the browser path", () => {
    const cs = readFileSync(join(repoRoot, "tools", "windows", "LordCricketLauncher.cs"), "utf8");
    // The window: its own address and save folder (owner decision 169, Q3), compiled only with the SDK.
    expect(cs).toContain("internal const int WindowPort = 4181;");
    expect(cs).toContain("internal const int BrowserPort = 4180;");
    expect(cs).toContain("#if WEBVIEW2");
    expect(cs).toContain("CoreWebView2Environment.SetLoaderDllFolderPath(loaderDir)");
    expect(cs).toContain("CoreWebView2Environment.GetAvailableBrowserVersionString(null)");
    expect(cs).toContain('props.UserDataFolder = Path.Combine(dataRoot, "WebView2");');
    expect(cs).toContain('Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "LordCricketXXVI")');
    // The fallback and the old launch path (Q6): --browser, and Edge when the window cannot start.
    expect(cs).toContain('HasFlag(args, "--browser")');
    expect(cs).toContain("return RunBrowserMode(openRoute);");
    expect(cs).toContain('"--browser --port=" + port + " --open=" + route');
    // The first-run notice offers Restore (stage 11A's Save safety in Settings) and the old game in Edge.
    expect(cs).toContain('"Restore from a backup..."');
    expect(cs).toContain('"Open the old game in Edge"');
    expect(cs).toContain("data-testid=\\\"save-safety\\\"");
    // A second start brings the running window forward, behind its own header like the shutdown.
    expect(cs).toContain('pathname == "/__lcxxvi-focus" && req.HttpMethod == "POST"');
    expect(cs).toContain('req.Headers["X-LCXXVI-Focus"] != "1"');
    // The CI-only hook that presses a notice button is off unless LCXXVI_TEST_HOOKS=1, and needs its own header.
    expect(cs).toContain('Environment.GetEnvironmentVariable("LCXXVI_TEST_HOOKS") == "1"');
    expect(cs).toContain('if (!TestHooks || req.Headers["X-LCXXVI-Test"] != "1" || gameWindow == null)');
    // The csc.exe of .NET Framework 4.x reads source in the system code page: keep the source ASCII.
    expect([...cs].filter((c) => c.charCodeAt(0) > 0x7f)).toEqual([]);

    const startWinPs1 = readFileSync(join(repoRoot, "tools", "windows", "start-windows.ps1"), "utf8");
    expect(startWinPs1).toContain("-ArgumentList @('--browser', \"--port=$Port\")");
    const installPs1 = readFileSync(join(repoRoot, "tools", "windows", "install-windows.ps1"), "utf8");
    expect(installPs1).toContain("[switch]$DeleteSaves");
    expect(installPs1).toContain("'Also delete my saves'");
    expect(installPs1).toContain("$check.Checked = $false");
    expect(installPs1).toContain("[string]$SavesFolder = (Join-Path $env:LOCALAPPDATA 'LordCricketXXVI')");
  });

  it("stage 11B: the WebView2 SDK is pinned by version and SHA-512, and every layout agrees on its files", () => {
    const pin = JSON.parse(readFileSync(join(repoRoot, "tools", "windows", "webview2-sdk.json"), "utf8")) as {
      version: string; package: string; packageVersion: string; url: string; sizeBytes: number; sha512: string; files: Record<string, string>;
    };
    expect(pin.version).toBe("LC_WEBVIEW2_SDK_PIN_V1");
    expect(pin.package).toBe("Microsoft.Web.WebView2");
    expect(pin.packageVersion).toMatch(/^\d+\.\d+\.\d+\.\d+$/);
    expect(pin.url).toBe(`https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/${pin.packageVersion}/microsoft.web.webview2.${pin.packageVersion}.nupkg`);
    expect(pin.sha512).toMatch(/^[0-9a-f]{128}$/);
    expect(pin.sizeBytes).toBeGreaterThan(0);
    const layout = Object.values(pin.files).sort();
    const pkg = readFileSync(join(repoRoot, "scripts", "package-game.mjs"), "utf8");
    const listed = [...pkg.slice(pkg.indexOf("const WEBVIEW2_SDK_FILES"), pkg.indexOf("];", pkg.indexOf("const WEBVIEW2_SDK_FILES"))).matchAll(/"([^"]+)"/g)].map((m) => m[1]!).sort();
    expect(listed).toEqual(layout);
    const build = readFileSync(join(repoRoot, "tools", "windows", "build-exe.ps1"), "utf8");
    const built = [...build.slice(build.indexOf("$sdkFiles = @("), build.indexOf(")", build.indexOf("$sdkFiles = @("))).matchAll(/'([^']+)'/g)].map((m) => m[1]!.replace(/\\/g, "/")).sort();
    expect(built).toEqual(layout);
    const fetchPs1 = readFileSync(join(repoRoot, "tools", "windows", "fetch-webview2-sdk.ps1"), "utf8");
    expect(fetchPs1).toContain("Get-FileHash -LiteralPath $Package -Algorithm SHA512");
    expect(fetchPs1).toContain("Refusing to use it.");
  });

  it("stage 11C: the core leg smoke-tests the WebView2 window in its own 15-minute step, then packages it", () => {
    const workflow = readFileSync(join(repoRoot, ".github", "workflows", "verify.yml"), "utf8").replace(/\r\n/g, "\n");
    expect(workflow).toContain("      - name: Build and smoke-test the Windows EXE launcher\n        id: exe\n        if: always() && matrix.scope == 'core'\n        timeout-minutes: 10\n");
    expect(workflow).toContain("      - name: Smoke-test the WebView2 window (stage 11C)\n        id: webview2\n        if: always() && matrix.scope == 'core' && steps.exe.outcome == 'success'\n        timeout-minutes: 15\n");
    expect(workflow).toContain("npx playwright test --config playwright.webview2.config.ts");
    expect(workflow).toContain("tools/windows/fetch-webview2-sdk.ps1 -Destination $sdk");
    expect(workflow).toContain("steps.exe.outcome == 'success' && steps.webview2.outcome == 'success'");
    // The Windows job limit is unchanged.
    expect(workflow).toContain("    timeout-minutes: 200\n");
  });

  it("stage 11C: the memory probe counts the WebView2 window's processes", () => {
    expect(browserProcessToken("webview2")).toBe("msedgewebview2");
    expect(browserProcessToken("chromium")).toBe("chrom");
    expect(browserProcessToken("firefox")).toBe("firefox");
  });

  it("stage 11B: packages the WebView2 SDK files beside the EXE, all or none", () => {
    const tempOut = mkdtempSync(join(tmpdir(), "lcxxvi-pkg-wv2-"));
    try {
      const exeDir = join(tempOut, "exe");
      const files = ["Microsoft.Web.WebView2.Core.dll", "Microsoft.Web.WebView2.WinForms.dll", "webview2/x64/WebView2Loader.dll", "webview2/x86/WebView2Loader.dll", "webview2/arm64/WebView2Loader.dll", "webview2/LICENSE.txt", "webview2/NOTICE.txt"];
      mkdirSync(exeDir, { recursive: true });
      writeFileSync(join(exeDir, "LordCricketXXVI.exe"), "stand-in EXE");
      // Only some of the files: refused.
      writeFileSync(join(exeDir, files[0]!), "stand-in");
      const partial = spawnSync(process.execPath, ["scripts/package-game.mjs", join(tempOut, "out-partial")], {
        cwd: repoRoot, encoding: "utf8", env: { ...process.env, LCXXVI_PACKAGE_EXE: join(exeDir, "LordCricketXXVI.exe") },
      });
      expect(partial.status).toBe(1);
      expect(partial.stderr).toContain("only some WebView2 SDK files");
      for (const f of files) {
        mkdirSync(join(exeDir, ...f.split("/").slice(0, -1)), { recursive: true });
        writeFileSync(join(exeDir, ...f.split("/")), `stand-in ${f}`);
      }
      const res = spawnSync(process.execPath, ["scripts/package-game.mjs", join(tempOut, "out")], {
        cwd: repoRoot, encoding: "utf8", env: { ...process.env, LCXXVI_PACKAGE_EXE: join(exeDir, "LordCricketXXVI.exe") },
      });
      expect(res.status).toBe(0);
      const match = res.stdout.match(/Wrote (.+lord-cricket-xxvi-windows-[a-f0-9]+\.zip)/);
      expect(match).not.toBeNull();
      const zipText = readFileSync(match![1]!.trim()).toString("latin1");
      expect(zipText).toContain("lord-cricket-xxvi-game/LordCricketXXVI.exe");
      for (const f of files) expect(zipText).toContain(`lord-cricket-xxvi-game/${f}`);
      expect(res.stdout).toContain("Packaged the WebView2 window: 7 SDK files beside the EXE.");
    } finally {
      rmSync(tempOut, { recursive: true, force: true });
    }
  });
});
