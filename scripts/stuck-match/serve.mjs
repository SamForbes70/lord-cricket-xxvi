// Shared by the scripts in this folder: a static server whose folder can be swapped, as installing a new build does.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".wav": "audio/wav", ".woff2": "font/woff2", ".png": "image/png" };
export function serve(state, port) {
  return createServer(async (req, res) => {
    let p = new URL(req.url, "http://x").pathname; if (p === "/") p = "/index.html";
    try { const body = await readFile(join(state.root, p)); res.writeHead(200, { "content-type": types[extname(p)] ?? "application/octet-stream", "cache-control": "no-cache" }); res.end(body); }
    catch { res.writeHead(404); res.end(); }
  }).listen(Number(port), "127.0.0.1");
}
