/**
 * Command line of scripts/ui-preview-server.mjs, kept apart so that it can be tested without starting a server.
 * `[--port=<port>] [--dev]`: by default `vite preview` on 127.0.0.1:4180 (LCXXVI_PREVIEW_PORT is read when `--port` is
 * absent); `--dev` runs the development server, `vite`, with the same host, port, configuration and `--strictPort`.
 */
const host = "127.0.0.1";

/** Returns the host, port, mode and the Vite arguments (after the path of vite.js) for the given command line. */
export function previewServerArguments(argv, env = process.env) {
  let port = Number(env.LCXXVI_PREVIEW_PORT ?? 4180), dev = false;
  for (const argument of argv) {
    const match = /^--port=(\d+)$/.exec(argument);
    if (match) port = Number(match[1]);
    else if (argument === "--dev") dev = true;
    else throw new Error(`UNKNOWN_PREVIEW_SERVER_ARGUMENT:${argument}`);
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error(`PREVIEW_SERVER_PORT:${port}`);
  return { host, port, dev, viteArgs: [...(dev ? [] : ["preview"]), "--config", "apps/web/vite.config.ts", "--host", host, "--port", String(port), "--strictPort"] };
}
