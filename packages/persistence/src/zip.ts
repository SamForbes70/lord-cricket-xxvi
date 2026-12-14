/**
 * The stored (uncompressed) zip container every portable `.lcxxvi` file uses: writing, reading and indexing it. Stage
 * 7A.0 (owner decision 62 of 7 December 2026) moved this code unchanged out of archive.ts, which re-exports it, so the
 * three-tier career's worker can load it only with its export and import (tiered-portable.ts). Nothing here runs when
 * the module loads except building the CRC table, which is marked pure so a bundle that never uses the zip code drops it.
 */
export const MAX_ARCHIVE_BYTES = 20 * 1024 * 1024;
const MAX_EXPANDED_BYTES = 50 * 1024 * 1024;
const MAX_FILES = 32;
const encoder = /* @__PURE__ */ new TextEncoder();
const decoder = /* @__PURE__ */ new TextDecoder("utf-8", { fatal: true });

function u16(n: number) {
  return [n & 255, (n >>> 8) & 255];
}
function u32(n: number) {
  return [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
}
function read16(b: Uint8Array, o: number) {
  return b[o]! | (b[o + 1]! << 8);
}
function read32(b: Uint8Array, o: number) {
  return (
    (b[o]! | (b[o + 1]! << 8) | (b[o + 2]! << 16) | (b[o + 3]! << 24)) >>> 0
  );
}
function concat(parts: readonly Uint8Array[]): Uint8Array {
  const length = parts.reduce((n, p) => n + p.length, 0),
    out = new Uint8Array(length);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}
const CRC_TABLE = /* @__PURE__ */ (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();
function crc32(data: Uint8Array): number {
  return crc32Parts([data]);
}
/** CRC-32 of the parts joined, without joining them. */
function crc32Parts(parts: readonly Uint8Array[]): number {
  let c = 0xffffffff;
  for (const data of parts) for (const x of data) c = CRC_TABLE[(c ^ x) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function safePath(name: string): boolean {
  return (
    !!name &&
    !name.startsWith("/") &&
    !name.startsWith("\\") &&
    !/^[A-Za-z]:/.test(name) &&
    !name.split(/[\\/]/).some((p) => p === ".." || p === "")
  );
}

export type Entry = { name: string; data: Uint8Array };
/** An entry whose data is held as parts (a streamed payload), written exactly as one joined `data` would be. */
export type PartsEntry = { name: string; parts: readonly Uint8Array[] };
/** Stage 3 part C: also used by the tiered export (`tiered-portable.ts`). */
export function makeZip(entries: readonly Entry[]): Uint8Array {
  return makeZipFromParts(entries.map((e) => ({ name: e.name, parts: [e.data] })));
}
/** Stage 4A: also used by the tiered streamed export (`tiered-portable.ts`). */
export function makeZipFromParts(entries: readonly PartsEntry[]): Uint8Array {
  const locals: Uint8Array[] = [],
    centrals: Uint8Array[] = [];
  let offset = 0;
  for (const entry of entries) {
    const e = { name: entry.name, data: { length: entry.parts.reduce((n, p) => n + p.length, 0) } };
    const name = encoder.encode(e.name),
      crc = crc32Parts(entry.parts);
    const local = Uint8Array.from([
      ...u32(0x04034b50),
      ...u16(20),
      ...u16(0),
      ...u16(0),
      ...u16(0),
      ...u16(0),
      ...u32(crc),
      ...u32(e.data.length),
      ...u32(e.data.length),
      ...u16(name.length),
      ...u16(0),
      ...name,
    ]);
    locals.push(local, ...entry.parts);
    const central = Uint8Array.from([
      ...u32(0x02014b50),
      ...u16(20),
      ...u16(20),
      ...u16(0),
      ...u16(0),
      ...u16(0),
      ...u16(0),
      ...u32(crc),
      ...u32(e.data.length),
      ...u32(e.data.length),
      ...u16(name.length),
      ...u16(0),
      ...u16(0),
      ...u16(0),
      ...u16(0),
      ...u32(0),
      ...u32(offset),
      ...name,
    ]);
    centrals.push(central);
    offset += local.length + e.data.length;
  }
  const central = concat(centrals),
    end = Uint8Array.from([
      ...u32(0x06054b50),
      ...u16(0),
      ...u16(0),
      ...u16(entries.length),
      ...u16(entries.length),
      ...u32(central.length),
      ...u32(offset),
      ...u16(0),
    ]);
  return concat([...locals, central, end]);
}

/** Stage 3 part C: also used by the tiered import (`tiered-portable.ts`). */
export function parseZip(
  input: Uint8Array,
  maxArchiveBytes = MAX_ARCHIVE_BYTES,
  maxExpandedBytes = MAX_EXPANDED_BYTES,
): Map<string, Uint8Array> {
  if (
    !(input instanceof Uint8Array) ||
    input.length < 22 ||
    input.length > maxArchiveBytes
  )
    throw new Error("ARCHIVE_SIZE_INVALID");
  const files = new Map<string, Uint8Array>();
  let offset = 0,
    expanded = 0;
  while (offset + 4 <= input.length && read32(input, offset) === 0x04034b50) {
    if (files.size >= MAX_FILES) throw new Error("ARCHIVE_TOO_MANY_FILES");
    if (offset + 30 > input.length) throw new Error("ARCHIVE_TRUNCATED");
    const flags = read16(input, offset + 6),
      method = read16(input, offset + 8),
      crc = read32(input, offset + 14),
      compressed = read32(input, offset + 18),
      size = read32(input, offset + 22),
      nameLen = read16(input, offset + 26),
      extraLen = read16(input, offset + 28);
    if (flags !== 0 || method !== 0 || compressed !== size)
      throw new Error("ARCHIVE_COMPRESSION_UNSUPPORTED");
    const nameStart = offset + 30,
      dataStart = nameStart + nameLen + extraLen,
      dataEnd = dataStart + size;
    if (dataEnd > input.length) throw new Error("ARCHIVE_TRUNCATED");
    const name = decoder.decode(input.slice(nameStart, nameStart + nameLen));
    if (!safePath(name) || files.has(name))
      throw new Error("ARCHIVE_PATH_INVALID");
    expanded += size;
    if (expanded > maxExpandedBytes)
      throw new Error("ARCHIVE_EXPANDED_SIZE_INVALID");
    const data = input.slice(dataStart, dataEnd);
    if (crc32(data) !== crc) throw new Error("ARCHIVE_CRC_MISMATCH");
    files.set(name, data);
    offset = dataEnd;
  }
  if (files.size === 0) throw new Error("ARCHIVE_EMPTY");
  return files;
}

/** Stage 5F: a stored zip read in pieces, from bytes (views, no copy) or from a file (`Blob`, read from disk as needed). */
export type ZipSource = { size: number; read(start: number, end: number): Promise<Uint8Array>; stream(start: number, end: number): ReadableStream<Uint8Array> };
export function zipSourceOf(input: Uint8Array | Blob): ZipSource {
  if (input instanceof Uint8Array) return {
    size: input.length, read: async (s, e) => input.subarray(s, e),
    // Views of 1 MiB, so the decompressor never needs a copy of the whole entry.
    stream: (s, e) => new ReadableStream({ start(c) { for (let i = s; i < e; i += 1 << 20) c.enqueue(input.subarray(i, Math.min(e, i + (1 << 20)))); c.close(); } }),
  };
  if (!(input instanceof Blob)) throw new Error("ARCHIVE_SIZE_INVALID");
  return { size: input.size, read: async (s, e) => new Uint8Array(await input.slice(s, e).arrayBuffer()), stream: (s, e) => input.slice(s, e).stream() };
}

/**
 * Stage 5F: where each entry of a stored zip lies, with every check of `parseZip` in the same order and with the same
 * refusal codes, but without copying any entry (its CRC is checked as it streams past).
 */
export async function indexZip(source: ZipSource, maxArchiveBytes: number, maxExpandedBytes: number): Promise<Map<string, { start: number; size: number }>> {
  const length = source.size;
  if (length < 22 || length > maxArchiveBytes) throw new Error("ARCHIVE_SIZE_INVALID");
  const files = new Map<string, { start: number; size: number }>();
  let offset = 0,
    expanded = 0;
  for (;;) {
    const h = await source.read(offset, Math.min(length, offset + 30));
    if (h.length < 4 || read32(h, 0) !== 0x04034b50) break;
    if (files.size >= MAX_FILES) throw new Error("ARCHIVE_TOO_MANY_FILES");
    if (h.length < 30) throw new Error("ARCHIVE_TRUNCATED");
    const size = read32(h, 22),
      nameLen = read16(h, 26),
      dataStart = offset + 30 + nameLen + read16(h, 28),
      dataEnd = dataStart + size;
    if (read16(h, 6) !== 0 || read16(h, 8) !== 0 || read32(h, 18) !== size) throw new Error("ARCHIVE_COMPRESSION_UNSUPPORTED");
    if (dataEnd > length) throw new Error("ARCHIVE_TRUNCATED");
    const name = decoder.decode(await source.read(offset + 30, offset + 30 + nameLen));
    if (!safePath(name) || files.has(name)) throw new Error("ARCHIVE_PATH_INVALID");
    expanded += size;
    if (expanded > maxExpandedBytes) throw new Error("ARCHIVE_EXPANDED_SIZE_INVALID");
    let c = 0xffffffff;
    const reader = source.stream(dataStart, dataEnd).getReader();
    for (let r = await reader.read(); !r.done; r = await reader.read()) for (let i = 0; i < r.value.length; i++) c = CRC_TABLE[(c ^ r.value[i]!) & 0xff]! ^ (c >>> 8);
    if (((c ^ 0xffffffff) >>> 0) !== read32(h, 14)) throw new Error("ARCHIVE_CRC_MISMATCH");
    files.set(name, { start: dataStart, size });
    offset = dataEnd;
  }
  if (files.size === 0) throw new Error("ARCHIVE_EMPTY");
  return files;
}
