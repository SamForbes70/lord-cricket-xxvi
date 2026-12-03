/**
 * Measures one career file's import and export (docs/decisions/ADR-044-STREAMING-CAREER-EXPORT.md): imports the
 * `.lcxxvi` into a fresh profile on the production IndexedDB repositories (fake-indexeddb, installed outside the
 * repository as for the soak), then exports it again with the clock fixed, and prints one JSON line with the memory of
 * each step and the SHA-256 of the export. Run one file per process, so each measurement starts from the same heap:
 *
 *   node --expose-gc --max-old-space-size=4096 node_modules/vite-node/vite-node.mjs scripts/measure-career-export-memory.ts \
 *     --file=<career.lcxxvi> --fake-indexeddb=<fake-indexeddb 6.0.1>/build/esm/index.js [--out=<copy of the export>]
 *
 * The same command on two builds gives a byte-identity check of their exports: the clock is fixed at
 * 2026-12-03T00:00:00.000Z and `crypto.randomUUID` returns one fixed value, so the manifest's `exportedAt` and the
 * imported save's id and `updatedAt` are the same.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { measureStep } from "./long-career-soak.js";

function arg(name: string): string | undefined {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit?.slice(name.length + 3);
}

const file = arg("file");
const fakeIndexedDb = arg("fake-indexeddb");
if (!file || !fakeIndexedDb) throw new Error("--file and --fake-indexeddb are required");
const FIXED = Date.parse("2026-12-03T00:00:00.000Z");
const RealDate = Date;
class FixedDate extends RealDate {
  constructor(...args: unknown[]) {
    if (args.length === 0) super(FIXED);
    else super(...(args as [string]));
  }
  static override now() {
    return FIXED;
  }
}
(globalThis as { Date: DateConstructor }).Date = FixedDate as unknown as DateConstructor;
// An imported career's save id is random (and is written into the export's summary); fix it too.
const fixedCrypto = globalThis.crypto as Crypto & { randomUUID: () => string };
fixedCrypto.randomUUID = () => "00000000-0000-4000-8000-000000000000";

const mod = (await import(pathToFileURL(fakeIndexedDb).href)) as { IDBFactory: new () => unknown };
const g = globalThis as Record<string, unknown>;
for (const [k, v] of Object.entries(mod)) if (k.startsWith("IDB")) g[k] = v;
g.indexedDB = new mod.IDBFactory();
const { CareerApplicationService } = await import("../apps/web/src/career/service.js");

const bytes = new Uint8Array(readFileSync(file));
const svc = new CareerApplicationService("measure-export");
await svc.boot();
const imported = await measureStep(() => svc.importCareer(bytes));
(svc as unknown as { resetArchiveAndAwardsCaches(): void }).resetArchiveAndAwardsCaches();
const exported = await measureStep(() => svc.exportCareer());
const out = arg("out");
if (out) writeFileSync(out, exported.value);
console.log(
  JSON.stringify({
    file,
    inputBytes: bytes.byteLength,
    inputSha256: createHash("sha256").update(bytes).digest("hex"),
    exportBytes: exported.value.byteLength,
    exportSha256: createHash("sha256").update(exported.value).digest("hex"),
    importMemory: imported.memory,
    exportMemory: exported.memory,
    node: process.version,
  }),
);
