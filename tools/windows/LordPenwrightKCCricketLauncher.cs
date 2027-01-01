using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;
#if WEBVIEW2
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
#endif

namespace LordPenwrightKCCricketLauncher
{
    internal static class Program
    {
        private static readonly Dictionary<string, string> MimeTypes = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            { ".html", "text/html; charset=utf-8" },
            { ".js", "text/javascript; charset=utf-8" },
            { ".mjs", "text/javascript; charset=utf-8" },
            { ".css", "text/css; charset=utf-8" },
            { ".json", "application/json; charset=utf-8" },
            { ".svg", "image/svg+xml" },
            { ".png", "image/png" },
            { ".ico", "image/x-icon" },
            { ".map", "application/json" },
            { ".txt", "text/plain; charset=utf-8" },
            { ".webmanifest", "application/manifest+json" },
            { ".wav", "audio/wav" },
            { ".woff2", "font/woff2" }
        };

        private static HttpListener _listener;
        private static volatile bool _stopping;
        private static string _distRoot;
        private static int _port = 4180;
        // "browser" serves the game and opens it in Edge or Chrome (the launch path before stage 11B);
        // "webview2" hosts it in the program's own window with its own save folder (stage 11B).
        private static string _mode = "browser";
        private static string _webView2Version = "";
        private static string _fallbackReason;
        private static Form _window;
        // The window's progress, reported by the health endpoint for the CI smoke test: starting, ready or failed: ...
        internal static volatile string WindowState = "";
        // Stage 11C: LCXXVI_TEST_HOOKS=1 (CI only) lets the smoke test press a first-run notice button.
        internal static volatile bool NoticeShown;
        private static readonly bool TestHooks = Environment.GetEnvironmentVariable("LCXXVI_TEST_HOOKS") == "1";

        // Stage 11B (docs/pavilion/step11/STAGE11B_WEBVIEW2_WINDOW.md). The program's own window serves the game on
        // its own address, http://localhost:4181, so its saves never mix with the browser's at port 4180. "localhost"
        // is used rather than 127.0.0.1 because http.sys lets every user register it, so the address (and with it
        // the saves) is the same whether or not the program runs with administrator rights.
        internal const int WindowPort = 4181;
        internal const int BrowserPort = 4180;

        [STAThread]
        private static int Main(string[] args)
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            // --browser keeps the launch path from before stage 11B: serve on 4180 and open Edge or Chrome.
            // --port=N and the PORT variable choose another port (the argument wins); --open=<route> opens that route.
            bool browserMode = HasFlag(args, "--browser");
            string openRoute = ArgValue(args, "--open=");
            if (openRoute == null || !IsSafeRoute(openRoute)) openRoute = "title";
            int argPort = ParsePort(ArgValue(args, "--port="));
            int envPort = ParsePort(Environment.GetEnvironmentVariable("PORT"));
            _port = argPort > 0 ? argPort : envPort > 0 ? envPort : browserMode ? BrowserPort : WindowPort;

            string baseDir = AppDomain.CurrentDomain.BaseDirectory;
            _distRoot = ResolveDistRoot(baseDir);
            if (_distRoot == null)
            {
                MessageBox.Show(
                    "Lord Penwright KC Cricket 2027 game files were not found.\n\nRun Play-Lord-Penwright-KC-Cricket.bat in the source folder or unpack the full game zip before launching.",
                    "Lord Penwright KC Cricket 2027",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error);
                return 1;
            }

            if (!browserMode)
            {
                int windowExit;
                string reason;
                if (TryRunGameWindow(baseDir, openRoute, out windowExit, out reason)) return windowExit;
                // Owner decision 169, Q6: without the WebView2 runtime the game opens as before, in Edge on the old address.
                _fallbackReason = reason;
                if (argPort <= 0 && envPort <= 0) _port = BrowserPort;
            }
            return RunBrowserMode(openRoute);
        }

        private static bool HasFlag(string[] args, string flag)
        {
            foreach (string a in args) if (string.Equals(a, flag, StringComparison.OrdinalIgnoreCase)) return true;
            return false;
        }

        private static string ArgValue(string[] args, string prefix)
        {
            foreach (string a in args)
            {
                if (a.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)) return a.Substring(prefix.Length);
            }
            return null;
        }

        private static int ParsePort(string value)
        {
            int parsed;
            if (!string.IsNullOrEmpty(value) && int.TryParse(value, out parsed) && parsed > 0 && parsed < 65536) return parsed;
            return 0;
        }

        private static bool IsSafeRoute(string route)
        {
            if (route.Length == 0 || route.Length > 40) return false;
            foreach (char c in route)
            {
                if (!((c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '-')) return false;
            }
            return true;
        }

        /// <summary>The folder for the program's own saves and settings: %LOCALAPPDATA%\LordCricketXXVI (owner decision 169, Q3).</summary>
        internal static string DataRoot()
        {
            string overridden = Environment.GetEnvironmentVariable("LCXXVI_DATA_DIR");
            if (!string.IsNullOrEmpty(overridden)) return Path.GetFullPath(overridden);
            return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "LordCricketXXVI");
        }

        /// <summary>Appends a line to launcher.log in the data folder (window mode only); never throws.</summary>
        internal static void Log(string text)
        {
            try
            {
                string root = DataRoot();
                Directory.CreateDirectory(root);
                File.AppendAllText(Path.Combine(root, "launcher.log"), DateTime.UtcNow.ToString("o") + " " + text + "\r\n");
            }
            catch { }
        }

        private static bool TryRunGameWindow(string baseDir, string openRoute, out int exitCode, out string reason)
        {
            exitCode = 0;
#if WEBVIEW2
            try
            {
                return RunGameWindow(baseDir, openRoute, out exitCode, out reason);
            }
            catch (Exception ex)
            {
                // A missing WebView2 runtime, a missing SDK file beside the EXE or a loader that cannot start all end here.
                reason = ex.GetType().Name + ": " + ex.Message;
                Log("window mode unavailable, opening the browser instead: " + reason);
                return false;
            }
#else
            reason = "This copy of LordPenwrightKCCricket2027.exe was built without the WebView2 window (Build-Exe.bat found no WebView2 SDK files).";
            return false;
#endif
        }

#if WEBVIEW2
        [MethodImpl(MethodImplOptions.NoInlining)]
        private static bool RunGameWindow(string baseDir, string openRoute, out int exitCode, out string reason)
        {
            exitCode = 0;
            reason = null;
            string arch = LoaderArchitecture();
            string loaderDir = Path.Combine(Path.Combine(baseDir, "webview2"), arch);
            if (!File.Exists(Path.Combine(loaderDir, "WebView2Loader.dll")))
            {
                reason = "WebView2Loader.dll for " + arch + " was not found in " + loaderDir + ".";
                return false;
            }
            CoreWebView2Environment.SetLoaderDllFolderPath(loaderDir);
            // Throws WebView2RuntimeNotFoundException when the runtime is not installed.
            string version = CoreWebView2Environment.GetAvailableBrowserVersionString(null);
            if (string.IsNullOrEmpty(version))
            {
                reason = "The WebView2 runtime reported no version.";
                return false;
            }

            string baseUrl = "http://localhost:" + _port;
            if (IsGameHealthy(baseUrl))
            {
                // Already running: bring that window to the front instead of opening a second one on the same saves.
                AskRunningWindowToShow(baseUrl);
                return true;
            }

            try
            {
                _listener = new HttpListener();
                _listener.Prefixes.Add(baseUrl + "/");
                _listener.Start();
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    "Cannot start the game's local server on " + baseUrl + ".\nClose the program using that port or set PORT.\n\n" + ex.Message,
                    "Lord Penwright KC Cricket 2027",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error);
                exitCode = 1;
                return true;
            }

            _mode = "webview2";
            _webView2Version = version;
            WindowState = "starting";
            Log("window mode: WebView2 runtime " + version + ", loader " + arch + ", serving " + baseUrl);
            string dataRoot = DataRoot();
            Directory.CreateDirectory(dataRoot);
            SetProcessDPIAware();

            Thread serverThread = new Thread(ServeLoop);
            serverThread.IsBackground = true;
            serverThread.Start();

            GameWindow window = new GameWindow(baseUrl, dataRoot, openRoute, !FirstRunNotice.IsHidden(dataRoot));
            _window = window;
            Application.Run(window);
            ShutdownApp();
            return true;
        }

        private static string LoaderArchitecture()
        {
            string pa = (Environment.GetEnvironmentVariable("PROCESSOR_ARCHITECTURE") ?? "").ToUpperInvariant();
            if (pa == "ARM64") return "arm64";
            if (pa == "X86") return "x86";
            return IntPtr.Size == 8 ? "x64" : "x86";
        }

        [DllImport("user32.dll")]
        private static extern bool SetProcessDPIAware();
#endif

        private static void AskRunningWindowToShow(string baseUrl)
        {
            try
            {
                HttpWebRequest req = (HttpWebRequest)WebRequest.Create(baseUrl + "/__lcxxvi-focus");
                req.Method = "POST";
                req.Timeout = 2000;
                req.Headers["X-LCXXVI-Focus"] = "1";
                req.ContentLength = 0;
                using (HttpWebResponse resp = (HttpWebResponse)req.GetResponse()) { }
            }
            catch { }
        }

        /// <summary>Starts this program again in the old browser mode, on the old address, at a route.</summary>
        internal static void StartBrowserModeCopy(int port, string route)
        {
            try
            {
                ProcessStartInfo psi = new ProcessStartInfo(Application.ExecutablePath, "--browser --port=" + port + " --open=" + route);
                psi.UseShellExecute = false;
                psi.WorkingDirectory = AppDomain.CurrentDomain.BaseDirectory;
                Process.Start(psi);
            }
            catch (Exception ex)
            {
                MessageBox.Show("Could not open the old game: " + ex.Message, "Lord Penwright KC Cricket 2027", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }

        private static int RunBrowserMode(string openRoute)
        {
            string route = "/#" + openRoute;
            string baseUrl = "http://127.0.0.1:" + _port;
            if (IsGameHealthy(baseUrl))
            {
                OpenGameWindow(baseUrl + route);
                return 0;
            }

            try
            {
                _listener = new HttpListener();
                _listener.Prefixes.Add(baseUrl + "/");
                _listener.Start();
            }
            catch (Exception)
            {
                // A standard (non-admin) user may not register 127.0.0.1 without a URL reservation;
                // http.sys allows "localhost" for every user.
                _listener = null;
            }
            if (_listener == null)
            {
                try
                {
                    baseUrl = "http://localhost:" + _port;
                    _listener = new HttpListener();
                    _listener.Prefixes.Add(baseUrl + "/");
                    _listener.Start();
                }
                catch (Exception ex)
                {
                    MessageBox.Show(
                        "Cannot start local server on " + baseUrl + ".\nClose another instance or set PORT.\n\n" + ex.Message,
                        "Lord Penwright KC Cricket 2027",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Error);
                    return 1;
                }
            }

            Thread serverThread = new Thread(ServeLoop);
            serverThread.IsBackground = true;
            serverThread.Start();

            OpenGameWindow(baseUrl + route);

            using (NotifyIcon tray = new NotifyIcon())
            {
                tray.Icon = SystemIcons.Application;
                tray.Text = "Lord Penwright KC Cricket 2027 (" + baseUrl + ")";
                tray.Visible = true;

                ContextMenuStrip menu = new ContextMenuStrip();
                menu.Items.Add("Open Lord Penwright KC Cricket 2027", null, delegate { OpenGameWindow(baseUrl + "/#title"); });
                menu.Items.Add("Open Recovery Build", null, delegate { OpenGameWindow(baseUrl + "/engineering.html"); });
                menu.Items.Add(new ToolStripSeparator());
                menu.Items.Add("Quit Server", null, delegate { ShutdownApp(); });
                tray.ContextMenuStrip = menu;
                tray.DoubleClick += delegate { OpenGameWindow(baseUrl + "/#title"); };
                if (_fallbackReason != null)
                {
                    tray.ShowBalloonTip(10000, "Lord Penwright KC Cricket 2027 opened in your browser",
                        "The game's own window needs the Microsoft Edge WebView2 Runtime, which was not found, so the game opened in your browser as before (" + baseUrl + "). Get the runtime free from Microsoft: search for \"WebView2 Runtime\".",
                        ToolTipIcon.Warning);
                }
                else
                {
                    tray.ShowBalloonTip(3000, "Lord Penwright KC Cricket 2027", "Running locally on " + baseUrl + ". Right-click the tray icon to quit.", ToolTipIcon.Info);
                }

                Application.Run();
                tray.Visible = false;
            }

            return 0;
        }

        internal static void ShutdownApp()
        {
            Form window = _window;
            if (window != null && !window.IsDisposed && window.InvokeRequired)
            {
                try { window.BeginInvoke((MethodInvoker)delegate { ShutdownApp(); }); } catch { }
                return;
            }
            if (_stopping && _listener == null) return;
            _stopping = true;
            try
            {
                if (_listener != null && _listener.IsListening)
                {
                    _listener.Stop();
                    _listener.Close();
                }
            }
            catch { }
            _listener = null;
            Application.Exit();
        }

        private static string ResolveDistRoot(string baseDir)
        {
            string direct = Path.Combine(baseDir, "index.html");
            if (File.Exists(direct)) return Path.GetFullPath(baseDir).TrimEnd(Path.DirectorySeparatorChar);

            string repoDist = Path.Combine(baseDir, "apps", "web", "dist");
            if (File.Exists(Path.Combine(repoDist, "index.html"))) return Path.GetFullPath(repoDist).TrimEnd(Path.DirectorySeparatorChar);

            string pkgJson = Path.Combine(baseDir, "package.json");
            if (File.Exists(pkgJson))
            {
                ProcessStartInfo psi = new ProcessStartInfo("cmd.exe", "/c npm run build")
                {
                    WorkingDirectory = baseDir,
                    UseShellExecute = false,
                    CreateNoWindow = false
                };
                using (Process p = Process.Start(psi))
                {
                    if (p != null) p.WaitForExit();
                }
                if (File.Exists(Path.Combine(repoDist, "index.html"))) return Path.GetFullPath(repoDist).TrimEnd(Path.DirectorySeparatorChar);
            }

            return null;
        }

        private static bool IsGameHealthy(string baseUrl)
        {
            try
            {
                HttpWebRequest req = (HttpWebRequest)WebRequest.Create(baseUrl + "/__lcxxvi-health");
                req.Method = "GET";
                req.Timeout = 1500;
                using (HttpWebResponse resp = (HttpWebResponse)req.GetResponse())
                using (StreamReader reader = new StreamReader(resp.GetResponseStream(), Encoding.UTF8))
                {
                    string body = reader.ReadToEnd();
                    return resp.StatusCode == HttpStatusCode.OK && body.IndexOf("lord-cricket-xxvi", StringComparison.Ordinal) >= 0;
                }
            }
            catch
            {
                return false;
            }
        }

        private static void OpenGameWindow(string url)
        {
            string[] edgeCandidates = new string[]
            {
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "Microsoft", "Edge", "Application", "msedge.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Microsoft", "Edge", "Application", "msedge.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Microsoft", "Edge", "Application", "msedge.exe")
            };
            foreach (string edge in edgeCandidates)
            {
                if (!string.IsNullOrEmpty(edge) && File.Exists(edge))
                {
                    Process.Start(edge, "--app=" + url);
                    return;
                }
            }

            string[] chromeCandidates = new string[]
            {
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Google", "Chrome", "Application", "chrome.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "Google", "Chrome", "Application", "chrome.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Google", "Chrome", "Application", "chrome.exe")
            };
            foreach (string chrome in chromeCandidates)
            {
                if (!string.IsNullOrEmpty(chrome) && File.Exists(chrome))
                {
                    Process.Start(chrome, "--app=" + url);
                    return;
                }
            }

            Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
        }

        private static void ServeLoop()
        {
            while (!_stopping && _listener != null && _listener.IsListening)
            {
                HttpListenerContext ctx;
                try
                {
                    ctx = _listener.GetContext();
                }
                catch
                {
                    break;
                }
                ThreadPool.QueueUserWorkItem(delegate { HandleRequest(ctx); });
            }
        }

        /// <summary>
        /// Local-only guard (audit 16 Nov 2026, Phase 2): loopback Host only (blocks DNS rebinding),
        /// any browser Origin must be this server, and shutdown needs the X-LCXXVI-Shutdown header,
        /// which a cross-site page cannot send without a CORS preflight this server never approves.
        /// </summary>
        private static bool IsLocalRequest(HttpListenerRequest req, bool isShutdown)
        {
            string a = "127.0.0.1:" + _port;
            string b = "localhost:" + _port;
            string host = (req.Headers["Host"] ?? "").ToLowerInvariant();
            if (host != a && host != b) return false;
            string origin = req.Headers["Origin"];
            if (origin != null)
            {
                string o = origin.ToLowerInvariant();
                if (o != "http://" + a && o != "http://" + b) return false;
            }
            if (isShutdown && req.Headers["X-LCXXVI-Shutdown"] != "1") return false;
            return true;
        }

        private static string JsonSafe(string value)
        {
            StringBuilder sb = new StringBuilder();
            foreach (char c in value ?? "")
            {
                if (c >= ' ' && c < (char)127 && c != '"' && c != '\\') sb.Append(c);
            }
            return sb.ToString();
        }

        private static void HandleRequest(HttpListenerContext ctx)
        {
            HttpListenerRequest req = ctx.Request;
            HttpListenerResponse res = ctx.Response;
            try
            {
                string pathname = Uri.UnescapeDataString(req.Url.AbsolutePath ?? "/");
                if (!IsLocalRequest(req, pathname == "/__lcxxvi-shutdown"))
                {
                    res.StatusCode = 403;
                    res.Close();
                    return;
                }
                if (pathname == "/__lcxxvi-health" && (req.HttpMethod == "GET" || req.HttpMethod == "HEAD"))
                {
                    byte[] json = Encoding.UTF8.GetBytes("{\"app\":\"lord-cricket-xxvi\",\"status\":\"ok\",\"port\":" + _port + ",\"pid\":" + Process.GetCurrentProcess().Id
                        + ",\"mode\":\"" + _mode + "\",\"webview2\":\"" + JsonSafe(_webView2Version) + "\",\"window\":\"" + JsonSafe(WindowState) + "\",\"notice\":" + (NoticeShown ? "true" : "false") + "}");
                    res.StatusCode = 200;
                    res.ContentType = "application/json; charset=utf-8";
                    res.Headers["Cache-Control"] = "no-store";
                    res.Headers["X-Content-Type-Options"] = "nosniff";
                    res.ContentLength64 = json.Length;
                    if (req.HttpMethod != "HEAD") res.OutputStream.Write(json, 0, json.Length);
                    res.Close();
                    return;
                }

                if (pathname == "/__lcxxvi-shutdown" && req.HttpMethod == "POST")
                {
                    byte[] bye = Encoding.UTF8.GetBytes("{\"stopping\":true}");
                    res.StatusCode = 200;
                    res.ContentType = "application/json; charset=utf-8";
                    res.ContentLength64 = bye.Length;
                    res.OutputStream.Write(bye, 0, bye.Length);
                    res.Close();
                    ShutdownApp();
                    return;
                }

                // Stage 11B: a second start of the program asks the running window to come to the front. Like the
                // shutdown, it needs its own header, which a cross-site page cannot send without a refused preflight.
                if (pathname == "/__lcxxvi-focus" && req.HttpMethod == "POST")
                {
                    Form window = _window;
                    if (req.Headers["X-LCXXVI-Focus"] != "1" || window == null)
                    {
                        res.StatusCode = 403;
                        res.Close();
                        return;
                    }
                    try
                    {
                        window.BeginInvoke((MethodInvoker)delegate
                        {
                            if (window.WindowState == FormWindowState.Minimized) window.WindowState = FormWindowState.Normal;
                            window.Activate();
                        });
                    }
                    catch { }
                    res.StatusCode = 204;
                    res.Close();
                    return;
                }

#if WEBVIEW2
                // Stage 11C, CI only: presses a first-run notice button by its text, as a click would. Off unless the
                // program was started with LCXXVI_TEST_HOOKS=1, and behind its own header like the shutdown.
                if (pathname == "/__lcxxvi-test-press" && req.HttpMethod == "POST")
                {
                    GameWindow gameWindow = _window as GameWindow;
                    if (!TestHooks || req.Headers["X-LCXXVI-Test"] != "1" || gameWindow == null)
                    {
                        res.StatusCode = 403;
                        res.Close();
                        return;
                    }
                    string buttonText = req.QueryString["name"] ?? "";
                    bool pressed = false;
                    try { gameWindow.Invoke((MethodInvoker)delegate { pressed = gameWindow.PressNoticeButton(buttonText); }); } catch { }
                    res.StatusCode = pressed ? 204 : 404;
                    res.Close();
                    return;
                }
#endif

                if (req.HttpMethod != "GET" && req.HttpMethod != "HEAD")
                {
                    res.StatusCode = 405;
                    res.Close();
                    return;
                }

                string rel = (pathname == "/" ? "index.html" : pathname.TrimStart('/')).Replace('/', Path.DirectorySeparatorChar);
                string full = Path.GetFullPath(Path.Combine(_distRoot, rel));
                string rootPrefix = _distRoot + Path.DirectorySeparatorChar;
                if (!full.Equals(_distRoot, StringComparison.OrdinalIgnoreCase) && !full.StartsWith(rootPrefix, StringComparison.OrdinalIgnoreCase))
                {
                    res.StatusCode = 403;
                    res.Close();
                    return;
                }
                if (!File.Exists(full))
                {
                    res.StatusCode = 404;
                    byte[] nf = Encoding.UTF8.GetBytes("Not found");
                    res.ContentType = "text/plain; charset=utf-8";
                    res.ContentLength64 = nf.Length;
                    if (req.HttpMethod != "HEAD") res.OutputStream.Write(nf, 0, nf.Length);
                    res.Close();
                    return;
                }
                string ext = Path.GetExtension(full);
                string mime;
                if (!MimeTypes.TryGetValue(ext, out mime)) mime = "application/octet-stream";
                byte[] bytes = File.ReadAllBytes(full);
                res.StatusCode = 200;
                res.ContentType = mime;
                res.Headers["Cache-Control"] = "no-store";
                res.Headers["X-Content-Type-Options"] = "nosniff";
                res.ContentLength64 = bytes.Length;
                if (req.HttpMethod != "HEAD") res.OutputStream.Write(bytes, 0, bytes.Length);
                res.Close();
            }
            catch
            {
                try { res.StatusCode = 500; res.Close(); } catch { }
            }
        }
    }

    /// <summary>
    /// Stage 11B first-run notice: a bar above the game that explains the move to the program's own save folder and
    /// offers Restore (stage 11A's "Restore from a backup" in Settings). It shows until the player hides it.
    /// </summary>
    internal static class FirstRunNotice
    {
        private const string MarkerName = "first-run-notice-hidden.txt";

        internal static bool IsHidden(string dataRoot)
        {
            return File.Exists(Path.Combine(dataRoot, MarkerName));
        }

        internal static void Hide(string dataRoot)
        {
            try
            {
                Directory.CreateDirectory(dataRoot);
                File.WriteAllText(Path.Combine(dataRoot, MarkerName), "The player hid the first-run notice.\r\n");
            }
            catch { }
        }

        // Wording accepted by the owner (decision 200, question 1 of the stage 11B pull request).
        internal const string Heading = "Your saves now stay with this program";
        internal static string Body(string dataRoot)
        {
            return "This window keeps its own saves in " + dataRoot + ", so clearing your browser's data no longer deletes them. "
                + "Careers you played before in Edge or Chrome are not here yet, and nothing has been deleted from your browser. "
                + "To bring them across: open the old game, go to Settings, Save safety, and choose Back up all saves. "
                + "Then come back here, choose Restore from a backup, and pick that file.";
        }
    }

#if WEBVIEW2
    /// <summary>Stage 11B: the game in the program's own WebView2 window, with its user data folder under DataRoot().</summary>
    internal sealed class GameWindow : Form
    {
        private readonly WebView2 _web;
        private readonly string _baseUrl;
        private readonly string _dataRoot;
        private readonly string _openRoute;
        private TableLayoutPanel _notice;
        private Label _noticeBody;

        internal GameWindow(string baseUrl, string dataRoot, string openRoute, bool showNotice)
        {
            _baseUrl = baseUrl;
            _dataRoot = dataRoot;
            _openRoute = openRoute;
            Text = "Lord Penwright KC Cricket 2027";
            try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }
            StartPosition = FormStartPosition.CenterScreen;
            MinimumSize = new Size(640, 480);
            Rectangle area = Screen.PrimaryScreen.WorkingArea;
            Size = new Size(Math.Min(1366, area.Width), Math.Min(900, area.Height));
            if (area.Width < 1100 || area.Height < 760) WindowState = FormWindowState.Maximized;

            _web = new WebView2();
            _web.Dock = DockStyle.Fill;
            CoreWebView2CreationProperties props = new CoreWebView2CreationProperties();
            props.UserDataFolder = Path.Combine(dataRoot, "WebView2");
            // Stage 11C: CI opens a remote debugging port to drive the window (the WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS
            // variable works too). A player never sets this.
            int debugPort;
            string debugPortText = Environment.GetEnvironmentVariable("LCXXVI_REMOTE_DEBUGGING_PORT");
            if (!string.IsNullOrEmpty(debugPortText) && int.TryParse(debugPortText, out debugPort) && debugPort > 0 && debugPort < 65536)
            {
                props.AdditionalBrowserArguments = "--remote-debugging-port=" + debugPort;
            }
            _web.CreationProperties = props;
            _web.CoreWebView2InitializationCompleted += OnCoreReady;
            Controls.Add(_web);

            if (showNotice)
            {
                _notice = BuildNotice();
                Controls.Add(_notice);
                Program.NoticeShown = true;
            }

            Load += delegate
            {
                Program.Log("window loaded; creating WebView2 in " + props.UserDataFolder);
                _web.EnsureCoreWebView2Async((CoreWebView2Environment)null);
            };
            Resize += delegate { FitNoticeText(); };
            FormClosed += delegate { Program.ShutdownApp(); };
        }

        private TableLayoutPanel BuildNotice()
        {
            TableLayoutPanel panel = new TableLayoutPanel();
            panel.Name = "FirstRunNotice";
            panel.AccessibleName = "First-run notice";
            panel.Dock = DockStyle.Top;
            panel.AutoSize = true;
            panel.AutoSizeMode = AutoSizeMode.GrowAndShrink;
            panel.ColumnCount = 1;
            panel.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100f));
            panel.Padding = new Padding(12, 8, 12, 8);
            panel.BackColor = Color.FromArgb(255, 248, 225);

            Label heading = new Label();
            heading.AutoSize = true;
            heading.Text = FirstRunNotice.Heading;
            heading.Font = new Font(SystemFonts.MessageBoxFont.FontFamily, SystemFonts.MessageBoxFont.Size + 2f, FontStyle.Bold);
            heading.Margin = new Padding(0, 0, 0, 4);
            panel.Controls.Add(heading);

            _noticeBody = new Label();
            _noticeBody.AutoSize = true;
            _noticeBody.Text = FirstRunNotice.Body(_dataRoot);
            _noticeBody.Font = SystemFonts.MessageBoxFont;
            _noticeBody.Margin = new Padding(0, 0, 0, 6);
            panel.Controls.Add(_noticeBody);

            FlowLayoutPanel buttons = new FlowLayoutPanel();
            buttons.AutoSize = true;
            buttons.AutoSizeMode = AutoSizeMode.GrowAndShrink;
            buttons.FlowDirection = FlowDirection.LeftToRight;
            buttons.WrapContents = true;
            buttons.Margin = new Padding(0);

            buttons.Controls.Add(MakeButton("Restore from a backup...", delegate { ShowRestore(); }));
            buttons.Controls.Add(MakeButton("Open the old game in Edge", delegate { Program.StartBrowserModeCopy(Program.BrowserPort, "settings"); }));
            buttons.Controls.Add(MakeButton("Hide this message", delegate { HideNotice(); }));
            panel.Controls.Add(buttons);
            FitNoticeText();
            return panel;
        }

        /// <summary>Clicks the notice button with this text (the CI test hook); false when there is none.</summary>
        internal bool PressNoticeButton(string text)
        {
            if (_notice == null) return false;
            foreach (Control row in _notice.Controls)
            {
                foreach (Control c in row.Controls)
                {
                    Button b = c as Button;
                    if (b != null && b.Text == text)
                    {
                        b.PerformClick();
                        return true;
                    }
                }
            }
            return false;
        }

        private static Button MakeButton(string text, EventHandler onClick)
        {
            Button b = new Button();
            b.Text = text;
            b.AccessibleName = text;
            b.AutoSize = true;
            b.AutoSizeMode = AutoSizeMode.GrowAndShrink;
            b.Padding = new Padding(8, 2, 8, 2);
            b.Margin = new Padding(0, 0, 8, 0);
            b.UseVisualStyleBackColor = true;
            b.Click += onClick;
            return b;
        }

        private void FitNoticeText()
        {
            if (_noticeBody == null) return;
            int width = Math.Max(200, ClientSize.Width - 40);
            _noticeBody.MaximumSize = new Size(width, 0);
        }

        private void HideNotice()
        {
            FirstRunNotice.Hide(_dataRoot);
            if (_notice != null)
            {
                Controls.Remove(_notice);
                _notice.Dispose();
                _notice = null;
                _noticeBody = null;
                Program.NoticeShown = false;
            }
        }

        /// <summary>Opens Settings at stage 11A's Save safety section, where "Restore from a backup" is.</summary>
        internal void ShowRestore()
        {
            if (_web.CoreWebView2 == null) return;
            _web.CoreWebView2.ExecuteScriptAsync(
                "(function(){if(location.hash!=='#settings'){location.hash='#settings';}var n=0;var t=setInterval(function(){"
                + "var el=document.querySelector('[data-testid=\"save-safety\"]');if(el||++n>150){clearInterval(t);"
                + "if(el){el.scrollIntoView({block:'start'});var f=document.querySelector('[data-testid=\"save-safety-restore-file\"]');if(f){f.focus();}}}},100);})();");
            _web.Focus();
        }

        private bool IsOwnAddress(string uri)
        {
            return uri != null && (uri == _baseUrl || uri.StartsWith(_baseUrl + "/", StringComparison.OrdinalIgnoreCase));
        }

        private static void OpenOutside(string uri)
        {
            if (uri == null) return;
            if (!uri.StartsWith("http://", StringComparison.OrdinalIgnoreCase) && !uri.StartsWith("https://", StringComparison.OrdinalIgnoreCase)) return;
            try { Process.Start(new ProcessStartInfo(uri) { UseShellExecute = true }); } catch { }
        }

        private void OnCoreReady(object sender, CoreWebView2InitializationCompletedEventArgs e)
        {
            if (!e.IsSuccess)
            {
                Exception ex = e.InitializationException;
                Program.WindowState = "failed: " + (ex == null ? "unknown" : ex.GetType().Name + " " + ex.Message);
                Program.Log("WebView2 did not start: " + (ex == null ? "unknown" : ex.ToString()));
                // The runtime was found but would not start (for example a locked save folder): fall back to Edge.
                Program.ShutdownApp();
                Program.StartBrowserModeCopy(Program.BrowserPort, _openRoute);
                return;
            }
            CoreWebView2 core = _web.CoreWebView2;
            Program.Log("WebView2 started: browser " + core.Environment.BrowserVersionString + ", process " + core.BrowserProcessId);
            core.Settings.IsStatusBarEnabled = false;
            core.NavigationCompleted += delegate(object s, CoreWebView2NavigationCompletedEventArgs args)
            {
                if (args.IsSuccess) Program.WindowState = "ready";
                Program.Log("navigation " + (args.IsSuccess ? "completed" : "failed: " + args.WebErrorStatus) + " " + core.Source);
            };
            core.ProcessFailed += delegate(object s, CoreWebView2ProcessFailedEventArgs args)
            {
                Program.Log("WebView2 process failed: " + args.ProcessFailedKind + " " + args.Reason);
            };
            core.DocumentTitleChanged += delegate
            {
                string title = core.DocumentTitle;
                Text = string.IsNullOrEmpty(title) || title.StartsWith("http", StringComparison.OrdinalIgnoreCase) ? "Lord Penwright KC Cricket 2027" : title;
            };
            core.NewWindowRequested += delegate(object s, CoreWebView2NewWindowRequestedEventArgs args)
            {
                args.Handled = true;
                if (IsOwnAddress(args.Uri)) core.Navigate(args.Uri);
                else OpenOutside(args.Uri);
            };
            core.NavigationStarting += delegate(object s, CoreWebView2NavigationStartingEventArgs args)
            {
                // The game's own pages, and the blob: and data: addresses its downloads (the backup file) use, stay here.
                string uri = args.Uri ?? "";
                if (IsOwnAddress(uri) || uri.StartsWith("blob:" + _baseUrl + "/", StringComparison.OrdinalIgnoreCase)
                    || uri.StartsWith("about:", StringComparison.OrdinalIgnoreCase) || uri.StartsWith("data:", StringComparison.OrdinalIgnoreCase)) return;
                Program.Log("navigation to another site opened outside the window: " + uri);
                args.Cancel = true;
                OpenOutside(args.Uri);
            };
            // CI sends the backup download to a folder it reads (stage 11C); the player's downloads go to Downloads,
            // with WebView2's own download bubble.
            string downloads = Environment.GetEnvironmentVariable("LCXXVI_DOWNLOAD_DIR");
            if (!string.IsNullOrEmpty(downloads))
            {
                try
                {
                    downloads = Path.GetFullPath(downloads);
                    Directory.CreateDirectory(downloads);
                    core.Profile.DefaultDownloadFolderPath = downloads;
                }
                catch (Exception ex)
                {
                    Program.Log("could not set the download folder: " + ex.Message);
                }
            }
            core.DownloadStarting += delegate(object s, CoreWebView2DownloadStartingEventArgs args)
            {
                if (!string.IsNullOrEmpty(downloads))
                {
                    args.ResultFilePath = Path.Combine(downloads, Path.GetFileName(args.ResultFilePath));
                }
                Program.Log("download starting: " + args.ResultFilePath);
                CoreWebView2DownloadOperation op = args.DownloadOperation;
                op.StateChanged += delegate
                {
                    Program.Log("download " + op.State + (op.State == CoreWebView2DownloadState.Interrupted ? " (" + op.InterruptReason + ")" : "") + ": " + op.ResultFilePath);
                };
            };
            core.Navigate(_baseUrl + "/#" + _openRoute);
        }
    }
#endif
}
